import test from "node:test";
import assert from "node:assert/strict";
import {
  destinations,
  hotelSearch,
  stayIdea,
  visitIdeas,
} from "../src/engine/recommendations";
import { simulate } from "../src/engine/schedule";
import { example, withTrip } from "../src/models/plan";

const amsterdam = () =>
  withTrip(example(2), {
    route: ["amsterdam"],
    days: 2,
    travelers: 2,
    budget: 300,
  });

test("Ámsterdam incluye entradas de todo el grupo y la reserva al comparar propuestas", () => {
  const p = amsterdam();
  const sim = simulate(p);
  const ideas = visitIdeas(p, sim, "amsterdam", ["rijksmuseum"]);
  assert.equal(ideas[0].v.id, "rijksmuseum");
  assert.equal(ideas[0].extra, 54);
  assert.equal(ideas[0].left, 7.32);
  assert.equal(ideas[0].visit.start, 540);
  assert.ok(ideas.every((i) => i.v.city === "amsterdam" && i.left >= 0));
  assert.equal(visitIdeas(p, sim, "paris").length, 0);
  assert.deepEqual(p.t.visits, []);
  const tight = withTrip(p, { budget: sim.total + 53.99 });
  const free = visitIdeas(tight, simulate(tight), "amsterdam");
  assert.ok(free.some((i) => i.v.id === "vondelpark"));
  assert.ok(free.every((i) => i.extra === 0));
  const paid = withTrip(tight, { covered: ["Entradas"] });
  assert.ok(
    visitIdeas(paid, simulate(paid), "amsterdam").some(
      (i) => i.v.id === "rijksmuseum" && i.extra === 0,
    ),
  );
});

test("Respeta cierres, no repite visitas y no ofrece una propuesta con conflictos", () => {
  const p = withTrip(example(2), {
    route: ["madrid"],
    visits: ["retiro"],
    days: 1,
  });
  const open = visitIdeas(p, simulate(p), "madrid");
  assert.ok(open.some((i) => i.v.id === "prado"));
  assert.ok(open.every((i) => i.v.id !== "retiro"));
  p.date = "2026-12-25";
  assert.ok(
    !visitIdeas(p, simulate(p), "madrid").some((i) => i.v.id === "prado"),
  );
  p.edits = {
    "new-conferencia": {
      day: 1,
      start: 480,
      duration: 720,
      price: 0,
      title: "Conferencia",
    },
  };
  assert.equal(visitIdeas(p, simulate(p), "madrid").length, 0);
});

test("La salida corta cuenta transporte, límite mensual y margen de vuelta", () => {
  const p = example(1);
  p.s = {
    ...p.s,
    period: "Mensual",
    cap: 25,
    spent: 20,
    local: "Transporte público",
  };
  const choices = visitIdeas(p, simulate(p), "madrid");
  const retiro = choices.find((i) => i.v.id === "retiro");
  assert.ok(retiro);
  assert.equal(retiro.extra, 3.6);
  assert.equal(retiro.left, 1.4);
  assert.ok(!choices.some((i) => i.v.id === "prado"));
  p.s = { ...p.s, classes: [{ day: 1, start: 925, end: 1000 }] };
  assert.equal(visitIdeas(p, simulate(p), "madrid").length, 0);
});

test("Los topes de hospedaje juntos respetan el presupuesto, incluso con gastos imprevistos", () => {
  const p = example(2);
  p.date = "2030-06-01";
  p.edits = {
    "new-actividad": {
      day: 1,
      start: 900,
      duration: 30,
      price: 35,
      title: "Actividad",
    },
  };
  for (const budget of [4000, 2400]) {
    p.t = { ...p.t, budget };
    const sim = simulate(p);
    const nights = destinations(p).map((id) => stayIdea(p, sim, id)!);
    const rooms = nights.reduce((sum, n) => sum + n.ceiling * n.count, 0);
    const total =
      (sim.total -
        sim.costs.Alojamiento -
        sim.costs["Fondo de emergencia"] +
        rooms) *
      (1 + p.t.reserve / 100);
    assert.ok(Math.round(total * 100) / 100 <= budget);
    assert.equal(
      nights.reduce((n, x) => n + x.count, 0),
      14,
    );
    assert.equal(nights[0].checkin, "2030-06-01");
    assert.equal(nights[0].count, 3);
  }
  const home = withTrip(p, { home: "madrid" });
  assert.equal(stayIdea(home, simulate(home), "madrid"), null);
  const paid = withTrip(p, { covered: ["Alojamiento"] });
  assert.equal(stayIdea(paid, simulate(paid), "paris"), null);
  const low = withTrip(p, { budget: 5 });
  assert.equal(stayIdea(low, simulate(low), "paris")?.ceiling, 0);
});

test("Si el presupuesto coincide con el plan, el redondeo del fondo conserva el importe por noche", () => {
  const p = example(2);
  const sim = simulate(p);
  p.t.budget = sim.total;
  const stay = stayIdea(p, sim, "madrid")!;
  assert.equal(stay.ceiling, stay.average);
});

test("En una salida con noche solo se recomienda hospedaje si hay que pagarlo", () => {
  const p = withTrip(example(1), {
    days: 2,
    route: ["madrid"],
    visits: ["retiro"],
  });
  p.s = { ...p.s, nights: 1, cap: 120 };
  assert.equal(stayIdea(p, simulate(p), "madrid"), null);
  p.s.included = false;
  assert.equal(stayIdea(p, simulate(p), "madrid")?.count, 1);
});

test("Solo se comparten ciudad, tamaño del grupo y fechas futuras si se conocen", () => {
  const url = new URL(hotelSearch("amsterdam", 2, "2096-02-28", 2));
  assert.equal(url.searchParams.get("checkout"), "2096-03-01");
  assert.equal(url.searchParams.get("ss"), "Ámsterdam, Países Bajos");
  assert.equal(url.searchParams.get("group_adults"), "2");
  assert.deepEqual(
    [...url.searchParams.keys()],
    ["ss", "group_adults", "checkin", "checkout"],
  );
  for (const date of ["", "2000-12-11"])
    assert.equal(
      new URL(hotelSearch("madrid", 1, date, 1)).searchParams.has("checkin"),
      false,
    );
});
