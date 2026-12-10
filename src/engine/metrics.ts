import type { CurvePoint, PerformanceMetrics, PositionMetrics, Simulation } from "./types";
import { UNIVERSE } from "./universe";

export function marketValueCents(sim: Simulation): number {
  return sim.positions.reduce((sum, position) => sum + position.quantity * sim.pricesCents[position.symbol], 0);
}

export function equityCents(sim: Simulation): number {
  return sim.cashCents + marketValueCents(sim);
}

export function benchmarkBps(pricesCents: Record<string, number>, initialPricesCents: Record<string, number>): number {
  const ratio = UNIVERSE.reduce((sum, instrument) => {
    return sum + pricesCents[instrument.symbol] / initialPricesCents[instrument.symbol];
  }, 0);
  return Math.round((ratio / UNIVERSE.length) * 10_000);
}

export function performance(sim: Simulation): PerformanceMetrics {
  const equity = equityCents(sim);
  const marketValue = equity - sim.cashCents;
  const positions: PositionMetrics[] = sim.positions.map((position) => {
    const priceCents = sim.pricesCents[position.symbol];
    const positionValue = position.quantity * priceCents;
    return {
      symbol: position.symbol,
      quantity: position.quantity,
      priceCents,
      marketValueCents: positionValue,
      averageCostCents: Math.round(position.costBasisCents / position.quantity),
      unrealizedPnlCents: positionValue - position.costBasisCents,
      weight: equity === 0 ? 0 : positionValue / equity,
    };
  });
  const unrealized = positions.reduce((sum, position) => sum + position.unrealizedPnlCents, 0);
  const benchmarkLevel = sim.equityCurve.at(-1)?.benchmarkBps ?? 10_000;
  const benchmarkReturn = benchmarkLevel / 10_000 - 1;
  const totalReturn = sim.startingCashCents === 0 ? 0 : equity / sim.startingCashCents - 1;
  return {
    equityCents: equity,
    cashCents: sim.cashCents,
    marketValueCents: marketValue,
    totalReturn,
    benchmarkReturn,
    excessReturn: totalReturn - benchmarkReturn,
    realizedPnlCents: sim.realizedPnlCents,
    unrealizedPnlCents: unrealized,
    maxDrawdown: maxDrawdown(sim.equityCurve),
    feesPaidCents: sim.trades.reduce((sum, trade) => sum + trade.feeCents, 0),
    positions,
  };
}

export function maxDrawdown(curve: CurvePoint[]): number {
  let peak = curve[0]?.equityCents ?? 0;
  let drawdown = 0;
  for (const point of curve) {
    peak = Math.max(peak, point.equityCents);
    if (peak > 0) drawdown = Math.min(drawdown, point.equityCents / peak - 1);
  }
  return drawdown;
}
