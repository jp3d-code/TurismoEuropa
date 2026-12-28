import assert from "node:assert/strict";
import test from "node:test";
import { example } from "../src/models/plan";
import { planForStops, queryFromPlan } from "../src/models/trip-query";
import { addStop, setEndpoint } from "../src/models/stops";

test("Las visitas de mapa o catálogo conservan ciudades, fechas y compromisos del borrador", () => {
  const p = example(0);
  const draft = {
    ...queryFromPlan(p),
    startCity: "barcelona",
    returnCity: "paris",
    startDays: 2,
    endDays: 1,
    start: "2027-04-06",
    end: "2027-04-15",
    travelers: 2,
    required: ["sagrada-familia", "eiffel"],
  };
  const base = planForStops(p, draft);
  const first = addStop(base.t, "roma", "coliseo");
  const next = addStop(first, "madrid", "prado");
  assert.deepEqual(base.t.route, ["barcelona", "paris"]);
  assert.deepEqual(first.route, ["barcelona", "roma", "paris"]);
  assert.deepEqual(next.route, ["barcelona", "roma", "madrid", "paris"]);
  assert.deepEqual(next.visits, [
    "sagrada-familia",
    "eiffel",
    "coliseo",
    "prado",
  ]);
  assert.equal(next.travelers, 2);
  assert.equal(next.days, 10);
  assert.deepEqual(next.calendar, base.t.calendar);
  assert.deepEqual(addStop(next, "madrid", "prado"), next);
});

test("El simulador diferencia un circuito de un vuelo con solo la ciudad de regreso", () => {
  const home = setEndpoint(example(0).t, "paris", true);
  assert.equal(home.calendar?.startCity, "");
  const direct = addStop(home, "barcelona");
  assert.deepEqual(direct.route, ["barcelona", "paris"]);
  assert.equal(direct.calendar?.startCity, "barcelona");
  const loop = setEndpoint(home, "paris", false);
  assert.deepEqual(loop.route, ["paris"]);
  const away = addStop(loop, "barcelona", "sagrada-familia");
  assert.deepEqual(away.route, ["paris", "barcelona", "paris"]);
  const next = addStop(away, "madrid", "prado");
  assert.deepEqual(next.route, ["paris", "barcelona", "madrid", "paris"]);
  assert.deepEqual(next.visits, ["sagrada-familia", "prado"]);
  assert.deepEqual(next.calendar, loop.calendar);
});

test("Agregar una ciudad a un itinerario sin calendario respeta los extremos y no lo convierte en otro tipo de viaje", () => {
  const trip = example(2).t;
  const next = addStop(trip, "florencia");
  assert.deepEqual(next.route, [
    ...trip.route.slice(0, -1),
    "florencia",
    "roma",
  ]);
  assert.equal(next.calendar, undefined);
});
