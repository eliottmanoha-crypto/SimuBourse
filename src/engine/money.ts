export function toCents(euros: number): number | null {
  if (typeof euros !== "number" || !Number.isFinite(euros)) return null;
  const cents = Math.round(euros * 100);
  if (Math.abs(euros - cents / 100) > 1e-8) return null;
  return cents;
}

export function tradeCost(
  priceCents: number,
  quantity: number,
  feeBps: number,
): { notionalCents: number; feeCents: number } {
  const notionalCents = priceCents * quantity;
  const feeCents = Math.round((notionalCents * feeBps) / 10_000);
  return { notionalCents, feeCents };
}
