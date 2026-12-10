export const SESSION_VERSION = 1 as const;

export type Side = "buy" | "sell";
export type OrderType = "market" | "limit";
export type OrderStatus = "filled" | "open" | "rejected" | "cancelled";

export interface Instrument {
  symbol: string;
  name: string;
  sector: string;
  /** Prix initial en centimes. */
  priceCents: number;
  /** Dérive annuelle attendue, par exemple 0,06 pour 6 %. */
  drift: number;
  /** Volatilité annuelle, par exemple 0,22 pour 22 %. */
  volatility: number;
}

export interface SessionInput {
  startingCashEuros: number;
  seed: number;
  feeBps: number;
}

export interface OrderInput {
  symbol: string;
  side: Side;
  type: OrderType;
  quantity: number;
  /** Prix limite en euros. Ignoré pour un ordre au marché. */
  limitPriceEuros?: number;
}

export interface Order {
  id: string;
  symbol: string;
  side: Side;
  type: OrderType;
  quantity: number;
  limitPriceCents: number | null;
  createdAtStep: number;
  status: OrderStatus;
  filledPriceCents: number | null;
  filledAtStep: number | null;
  feeCents: number;
  reason: string | null;
  /** Message d'attente pour un ordre ouvert non exécuté. */
  note: string | null;
}

export interface Position {
  symbol: string;
  quantity: number;
  /** Coût d'acquisition restant, frais d'achat inclus, en centimes. */
  costBasisCents: number;
}

export interface Trade {
  id: string;
  orderId: string;
  symbol: string;
  side: Side;
  quantity: number;
  priceCents: number;
  feeCents: number;
  cashDeltaCents: number;
  realizedPnlCents: number;
  step: number;
}

export interface CurvePoint {
  step: number;
  equityCents: number;
  /** Niveau de l'indice équipondéré : 10 000 = 100,00. */
  benchmarkBps: number;
}

export interface Simulation {
  version: typeof SESSION_VERSION;
  seed: number;
  feeBps: number;
  startingCashCents: number;
  cashCents: number;
  step: number;
  rngState: number;
  pricesCents: Record<string, number>;
  initialPricesCents: Record<string, number>;
  previousCloseCents: Record<string, number>;
  historyCents: Record<string, number[]>;
  positions: Position[];
  orders: Order[];
  trades: Trade[];
  equityCurve: CurvePoint[];
  realizedPnlCents: number;
  nextIds: { order: number; trade: number };
}

export interface FieldError {
  field: string;
  message: string;
}

export interface PositionMetrics {
  symbol: string;
  quantity: number;
  priceCents: number;
  marketValueCents: number;
  averageCostCents: number;
  unrealizedPnlCents: number;
  weight: number;
}

export interface PerformanceMetrics {
  equityCents: number;
  cashCents: number;
  marketValueCents: number;
  totalReturn: number;
  benchmarkReturn: number;
  excessReturn: number;
  realizedPnlCents: number;
  unrealizedPnlCents: number;
  maxDrawdown: number;
  feesPaidCents: number;
  positions: PositionMetrics[];
}

export interface OrderPreview {
  errors: FieldError[];
  marketable: boolean;
  fillPriceCents: number | null;
  notionalCents: number;
  feeCents: number;
  cashDeltaCents: number;
}

export interface OrderOutcome {
  simulation: Simulation;
  order: Order;
}
