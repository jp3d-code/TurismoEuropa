import { cities, places, type Place } from "../data/catalog";
import { city, place, type Plan } from "../models/plan";
import { departure, outing, type Outing } from "../engine/outing";
import { kmBetween } from "../engine/trip";
import type { blank } from "../state/store";

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export type Match = { v: Place; o?: Outing; distance: number; score: number };
export function discover(p: Plan, f: typeof blank) {
  const study = p.mode === "study",
    loc = f.near ? place(f.near) : departure(p.s);
  const matches: Match[] = [];
  const query = norm(f.q.trim()),
    exactCity = cities.find((c) => norm(c.name) === query),
    exactCountry = cities.find((c) => norm(c.country) === query)?.country;
  for (const v of places) {
    const c = city(v.city),
      dist = kmBetween(loc, v);
    const text = norm(
      [
        v.name,
        v.local,
        c.name,
        c.country,
        v.category,
        v.description,
        v.access,
      ].join(" "),
    );
    if (
      (exactCity && v.city !== exactCity.id) ||
      (exactCountry && c.country !== exactCountry)
    )
      continue;
    if (!query.split(/\s+/).every((w) => text.includes(w))) continue;
    if (
      (f.interests.length && !f.interests.includes(v.category)) ||
      (f.country && f.country !== c.country) ||
      (f.city && f.city !== c.id) ||
      v.id === f.near
    )
      continue;
    if (f.collection === 1 && (dist > 30 || v.price !== 0)) continue;
    if (f.collection === 2 && (dist > 25 || v.minutes > 120)) continue;
    if (f.collection === 3 && (c.id === p.s.base || dist > 700)) continue;
    if (
      f.collection === 4 &&
      !/universi|muse|ciencia|tecnologia|arte/.test(text)
    )
      continue;
    if (
      f.collection === 5 &&
      !/barco|puerto|maritim|naval|muelle|velero|astillero|navegacion/.test(
        text,
      )
    )
      continue;
    if (
      (f.distance && dist > +f.distance) ||
      (f.duration && v.minutes > +f.duration) ||
      (f.price &&
        (v.estimate == null ||
          v.estimate > +f.price ||
          (f.price === "0" && v.price !== 0)))
    )
      continue;
    if (
      (f.transport === "A pie" && dist > 5) ||
      (f.transport === "Transporte público" && v.city !== p.s.base)
    )
      continue;
    const inter =
      f.transport && !["A pie", "Transporte público"].includes(f.transport);
    const o = study || inter ? outing(p, [v]) : undefined;
    if (inter && !o?.legs.flat().some((e) => e.mode === f.transport)) continue;
    if (f.onlyKnown && !o?.confirmed) continue;
    const score =
      (o?.confirmed ? 200 : o?.compatible ? 100 : 0) +
      (study || f.near || [1, 2, 3].includes(f.collection)
        ? 1 / (1 + dist)
        : 0);
    matches.push({ v, o: study ? o : undefined, distance: dist, score });
  }
  return matches.sort((a, b) => b.score - a.score);
}
