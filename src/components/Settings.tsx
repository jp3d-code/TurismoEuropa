import { useState } from "react";
import { MapPin, Plus, LockKeyhole, X } from "lucide-react";
import { useApp } from "../state/store";
import { modes, profiles, categories } from "../engine/trip";
import {
  time,
  minutes,
  addDate,
  toggle,
  place,
  type Plan,
  city,
} from "../models/plan";
import { CitySelect, Field, Num, Pick } from "./UI";

export function Cash({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const { plan: p } = useApp(),
    rate = p.rates[p.currency];
  return (
    <Num
      label={label + " (" + p.currency + ")"}
      step={0.01}
      max={10000000}
      value={value * rate}
      onChange={(x) => onChange(Math.round((x / rate) * 100) / 100)}
    />
  );
}
export function ClockInput({
  value,
  label,
  onChange,
}: {
  value: number;
  label: string;
  onChange: (n: number) => void;
}) {
  return (
    <Field label={label}>
      <input
        type="time"
        value={time(value)}
        onChange={(e) => e.target.value && onChange(minutes(e.target.value))}
      />
    </Field>
  );
}
export function StudySettings() {
  const {
    plan: { s },
    study,
    open,
    toast,
  } = useApp();
  const [block, edit] = useState({ start: 1080, end: 1140, day: 1 });
  return (
    <div className="stack">
      <div className="switch presets">
        {["Tarde", "Un día", "Fin de semana"].map((x, i) => (
          <button
            key={x}
            onClick={() =>
              study(
                [
                  { nights: 0, start: 900, end: 1080, meals: 0 },
                  { nights: 0, start: 480, end: 1260, meals: 1 },
                  { nights: 1, start: 480, end: 1320, meals: 3 },
                ][i],
              )
            }
          >
            {x}
          </button>
        ))}
      </div>
      <CitySelect
        label="Ciudad base"
        value={s.base}
        onChange={(base) => study({ base, point: "Estación", coords: null })}
      />
      <Pick
        label="Punto de salida"
        list={["Estación", "Centro", "Mapa"] as const}
        value={s.point}
        onChange={(point) =>
          point === "Mapa" ? open("point") : study({ point })
        }
      />
      <button className="textBtn" onClick={() => open("point")}>
        <MapPin />
        {s.point === "Estación"
          ? city(s.base).station
          : s.point === "Centro"
            ? "Centro de " + city(s.base).name
            : "Cambiar punto en el mapa"}
      </button>
      <div className="pair">
        <ClockInput
          label="Salida"
          value={s.start}
          onChange={(start) => study({ start })}
        />
        <ClockInput
          label="Hora límite"
          value={s.end}
          onChange={(end) => study({ end })}
        />
        <Num
          label="Margen (min)"
          value={s.margin}
          max={180}
          onChange={(margin) => study({ margin })}
        />
        <Num
          label="Noches fuera"
          value={s.nights}
          max={2}
          onChange={(nights) => study({ nights })}
        />
        <Pick
          label="Ocio"
          list={["Por salida", "Mensual"] as const}
          value={s.period}
          onChange={(period) => study({ period })}
        />
        <Cash label="Límite" value={s.cap} onChange={(cap) => study({ cap })} />
        {s.period === "Mensual" && (
          <Cash
            label="Ya gastado"
            value={s.spent}
            onChange={(spent) => study({ spent })}
          />
        )}
        <Num
          label="Comidas previstas"
          value={s.meals}
          max={8}
          onChange={(meals) => study({ meals })}
        />
        <Pick
          label="Traslado local"
          list={["A pie", "Transporte público"] as const}
          value={s.local}
          onChange={(local) => study({ local })}
        />
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={s.included}
          onChange={(e) => study({ included: e.target.checked })}
        />{" "}
        Tengo alojamiento en mi ciudad base
      </label>
      <details>
        <summary>
          <LockKeyhole /> Bloques de clase ({s.classes.length})
        </summary>
        <div className="stack">
          {s.classes.map((c, i) => (
            <div className="row apart" key={i}>
              Día {c.day} · {time(c.start)} – {time(c.end)}
              <button
                className="icon"
                title="Eliminar clase"
                onClick={() =>
                  study({ classes: s.classes.filter((_, j) => j !== i) })
                }
              >
                <X />
              </button>
            </div>
          ))}
          <Num
            label="Día de clase"
            value={block.day}
            min={1}
            max={s.nights + 1}
            onChange={(day) => edit({ ...block, day })}
          />
          <div className="pair">
            <ClockInput
              label="Desde"
              value={block.start}
              onChange={(start) => edit({ ...block, start })}
            />
            <ClockInput
              label="Hasta"
              value={block.end}
              onChange={(end) => edit({ ...block, end })}
            />
          </div>
          <button
            className="btn"
            onClick={() => {
              if (
                block.start >= block.end ||
                s.classes.some(
                  (c) =>
                    c.day === block.day &&
                    c.start < block.end &&
                    block.start < c.end,
                )
              )
                return toast(
                  "Revisa el horario. El bloque es inválido o se solapa.",
                );
              study({ classes: [...s.classes, block] });
            }}
          >
            <Plus /> Bloquear clase
          </button>
        </div>
      </details>
    </div>
  );
}
export function removeAt(p: Plan, i: number) {
  const route = p.t.route.filter((_, j) => j !== i);
  return {
    ...p.t,
    route,
    visits: p.t.visits.filter((id) => route.includes(place(id).city)),
    optional: p.t.optional.filter((id) => route.includes(id)),
  };
}
export function propose(id: string, pid?: string) {
  const { plan: p, set } = useApp.getState(),
    { t } = p;
  const route = [...t.route];
  if (!route.includes(id))
    route.splice(route.length > 1 ? route.length - 1 : route.length, 0, id);
  const visits = pid && !t.visits.includes(pid) ? [...t.visits, pid] : t.visits;
  set({
    dialog: "proposal",
    selectedCity: id,
    candidate: { ...p, t: { ...t, route, visits } },
  });
}
export function Settings() {
  const { plan: p, trip, study, update } = useApp(),
    { t } = p,
    student = p.mode === "study";
  function endDate(end: string) {
    if (!p.date || !end) return;
    const days =
      1 + Math.round((Date.parse(end) - Date.parse(p.date)) / 86400000);
    if (student) study({ nights: Math.max(0, Math.min(2, days - 1)) });
    else trip({ days: Math.max(1, Math.min(60, days)) });
  }
  function endpoint(id: string, last = false) {
    const route = [...t.route];
    if (last && (!route.length || route.length === 1)) route.push(id);
    else route[last ? route.length - 1 : 0] = id;
    trip({
      route,
      visits: t.visits.filter((v) => route.includes(place(v).city)),
    });
  }
  return (
    <div className="stack">
      {student ? (
        <StudySettings />
      ) : (
        <>
          <Field label="Ciudad de origen">
            <input
              value={p.origin}
              maxLength={60}
              placeholder="Ej. Lima"
              onChange={(e) => update({ origin: e.target.value })}
            />
          </Field>
          <small>Vuelos intercontinentales excluidos.</small>
          <div className="pair">
            <CitySelect
              label="Llegada a Europa"
              value={t.route[0] || ""}
              onChange={(id) => id && endpoint(id)}
            />
            <CitySelect
              label="Retorno desde"
              value={t.route.length > 1 ? t.route.at(-1)! : ""}
              onChange={(id) => id && endpoint(id, true)}
            />
          </div>
          <CitySelect
            label="Agregar ciudad"
            placeholder="Elige una parada"
            value=""
            onChange={(id) => id && propose(id)}
          />
        </>
      )}
      <div className="pair">
        <Field label="Inicio (opcional)">
          <input
            type="date"
            value={p.date}
            onChange={(e) => update({ date: e.target.value })}
          />
        </Field>
        <Field label="Fin">
          <input
            type="date"
            disabled={!p.date}
            min={p.date}
            max={addDate(p.date, student ? 2 : 59)}
            value={addDate(p.date, t.days - 1)}
            onChange={(e) => endDate(e.target.value)}
          />
        </Field>
        <Num
          label="Días"
          min={1}
          max={student ? 3 : 60}
          value={t.days}
          onChange={(days) =>
            student ? study({ nights: days - 1 }) : trip({ days })
          }
        />
        <Num
          label="Viajeros"
          value={t.travelers}
          min={1}
          max={30}
          onChange={(travelers) => trip({ travelers })}
        />
        {!student && (
          <Cash
            label="Total"
            value={t.budget}
            onChange={(budget) => trip({ budget })}
          />
        )}
        <Pick
          label="Moneda"
          value={p.currency}
          list={["EUR", "USD", "PEN"] as const}
          onChange={(currency) => update({ currency })}
        />
      </div>
      <Pick
        label="Perfil de ruta"
        value={t.profile}
        list={profiles}
        onChange={(profile) => trip({ profile })}
      />
      <details open>
        <summary>Transporte permitido</summary>
        <div className="pair">
          {modes.map((m) => (
            <label className="check capitalize" key={m}>
              <input
                type="checkbox"
                checked={t.modes.includes(m)}
                onChange={() => trip({ modes: toggle(t.modes, m) })}
              />
              {m}
            </label>
          ))}
        </div>
      </details>
      <details>
        <summary>Estancia y gastos</summary>
        <div className="stack">
          <div className="pair">
            <Pick
              label="Alojamiento"
              value={t.lodging}
              list={["Hostal", "Hotel", "Apartamento"] as const}
              onChange={(lodging) => trip({ lodging })}
            />
            <Pick
              label="Comidas"
              value={t.food}
              list={["Ahorro", "Mixta", "Restaurante"] as const}
              onChange={(food) => trip({ food })}
            />
            <Num
              label="Descanso (h)"
              min={4}
              max={12}
              value={t.sleep}
              onChange={(sleep) => trip({ sleep })}
            />
            <Pick
              label="Ritmo"
              value={t.pace}
              list={["Tranquilo", "Normal", "Intenso"] as const}
              onChange={(pace) => trip({ pace })}
            />
          </div>
          <strong>Gastos ya cubiertos</strong>
          {categories.map((c) => (
            <label key={c} className="check">
              <input
                type="checkbox"
                checked={t.covered.includes(c)}
                onChange={() => trip({ covered: toggle(t.covered, c) })}
              />
              {c}
            </label>
          ))}
        </div>
      </details>
      <details>
        <summary>Preferencias avanzadas</summary>
        <div className="stack">
          {Object.entries(t.weights).map(([k, v], i) => (
            <Field
              key={k}
              label={
                [
                  "Economía",
                  "Rapidez",
                  "Comodidad",
                  "Cantidad de destinos",
                  "Aprovechamiento turístico",
                ][i] +
                " · " +
                v
              }
            >
              <input
                type="range"
                min="0"
                max="100"
                value={v}
                onChange={(e) =>
                  trip({ weights: { ...t.weights, [k]: +e.target.value } })
                }
              />
            </Field>
          ))}
        </div>
      </details>
    </div>
  );
}
