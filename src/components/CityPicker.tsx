import { useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  MapPinPlus,
  Search,
  Check,
} from "lucide-react";
import { cities, places } from "../data/catalog";
import { city } from "../models/plan";
import { localFee } from "../models/currency";
import { useApp } from "../state/store";
import { propose, proposalBase } from "./Settings";
import styles from "./CityPicker.module.css";

const ordered = [...cities].sort((a, b) => a.name.localeCompare(b.name, "es"));
const normalize = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export function CityPicker() {
  const { plan, detail } = useApp();
  const [term, setTerm] = useState("");
  const [id, select] = useState("");
  const { t } = proposalBase();
  const match = normalize(term);
  const list = ordered.filter((c) =>
    normalize(c.name + " " + c.country).includes(match),
  );
  const current = new Set(t.route);
  const visits = places.filter((v) => v.city === id);
  return (
    <div className="stack">
      {!!current.size && (
        <div className="tip stack">
          <b>
            Tu itinerario · {current.size}{" "}
            {current.size === 1 ? "ciudad" : "ciudades"}
          </b>
          <span>{t.route.map((stop) => city(stop).name).join(" → ")}</span>
        </div>
      )}
      {id ? (
        <>
          <button className="textBtn" onClick={() => select("")}>
            <ArrowLeft /> Todas las ciudades
          </button>
          <h3>
            {city(id).name} · {city(id).country}
          </h3>
          {!current.has(id) && (
            <button className="primary" onClick={() => propose(id)}>
              <MapPinPlus /> Agregar {city(id).name} sin visitas
            </button>
          )}
          <p>
            Elige un lugar para ver los horarios y añadir la visita a tu
            itinerario.
          </p>
          <div className={styles.list}>
            {visits.map((v) => (
              <button key={v.id} onClick={() => detail(v.id)}>
                <span>{v.name}</span>
                <small>
                  {t.visits.includes(v.id) ? "En tu plan" : localFee(v, plan)}
                </small>
                <ChevronRight />
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <label className="search">
            <Search />
            <input
              type="search"
              aria-label="Buscar ciudad o país"
              placeholder="Buscar ciudad o país"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </label>
          <div className={styles.list}>
            {list.map((c) => (
              <button key={c.id} onClick={() => select(c.id)}>
                <span>
                  {c.name}
                  <small>{c.country}</small>
                </span>
                {current.has(c.id) && (
                  <small>
                    <Check /> En tu itinerario
                  </small>
                )}
                <ChevronRight />
              </button>
            ))}
            {!list.length && <p>Prueba con otra ciudad o país del catálogo.</p>}
          </div>
        </>
      )}
    </div>
  );
}
