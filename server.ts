import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import Stripe from 'stripe';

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

interface VerifiedStripeEvent {
  paymentStatus: string;
  amountTotal: number | null;
  orderNumber: string | null;
  recordedAt: number;
}

const verifiedWebhookSessions = new Map<string, VerifiedStripeEvent>();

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

function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY ? process.env.STRIPE_SECRET_KEY.trim() : '';
  if (!key) return null;
  return new Stripe(key);
}

function resolveAppOrigin(req: express.Request): string {
  const configured = process.env.APP_URL ? process.env.APP_URL.trim() : '';
  if (configured && configured !== 'MY_APP_URL') {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to request origin
    }
  }
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to host header
    }
  }
  const host = req.get('host') || `localhost:${PORT}`;
  const proto = req.protocol === 'https' ? 'https' : 'http';
  return `${proto}://${host}`;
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
  app.post('/api/payments/razorpay/webhook', express.raw({ type: 'application/json' }), (req, res) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET
      ? process.env.RAZORPAY_WEBHOOK_SECRET.trim()
      : '';
    if (!webhookSecret) {
      res.status(503).json({ error: 'Razorpay webhook is not configured on this server.' });
      return;
    }

    const signature = req.headers['x-razorpay-signature'];
    if (typeof signature !== 'string' || !signature.trim()) {
      res.status(400).json({ error: 'Missing x-razorpay-signature header.' });
      return;
    }

    const rawBody = req.body as Buffer;
    const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    if (!safeHexEqual(expected, signature.trim())) {
      res.status(400).json({ error: 'Invalid Razorpay webhook signature.' });
      return;
    }

    try {
      const payload = JSON.parse(rawBody.toString('utf8')) as {
        event?: string;
        payload?: { payment?: { entity?: { id?: string; order_id?: string; status?: string } } };
      };
      const entity = payload.payload?.payment?.entity;
      if (
        (payload.event === 'payment.captured' || payload.event === 'order.paid') &&
        entity?.id &&
        entity?.order_id
      ) {
        if (verifiedRazorpayPayments.size > 2000) {
          const oldest = verifiedRazorpayPayments.keys().next().value;
          if (oldest) verifiedRazorpayPayments.delete(oldest);
        }
        verifiedRazorpayPayments.set(entity.order_id, {
          paymentId: entity.id,
          orderId: entity.order_id,
          status: entity.status || 'captured',
          recordedAt: Date.now(),
        });
      }
      res.json({ received: true });
    } catch {
      res.status(400).json({ error: 'Invalid JSON payload in Razorpay webhook.' });
    }
  });

  // Mount Stripe webhook with raw body parser BEFORE express.json() for signature verification
  app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), (req, res) => {
    const stripe = getStripeClient();
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
      ? process.env.STRIPE_WEBHOOK_SECRET.trim()
      : '';
    if (!stripe || !webhookSecret) {
      res.status(503).json({ error: 'Stripe webhook is not configured on this server.' });
      return;
    }

    const signature = req.headers['stripe-signature'];
    if (typeof signature !== 'string') {
      res.status(400).json({ error: 'Missing stripe-signature header.' });
      return;
    }

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.body as Buffer, signature, webhookSecret);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? `Webhook signature verification failed: ${err.message}` : 'Invalid webhook signature.',
      });
      return;
    }

    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data.object as Stripe.Checkout.Session;
      if (verifiedWebhookSessions.size > 2000) {
        const oldestKey = verifiedWebhookSessions.keys().next().value;
        if (oldestKey) verifiedWebhookSessions.delete(oldestKey);
      }
      verifiedWebhookSessions.set(session.id, {
        paymentStatus: session.payment_status || 'paid',
        amountTotal: session.amount_total,
        orderNumber: session.metadata?.orderNumber ?? null,
        recordedAt: Date.now(),
      });
    }

    res.json({ received: true });
  });

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      serverKeyConfigured: Boolean(process.env.CATALOG_API_KEY && process.env.CATALOG_API_KEY.trim().length > 0),
      razorpayConfigured: Boolean(getRazorpayCredentials()),
      razorpayWebhookConfigured: Boolean(
        process.env.RAZORPAY_WEBHOOK_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET.trim().length > 0
      ),
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY.trim().length > 0),
      stripeWebhookConfigured: Boolean(
        process.env.STRIPE_WEBHOOK_SECRET && process.env.STRIPE_WEBHOOK_SECRET.trim().length > 0
      ),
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

  app.post('/api/payments/create-checkout-session', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many payment requests. Please wait a moment and try again.' });
      return;
    }

    const stripe = getStripeClient();
    if (!stripe) {
      res.status(503).json({
        error:
          'Stripe is not configured yet. Add STRIPE_SECRET_KEY in Settings -> Secrets to accept real or test card payments.',
        code: 'STRIPE_NOT_CONFIGURED',
      });
      return;
    }

    const body = req.body as {
      items?: unknown;
      promoCode?: unknown;
      deliverySpeed?: unknown;
      customerEmail?: unknown;
      orderNumber?: unknown;
    } | null;

    if (!body || !Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Your bag is empty. Add items before starting checkout.' });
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
      const rawImage = typeof entry.image === 'string' ? entry.image.trim() : '';

      if (!productId || !title || !Number.isFinite(price) || price <= 0 || price > 100000) {
        res.status(400).json({ error: 'One or more items have an invalid name or price.' });
        return;
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        res.status(400).json({ error: 'Item quantity must be between 1 and 99.' });
        return;
      }

      let safeImage: string | undefined;
      if (rawImage && rawImage.length <= 1000) {
        try {
          const parsedImg = new URL(rawImage);
          if (parsedImg.protocol === 'https:' || parsedImg.protocol === 'http:') {
            safeImage = parsedImg.toString();
          }
        } catch {
          safeImage = undefined;
        }
      }

      validatedItems.push({ productId, title, price, quantity, image: safeImage });
    }

    const deliverySpeed: 'standard' | 'express' = body.deliverySpeed === 'express' ? 'express' : 'standard';
    const rawPromoCode = typeof body.promoCode === 'string' ? body.promoCode : '';
    const customerEmail =
      typeof body.customerEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.customerEmail.trim())
        ? body.customerEmail.trim()
        : undefined;
    const rawOrderNumber =
      typeof body.orderNumber === 'string' && /^VSP-[A-Z0-9-]{4,36}$/.test(body.orderNumber.trim())
        ? body.orderNumber.trim()
        : `VSP-${Date.now().toString().slice(-4)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    const totals = computeAuthoritativeTotals(validatedItems, rawPromoCode, deliverySpeed);
    const origin = resolveAppOrigin(req);

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = validatedItems.map((item) => ({
      quantity: item.quantity,
      price_data: {
        currency: 'usd',
        unit_amount: Math.round(item.price * 100),
        product_data: {
          name: item.title,
          ...(item.image ? { images: [item.image] } : {}),
        },
      },
    }));

    if (totals.shippingFee > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: Math.round(totals.shippingFee * 100),
          product_data: {
            name: deliverySpeed === 'express' ? 'Express Shipping (1–2 Business Days)' : 'Standard Shipping',
          },
        },
      });
    }

    if (totals.tax > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: Math.round(totals.tax * 100),
          product_data: {
            name: 'Estimated Tax (8.25%)',
          },
        },
      });
    }

    try {
      let discounts: Stripe.Checkout.SessionCreateParams.Discount[] | undefined;
      if (totals.discount > 0) {
        const coupon = await stripe.coupons.create({
          amount_off: Math.round(totals.discount * 100),
          currency: 'usd',
          duration: 'once',
          name: totals.promoCode ? `Promo ${totals.promoCode}` : 'Store Discount',
        });
        discounts = [{ coupon: coupon.id }];
      }

      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: customerEmail,
        line_items: lineItems,
        ...(discounts ? { discounts } : {}),
        success_url: `${origin}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?payment=cancelled`,
        metadata: {
          orderNumber: rawOrderNumber,
          promoCode: totals.promoCode || '',
          deliverySpeed,
        },
      });

      res.json({
        ok: true,
        sessionId: session.id,
        url: session.url,
        orderNumber: rawOrderNumber,
        totals,
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? `Could not create Stripe Checkout session: ${err.message}`
            : 'Could not initialize Stripe Checkout session.',
      });
    }
  });

  app.get('/api/payments/session-status', async (req, res) => {
    const stripe = getStripeClient();
    if (!stripe) {
      res.status(503).json({ error: 'Stripe is not configured on this server.' });
      return;
    }

    const sessionId = typeof req.query.session_id === 'string' ? req.query.session_id.trim() : '';
    if (!/^cs_[a-zA-Z0-9_]+$/.test(sessionId)) {
      res.status(400).json({ error: 'Invalid Stripe session ID.' });
      return;
    }

    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      const webhookRecord = verifiedWebhookSessions.get(sessionId);
      res.json({
        ok: true,
        id: session.id,
        status: session.status,
        paymentStatus: webhookRecord?.paymentStatus || session.payment_status,
        amountTotal: session.amount_total,
        currency: session.currency,
        customerEmail: session.customer_details?.email || session.customer_email || null,
        orderNumber: session.metadata?.orderNumber || webhookRecord?.orderNumber || null,
        promoCode: session.metadata?.promoCode || null,
        deliverySpeed: session.metadata?.deliverySpeed === 'express' ? 'express' : 'standard',
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to verify Stripe payment status.',
      });
    }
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
