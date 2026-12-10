import { describe, expect, it } from "vitest";
import type { Mode, SessionInput } from "../src/engine";
import {
  InputError,
  advanceDays,
  cancelOrder,
  createSession,
  markCloses,
  maxDrawdown,
  parseStoredSession,
  performance,
  placeOrder,
  previewOrder,
  validateSessionInput,
} from "../src/engine";

const session: SessionInput = { startingCashEuros: 100_000, seed: 7, feeBps: 0, mode: "standard" };
const withFees: SessionInput = { startingCashEuros: 100_000, seed: 7, feeBps: 10, mode: "standard" };

function closesLike(sim: ReturnType<typeof createSession>, overrides: Record<string, number> = {}) {
  return { ...sim.pricesCents, ...overrides };
}

describe("séance", () => {
  it("refuse un capital, une graine ou des frais hors limites", () => {
    expect(validateSessionInput({ startingCashEuros: 999, seed: 1, feeBps: 0, mode: "standard" }).map((error) => error.field)).toContain(
      "startingCashEuros",
    );
    expect(validateSessionInput({ startingCashEuros: 1000.555, seed: 1, feeBps: 0, mode: "standard" })).toHaveLength(1);
    expect(validateSessionInput({ startingCashEuros: 1000, seed: 0, feeBps: 0, mode: "standard" })[0]?.field).toBe("seed");
    expect(validateSessionInput({ startingCashEuros: 1000, seed: 1, feeBps: 10.5, mode: "standard" })[0]?.field).toBe("feeBps");
    expect(validateSessionInput({ startingCashEuros: 100_000, seed: 2026, feeBps: 10, mode: "standard" })).toEqual([]);
  });

  it("part d'un portefeuille cash et d'un indice base 100", () => {
    const sim = createSession(session);
    const stats = performance(sim);
    expect(stats.equityCents).toBe(10_000_000);
    expect(stats.totalReturn).toBe(0);
    expect(stats.benchmarkReturn).toBe(0);
    expect(sim.equityCurve).toHaveLength(1);
    expect(sim.pricesCents.AER).toBe(14_250);
  });

  it("donne le même point de départ quelle que soit la graine, puis des chemins reproductibles", () => {
    const left = createSession({ ...session, seed: 1 });
    const right = createSession({ ...session, seed: 99 });
    expect(left.pricesCents).toEqual(right.pricesCents);

    const once = advanceDays(left, 1);
    const again = advanceDays(createSession({ ...session, seed: 1 }), 1);
    expect(once.pricesCents).toEqual(again.pricesCents);
    expect(once.pricesCents).not.toEqual(advanceDays(right, 1).pricesCents);
    expect(once.equityCurve).toHaveLength(2);
    expect(once.historyCents.AER).toHaveLength(2);
  });
});

