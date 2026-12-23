// ❌ (initial) helpers create a new Intl formatter on every call.
// toLocaleString with options internally constructs an Intl.NumberFormat / DateTimeFormat each time,
// which becomes expensive when called for 10,000 rows on every render.
export function formatCurrency(value: number): string {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatNumber(value: number, digits = 0): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}
