import { cities, places } from "../data/catalog";

export const outingWindows = [
  {
    name: "Una tarde",
    cap: 15,
    hours: { start: 900, end: 1080, nights: 0, meals: 0 },
  },
  {
    name: "Un día",
    cap: 40,
    hours: { start: 480, end: 1260, nights: 0, meals: 1 },
  },
  {
    name: "Fin de semana",
    cap: 150,
    hours: { start: 480, end: 1320, nights: 1, meals: 3 },
  },
];

// Solo se selecciona una base inequívoca. La persona siempre puede cambiarla.
export function baseForOuting(query: string, fallback: string) {
  const text = query.trim();
  if (!text) return fallback;
  const matches = (name: string) =>
    name.localeCompare(text, "es", { sensitivity: "base" }) === 0;
  const city = cities.find((c) => matches(c.name));
  if (city) return city.id;
  const visits = places.filter((v) => matches(v.name) || matches(v.local));
  return visits.length === 1 ? visits[0].city : fallback;
}
