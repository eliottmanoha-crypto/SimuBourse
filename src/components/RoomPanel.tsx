import { useEffect, useRef, useState } from "react";
import { advanceRoomDays, UNIVERSE, type Mode, type Simulation } from "../engine";
import { castVote, fetchVotes, type RoomVote } from "../room";
import { formatPct, tone } from "../format";

const ROOM_POLL_MS = 4000;
const IMPACT_STEPS = [-200, -100, -50, 50, 100, 200];

function aggregate(votes: RoomVote[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const vote of votes) {
    totals[vote.symbol] = (totals[vote.symbol] ?? 0) + vote.impact_bps;
  }
  return totals;
}

export function RoomPanel({ sim, roomCode, voterName, onAdvance }: {
  sim: Simulation;
  roomCode: string;
  voterName: string;
  onAdvance: (next: Simulation, note: string) => void;
}) {
  const [votes, setVotes] = useState<RoomVote[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    async function tick() {
      try {
        const next = await fetchVotes(roomCode);
        if (alive) {
          setVotes(next);
          setError(null);
        }
      } catch {
        if (alive) setError("Salle injoignable. Nouvel essai en cours.");
      }
    }
    tick();
    timer.current = window.setInterval(tick, ROOM_POLL_MS);
    return () => {
      alive = false;
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [roomCode]);

  async function vote(symbol: string, impactBps: number) {
    setBusy(true);
    try {
      await castVote(roomCode, voterName, symbol, impactBps);
      setVotes(await fetchVotes(roomCode));
      setError(null);
    } catch {
      setError("Vote impossible pour le moment.");
    } finally {
      setBusy(false);
    }
  }

  const myVote = votes.find((vote) => vote.voter === voterName);
  const totals = aggregate(votes);
  const participants = new Set(votes.map((vote) => vote.voter)).size;

  function advance() {
    try {
      onAdvance(advanceRoomDays(sim, 1, totals), "Séance suivante : le marché a suivi les votes de la salle.");
    } catch {
      setError("Avancée impossible.");
    }
  }

  return (
    <section className="card">
      <h2>Salle partagée · {roomCode}</h2>
      <p className="help">
        Chaque participant pousse chaque valeur vers le haut ou le bas. Tous les navigateurs ouverts sur le code
        « {roomCode} » voient les mêmes votes, et une avancée applique leur somme aux cours. {participants} vote(s) enregistré(s).
      </p>
      {error ? <p className="errors">{error}</p> : null}
      <table>
        <thead>
          <tr>
            <th>Valeur</th>
            <th className="num">Pression totale</th>
            <th className="num">Votre vote</th>
            <th className="num">Voter</th>
          </tr>
        </thead>
        <tbody>
          {UNIVERSE.map((item) => {
            const total = totals[item.symbol] ?? 0;
            const mine = myVote && myVote.symbol === item.symbol ? myVote.impact_bps : null;
            return (
              <tr key={item.symbol}>
                <td><span className="symbol">{item.symbol}</span><span className="name">{item.name}</span></td>
                <td className={`num ${tone(total)}`}>{formatPct(total / 10_000)}</td>
                <td className={`num ${mine === null ? "flat" : tone(mine)}`}>{mine === null ? "—" : formatPct(mine / 10_000)}</td>
                <td className="num">
                  <div className="row" style={{ justifyContent: "flex-end" }}>
                    {IMPACT_STEPS.map((step) => (
                      <button
                        key={step}
                        type="button"
                        disabled={busy}
                        className={step < 0 ? "down" : "up"}
                        style={{ padding: "2px 8px", fontSize: 12 }}
                        onClick={() => vote(item.symbol, step).catch(() => setError("Vote impossible."))}
                      >
                        {step > 0 ? `+${step}` : step}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="actions" style={{ marginTop: 12 }}>
        <button className="primary" type="button" onClick={advance}>Séance suivante (salle)</button>
      </div>
    </section>
  );
}

export function modeLabel(mode: Mode): string {
  if (mode === "free") return "Libre";
  if (mode === "room") return "Salle partagée";
  return "Standard";
}