describe("ordres et comptabilité", () => {
  it("exécute un achat au marché et met à jour le cash, le coût et la valeur", () => {
    const sim = createSession(session);
    const outcome = placeOrder(sim, { symbol: "aer", side: "buy", type: "market", quantity: 10 });
    expect(outcome.order.status).toBe("filled");
    expect(outcome.order.filledPriceCents).toBe(14_250);
    expect(outcome.simulation.cashCents).toBe(10_000_000 - 142_500);
    expect(outcome.simulation.positions).toEqual([{ symbol: "AER", quantity: 10, costBasisCents: 142_500 }]);
    expect(performance(outcome.simulation).equityCents).toBe(10_000_000);
  });

  it("intègre les frais au coût d'achat et au P&L réalisé d'un aller-retour", () => {
    let sim = createSession(withFees);
    sim = placeOrder(sim, { symbol: "AER", side: "buy", type: "market", quantity: 10 }).simulation;
    expect(sim.cashCents).toBe(10_000_000 - 142_643);
    expect(sim.positions[0]?.costBasisCents).toBe(142_643);
    expect(performance(sim).equityCents).toBe(10_000_000 - 143);

    sim = placeOrder(sim, { symbol: "AER", side: "sell", type: "market", quantity: 10 }).simulation;
    expect(sim.positions).toEqual([]);
    expect(sim.realizedPnlCents).toBe(-286);
    expect(sim.cashCents).toBe(10_000_000 - 286);
    expect(performance(sim).feesPaidCents).toBe(286);
  });

  it("conserve le coût résiduel lors d'une vente partielle", () => {
    let sim = createSession(withFees);
    sim = placeOrder(sim, { symbol: "AER", side: "buy", type: "market", quantity: 10 }).simulation;
    sim = placeOrder(sim, { symbol: "AER", side: "sell", type: "market", quantity: 4 }).simulation;
    expect(sim.positions).toEqual([{ symbol: "AER", quantity: 6, costBasisCents: 85_586 }]);
  });

  it("rejette un achat sans cash et une vente sans position, sans modifier le portefeuille", () => {
    const sim = createSession(session);
    const buy = placeOrder(sim, { symbol: "MLX", side: "buy", type: "market", quantity: 1_000 });
    expect(buy.order.status).toBe("rejected");
    expect(buy.order.reason).toMatch(/Cash insuffisant/);
    expect(buy.simulation.cashCents).toBe(sim.cashCents);
    expect(buy.simulation.positions).toEqual([]);

    const sell = placeOrder(sim, { symbol: "AER", side: "sell", type: "market", quantity: 1 });
    expect(sell.order.status).toBe("rejected");
    expect(sell.order.reason).toMatch(/découvert/);
    expect(sell.simulation.trades).toEqual([]);
  });

  it("refuse une quantité ou un symbole invalide avant d'enregistrer un ordre", () => {
    const sim = createSession(session);
    expect(() => placeOrder(sim, { symbol: "AER", side: "buy", type: "market", quantity: 0 })).toThrow(InputError);
    expect(() => placeOrder(sim, { symbol: "ZZZ", side: "buy", type: "market", quantity: 1 })).toThrow(InputError);
    expect(sim.orders).toEqual([]);
  });

  it("laisse reposer un ordre limite non marchéable, puis l'exécute au meilleur prix", () => {
    let sim = createSession(session);
    const resting = placeOrder(sim, { symbol: "AER", side: "buy", type: "limit", quantity: 5, limitPriceEuros: 140 });
    expect(resting.order.status).toBe("open");
    expect(previewOrder(sim, { symbol: "AER", side: "buy", type: "limit", quantity: 5, limitPriceEuros: 140 }).marketable).toBe(
      false,
    );

    sim = markCloses(resting.simulation, closesLike(sim, { AER: 13_900 }));
    const filled = sim.orders[0];
    expect(filled?.status).toBe("filled");
    expect(filled?.filledPriceCents).toBe(13_900);
    expect(filled?.filledAtStep).toBe(1);
    expect(sim.positions[0]?.costBasisCents).toBe(13_900 * 5);
  });

  it("exécute immédiatement un ordre limite déjà marchéable, au cours actuel", () => {
    const sim = createSession(session);
    const outcome = placeOrder(sim, { symbol: "AER", side: "sell", type: "limit", quantity: 1, limitPriceEuros: 100 });
    expect(outcome.order.status).toBe("rejected");

    let holding = placeOrder(sim, { symbol: "AER", side: "buy", type: "market", quantity: 2 }).simulation;
    holding = placeOrder(holding, { symbol: "AER", side: "sell", type: "limit", quantity: 2, limitPriceEuros: 100 }).simulation;
    expect(holding.orders.at(-1)?.status).toBe("filled");
    expect(holding.orders.at(-1)?.filledPriceCents).toBe(14_250);
    expect(holding.positions).toEqual([]);
  });

  it("garde un ordre limite ouvert si le cash manque le jour où la limite est touchée", () => {
    let sim = createSession({ startingCashEuros: 1_000, seed: 3, feeBps: 0, mode: "standard" as Mode });
    sim = placeOrder(sim, { symbol: "TLC", side: "buy", type: "limit", quantity: 200, limitPriceEuros: 10 }).simulation;
    sim = markCloses(sim, closesLike(sim, { TLC: 1_000 }));
    expect(sim.orders[0]?.status).toBe("open");
    expect(sim.orders[0]?.note).toMatch(/Cash insuffisant/);
    expect(sim.positions).toEqual([]);
  });

  it("annule un ordre ouvert et refuse d'annuler un ordre déjà exécuté", () => {
    let sim = createSession(session);
    sim = placeOrder(sim, { symbol: "AER", side: "buy", type: "limit", quantity: 1, limitPriceEuros: 100 }).simulation;
    sim = cancelOrder(sim, "O1");
    expect(sim.orders[0]?.status).toBe("cancelled");
    expect(() => cancelOrder(sim, "O1")).toThrow(InputError);
    expect(() => cancelOrder(sim, "O9")).toThrow(InputError);
  });
});

describe("clôtures et performance", () => {
  it("accepte des clôtures imposées sans consommer le générateur aléatoire", () => {
    const sim = createSession(session);
    const unchanged = markCloses(sim, closesLike(sim));
    expect(unchanged.rngState).toBe(sim.rngState);
    expect(unchanged.step).toBe(1);
    expect(advanceDays(unchanged, 1).pricesCents).toEqual(advanceDays(sim, 1).pricesCents);

    const moved = markCloses(sim, closesLike(sim, { SFT: 20_000 }));
    expect(moved.previousCloseCents.SFT).toBe(18_800);
    expect(moved.pricesCents.SFT).toBe(20_000);
  });

  it("refuse une clôture incomplète et un horizon de séance invalide", () => {
    const sim = createSession(session);
    expect(() => markCloses(sim, { AER: 14_000 })).toThrow(InputError);
    expect(() => advanceDays(sim, 0)).toThrow(InputError);
    expect(() => advanceDays(sim, 253)).toThrow(InputError);
  });

  it("calcule le drawdown maximum du pic au creux", () => {
    expect(
      maxDrawdown([
        { step: 0, equityCents: 100, benchmarkBps: 10_000 },
        { step: 1, equityCents: 150, benchmarkBps: 10_000 },
        { step: 2, equityCents: 120, benchmarkBps: 10_000 },
        { step: 3, equityCents: 90, benchmarkBps: 10_000 },
      ]),
    ).toBeCloseTo(90 / 150 - 1);
  });

  it("retrouve une séance sauvegardée et ignore un JSON inutilisable", () => {
    const sim = createSession(session);
    expect(parseStoredSession(JSON.stringify(sim))?.seed).toBe(7);
    expect(parseStoredSession("{")).toBeNull();
    expect(parseStoredSession(JSON.stringify({ version: 1 }))).toBeNull();
  });
});
