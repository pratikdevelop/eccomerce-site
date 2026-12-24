export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  rateFromUsd: number;
  decimals: number;
  locale: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: { code: 'USD', symbol: '$', label: 'USD ($)', rateFromUsd: 1, decimals: 2, locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', label: 'EUR (€)', rateFromUsd: 0.92, decimals: 2, locale: 'de-DE' },
  GBP: { code: 'GBP', symbol: '£', label: 'GBP (£)', rateFromUsd: 0.79, decimals: 2, locale: 'en-GB' },
  INR: { code: 'INR', symbol: '₹', label: 'INR (₹)', rateFromUsd: 84, decimals: 0, locale: 'en-IN' },
  JPY: { code: 'JPY', symbol: '¥', label: 'JPY (¥)', rateFromUsd: 154, decimals: 0, locale: 'ja-JP' },
};

export const CURRENCY_LIST: CurrencyConfig[] = Object.values(CURRENCIES);

export function convertFromUsd(usdAmount: number, currency: CurrencyCode): number {
  const cfg = CURRENCIES[currency] ?? CURRENCIES.USD;
  return usdAmount * cfg.rateFromUsd;
}

export function formatMoney(usdAmount: number, currency: CurrencyCode = 'USD'): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES.USD;
  const converted = convertFromUsd(usdAmount, cfg.code);
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.code,
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  }).format(converted);
}
