const AUD = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
});

/** "$1,234.50", or "—" for null/undefined (rate not configured). */
export function formatMoney(n: number | null | undefined): string {
  return n == null ? "—" : AUD.format(n);
}
