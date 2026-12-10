import { toCents } from "./money";
import type { FieldError, OrderInput, SessionInput, Simulation } from "./types";
import { instrument, symbols, UNIVERSE, MAX_PRICE_CENTS, MIN_PRICE_CENTS } from "./universe";

export const CASH_MIN_CENTS = 100_000;
export const CASH_MAX_CENTS = 10_000_000_000;
export const SEED_MIN = 1;
export const SEED_MAX = 1_000_000_000;
export const FEE_BPS_MAX = 100;
export const QUANTITY_MAX = 100_000;
export const ADVANCE_DAYS_MAX = 252;

export function validateSessionInput(input: SessionInput): FieldError[] {
  const errors: FieldError[] = [];
  const cash = toCents(input.startingCashEuros);
  if (cash === null) {
    errors.push({ field: "startingCashEuros", message: "Le capital initial doit être un montant en euros, au centime près." });
  } else if (cash < CASH_MIN_CENTS || cash > CASH_MAX_CENTS) {
    errors.push({ field: "startingCashEuros", message: "Le capital initial doit être compris entre 1 000 € et 100 000 000 €." });
  }
  if (!Number.isInteger(input.seed) || input.seed < SEED_MIN || input.seed > SEED_MAX) {
    errors.push({ field: "seed", message: "La graine doit être un entier entre 1 et 1 000 000 000." });
  }
  if (!Number.isInteger(input.feeBps) || input.feeBps < 0 || input.feeBps > FEE_BPS_MAX) {
    errors.push({ field: "feeBps", message: "Les frais doivent être un entier entre 0 et 100 points de base." });
  }
  return errors;
}

export function validateOrderInput(sim: Simulation, input: OrderInput): FieldError[] {
  const errors: FieldError[] = [];
  const symbol = input.symbol?.trim().toUpperCase();
  if (!instrument(symbol)) {
    errors.push({ field: "symbol", message: "Choisissez une valeur de l'univers simulé." });
  }
  if (input.side !== "buy" && input.side !== "sell") {
    errors.push({ field: "side", message: "Le sens doit être achat ou vente." });
  }
  if (input.type !== "market" && input.type !== "limit") {
    errors.push({ field: "type", message: "Le type doit être marché ou limite." });
  }
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > QUANTITY_MAX) {
    errors.push({ field: "quantity", message: "La quantité doit être un nombre entier de titres entre 1 et 100 000." });
  }
  if (input.type === "limit") {
    const limit = toCents(input.limitPriceEuros ?? Number.NaN);
    if (limit === null || limit < MIN_PRICE_CENTS || limit > MAX_PRICE_CENTS) {
      errors.push({ field: "limitPriceEuros", message: "Le cours limite doit être un prix en euros, entre 0,01 € et 100 000 €." });
    }
  }
  if (sim.version !== 1) {
    errors.push({ field: "session", message: "Cette séance n'est pas compatible avec cette version." });
  }
  return errors;
}

export function validateCloses(closesCents: Record<string, number>): FieldError[] {
  const errors: FieldError[] = [];
  const expected = new Set(symbols());
  for (const symbol of Object.keys(closesCents)) {
    if (!expected.has(symbol)) {
      errors.push({ field: symbol, message: `Symbole inconnu : ${symbol}.` });
    }
  }
  for (const instrument of UNIVERSE) {
    const price = closesCents[instrument.symbol];
    if (!Number.isInteger(price) || price < MIN_PRICE_CENTS || price > MAX_PRICE_CENTS) {
      errors.push({
        field: instrument.symbol,
        message: `Le cours de ${instrument.symbol} doit être un nombre entier de centimes entre 0,01 € et 100 000 €.`,
      });
    }
  }
  return errors;
}

export function validateAdvanceDays(days: number): FieldError[] {
  if (!Number.isInteger(days) || days < 1 || days > ADVANCE_DAYS_MAX) {
    return [{ field: "days", message: "Le nombre de séances doit être un entier entre 1 et 252." }];
  }
  return [];
}
