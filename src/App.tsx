import { useEffect, useState } from "react";
import { parseAmount, tone } from "./format";
import { Blotter } from "./components/Blotter";
import { CandlestickChart } from "./components/CandlestickChart";
import { RoomPanel, modeLabel } from "./components/RoomPanel";
import { MarketTable } from "./components/MarketTable";
import { OrderTicket } from "./components/OrderTicket";
import { PerformancePanel } from "./components/PerformancePanel";
import { PortfolioPanel } from "./components/PortfolioPanel";
import {
  InputError,
  STORAGE_KEY,
  UNIVERSE,
  advanceDays,
  cancelOrder,
  createSession,
  defaultSessionInput,
  markCloses,
  parseStoredSession,
  placeOrder,
  toCents,
  validateSessionInput,
  type Mode,
  type OrderInput,
  type Simulation,
} from "./engine";

function loadSession(): Simulation {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    const parsed = parseStoredSession(stored);
    if (parsed) return parsed;
  }
  return createSession(defaultSessionInput());
}

export function App() {
  const [sim, setSim] = useState<Simulation>(loadSession);
  const [message, setMessage] = useState<string | null>(null);
  const [configuring, setConfiguring] = useState(false);
  const [chartSymbol, setChartSymbol] = useState(UNIVERSE[0].symbol);
  const [roomCode, setRoomCode] = useState("SALLE01");
  const [voterName, setVoterName] = useState("Eleve 1");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sim));
  }, [sim]);

  function commit(next: Simulation, note: string) {
    setSim(next);
    setMessage(note);
  }

  function submitOrder(input: OrderInput) {
    const outcome = placeOrder(sim, input);
    const note =
      outcome.order.status === "filled"
        ? `${outcome.order.id} exécuté.`
        : outcome.order.status === "open"
          ? `${outcome.order.id} ouvert : la limite n'est pas atteinte.`
          : `${outcome.order.id} rejeté. ${outcome.order.reason ?? ""}`;
    commit(outcome.simulation, note);
  }

  return (
    <main className="app">
      <header className="top">
        <div>
          <h1 className="wordmark">SimuBourse</h1>
          <p className="lede">
            Séance {sim.step} · graine {sim.seed} · frais {sim.feeBps} pb. Un poste, des cours simulés, des ordres et un portefeuille.
          </p>
        </div>
        <div className="actions">
          <button className="btn" type="button" onClick={() => commit(advanceDays(sim, 1), "Une séance de plus.")}>+1 jour</button>
          <button className="btn" type="button" onClick={() => commit(advanceDays(sim, 5), "Cinq séances de plus.")}>+5 jours</button>
          <button className="btn" type="button" onClick={() => commit(advanceDays(sim, 20), "Vingt séances de plus.")}>+20 jours</button>
          <button className="ghost" type="button" onClick={() => setConfiguring((open) => !open)}>Nouvelle séance</button>
        <span className={`badge ${tone(sim.mode === "free" ? 1 : sim.mode === "room" ? 0 : 0)}`}>Mode {modeLabel(sim.mode)}</span>
        </div>
      </header>

      <p className="banner">
        Les prix suivent un mouvement brownien géométrique. Ce ne sont pas des cours de marché. La même graine reproduit le même chemin, ce qui permet de comparer des décisions d'élèves.
      </p>
      {message ? <p className="message" role="status">{message}</p> : null}
      {configuring ? <SessionForm currentSeed={sim.seed} roomCode={roomCode} voterName={voterName} onRoomChange={(code, name) => { setRoomCode(code); setVoterName(name); }} onCreate={(next) => { setConfiguring(false); commit(next, "Nouvelle séance ouverte."); }} /> : null}

      {sim.mode === "room" ? (
        <div className="stack">
          <RoomPanel sim={sim} roomCode={roomCode} voterName={voterName} onAdvance={(next, note) => commit(next, note)} />
        </div>
      ) : null}
      <div className="grid">
        <MarketTable sim={sim} onPick={setChartSymbol} />
        <OrderTicket sim={sim} onSubmit={submitOrder} />
      </div>
      <div className="stack">
        <CandlestickChart sim={sim} selected={chartSymbol} onSelect={setChartSymbol} />
      </div>
      <div className="grid stack">
        <PortfolioPanel sim={sim} />
        <PerformancePanel sim={sim} />
      </div>
      <div className="stack">
        <Blotter
          sim={sim}
          onCancel={(orderId) => {
            try {
              commit(cancelOrder(sim, orderId), `${orderId} annulé.`);
            } catch (error) {
              setMessage(error instanceof InputError ? error.message : "Annulation impossible.");
            }
          }}
        />
        <CloseExercise sim={sim} onApply={(next) => commit(next, `Clôture imposée. Séance ${next.step}.`)} />
      </div>
    </main>
  );
}

