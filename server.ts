import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ADMIN_EMAIL } from './src/utils/constants.ts';
import {
  buildSampleRazorpayPayload,
  getRazorpayWebhookEventDef,
  isSupportedRazorpayEvent,
  sanitizeRazorpayEntityId,
  type WebhookDeliveryOutcome,
  type WebhookDeliveryRecord,
} from './src/utils/razorpayWebhooks.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024; // 5MB
const REQUEST_TIMEOUT_MS = 10000;
const RATE_LIMIT_WINDOW_MS = 60000;
const RATE_LIMIT_MAX_REQUESTS = 45;

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(clientKey);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    if (rateBuckets.size > 2000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (now > v.resetAt) rateBuckets.delete(k);
      }
    }
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true; // 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8
  if (a === 169 && b === 254) return true; // link-local / cloud metadata 169.254.169.254
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a >= 224) return true; // multicast/reserved
  return false;
}

function isBlockedIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase();
  if (ip === '::1' || ip === '::' || ip === '0:0:0:0:0:0:0:1') return true;
  if (ip.startsWith('::ffff:')) {
    return isBlockedIpv4(ip.slice('::ffff:'.length));
  }
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // fc00::/7 ULA
  if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
    return true; // fe80::/10 link-local
  }
  return false;
}

function isBlockedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isBlockedIpv4(ip);
  if (version === 6) return isBlockedIpv6(ip);
  return true;
}

function isDisallowedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim();
  if (!lower) return true;
  if (lower === 'localhost' || lower.endsWith('.localhost') || lower.endsWith('.local')) return true;
  if (lower === 'metadata.google.internal' || lower === 'metadata.goog') return true;
  if (lower.endsWith('.internal')) return true;
  return false;
}

async function assertSafeOutboundUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format. Provide a full https:// URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// endpoints are permitted.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.');
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (isDisallowedHostname(host)) {
    throw new Error('Requests to local or internal hosts are blocked.');
  }

  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      throw new Error('Requests to private or loopback IP addresses are blocked.');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (!records || records.length === 0) {
    throw new Error(`Could not resolve host "${host}".`);
  }
  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new Error('Endpoint resolves to a restricted private or loopback address.');
    }
  }

  return parsed;
}

const FREE_SHIPPING_THRESHOLD = 150;
const STANDARD_SHIPPING_FEE = 12;
const EXPRESS_SHIPPING_FEE = 18;
const EXPRESS_DISCOUNTED_FEE = 8;
const ESTIMATED_TAX_RATE = 0.0825;

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

const INR_RATE_FROM_USD = 84;

function getRazorpayCredentials(): { keyId: string; keySecret: string } | null {
  const keyId = process.env.RAZORPAY_KEY_ID ? process.env.RAZORPAY_KEY_ID.trim() : '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET ? process.env.RAZORPAY_KEY_SECRET.trim() : '';
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

function safeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

interface VerifiedRazorpayEvent {
  paymentId: string;
  orderId: string;
  status: string;
  recordedAt: number;
}

const verifiedRazorpayPayments = new Map<string, VerifiedRazorpayEvent>();
const MAX_WEBHOOK_LOG_ENTRIES = 50;
const webhookDeliveryLog: WebhookDeliveryRecord[] = [];
const ephemeralPreviewSecret = crypto.randomBytes(32).toString('hex');

let cachedFirebaseApiKey: string | null | undefined;
function getFirebaseWebApiKey(): string | null {
  if (cachedFirebaseApiKey !== undefined) return cachedFirebaseApiKey;
  const envKey = process.env.FIREBASE_WEB_API_KEY?.trim();
  if (envKey) {
    cachedFirebaseApiKey = envKey;
    return envKey;
  }
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { apiKey?: unknown };
    const apiKey = typeof raw.apiKey === 'string' && raw.apiKey.trim() ? raw.apiKey.trim() : null;
    cachedFirebaseApiKey = apiKey;
    return apiKey;
  } catch {
    cachedFirebaseApiKey = null;
    return null;
  }
}

