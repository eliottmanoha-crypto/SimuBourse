import { performance, type Simulation } from "../engine";
import { formatEuros, formatPct, tone } from "../format";

export function PerformancePanel({ sim }: { sim: Simulation }) {
  const stats = performance(sim);
  const equity = sim.equityCurve.map((point) => (point.equityCents / sim.startingCashCents) * 100);
  const benchmark = sim.equityCurve.map((point) => point.benchmarkBps / 100);
  return (
    <section className="card">
      <h2>Performance</h2>
      <div className="stats">
        <div className="stat"><span>Rendement</span><strong className={tone(stats.totalReturn)}>{formatPct(stats.totalReturn)}</strong></div>
        <div className="stat"><span>Indice équipondéré</span><strong className={tone(stats.benchmarkReturn)}>{formatPct(stats.benchmarkReturn)}</strong></div>
        <div className="stat"><span>Excès</span><strong className={tone(stats.excessReturn)}>{formatPct(stats.excessReturn)}</strong></div>
        <div className="stat"><span>P&L réalisé</span><strong className={tone(stats.realizedPnlCents)}>{formatEuros(stats.realizedPnlCents, true)}</strong></div>
        <div className="stat"><span>P&L latent</span><strong className={tone(stats.unrealizedPnlCents)}>{formatEuros(stats.unrealizedPnlCents, true)}</strong></div>
        <div className="stat"><span>Drawdown max</span><strong className={tone(stats.maxDrawdown)}>{formatPct(stats.maxDrawdown)}</strong></div>
      </div>
      <PerformanceChart equity={equity} benchmark={benchmark} />
      <div className="legend">
        <span><i className="swatch book" /> Portefeuille</span>
        <span><i className="swatch index" /> Indice équipondéré</span>
      </div>
      <p className="help">Base 100 à l'ouverture. L'indice est la moyenne équipondérée des variations de l'univers. Frais cumulés : {formatEuros(stats.feesPaidCents)}.</p>
    </section>
  );
}

function PerformanceChart({ equity, benchmark }: { equity: number[]; benchmark: number[] }) {
  const width = 640;
  const height = 220;
  const pad = { left: 42, right: 12, top: 14, bottom: 28 };
  const values = [...equity, ...benchmark];
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const x = (index: number) => pad.left + (equity.length === 1 ? innerW / 2 : (index / (equity.length - 1)) * innerW);
  const y = (value: number) => pad.top + ((max - value) / span) * innerH;
  const path = (series: number[]) => series.map((value, index) => `${index === 0 ? "M" : "L"} ${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join(" ");

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Portefeuille base 100 à ${equity.at(-1)?.toFixed(2)}, indice à ${benchmark.at(-1)?.toFixed(2)}.`}>
      <line x1={pad.left} y1={pad.top} x2={pad.left} y2={height - pad.bottom} className="axis-line" />
      <line x1={pad.left} y1={height - pad.bottom} x2={width - pad.right} y2={height - pad.bottom} className="axis-line" />
      <text x={4} y={y(max) + 4} fontSize="11" className="axis-text">{max.toFixed(1)}</text>
      <text x={4} y={y(min) + 4} fontSize="11" className="axis-text">{min.toFixed(1)}</text>
      <path d={path(benchmark)} fill="none" stroke="var(--gold)" strokeWidth="2" />
      <path d={path(equity)} fill="none" stroke="var(--accent)" strokeWidth="2.5" />
      <text x={pad.left} y={height - 8} fontSize="11" className="axis-text">J0</text>
      <text x={width - pad.right} y={height - 8} fontSize="11" className="axis-text" textAnchor="end">J{equity.length - 1}</text>
    </svg>
  );
}
