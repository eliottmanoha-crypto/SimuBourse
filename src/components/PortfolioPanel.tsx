import { performance, UNIVERSE, type Simulation } from "../engine";
import { formatEuros, formatPct, formatQuantity, tone } from "../format";

export function PortfolioPanel({ sim }: { sim: Simulation }) {
  const stats = performance(sim);
  return (
    <section className="card">
      <h2>Portefeuille</h2>
      <div className="stats">
        <div className="stat"><span>Cash</span><strong>{formatEuros(stats.cashCents)}</strong></div>
        <div className="stat"><span>Titres</span><strong>{formatEuros(stats.marketValueCents)}</strong></div>
        <div className="stat"><span>Valeur totale</span><strong>{formatEuros(stats.equityCents)}</strong></div>
      </div>
      {stats.positions.length === 0 ? (
        <p className="help">Aucune ligne. Le capital reste en cash.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Valeur</th>
              <th className="num">Qté</th>
              <th className="num">Coût moyen</th>
              <th className="num">P&L latent</th>
              <th className="num">Poids</th>
            </tr>
          </thead>
          <tbody>
            {stats.positions.map((position) => {
              const name = UNIVERSE.find((item) => item.symbol === position.symbol)?.name ?? position.symbol;
              return (
                <tr key={position.symbol}>
                  <td>
                    <span className="symbol">{position.symbol}</span>
                    <span className="name">{name}</span>
                  </td>
                  <td className="num">{formatQuantity(position.quantity)}</td>
                  <td className="num">{formatEuros(position.averageCostCents)}</td>
                  <td className={`num ${tone(position.unrealizedPnlCents)}`}>{formatEuros(position.unrealizedPnlCents, true)}</td>
                  <td className="num">{formatPct(position.weight)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
