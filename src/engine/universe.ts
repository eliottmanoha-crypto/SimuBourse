import type { Instrument } from "./types";

/** 252 séances par an, convention des marchés actions. */
export const TRADING_DAYS_PER_YEAR = 252;

export const MIN_PRICE_CENTS = 1;
export const MAX_PRICE_CENTS = 10_000_000;

/**
 * Émetteurs fictifs. Les prix de départ sont des repères pédagogiques,
 * pas des cours réels.
 */
export const UNIVERSE: readonly Instrument[] = [
  { symbol: "AER", name: "Aérolys", sector: "Industrie", priceCents: 14_250, drift: 0.08, volatility: 0.28 },
  { symbol: "MLX", name: "Maison Luxe", sector: "Consommation", priceCents: 78_000, drift: 0.07, volatility: 0.22 },
  { symbol: "BEL", name: "Belle & Cie", sector: "Consommation", priceCents: 41_000, drift: 0.06, volatility: 0.18 },
  { symbol: "PHA", name: "Pharma Nova", sector: "Santé", priceCents: 9_640, drift: 0.05, volatility: 0.16 },
  { symbol: "NRG", name: "Nord Énergie", sector: "Énergie", priceCents: 6_215, drift: 0.04, volatility: 0.24 },
  { symbol: "BFC", name: "Banque Francilienne", sector: "Finance", priceCents: 5_890, drift: 0.06, volatility: 0.26 },
  { symbol: "TLC", name: "Télia Com", sector: "Télécoms", priceCents: 1_135, drift: 0.03, volatility: 0.15 },
  { symbol: "SFT", name: "Softhex", sector: "Technologie", priceCents: 18_800, drift: 0.1, volatility: 0.32 },
];

const bySymbol = new Map(UNIVERSE.map((instrument) => [instrument.symbol, instrument]));

export function instrument(symbol: string): Instrument | undefined {
  return bySymbol.get(symbol);
}

export function symbols(): string[] {
  return UNIVERSE.map((instrument) => instrument.symbol);
}
