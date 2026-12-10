import type { Order, Simulation } from "../engine";
import { formatEuros, formatQuantity } from "../format";

const statusLabel: Record<Order["status"], string> = {
  filled: "Exécuté",
  open: "Ouvert",
  rejected: "Rejeté",
  cancelled: "Annulé",
};

export function Blotter({ sim, onCancel }: { sim: Simulation; onCancel: (orderId: string) => void }) {
  const orders = [...sim.orders].reverse();
  return (
    <section className="card">
      <h2>Carnet d'ordres</h2>
      {orders.length === 0 ? (
        <p className="help">Aucun ordre pour l'instant.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Ordre</th>
              <th>Sens</th>
              <th className="num">Qté</th>
              <th className="num">Prix</th>
              <th>Statut</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>
                  <span className="symbol">{order.id}</span>
                  <span className="name">{order.symbol} · {order.type === "market" ? "marché" : "limite"} · jour {order.createdAtStep}</span>
                </td>
                <td>{order.side === "buy" ? "Achat" : "Vente"}</td>
                <td className="num">{formatQuantity(order.quantity)}</td>
                <td className="num">
                  {order.filledPriceCents !== null
                    ? formatEuros(order.filledPriceCents)
                    : order.limitPriceCents !== null
                      ? formatEuros(order.limitPriceCents)
                      : "—"}
                </td>
                <td>
                  {statusLabel[order.status]}
                  {order.reason || order.note ? <span className="name">{order.reason ?? order.note}</span> : null}
                </td>
                <td>
                  {order.status === "open" ? (
                    <button className="ghost" type="button" onClick={() => onCancel(order.id)}>Annuler</button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="help">Frais payés : {formatEuros(sim.trades.reduce((sum, trade) => sum + trade.feeCents, 0))}.</p>
    </section>
  );
}
