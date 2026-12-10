import { useState } from "react";
import { previewOrder, UNIVERSE, type OrderInput, type Simulation } from "../engine";
import { formatEuros, parseAmount } from "../format";

export function OrderTicket({ sim, onSubmit }: { sim: Simulation; onSubmit: (input: OrderInput) => void }) {
  const [symbol, setSymbol] = useState(UNIVERSE[0].symbol);
  const [side, setSide] = useState<OrderInput["side"]>("buy");
  const [type, setType] = useState<OrderInput["type"]>("market");
  const [quantity, setQuantity] = useState("10");
  const [limit, setLimit] = useState("");

  const input: OrderInput = {
    symbol,
    side,
    type,
    quantity: parseAmount(quantity),
    ...(type === "limit" ? { limitPriceEuros: parseAmount(limit) } : {}),
  };
  const preview = previewOrder(sim, input);

  return (
    <section className="card">
      <h2>Passer un ordre</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (preview.errors.length > 0) return;
          onSubmit(input);
        }}
      >
        <div className="fields">
          <label className="wide">
            Valeur
            <select value={symbol} onChange={(event) => setSymbol(event.target.value)}>
              {UNIVERSE.map((item) => (
                <option key={item.symbol} value={item.symbol}>
                  {item.symbol} — {item.name}
                </option>
              ))}
            </select>
          </label>
          <div className="segmented wide" role="group" aria-label="Sens de l'ordre">
            <button type="button" aria-pressed={side === "buy"} onClick={() => setSide("buy")}>Achat</button>
            <button type="button" aria-pressed={side === "sell"} onClick={() => setSide("sell")}>Vente</button>
          </div>
          <div className="segmented wide" role="group" aria-label="Type d'ordre">
            <button type="button" aria-pressed={type === "market"} onClick={() => setType("market")}>Au marché</button>
            <button type="button" aria-pressed={type === "limit"} onClick={() => setType("limit")}>À cours limité</button>
          </div>
          <label>
            Quantité
            <input inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </label>
          {type === "limit" ? (
            <label>
              Limite (€)
              <input inputMode="decimal" value={limit} onChange={(event) => setLimit(event.target.value)} />
            </label>
          ) : null}
        </div>
        {preview.errors.length > 0 ? (
          <ul className="errors">
            {preview.errors.map((error) => (
              <li key={error.field}>{error.message}</li>
            ))}
          </ul>
        ) : (
          <p className="estimate">
            {preview.marketable ? "Exécution immédiate estimée" : "Ordre qui reposera dans le carnet"} à{" "}
            {formatEuros(preview.fillPriceCents ?? 0)}. Frais {formatEuros(preview.feeCents)}. Impact cash{" "}
            {formatEuros(preview.cashDeltaCents, true)}.
          </p>
        )}
        <button className="primary" type="submit" disabled={preview.errors.length > 0}>
          Envoyer l'ordre
        </button>
      </form>
    </section>
  );
}
