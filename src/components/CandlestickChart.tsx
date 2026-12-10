import { useMemo, useState } from "react";
import { UNIVERSE, type Simulation } from "../engine";
import { formatEuros } from "../format";

interface Candle {
  step: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

const MAX_CANDLES = 90;

/**
 * Les mèches (plus haut / plus bas) sont reconstituées de façon déterministe à
 * partir de la graine et de la volatilité de l'émetteur : la même séance
 * reproduit toujours les mêmes chandeliers.
 */
function wickFactors(seed: number, step: number, symbol: string): [number, number] {
  let h = (Math.imul(step + 1, 2654435761) ^ seed) >>> 0;
  for (let i = 0; i < symbol.length; i += 1) {
    h = Math.imul(h ^ symbol.charCodeAt(i), 2246822519) >>> 0;
  }
  const a = (Math.imul(h, 2654435761) >>> 0) % 1000 / 1000;
  const b = (Math.imul(h ^ 0x9e3779b9, 40503) >>> 0) % 1000 / 1000;
  return [a, b];
}

function buildCandles(sim: Simulation, symbol: string, dailyVol: number): Candle[] {
  const history = sim.historyCents[symbol] ?? [];
  const candles: Candle[] = [];
  for (let i = 1; i < history.length; i += 1) {
    const open = history[i - 1];
    const close = history[i];
    const [a, b] = wickFactors(sim.seed, i, symbol);
    const reach = close * dailyVol;
    const high = Math.max(open, close) + Math.round(reach * (0.3 + a));
    const low = Math.max(1, Math.min(open, close) - Math.round(reach * (0.3 + b)));
    candles.push({ step: i, open, high, low, close });
  }
  return candles.slice(-MAX_CANDLES);
}

export function CandlestickChart({ sim, selected, onSelect }: {
  sim: Simulation;
  selected: string;
  onSelect: (symbol: string) => void;
}) {
  const [hover, setHover] = useState<Candle | null>(null);
  const candles = useMemo(() => {
    const item = UNIVERSE.find((entry) => entry.symbol === selected);
    return buildCandles(sim, selected, (item?.volatility ?? 0.2) / Math.sqrt(252));
  }, [sim, selected]);

  const width = 720;
  const height = 300;
  const pad = { left: 58, right: 14, top: 14, bottom: 30 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  let max = highs.length > 0 ? Math.max(...highs) : 1;
  let min = lows.length > 0 ? Math.min(...lows) : 0;
  const margin = (max - min) * 0.08 || max * 0.05 || 1;
  max += margin;
  min = Math.max(0, min - margin);
  const span = max - min;

  const slot = candles.length > 0 ? innerW / candles.length : innerW;
  const bodyWidth = Math.max(2, Math.min(18, slot * 0.62));
  const x = (i: number) => pad.left + slot * i + slot / 2;
  const y = (value: number) => pad.top + ((max - value) / span) * innerH;

  const gridLines = 4;
  const last = candles.at(-1);
  const lastUp = last ? last.close >= last.open : true;

  const tickStep = Math.max(1, Math.ceil(candles.length / 8));

  return (
    <section className="card">
      <div className="card-head">
        <h2>Chandeliers japonais</h2>
        <select
          className="symbol-select"
          value={selected}
          onChange={(event) => onSelect(event.target.value)}
          aria-label="Valeur affichée"
        >
          {UNIVERSE.map((item) => (
            <option key={item.symbol} value={item.symbol}>{item.symbol} — {item.name}</option>
          ))}
        </select>
      </div>
      {candles.length === 0 ? (
        <p className="help">Avancez d'au moins une séance pour voir apparaître les chandeliers.</p>
      ) : (
        <>
          <div className="ohlc-strip">
            {hover ? (
              <span>
                J{hover.step} · O {formatEuros(hover.open)} · H {formatEuros(hover.high)} · B {formatEuros(hover.low)} · C {formatEuros(hover.close)}
              </span>
            ) : last ? (
              <span>
                Dernière clôture J{last.step} : <strong className={lastUp ? "up" : "down"}>{formatEuros(last.close)}</strong> · survolez un chandelier pour le détail O·H·B·C
              </span>
            ) : null}
          </div>
          <svg
            className="chart"
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`Chandeliers de ${selected} sur ${candles.length} séances.`}
          >
            {Array.from({ length: gridLines + 1 }, (_, i) => {
              const value = min + (span * i) / gridLines;
              const gy = y(value);
              return (
                <g key={i}>
                  <line x1={pad.left} y1={gy} x2={width - pad.right} y2={gy} className="grid-line" />
                  <text x={pad.left - 8} y={gy + 4} fontSize="11" textAnchor="end" className="axis-text">
                    {(value / 100).toFixed(2)}
                  </text>
                </g>
              );
            })}
            {candles.map((candle, i) => {
              const up = candle.close >= candle.open;
              const top = y(Math.max(candle.open, candle.close));
              const bottom = y(Math.min(candle.open, candle.close));
              return (
                <g
                  key={candle.step}
                  className={`candle ${up ? "up" : "down"}`}
                  onMouseEnter={() => setHover(candle)}
                  onMouseLeave={() => setHover(null)}
                >
                  <title>
                    {`J${candle.step} — O ${(candle.open / 100).toFixed(2)} · H ${(candle.high / 100).toFixed(2)} · B ${(candle.low / 100).toFixed(2)} · C ${(candle.close / 100).toFixed(2)}`}
                  </title>
                  <rect x={x(i) - slot / 2} y={pad.top} width={slot} height={innerH} className="candle-hit" />
                  <line x1={x(i)} y1={y(candle.high)} x2={x(i)} y2={y(candle.low)} className="wick" />
                  <rect
                    x={x(i) - bodyWidth / 2}
                    y={top}
                    width={bodyWidth}
                    height={Math.max(1.5, bottom - top)}
                    className="body"
                  />
                </g>
              );
            })}
            {last ? (
              <g>
                <line
                  x1={pad.left}
                  y1={y(last.close)}
                  x2={width - pad.right}
                  y2={y(last.close)}
                  className="last-price"
                  style={{ stroke: lastUp ? "var(--up)" : "var(--down)" }}
                />
                <text
                  x={width - pad.right}
                  y={y(last.close) - 5}
                  fontSize="11"
                  textAnchor="end"
                  className={lastUp ? "up" : "down"}
                >
                  {(last.close / 100).toFixed(2)}
                </text>
              </g>
            ) : null}
            {candles.map((candle, i) =>
              i % tickStep === 0 ? (
                <text key={candle.step} x={x(i)} y={height - 10} fontSize="11" textAnchor="middle" className="axis-text">
                  J{candle.step}
                </text>
              ) : null,
            )}
          </svg>
          <p className="help">
            Corps vert : clôture au-dessus de l'ouverture. Corps rouge : clôture en dessous. Les mèches sont reconstituées
            à partir de la volatilité de l'émetteur et de la graine de la séance.
          </p>
        </>
      )}
    </section>
  );
}
