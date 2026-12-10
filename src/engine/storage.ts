import type { Simulation } from "./types";
import { SESSION_VERSION } from "./types";
import { symbols } from "./universe";

export const STORAGE_KEY = "simubourse.session.v1";

export function parseStoredSession(raw: string): Simulation | null {
  try {
    const value = JSON.parse(raw) as Simulation;
    if (!isSimulation(value)) return null;
    return value;
  } catch {
    return null;
  }
}

function isSimulation(value: Simulation): boolean {
  if (!value || value.version !== SESSION_VERSION) return false;
  if (!Number.isInteger(value.cashCents) || !Number.isInteger(value.step) || !Number.isInteger(value.feeBps)) return false;
  if (!Array.isArray(value.orders) || !Array.isArray(value.positions) || !Array.isArray(value.equityCurve)) return false;
  return symbols().every((symbol) => Number.isInteger(value.pricesCents?.[symbol]));
}
