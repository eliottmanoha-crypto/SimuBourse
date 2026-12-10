import { InputError } from "./errors";
import { benchmarkBps, equityCents } from "./metrics";
import { tradeCost, toCents } from "./money";
import { createRng, nextNormal } from "./rng";
import type { Order, OrderInput, OrderOutcome, OrderPreview, SessionInput, Simulation, Trade } from "./types";
import { SESSION_VERSION } from "./types";
import { UNIVERSE, instrument, symbols, TRADING_DAYS_PER_YEAR, MAX_PRICE_CENTS, MIN_PRICE_CENTS } from "./universe";
import { validateAdvanceDays, validateCloses, validateOrderInput, validateSessionInput } from "./validate";

const sessionInputDefaults = {
  startingCashEuros: 100_000,
  seed: 2026,
  feeBps: 10,
  mode: "standard" as const,
};

export function defaultSessionInput(): SessionInput {
  return { ...sessionInputDefaults };
}

export function createSession(input: SessionInput): Simulation {
  const errors = validateSessionInput(input);
  if (errors.length > 0) throw new InputError(errors);

  const startingCashCents = toCents(input.startingCashEuros)!;
  const pricesCents: Record<string, number> = {};
  const historyCents: Record<string, number[]> = {};
  for (const item of UNIVERSE) {
    pricesCents[item.symbol] = item.priceCents;
    historyCents[item.symbol] = [item.priceCents];
  }

  const sim: Simulation = {
    version: SESSION_VERSION,
    mode: input.mode,
    seed: input.seed,
    feeBps: input.feeBps,
    startingCashCents,
    cashCents: startingCashCents,
    step: 0,
    rngState: createRng(input.seed).state,
    pricesCents,
    initialPricesCents: { ...pricesCents },
    previousCloseCents: { ...pricesCents },
    historyCents,
    positions: [],
    orders: [],
    trades: [],
    equityCurve: [],
    realizedPnlCents: 0,
    nextIds: { order: 1, trade: 1 },
  };
  return withEquityPoint(sim);
}

export function previewOrder(sim: Simulation, input: OrderInput): OrderPreview {
  const errors = validateOrderInput(sim, input);
  if (errors.length > 0) {
    return { errors, marketable: false, fillPriceCents: null, notionalCents: 0, feeCents: 0, cashDeltaCents: 0 };
  }
  const symbol = input.symbol.trim().toUpperCase();
  const marketPrice = sim.pricesCents[symbol];
  const limit = input.type === "limit" ? toCents(input.limitPriceEuros ?? Number.NaN) : null;
  const marketable = isMarketable(input.side, input.type, limit, marketPrice);
  const fillPrice = marketable ? executionPrice(input.side, input.type, limit, marketPrice) : limit;
  const { notionalCents, feeCents } = tradeCost(fillPrice ?? marketPrice, input.quantity, sim.feeBps);
  const cashDeltaCents = input.side === "buy" ? -(notionalCents + feeCents) : notionalCents - feeCents;
  return { errors: [], marketable, fillPriceCents: fillPrice, notionalCents, feeCents, cashDeltaCents };
}

export function placeOrder(sim: Simulation, input: OrderInput): OrderOutcome {
  const errors = validateOrderInput(sim, input);
  if (errors.length > 0) throw new InputError(errors);

  const symbol = input.symbol.trim().toUpperCase();
  const limit = input.type === "limit" ? toCents(input.limitPriceEuros ?? Number.NaN) : null;
  let draft = clone(sim);
  const order: Order = {
    id: `O${draft.nextIds.order}`,
    symbol,
    side: input.side,
    type: input.type,
    quantity: input.quantity,
    limitPriceCents: limit,
    createdAtStep: draft.step,
    status: "open",
    filledPriceCents: null,
    filledAtStep: null,
    feeCents: 0,
    reason: null,
    note: null,
  };
  draft = { ...draft, nextIds: { ...draft.nextIds, order: draft.nextIds.order + 1 } };

  const marketPrice = draft.pricesCents[symbol];
  if (!isMarketable(input.side, input.type, limit, marketPrice)) {
    order.note = "Limite non atteinte.";
    draft = { ...draft, orders: [...draft.orders, order] };
    return { simulation: draft, order };
  }

  const attempt = attemptFill(draft, order, marketPrice);
  if (!attempt.ok) {
    const rejected: Order = { ...order, status: "rejected", reason: attempt.reason, note: null };
    draft = { ...draft, orders: [...draft.orders, rejected] };
    return { simulation: draft, order: rejected };
  }
  draft = { ...attempt.sim, orders: [...attempt.sim.orders, attempt.order] };
  return { simulation: withEquityPoint(draft), order: attempt.order };
}