function getConfiguredWebhookSecret(): string {
  return process.env.RAZORPAY_WEBHOOK_SECRET ? process.env.RAZORPAY_WEBHOOK_SECRET.trim() : '';
}

function previewSignature(sig: string): string {
  const cleaned = sig.trim();
  if (!cleaned) return 'none';
  if (cleaned.length <= 16) return cleaned;
  return `${cleaned.slice(0, 8)}…${cleaned.slice(-6)}`;
}

function recordWebhookDelivery(entry: WebhookDeliveryRecord): WebhookDeliveryRecord {
  webhookDeliveryLog.unshift(entry);
  if (webhookDeliveryLog.length > MAX_WEBHOOK_LOG_ENTRIES) {
    webhookDeliveryLog.length = MAX_WEBHOOK_LOG_ENTRIES;
  }
  return entry;
}

interface ProcessedWebhookResult {
  httpStatus: number;
  signatureValid: boolean;
  outcome: WebhookDeliveryOutcome;
  summary: string;
  eventRecord: WebhookDeliveryRecord;
  error?: string;
}

function processRazorpayWebhook(params: {
  rawBody: Buffer;
  signature: string;
  secret: string;
  source: 'live' | 'simulated';
  signingMode: 'server_secret' | 'ephemeral_preview' | 'none';
}): ProcessedWebhookResult {
  const { rawBody, signature, secret, source, signingMode } = params;
  const trimmedSig = signature.trim();
  const baseId = `wh_${crypto.randomBytes(8).toString('hex')}`;
  const receivedAt = Date.now();

  if (!/^[a-fA-F0-9]{64}$/.test(trimmedSig)) {
    const record = recordWebhookDelivery({
      id: baseId,
      source,
      event: 'invalid.signature',
      statusCode: 400,
      outcome: 'rejected',
      summary: 'Rejected: missing or malformed x-razorpay-signature header.',
      signatureValid: false,
      signaturePreview: previewSignature(trimmedSig),
      signingMode,
      receivedAt,
      payload: null,
    });
    return {
      httpStatus: 400,
      signatureValid: false,
      outcome: 'rejected',
      summary: record.summary,
      eventRecord: record,
      error: 'Missing or invalid x-razorpay-signature header.',
    };
  }

  if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
    const record = recordWebhookDelivery({
      id: baseId,
      source,
      event: 'invalid.payload',
      statusCode: 400,
      outcome: 'rejected',
      summary: 'Rejected: empty or invalid webhook request body.',
      signatureValid: false,
      signaturePreview: previewSignature(trimmedSig),
      signingMode,
      receivedAt,
      payload: null,
    });
    return {
      httpStatus: 400,
      signatureValid: false,
      outcome: 'rejected',
      summary: record.summary,
      eventRecord: record,
      error: 'Empty or invalid webhook payload.',
    };
  }

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  if (!safeHexEqual(expected.toLowerCase(), trimmedSig.toLowerCase())) {
    let attemptedEvent = 'unknown';
    try {
      const parsed = JSON.parse(rawBody.toString('utf8')) as { event?: unknown };
      if (typeof parsed.event === 'string' && parsed.event.trim()) {
        attemptedEvent = parsed.event.trim().slice(0, 80);
      }
    } catch {
      // Keep unknown if body cannot be parsed
    }
    const record = recordWebhookDelivery({
      id: baseId,
      source,
      event: attemptedEvent,
      statusCode: 400,
      outcome: 'rejected',
      summary: 'Rejected: HMAC-SHA256 signature mismatch.',
      signatureValid: false,
      signaturePreview: previewSignature(trimmedSig),
      signingMode,
      receivedAt,
      payload: null,
    });
    return {
      httpStatus: 400,
      signatureValid: false,
      outcome: 'rejected',
      summary: record.summary,
      eventRecord: record,
      error: 'Invalid Razorpay webhook signature.',
    };
  }

  let parsedPayload: Record<string, unknown>;
  try {
    const candidate = JSON.parse(rawBody.toString('utf8')) as unknown;
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      throw new Error('Not an object');
    }
    parsedPayload = candidate as Record<string, unknown>;
  } catch {
    const record = recordWebhookDelivery({
      id: baseId,
      source,
      event: 'invalid.json',
      statusCode: 400,
      outcome: 'rejected',
      summary: 'Rejected: webhook body is not valid JSON.',
      signatureValid: true,
      signaturePreview: previewSignature(trimmedSig),
      signingMode,
      receivedAt,
      payload: null,
    });
    return {
      httpStatus: 400,
      signatureValid: true,
      outcome: 'rejected',
      summary: record.summary,
      eventRecord: record,
      error: 'Invalid JSON payload in Razorpay webhook.',
    };
  }

  const eventName =
    typeof parsedPayload.event === 'string' && parsedPayload.event.trim()
      ? parsedPayload.event.trim().slice(0, 80)
      : 'unknown';
  const payloadObj =
    parsedPayload.payload && typeof parsedPayload.payload === 'object'
      ? (parsedPayload.payload as Record<string, { entity?: Record<string, unknown> }>)
      : {};
  const paymentEntity = payloadObj.payment?.entity;
  const orderEntity = payloadObj.order?.entity;
  const subscriptionEntity = payloadObj.subscription?.entity;
  const refundEntity = payloadObj.refund?.entity;

  const paymentId =
    typeof paymentEntity?.id === 'string'
      ? paymentEntity.id
      : typeof refundEntity?.payment_id === 'string'
        ? refundEntity.payment_id
        : undefined;
  const orderId =
    typeof paymentEntity?.order_id === 'string'
      ? paymentEntity.order_id
      : typeof orderEntity?.id === 'string'
        ? orderEntity.id
        : undefined;
  const subscriptionId =
    typeof subscriptionEntity?.id === 'string' ? subscriptionEntity.id : undefined;
  const refundId = typeof refundEntity?.id === 'string' ? refundEntity.id : undefined;
  const paymentStatus =
    typeof paymentEntity?.status === 'string' ? paymentEntity.status : 'captured';

  let outcome: WebhookDeliveryOutcome = 'ignored';
  let summary = `Signature verified; event "${eventName}" recorded without state mutation.`;

  if ((eventName === 'payment.captured' || eventName === 'order.paid') && paymentId && orderId) {
    if (verifiedRazorpayPayments.size >= 2000) {
      const oldest = verifiedRazorpayPayments.keys().next().value;
      if (oldest) verifiedRazorpayPayments.delete(oldest);
    }
    verifiedRazorpayPayments.set(orderId, {
      paymentId,
      orderId,
      status: paymentStatus,
      recordedAt: receivedAt,
    });
    outcome = 'processed';
    summary = `Verified and recorded ${eventName} (${paymentStatus}) for order ${orderId}.`;
  } else if (getRazorpayWebhookEventDef(eventName)) {
    outcome = 'acknowledged';
    summary = `Signature verified and ${eventName} event acknowledged.`;
  }

  const record = recordWebhookDelivery({
    id: baseId,
    source,
    event: eventName,
    statusCode: 200,
    outcome,
    summary,
    orderId,
    paymentId,
    subscriptionId,
    refundId,
    signatureValid: true,
    signaturePreview: previewSignature(trimmedSig),
    signingMode,
    receivedAt,
    payload: parsedPayload,
  });

  return {
    httpStatus: 200,
    signatureValid: true,
    outcome,
    summary,
    eventRecord: record,
  };
}

