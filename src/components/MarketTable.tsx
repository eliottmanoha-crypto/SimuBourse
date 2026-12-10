import { UNIVERSE, type Simulation } from "../engine";
import { formatEuros, formatPct, tone } from "../format";

export function MarketTable({ sim, onPick }: { sim: Simulation; onPick?: (symbol: string) => void }) {
  return (
    <section className="card">
      <h2>Marché simulé</h2>
      <table>
        <caption className="help">Cours de clôture de la séance {sim.step}. Variation depuis la clôture précédente.</caption>
        <thead>
          <tr>
            <th>Valeur</th>
            <th>Secteur</th>
            <th className="num">Cours</th>
            <th className="num">Variation</th>
          </tr>
        </thead>
        <tbody>
          {UNIVERSE.map((item) => {
            const price = sim.pricesCents[item.symbol];
            const previous = sim.previousCloseCents[item.symbol];
            const change = previous === 0 ? 0 : price / previous - 1;
            return (
              <tr key={item.symbol} onClick={onPick ? () => onPick(item.symbol) : undefined}>
                <td>
                  <span className="symbol">{item.symbol}</span>
                  <span className="name">{item.name}</span>
                </td>
                <td>{item.sector}</td>
                <td className="num">{formatEuros(price)}</td>
                <td className={`num ${tone(change)}`}>{formatPct(change)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
