export function formatCurrency(amount: number, currency = 'INR'): string {
  const numeric = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(numeric);
  } catch {
    const formatted = numeric % 1 === 0 ? numeric.toFixed(0) : numeric.toFixed(2);
    return currency === 'INR' ? `₹${formatted}` : `${currency} ${formatted}`;
  }
}
