"use client";
import dynamic from "next/dynamic";
import { type ReactNode } from "react";
import {
  Heart,
  MapPinned,
  Compass,
  Map,
  CalendarDays,
  Wallet,
  ChevronDown,
  Sun,
  Moon,
  GraduationCap,
  BriefcaseBusiness,
  CircleHelp,
  LoaderCircle,
  MapPin,
} from "lucide-react";
import { type Page, useApp } from "../state/store";
import { city } from "../models/plan";
export { localFee as fee } from "../models/currency";
import { cities, type Place } from "../data/catalog";
import photos from "../../public/photos/manifest.json";
export const Geo = dynamic(() => import("./Geo"), {
  ssr: false,
  loading: () => (
    <div className="loading">
      <LoaderCircle className="spin" /> Cargando mapa…
    </div>
  ),
});
export function Photo({
  id,
  priority = false,
}: {
  id: string;
  priority?: boolean;
}) {
  const img = (photos as Record<string, { src: string; alt: string }>)[id];
  return img ? (
    <img
      src={"." + img.src}
      alt={img.alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
    />
  ) : (
    <div className="neutral" role="img" aria-label="Sin fotografía disponible">
      <MapPinned size={42} />
    </div>
  );
}
export const photoExists = (id: string) => Object.hasOwn(photos, id);
export function Favorite({
  id,
  label = false,
}: {
  id: string;
  label?: boolean;
}) {
  const { saved, fav } = useApp(),
    active = saved.includes(id);
  return (
    <button
      className={(label ? "btn" : "heart") + (active ? " liked" : "")}
      aria-pressed={active}
      title={active ? "Quitar de Guardados" : "Guardar"}
      aria-label={active ? "Quitar de Guardados" : "Guardar"}
      onClick={() => fav(id)}
    >
      <Heart fill={active ? "currentColor" : "none"} size={19} />
      {label && (active ? "Guardado" : "Guardar")}
    </button>
  );
}
const nav = [
  ["Explorar", Compass],
  ["Mapa", Map],
  ["Guardados", Heart],
  ["Mi itinerario", CalendarDays],
  ["Presupuesto", Wallet],
] as const;
export function Header() {
  const { go, page, plan: p, saved, dark, set, switchMode, open } = useApp(),
    study = p.mode === "study";
  const Mode = study ? GraduationCap : BriefcaseBusiness;
  return (
    <header>
      <div className="wrap header-inner">
        <button className="logo" onClick={() => go("Explorar")}>
          <svg viewBox="0 0 48 48" width="39" height="39" aria-hidden>
            <path d="m3 21 42-17-14 40-9-15-10 8 2-11Z" fill="#14b8a6" />
            <path d="m14 26 23-15-15 18-10 8Z" fill="currentColor" />
            <circle cx="7" cy="40" r="3.5" fill="#ff7657" />
          </svg>
          <span>
            Turismo<b>Europa</b>
          </span>
        </button>
        <nav aria-label="Principal">
          {nav.map(([name, I]) => (
            <button
              key={name}
              aria-current={
                (page === "Gantt"
                  ? "Mi itinerario"
                  : page === "Curva S"
                    ? "Presupuesto"
                    : page) === name
                  ? "page"
                  : undefined
              }
              onClick={() => go(name as Page)}
            >
              <I size={18} />
              <span>
                {name}
                {name === "Explorar" && !study && (
                  <span className="navCities"> ciudades</span>
                )}
              </span>
              {name === "Guardados" && saved.length > 0 && (
                <small>{saved.length}</small>
              )}
            </button>
          ))}
        </nav>
        <div className="head-actions">
          <label className="mode">
            <Mode size={18} />
            <span>{study ? "Salida corta" : "Viaje de varios días"}</span>
            <ChevronDown size={15} />
            <select
              aria-label="Modalidad de viaje"
              value={p.mode}
              onChange={switchMode}
            >
              <option value="tour">Viaje de varios días</option>
              <option value="study">Salida corta</option>
            </select>
          </label>
          <button
            className="icon"
            aria-label={dark ? "Modo claro" : "Modo oscuro"}
            onClick={() => set({ dark: !dark })}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            className="icon help"
            aria-label="Ejemplos y tutorial"
            onClick={() => open("examples")}
          >
            <CircleHelp />
          </button>
        </div>
      </div>
    </header>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Num({
  label,
  value,
  onChange,
  min = 0,
  max = 10000000,
  emptyLabel,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  emptyLabel?: string;
  step?: number;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        placeholder={emptyLabel}
        value={emptyLabel && !value ? "" : Math.round(value * 100) / 100}
        min={min}
        max={max}
        step={step}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const v = Number(e.target.value);
          onChange(
            Math.max(min, Math.min(max, step === 1 ? Math.round(v) : v)),
          );
        }}
      />
    </Field>
  );
}
export function Pick<T extends string>({
  label,
  value,
  list,
  onChange,
}: {
  label: string;
  value: T;
  list: readonly T[];
  onChange: (v: T) => void;
}) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {list.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </Field>
  );
}
const sortedCities = [...cities].sort((a, b) =>
  a.name.localeCompare(b.name, "es"),
);

export function CityOptions({ except = [] }: { except?: string[] }) {
  return sortedCities
    .filter((c) => !except.includes(c.id))
    .map((c) => (
      <option key={c.id} value={c.id}>
        {c.name}
      </option>
    ));
}

export function CitySelect({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {(placeholder || !value) && (
          <option value="">{placeholder || "Selecciona una ciudad"}</option>
        )}
        <CityOptions />
      </select>
    </Field>
  );
}
export function Empty({
  children,
  title = "Todavía no hay lugares",
}: {
  children: ReactNode;
  title?: string;
}) {
  return (
    <div className="empty">
      <MapPinned size={34} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}
export function Location({ v }: { v: Place }) {
  const c = city(v.city);
  return (
    <span className="location">
      <MapPin size={14} />
      {c.name}, {c.country}
    </span>
  );
}
export const demo = (
  <small className="muted">
    Estimaciones de demostración · Comprueba precios, horarios y reservas antes
    de viajar.
  </small>
);