export function cancelOrder(sim: Simulation, orderId: string): Simulation {
  const order = sim.orders.find((item) => item.id === orderId);
  if (!order) throw new InputError([{ field: "orderId", message: "Ordre introuvable." }]);
  if (order.status !== "open") {
    throw new InputError([{ field: "orderId", message: "Seuls les ordres ouverts peuvent être annulés." }]);
  }
  return {
    ...sim,
    orders: sim.orders.map((item) =>
      item.id === orderId ? { ...item, status: "cancelled", reason: "Annulé.", note: null } : item,
    ),
  };
}

/**
 * Applique une séance de clôture. Les ordres limites déclenchés sont traités
 * du plus ancien au plus récent. Un ordre qui ne peut pas être payé reste ouvert.
 */
export function markCloses(sim: Simulation, closesCents: Record<string, number>): Simulation {
  const errors = validateCloses(closesCents);
  if (errors.length > 0) throw new InputError(errors);

  const previousCloseCents = { ...sim.pricesCents };
  const pricesCents = { ...closesCents };
  const historyCents: Record<string, number[]> = {};
  for (const symbol of symbols()) {
    historyCents[symbol] = [...sim.historyCents[symbol], pricesCents[symbol]];
  }

  let draft: Simulation = {
    ...clone(sim),
    step: sim.step + 1,
    pricesCents,
    previousCloseCents,
    historyCents,
  };

  for (const order of [...draft.orders]) {
    if (order.status !== "open" || order.limitPriceCents === null) continue;
    const price = draft.pricesCents[order.symbol];
    if (!limitTriggered(order, price)) {
      draft = replaceOrder(draft, { ...order, note: "Limite non atteinte." });
      continue;
    }
    const attempt = attemptFill(draft, order, price);
    if (!attempt.ok) {
      draft = replaceOrder(draft, { ...order, note: attempt.reason });
      continue;
    }
    draft = replaceOrder(attempt.sim, attempt.order);
  }

  return withEquityPoint(draft);
}

export function advanceDays(sim: Simulation, days: number): Simulation {
  const errors = validateAdvanceDays(days);
  if (errors.length > 0) throw new InputError(errors);

  let current = sim;
  for (let day = 0; day < days; day += 1) {
    const generated = nextCloses(current);
    current = markCloses({ ...current, rngState: generated.rngState }, generated.pricesCents);
  }
  return current;
}

function nextCloses(
  sim: Simulation,
  roomImpacts?: Record<string, number>,
): { rngState: number; pricesCents: Record<string, number> } {
  const rng = { state: sim.rngState };
  const dt = 1 / TRADING_DAYS_PER_YEAR;
  const pricesCents: Record<string, number> = {};
  for (const item of UNIVERSE) {
    const shock = nextNormal(rng);
    const previous = sim.pricesCents[item.symbol];
    if (roomImpacts && roomImpacts[item.symbol] !== undefined) {
      const impact = Math.max(-0.05, Math.min(0.05, roomImpacts[item.symbol] / 10_000));
      pricesCents[item.symbol] = clampPrice(Math.round(previous * (1 + impact)));
      continue;
    }
    const growth = Math.exp((item.drift - 0.5 * item.volatility ** 2) * dt + item.volatility * Math.sqrt(dt) * shock);
    pricesCents[item.symbol] = clampPrice(Math.round(previous * growth));
  }
  return { rngState: rng.state, pricesCents };
}

/** Variante de `advanceDays` pour le mode salle : les impacts agrégés des participants remplacent le hasard. */
export function advanceRoomDays(sim: Simulation, days: number, roomImpacts: Record<string, number>): Simulation {
  const errors = validateAdvanceDays(days);
  if (errors.length > 0) throw new InputError(errors);

  let current = sim;
  for (let day = 0; day < days; day += 1) {
    const generated = nextCloses(current, roomImpacts);
    current = markCloses({ ...current, rngState: generated.rngState }, generated.pricesCents);
  }
  return current;
}

