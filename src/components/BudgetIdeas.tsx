import { useId, useMemo, useState } from "react";
import {
  BedDouble,
  ChevronDown,
  Compass,
  ExternalLink,
  Plus,
} from "lucide-react";
import {
  budgetLimit,
  destinations,
  hotelSearch,
  stayIdea,
  visitIdeas,
} from "../engine/recommendations";
import { simulate, type Simulation } from "../engine/schedule";
import { localAmount, localFee } from "../models/currency";
import { city, duration, fmt, time, withTrip } from "../models/plan";
import { useApp } from "../state/store";
import { Photo } from "./UI";
import styles from "./BudgetIdeas.module.css";

export function BudgetIdeas({ sim }: { sim: Simulation }) {
  const p = useApp((s) => s.plan);
  const [expanded, toggle] = useState(false);
  const [destination, select] = useState("");
  const panel = useId();
  const ids = destinations(p);
  if (!ids.length) return null;
  const id = ids.includes(destination) ? destination : ids[0];
  const left = budgetLimit(p) - sim.total;
  return (
    <section className={styles.panel}>
      <button
        className={styles.trigger}
        aria-expanded={expanded}
        aria-controls={panel}
        onClick={() => toggle(!expanded)}
      >
        <Compass aria-hidden />
        <span>
          <strong>Ideas para tu presupuesto</strong>
          <small>
            {Number.isFinite(left) ? (
              <>
                {sim.costs.Alojamiento ? "Visitas y hospedaje" : "Visitas"} ·{" "}
                {fmt(Math.abs(left), p)}
                {left < 0 ? " por ajustar" : " disponibles"}
              </>
            ) : (
              "Visitas que encajan en tu horario"
            )}
          </small>
        </span>
        <ChevronDown aria-hidden />
      </button>
      <div id={panel} hidden={!expanded}>
        {expanded && (
          <div className={styles.body}>
            {ids.length > 1 && (
              <label className={styles.destination}>
                Destino
                <select value={id} onChange={(e) => select(e.target.value)}>
                  {ids.map((cid) => (
                    <option key={cid} value={cid}>
                      {city(cid).name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className={styles.options}>
              <Visits sim={sim} id={id} />
              <Stay sim={sim} id={id} />
            </div>
            <small>
              Estimaciones para el grupo. Confirma horarios, precios y
              disponibilidad antes de reservar.
            </small>
          </div>
        )}
      </div>
    </section>
  );
}

type Props = { sim: Simulation; id: string };

function Visits({ sim, id }: Props) {
  const { plan: p, saved, detail, set, go } = useApp();
  const recommendations = useMemo(
    () => visitIdeas(p, sim, id, saved),
    [p, sim, id, saved],
  );
  const over = sim.total > budgetLimit(p);
  return (
    <div className={styles.list}>
      <h3>Visitas en {city(id).name}</h3>
      {!recommendations.length && (
        <div>
          <p>
            {over
              ? "Ajusta el gasto previsto antes de sumar otra visita."
              : "No encontramos otra visita que encaje con tus horarios y tu presupuesto."}
          </p>
          <button
            className="textBtn"
            onClick={() => go(over ? "Presupuesto" : "Simulador")}
          >
            {over ? "Revisar presupuesto" : "Ajustar el plan"}
          </button>
        </div>
      )}
      {recommendations.map(({ v, visit, extra, left, candidate }) => (
        <div key={v.id} className={styles.visit}>
          <Photo id={v.id} />
          <div>
            <button className="textBtn" onClick={() => detail(v.id)}>
              {v.name}
            </button>
            <small>
              Día {visit.day} · {time(visit.start)} · {duration(visit.duration)}
            </small>
            <small>
              {p.t.covered.includes("Entradas")
                ? "Entrada cubierta"
                : v.price === 0
                  ? "Entrada gratuita"
                  : "Entrada por persona · " + localFee(v, p)}
            </small>
          </div>
          <div className={styles.add}>
            <span>
              <b>
                {extra === 0
                  ? "Sin gasto adicional previsto"
                  : (extra > 0 ? "+" : "") + fmt(extra, p)}
              </b>
              {Number.isFinite(left) && <small>Quedarían {fmt(left, p)}</small>}
            </span>
            <button
              className="btn"
              aria-label={"Ver propuesta para " + v.name}
              onClick={() =>
                set({ dialog: "proposal", selectedCity: id, candidate })
              }
            >
              <Plus aria-hidden /> Ver propuesta
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function Stay({ sim, id }: Props) {
  const { plan: p, trip, toast } = useApp();
  const stay = stayIdea(p, sim, id);
  const hostel = useMemo(() => {
    if (!sim.costs.Alojamiento || p.t.lodging === "Hostal") return null;
    const cheaper = simulate(withTrip(p, { lodging: "Hostal" }));
    return !cheaper.issues.length &&
      cheaper.total < sim.total &&
      cheaper.total <= budgetLimit(p)
      ? cheaper
      : null;
  }, [sim, p]);
  if (!stay) return null;
  const { checkin, count, ceiling, average } = stay;
  return (
    <div className={styles.stay}>
      <h3>
        <BedDouble aria-hidden /> Hospedaje en {city(id).name}
      </h3>
      {ceiling > 0 ? (
        <>
          <div>
            <strong>Hasta {localAmount(ceiling, id, p, true)} por noche</strong>
            <small>
              {count} {count === 1 ? "noche" : "noches"} · {p.t.travelers}{" "}
              {p.t.travelers === 1 ? "persona" : "personas"}
            </small>
          </div>
          <p>
            {sim.total <= budgetLimit(p)
              ? "Busca un " + p.t.lodging.toLowerCase() + ". "
              : "Necesitas una opción más económica. "}
            Tu plan prevé {localAmount(average, id, p, true)} por noche de
            media. El tope reparte el saldo entre todos los destinos y respeta
            los demás gastos.
          </p>
          {hostel && (
            <button
              className="textBtn"
              onClick={() => {
                trip({ lodging: "Hostal" });
                toast(
                  "Alojamiento actualizado · " +
                    fmt(hostel.total, p) +
                    " en total",
                );
              }}
            >
              Usar hostales en todo el viaje y ahorrar{" "}
              {fmt(sim.total - hostel.total, p)}
            </button>
          )}
          <a
            className="btn"
            target="_blank"
            rel="noreferrer"
            href={hotelSearch(id, p.t.travelers, checkin, count)}
          >
            Buscar en Booking.com <ExternalLink aria-hidden />
          </a>
          <small>
            Aplica el límite de precio en Booking.com y revisa las fechas y los
            impuestos.
          </small>
        </>
      ) : (
        <p>
          Los demás gastos agotan tu presupuesto. Ajústalos antes de buscar
          hospedaje.
        </p>
      )}
    </div>
  );
}
