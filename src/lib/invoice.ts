/** Invoice maths. Amounts are kept in minor units (cents) to avoid rounding drift. */

export interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface Totals {
  lines: number[];
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  total: number;
  balance: number;
}

export function minorDigits(currency: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

function round(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round((value + Number.EPSILON) * f) / f;
}

export function computeTotals(
  items: LineItem[],
  opts: { taxRate: number; discountRate: number; shipping: number; paid: number; currency: string },
): Totals {
  const digits = minorDigits(opts.currency);
  const lines = items.map((item) => round((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), digits));
  const subtotal = round(lines.reduce((a, b) => a + b, 0), digits);
  const discount = round((subtotal * (Number(opts.discountRate) || 0)) / 100, digits);
  const taxable = subtotal - discount;
  const tax = round((taxable * (Number(opts.taxRate) || 0)) / 100, digits);
  const shipping = round(Number(opts.shipping) || 0, digits);
  const total = round(taxable + tax + shipping, digits);
  const balance = round(total - (Number(opts.paid) || 0), digits);
  return { lines, subtotal, discount, tax, shipping, total, balance };
}

export function formatMoney(value: number, currency: string, locale?: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(value);
  } catch {
    return value.toFixed(2) + " " + currency;
  }
}
