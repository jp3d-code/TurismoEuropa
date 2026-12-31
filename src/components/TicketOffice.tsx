import { useState } from "react";
import { ExternalLink, Ticket, Trash2, X } from "lucide-react";
import { places, type Place } from "../data/catalog";
import { city, place } from "../models/plan";
import { useApp } from "../state/store";
import styles from "./TicketOffice.module.css";

export function TicketLink({
  v,
  compact = false,
}: {
  v: Place;
  compact?: boolean;
}) {
  const record = useApp((s) => s.recordTicket);
  if (!v.tickets) return null;
  const { url, label, kind } = v.tickets;
  const note =
    kind === "free"
      ? "Reservar entrada gratuita"
      : kind === "optional"
        ? "Ver opciones de pago"
        : "Comprar entradas oficiales";
  return (
    <a
      href={url}
      className={compact ? styles.link : "primary " + styles.buy}
      onClick={() => record(v.id)}
      onAuxClick={(e) => {
        if (e.button === 1) record(v.id);
      }}
      target="_blank"
      rel="noopener noreferrer"
    >
      {!compact && <Ticket />}
      {label ?? note} <ExternalLink size={14} aria-hidden />
    </a>
  );
}

const offices = places
  .filter((v) => v.tickets)
  .sort((a, b) => a.name.localeCompare(b.name, "es"));
const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const date = new Intl.DateTimeFormat("es", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function TicketHistory() {
  const { ticketHistory: history, detail, set, plan } = useApp();
  const [query, search] = useState("");
  const [confirm, ask] = useState(false);
  const recent = new Map(history.map((row) => [row.id, row.at]));
  const matches = offices
    .filter((v) =>
      plain(v.name + " " + city(v.city).name).includes(plain(query)),
    )
    .sort(
      (a, b) =>
        Number(plan.t.visits.includes(b.id)) -
        Number(plan.t.visits.includes(a.id)),
    );
  function item(v: Place, at?: number) {
    return (
      <li key={v.id}>
        <div>
          <button onClick={() => detail(v.id)}>{v.name}</button>
          <small>
            {city(v.city).name}
            {plan.t.visits.includes(v.id) && " · En tu viaje"}
          </small>
          <small>
            {at
              ? "Última consulta · " + date.format(at)
              : new URL(v.tickets!.url).hostname}
          </small>
        </div>
        <TicketLink v={v} compact />
        {at != null && (
          <button
            aria-label={"Quitar del historial " + v.name}
            className="icon"
            onClick={() =>
              set({ ticketHistory: history.filter((h) => h.id !== v.id) })
            }
          >
            <X size={16} />
          </button>
        )}
      </li>
    );
  }
  return (
    <section className={styles.history}>
      <div className="row apart">
        <h2>Taquillas consultadas</h2>
        {!!history.length &&
          (confirm ? (
            <div className="row">
              <button className="btn" onClick={() => ask(false)}>
                Cancelar
              </button>
              <button
                className="btn"
                onClick={() => {
                  set({ ticketHistory: [] });
                  ask(false);
                }}
              >
                Confirmar borrado
              </button>
            </div>
          ) : (
            <button className="textBtn" onClick={() => ask(true)}>
              <Trash2 size={16} /> Borrar historial de boletos
            </button>
          ))}
      </div>
      <p>
        Este navegador recuerda las últimas 40 taquillas que abriste desde la
        web. Las compras y reservas se confirman en el portal de cada lugar.
      </p>
      {history.length ? (
        <ul aria-label="Últimas consultas">
          {history.map(({ id, at }) => item(place(id), at))}
        </ul>
      ) : (
        <p>Aún no has abierto una taquilla.</p>
      )}
      <h2>Entradas y reservas oficiales</h2>
      <input
        className={styles.search}
        type="search"
        aria-label="Buscar taquilla"
        placeholder="Busca un lugar o una ciudad"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <ul aria-label="Directorio de taquillas">
        {matches
          .filter((v) => !!query || !recent.has(v.id))
          .map((v) => item(v))}
      </ul>
      {!matches.length && (
        <p>
          No encontramos una taquilla para esa búsqueda. Revisa las condiciones
          de acceso en la ficha del lugar.
        </p>
      )}
    </section>
  );
}