function attemptFill(
  sim: Simulation,
  order: Order,
  marketPrice: number,
): { ok: true; sim: Simulation; order: Order } | { ok: false; reason: string } {
  const fill = executionPrice(order.side, order.type, order.limitPriceCents, marketPrice);
  const { notionalCents, feeCents } = tradeCost(fill, order.quantity, sim.feeBps);

  if (order.side === "buy") {
    const cashOut = notionalCents + feeCents;
    if (sim.mode !== "free" && sim.cashCents < cashOut) {
      return { ok: false, reason: "Cash insuffisant pour cette exécution, frais compris." };
    }
    const positions = sim.positions.map((position) => ({ ...position }));
    const existing = positions.find((position) => position.symbol === order.symbol);
    if (existing) {
      existing.quantity += order.quantity;
      existing.costBasisCents += cashOut;
    } else {
      positions.push({ symbol: order.symbol, quantity: order.quantity, costBasisCents: cashOut });
    }
    const trade = makeTrade(sim, order, fill, feeCents, -cashOut, 0);
    return {
      ok: true,
      sim: {
        ...sim,
        cashCents: sim.mode === "free" ? sim.cashCents : sim.cashCents - cashOut,
        positions,
        trades: [...sim.trades, trade],
        nextIds: { ...sim.nextIds, trade: sim.nextIds.trade + 1 },
      },
      order: filled(order, fill, feeCents, sim.step),
    };
  }

  const positions = sim.positions.map((position) => ({ ...position }));
  const existing = positions.find((position) => position.symbol === order.symbol);
  if (!existing || existing.quantity < order.quantity) {
    return { ok: false, reason: "Position insuffisante. La vente à découvert n'est pas disponible." };
  }
  const costRemoved =
    existing.quantity === order.quantity
      ? existing.costBasisCents
      : Math.round((existing.costBasisCents * order.quantity) / existing.quantity);
  existing.quantity -= order.quantity;
  existing.costBasisCents -= costRemoved;
  const cashIn = notionalCents - feeCents;
  const trade = makeTrade(sim, order, fill, feeCents, cashIn, cashIn - costRemoved);
  return {
    ok: true,
    sim: {
      ...sim,
      cashCents: sim.cashCents + cashIn,
      positions: existing.quantity === 0 ? positions.filter((position) => position.symbol !== order.symbol) : positions,
      trades: [...sim.trades, trade],
      realizedPnlCents: sim.realizedPnlCents + cashIn - costRemoved,
      nextIds: { ...sim.nextIds, trade: sim.nextIds.trade + 1 },
    },
    order: filled(order, fill, feeCents, sim.step),
  };
}

function filled(order: Order, priceCents: number, feeCents: number, step: number): Order {
  return {
    ...order,
    status: "filled",
    filledPriceCents: priceCents,
    filledAtStep: step,
    feeCents,
    reason: null,
    note: null,
  };
}

function makeTrade(
  sim: Simulation,
  order: Order,
  priceCents: number,
  feeCents: number,
  cashDeltaCents: number,
  realizedPnlCents: number,
): Trade {
  return {
    id: `T${sim.nextIds.trade}`,
    orderId: order.id,
    symbol: order.symbol,
    side: order.side,
    quantity: order.quantity,
    priceCents,
    feeCents,
    cashDeltaCents,
    realizedPnlCents,
    step: sim.step,
  };
}

function isMarketable(side: Order["side"], type: Order["type"], limit: number | null, marketPrice: number): boolean {
  if (type === "market") return true;
  if (limit === null) return false;
  return side === "buy" ? limit >= marketPrice : limit <= marketPrice;
}

function limitTriggered(order: Order, price: number): boolean {
  if (order.limitPriceCents === null) return false;
  return order.side === "buy" ? price <= order.limitPriceCents : price >= order.limitPriceCents;
}

function executionPrice(side: Order["side"], type: Order["type"], limit: number | null, marketPrice: number): number {
  if (type === "market" || limit === null) return marketPrice;
  return side === "buy" ? Math.min(marketPrice, limit) : Math.max(marketPrice, limit);
}

function withEquityPoint(sim: Simulation): Simulation {
  const point = {
    step: sim.step,
    equityCents: equityCents(sim),
    benchmarkBps: benchmarkBps(sim.pricesCents, sim.initialPricesCents),
  };
  const curve = sim.equityCurve.slice();
  const last = curve.at(-1);
  if (last && last.step === sim.step) curve[curve.length - 1] = point;
  else curve.push(point);
  return { ...sim, equityCurve: curve };
}

function replaceOrder(sim: Simulation, order: Order): Simulation {
  return { ...sim, orders: sim.orders.map((item) => (item.id === order.id ? order : item)) };
}

function clampPrice(priceCents: number): number {
  if (!Number.isFinite(priceCents)) return MIN_PRICE_CENTS;
  return Math.min(MAX_PRICE_CENTS, Math.max(MIN_PRICE_CENTS, priceCents));
}

function clone(sim: Simulation): Simulation {
  return structuredClone(sim);
}

export function instrumentName(symbol: string): string {
  return instrument(symbol)?.name ?? symbol;
}