function SessionForm({ currentSeed, roomCode, voterName, onRoomChange, onCreate }: {
  currentSeed: number;
  roomCode: string;
  voterName: string;
  onRoomChange: (code: string, name: string) => void;
  onCreate: (sim: Simulation) => void;
}) {
  const defaults = defaultSessionInput();
  const [cash, setCash] = useState(String(defaults.startingCashEuros));
  const [seed, setSeed] = useState(String(currentSeed));
  const [feeBps, setFeeBps] = useState(String(defaults.feeBps));
  const [mode, setMode] = useState<Mode>("standard");
  const [room, setRoom] = useState(roomCode);
  const [name, setName] = useState(voterName);
  const input = { startingCashEuros: parseAmount(cash), seed: parseAmount(seed), feeBps: parseAmount(feeBps), mode };
  const errors = validateSessionInput(input);

  return (
    <form
      className="card"
      style={{ marginBottom: 16 }}
      onSubmit={(event) => {
        event.preventDefault();
        if (errors.length > 0) return;
        onCreate(createSession(input));
      }}
    >
      <h2>Paramètres de séance</h2>
      <div className="segmented" role="group" aria-label="Mode de séance" style={{ marginBottom: 12 }}>
        {([["standard", "Standard"], ["free", "Libre (capital infini)"], ["room", "Salle partagée"]] as const).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>{label}</button>
        ))}
      </div>
      <div className="form-grid">
        <label>Capital initial (€)<input value={cash} onChange={(event) => setCash(event.target.value)} /></label>
        <label>Graine du marché<input value={seed} onChange={(event) => setSeed(event.target.value)} /></label>
        <label>Frais (points de base)<input value={feeBps} onChange={(event) => setFeeBps(event.target.value)} /></label>
      </div>
      {mode === "room" ? (
        <div className="form-grid" style={{ marginTop: 10 }}>
          <label>Code de la salle<input value={room} onChange={(event) => setRoom(event.target.value.toUpperCase())} /></label>
          <label>Votre nom<input value={name} onChange={(event) => setName(event.target.value)} /></label>
        </div>
      ) : null}
      {errors.length > 0 ? (
        <ul className="errors">{errors.map((error) => <li key={error.field}>{error.message}</li>)}</ul>
      ) : (
        <p className="help">1 point de base = 0,01 %. 10 pb = 0,10 % du notionnel, prélevés à l'achat et à la vente.</p>
      )}
      <div className="actions" style={{ marginTop: 12 }}>
        <button
          className="primary"
          type="submit"
          disabled={errors.length > 0}
          onClick={() => onRoomChange(room, name)}
        >Ouvrir la séance</button>
        <button className="ghost" type="button" onClick={() => setSeed(String(Math.floor(Math.random() * 1_000_000_000) + 1))}>
          Graine aléatoire
        </button>
      </div>
    </form>
  );
}

function CloseExercise({ sim, onApply }: { sim: Simulation; onApply: (sim: Simulation) => void }) {
  const [prices, setPrices] = useState<Record<string, string>>(() => eurosBySymbol(sim));
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    setPrices(eurosBySymbol(sim));
  }, [sim]);

  return (
    <details className="card">
      <summary>Exercice : imposer les clôtures</summary>
      <p className="help">
        Saisissez les cours de clôture pour une correction en classe. Les ordres limites sont alors traités sur ces cours, sans tirer de nouveau chemin aléatoire.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const closes: Record<string, number> = {};
          for (const item of UNIVERSE) {
            const cents = toCents(parseAmount(prices[item.symbol] ?? ""));
            if (cents === null) {
              setErrors([`Cours illisible pour ${item.symbol}.`]);
              return;
            }
            closes[item.symbol] = cents;
          }
          try {
            onApply(markCloses(sim, closes));
            setErrors([]);
          } catch (error) {
            setErrors(error instanceof InputError ? error.errors.map((item) => item.message) : ["Clôture impossible."]);
          }
        }}
      >
        <div className="form-grid">
          {UNIVERSE.map((item) => (
            <label key={item.symbol}>
              {item.symbol}
              <input
                value={prices[item.symbol] ?? ""}
                onChange={(event) => setPrices((current) => ({ ...current, [item.symbol]: event.target.value }))}
              />
            </label>
          ))}
        </div>
        {errors.length > 0 ? <ul className="errors">{errors.map((error) => <li key={error}>{error}</li>)}</ul> : null}
        <div className="actions" style={{ marginTop: 12 }}>
          <button className="btn" type="button" onClick={() => setPrices(eurosBySymbol(sim))}>Reprendre les cours actuels</button>
          <button className="primary" type="submit">Clôturer la séance</button>
        </div>
      </form>
    </details>
  );
}

function eurosBySymbol(sim: Simulation): Record<string, string> {
  return Object.fromEntries(UNIVERSE.map((item) => [item.symbol, (sim.pricesCents[item.symbol] / 100).toFixed(2)]));
}