async function verifyAdminBearerToken(
  req: express.Request
): Promise<{ ok: true; email: string } | { ok: false; status: number; error: string }> {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Missing admin authentication token.' };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    return { ok: false, status: 401, error: 'Invalid authentication token format.' };
  }

  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) {
    return { ok: false, status: 503, error: 'Firebase authentication verification is unavailable.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const upstream = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: controller.signal,
      }
    );

    if (!upstream.ok) {
      return { ok: false, status: 401, error: 'Admin session expired or invalid. Sign in again.' };
    }

    const data = (await upstream.json().catch(() => null)) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    } | null;
    const account = data?.users?.[0];
    const email = typeof account?.email === 'string' ? account.email.trim().toLowerCase() : '';
    const emailVerified = Boolean(account?.emailVerified);

    if (!email || !emailVerified || email !== ADMIN_EMAIL.toLowerCase()) {
      return {
        ok: false,
        status: 403,
        error: 'Access restricted to the verified store administrator account.',
      };
    }

    return { ok: true, email };
  } catch {
    return { ok: false, status: 503, error: 'Unable to verify admin credentials right now.' };
  } finally {
    clearTimeout(timer);
  }
}

interface ValidatedCheckoutItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
  image?: string;
}

function computeAuthoritativeTotals(
  items: ValidatedCheckoutItem[],
  rawPromoCode: string,
  deliverySpeed: 'standard' | 'express'
) {
  const subtotal = roundCurrency(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
  const code = rawPromoCode.trim().toUpperCase();
  let discount = 0;
  let appliedPromo: string | null = null;
  let waivesStandardShipping = false;

  if (code === 'VELORIE10') {
    discount = roundCurrency(subtotal * 0.1);
    appliedPromo = 'VELORIE10';
  } else if (code === 'WELCOME15' && subtotal >= 100) {
    discount = 15;
    appliedPromo = 'WELCOME15';
  } else if (code === 'FREESHIP') {
    waivesStandardShipping = true;
    appliedPromo = 'FREESHIP';
  }

  discount = Math.min(subtotal, discount);
  const discountedSubtotal = roundCurrency(Math.max(0, subtotal - discount));
  const qualifiesForFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD || waivesStandardShipping;

  const shippingFee =
    deliverySpeed === 'express'
      ? subtotal >= FREE_SHIPPING_THRESHOLD
        ? EXPRESS_DISCOUNTED_FEE
        : EXPRESS_SHIPPING_FEE
      : qualifiesForFreeShipping
        ? 0
        : STANDARD_SHIPPING_FEE;

  const tax = roundCurrency(discountedSubtotal * ESTIMATED_TAX_RATE);
  const total = roundCurrency(discountedSubtotal + shippingFee + tax);

  return {
    subtotal,
    discount,
    shippingFee,
    tax,
    total,
    promoCode: appliedPromo,
    deliverySpeed,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Mount Razorpay webhook with raw body parser BEFORE express.json() for HMAC-SHA256 verification
  app.post(
    '/api/payments/razorpay/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    (req, res) => {
      const webhookSecret = getConfiguredWebhookSecret();
      if (!webhookSecret) {
        res.status(503).json({ error: 'Razorpay webhook is not configured on this server.' });
        return;
      }

      const rawSig = req.headers['x-razorpay-signature'];
      const signature = typeof rawSig === 'string' ? rawSig : '';
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);

      const result = processRazorpayWebhook({
        rawBody,
        signature,
        secret: webhookSecret,
        source: 'live',
        signingMode: 'server_secret',
      });

      if (result.httpStatus !== 200) {
        res.status(result.httpStatus).json({ error: result.error || result.summary });
        return;
      }

      res.json({ received: true, outcome: result.outcome });
    }
  );

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      serverKeyConfigured: Boolean(process.env.CATALOG_API_KEY && process.env.CATALOG_API_KEY.trim().length > 0),
      razorpayConfigured: Boolean(getRazorpayCredentials()),
      razorpayWebhookConfigured: Boolean(getConfiguredWebhookSecret()),
    });
  });

  app.get('/api/admin/razorpay/webhook-events', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }

    const auth = await verifyAdminBearerToken(req);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    res.json({
      webhookSecretConfigured: Boolean(getConfiguredWebhookSecret()),
      razorpayConfigured: Boolean(getRazorpayCredentials()),
      verifiedCount: verifiedRazorpayPayments.size,
      events: webhookDeliveryLog,
    });
  });

  app.post('/api/admin/razorpay/simulate-webhook', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many simulation requests. Please wait a moment.' });
      return;
    }

    const auth = await verifyAdminBearerToken(req);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const body = req.body as {
      event?: unknown;
      orderId?: unknown;
      paymentId?: unknown;
      subscriptionId?: unknown;
      refundId?: unknown;
      amountInr?: unknown;
      forceInvalidSignature?: unknown;
    } | null;

    const eventName = typeof body?.event === 'string' ? body.event.trim() : '';
    if (!isSupportedRazorpayEvent(eventName)) {
      res.status(400).json({ error: 'Unsupported Razorpay webhook event selected.' });
      return;
    }

    const suffix = crypto.randomBytes(5).toString('hex');
    const orderId = sanitizeRazorpayEntityId(body?.orderId, 'order', `Sim${suffix}`);
    const paymentId = sanitizeRazorpayEntityId(body?.paymentId, 'pay', `Sim${suffix}`);
    const subscriptionId = sanitizeRazorpayEntityId(body?.subscriptionId, 'sub', `Sim${suffix}`);
    const refundId = sanitizeRazorpayEntityId(body?.refundId, 'rfnd', `Sim${suffix}`);
    const rawAmount = typeof body?.amountInr === 'number' ? body.amountInr : Number(body?.amountInr);
    const amountInr = Number.isFinite(rawAmount) && rawAmount > 0 ? Math.min(500000, rawAmount) : 4999;

    const payload = buildSampleRazorpayPayload({
      event: eventName,
      orderId,
      paymentId,
      subscriptionId,
      refundId,
      amountInr,
    });

    const configuredSecret = getConfiguredWebhookSecret();
    const signingSecret = configuredSecret || ephemeralPreviewSecret;
    const signingMode: 'server_secret' | 'ephemeral_preview' = configuredSecret
      ? 'server_secret'
      : 'ephemeral_preview';

    const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');
    const validSig = crypto.createHmac('sha256', signingSecret).update(rawBody).digest('hex');
    const forceInvalid = Boolean(body?.forceInvalidSignature);
    const signatureToSend = forceInvalid
      ? `${validSig.slice(0, -2)}${validSig.slice(-2) === '00' ? 'ff' : '00'}`
      : validSig;

    const result = processRazorpayWebhook({
      rawBody,
      signature: signatureToSend,
      secret: signingSecret,
      source: 'simulated',
      signingMode,
    });

    res.status(result.httpStatus).json({
      ok: result.httpStatus === 200,
      httpStatus: result.httpStatus,
      signatureValid: result.signatureValid,
      signingMode,
      signaturePreview: result.eventRecord.signaturePreview,
      outcome: result.outcome,
      summary: result.summary,
      eventRecord: result.eventRecord,
      payload,
      ...(result.error ? { error: result.error } : {}),
    });
  });

  app.post('/api/payments/razorpay/create-order', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many payment requests. Please wait a moment and try again.' });
      return;
    }

    const creds = getRazorpayCredentials();
    if (!creds) {
      res.status(503).json({
        error:
          'Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings -> Secrets to accept UPI, Cards, Netbanking, and Wallets in India.',
        code: 'RAZORPAY_NOT_CONFIGURED',
      });
      return;
    }

    const body = req.body as {
      items?: unknown;
      promoCode?: unknown;
      deliverySpeed?: unknown;
      customerEmail?: unknown;
      orderNumber?: unknown;
      giftMessage?: unknown;
    } | null;

    if (!body || !Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Your bag is empty. Add items before starting Razorpay checkout.' });
      return;
    }

    if (body.items.length > 50) {
      res.status(400).json({ error: 'Too many distinct line items for a single checkout session.' });
      return;
    }

    const validatedItems: ValidatedCheckoutItem[] = [];
    for (const raw of body.items) {
      if (!raw || typeof raw !== 'object') {
        res.status(400).json({ error: 'Invalid item format in checkout request.' });
        return;
      }
      const entry = raw as Record<string, unknown>;
      const productId = typeof entry.productId === 'string' ? entry.productId.trim().slice(0, 128) : '';
      const title = typeof entry.title === 'string' ? entry.title.trim().slice(0, 200) : '';
      const price = typeof entry.price === 'number' ? roundCurrency(entry.price) : NaN;
      const quantity = typeof entry.quantity === 'number' ? Math.round(entry.quantity) : NaN;

      if (!productId || !title || !Number.isFinite(price) || price <= 0 || price > 100000) {
        res.status(400).json({ error: 'One or more items have an invalid name or price.' });
        return;
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        res.status(400).json({ error: 'Item quantity must be between 1 and 99.' });
        return;
      }
      validatedItems.push({ productId, title, price, quantity });
    }

    const deliverySpeed: 'standard' | 'express' = body.deliverySpeed === 'express' ? 'express' : 'standard';
    const rawPromoCode = typeof body.promoCode === 'string' ? body.promoCode : '';
    const giftMessage = typeof body.giftMessage === 'string' ? body.giftMessage.trim().slice(0, 400) : '';
    const rawOrderNumber =
      typeof body.orderNumber === 'string' && /^VSP-[A-Z0-9-]{4,36}$/.test(body.orderNumber.trim())
        ? body.orderNumber.trim()
        : `VSP-${Date.now().toString().slice(-4)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    const totals = computeAuthoritativeTotals(validatedItems, rawPromoCode, deliverySpeed);
    const amountInr = roundCurrency(totals.total * INR_RATE_FROM_USD);
    const amountPaise = Math.max(100, Math.round(amountInr * 100));

    const authHeader = `Basic ${Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64')}`;

    try {
      const upstream = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: rawOrderNumber.slice(0, 40),
          notes: {
            orderNumber: rawOrderNumber,
            promoCode: totals.promoCode || '',
            deliverySpeed,
            ...(giftMessage ? { giftMessage: giftMessage.slice(0, 200) } : {}),
          },
        }),
      });

      const data = (await upstream.json().catch(() => ({}))) as {
        id?: string;
        amount?: number;
        currency?: string;
        error?: { description?: string };
      };

      if (!upstream.ok || !data.id) {
        res.status(upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502).json({
          error: data.error?.description || 'Could not initialize Razorpay order. Verify your Razorpay keys.',
        });
        return;
      }

      res.json({
        ok: true,
        keyId: creds.keyId,
        razorpayOrderId: data.id,
        amountPaise: data.amount ?? amountPaise,
        amountInr,
        currency: data.currency || 'INR',
        orderNumber: rawOrderNumber,
        totals,
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? `Could not reach Razorpay API: ${err.message}`
            : 'Could not initialize Razorpay order.',
      });
    }
  });

  app.post('/api/payments/razorpay/verify', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many verification requests. Please try again shortly.' });
      return;
    }

    const creds = getRazorpayCredentials();
    if (!creds) {
      res.status(503).json({ error: 'Razorpay is not configured on this server.' });
      return;
    }

    const body = req.body as {
      razorpay_order_id?: unknown;
      razorpay_payment_id?: unknown;
      razorpay_signature?: unknown;
    } | null;

    const orderId = typeof body?.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
    const paymentId = typeof body?.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
    const signature = typeof body?.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

    if (!/^order_[a-zA-Z0-9]+$/.test(orderId) || !/^pay_[a-zA-Z0-9]+$/.test(paymentId) || !/^[a-fA-F0-9]{64}$/.test(signature)) {
      res.status(400).json({ error: 'Invalid Razorpay payment verification parameters.' });
      return;
    }

    const expected = crypto
      .createHmac('sha256', creds.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!safeHexEqual(expected.toLowerCase(), signature.toLowerCase())) {
      res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
      return;
    }

    const webhookRecord = verifiedRazorpayPayments.get(orderId);
    res.json({
      ok: true,
      verified: true,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      webhookStatus: webhookRecord?.status || 'verified',
    });
  });

  app.post('/api/catalog-proxy', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many catalog proxy requests. Please wait a moment and try again.' });
      return;
    }

    const body = req.body as {
      url?: unknown;
      apiKey?: unknown;
      headerType?: unknown;
      useServerDefault?: unknown;
    } | null;

    if (!body || typeof body.url !== 'string') {
      res.status(400).json({ error: 'Missing required "url" string in request body.' });
      return;
    }

    let targetUrl: URL;
    try {
      targetUrl = await assertSafeOutboundUrl(body.url);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid target URL.' });
      return;
    }

    const headerType =
      body.headerType === 'x-api-key' || body.headerType === 'query' ? body.headerType : 'bearer';

    const clientKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    const serverKey = process.env.CATALOG_API_KEY ? process.env.CATALOG_API_KEY.trim() : '';
    const effectiveKey = body.useServerDefault && !clientKey ? serverKey : clientKey;

    const outboundHeaders: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'VelorieStorefront/1.0',
    };

    if (effectiveKey) {
      if (headerType === 'bearer') {
        outboundHeaders.Authorization = `Bearer ${effectiveKey}`;
      } else if (headerType === 'x-api-key') {
        outboundHeaders['X-API-Key'] = effectiveKey;
      } else if (headerType === 'query') {
        targetUrl.searchParams.set('apiKey', effectiveKey);
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const startedAt = Date.now();

    try {
      const upstream = await fetch(targetUrl.toString(), {
        method: 'GET',
        headers: outboundHeaders,
        redirect: 'manual',
        signal: controller.signal,
      });

      const latencyMs = Date.now() - startedAt;

      if (upstream.status >= 300 && upstream.status < 400) {
        const location = upstream.headers.get('location');
        res.status(502).json({
          error: location
            ? `Endpoint redirected (HTTP ${upstream.status}). Provide the final destination URL directly.`
            : `Endpoint returned an unsupported redirect (HTTP ${upstream.status}).`,
        });
        return;
      }

      if (!upstream.ok) {
        res.status(upstream.status).json({
          error:
            upstream.status === 401 || upstream.status === 403
              ? `Upstream API denied access (HTTP ${upstream.status}). Check your API key and header format.`
              : `Upstream API returned HTTP ${upstream.status} (${upstream.statusText || 'Error'}).`,
          status: upstream.status,
          latencyMs,
        });
        return;
      }

      const contentLength = Number(upstream.headers.get('content-length') || 0);
      if (contentLength > MAX_RESPONSE_BYTES) {
        res.status(413).json({ error: 'Upstream response exceeds the 5MB safety limit.' });
        return;
      }

      const rawText = await upstream.text();
      if (rawText.length > MAX_RESPONSE_BYTES) {
        res.status(413).json({ error: 'Upstream response exceeds the 5MB safety limit.' });
        return;
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        res.status(502).json({ error: 'Upstream endpoint did not return valid JSON.' });
        return;
      }

      res.json({
        ok: true,
        status: upstream.status,
        latencyMs,
        payload: parsedJson,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        res.status(504).json({ error: 'Upstream API request timed out after 10 seconds.' });
        return;
      }
      res.status(502).json({
        error: `Could not reach ${targetUrl.hostname}. Verify the URL and try again.`,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Velorie server running on http://localhost:${PORT}`);
  });
}

void startServer();
