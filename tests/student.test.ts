import test from "node:test";
import assert from "node:assert/strict";
import { discover } from "../src/services/discover";
import { blank } from "../src/state/store";
import { outing, limit } from "../src/engine/outing";
import { simulate } from "../src/engine/schedule";
import { example, place, readShare, share, schema } from "../src/models/plan";
import { expenseCSV } from "../src/services/export";
const madrid = example(1);
const retiro = place("retiro"),
  prado = place("prado");
test("Los planes de Madrid tienen regreso antes de 17:45 y un máximo de 15 €", () => {
  const all = discover(madrid, blank);
  const allowed = all.filter((x) => x.o?.compatible);
  assert.ok(allowed.length >= 2);
  assert.ok(allowed.every((x) => x.o!.back <= 1065 && x.o!.total <= 15));
  const good = outing(madrid, [retiro]);
  assert.equal(good.confirmed, true);
  assert.equal(good.back, 1015);
  assert.equal(good.total, 0);
  assert.equal(good.stops.at(-1)?.duration, 15);
});
test("Distingue exceso de tiempo, de presupuesto y conflicto con clase, incluida la holgura", () => {
  const late = outing({ ...madrid, s: { ...madrid.s, end: 1020 } }, [retiro]);
  assert.equal(late.compatible, false);
  assert.equal(late.late, 10);
  const expensive = outing({ ...madrid, s: { ...madrid.s, cap: 14 } }, [prado]);
  assert.equal(expensive.compatible, false);
  assert.equal(expensive.over, 1);
  const busy = outing(
    {
      ...madrid,
      s: { ...madrid.s, classes: [{ day: 1, start: 1020, end: 1080 }] },
    },
    [retiro],
  );
  assert.equal(busy.compatible, false);
  assert.match(busy.errors.join(" "), /clase/);
});
test("El acceso gratis no cancela el transporte. Solo se descuentan partidas ya cubiertas", () => {
  const p = {
    ...madrid,
    s: { ...madrid.s, local: "Transporte público" as const },
  };
  const o = outing(p, [retiro]);
  assert.equal(o.costs.Entradas, 0);
  assert.equal(o.total, 3.6);
  assert.equal(o.confirmed, false);
  assert.equal(
    outing({ ...p, t: { ...p.t, covered: ["Transporte urbano"] } }, [retiro])
      .total,
    0,
  );
  assert.equal(
    outing({ ...p, t: { ...p.t, covered: ["Entradas"] } }, [retiro]).total,
    3.6,
  );
});
test("Ni el descuento ni la franja gratuita se dan por supuestos. Se respeta el cierre", () => {
  assert.equal(outing(madrid, [prado]).total, 15);
  assert.equal(
    outing({ ...madrid, date: "2026-12-25" }, [prado]).compatible,
    false,
  );
  assert.equal(
    outing({ ...madrid, date: "2026-12-24" }, [prado]).compatible,
    false,
  );
  assert.equal(
    outing(madrid, [{ ...retiro, price: undefined, estimate: null }])
      .compatible,
    false,
  );
  assert.equal(
    outing(madrid, [{ ...retiro, opening: undefined, id: "sin-horario" }])
      .confirmed,
    false,
  );
  assert.equal(
    outing(madrid, [{ ...retiro, booking: "Reserva obligatoria" }]).confirmed,
    false,
  );
});
test("Comidas y disponibilidad mensual afectan a la salida y evitan el doble cobro en la base", () => {
  const p = {
    ...madrid,
    s: { ...madrid.s, period: "Mensual" as const, spent: 7, meals: 1 },
  };
  assert.equal(limit(p.s), 8);
  const o = outing(p, [retiro]);
  assert.equal(o.back, 1060);
  assert.equal(o.costs.Alojamiento, 0);
  assert.equal(o.compatible, false);
});
test("La coincidencia exacta de ciudad prevalece sobre palabras en descripciones", () => {
  const matches = discover(example(0), { ...blank, q: "Paris" });
  assert.ok(matches.length >= 3);
  assert.ok(matches.every((m) => m.v.city === "paris"));
  assert.ok(
    discover(madrid, { ...blank, onlyKnown: true }).every(
      (x) => x.o?.confirmed,
    ),
  );
});
test("La configuración compartida omite los datos privados y rechaza identificadores desconocidos", () => {
  const p = {
    ...madrid,
    origin: "Privado",
    date: "2026-12-24",
    s: {
      ...madrid.s,
      point: "Mapa" as const,
      coords: { lat: 40, lng: -3 },
      classes: [{ day: 1, start: 100, end: 120 }],
      spent: 5,
    },
    edits: {
      "new-1": {
        day: 1,
        start: 120,
        duration: 15,
        title: "Clase privada",
        price: 0,
      },
    },
  };
  const publicPlan = readShare(share(p));
  assert.equal(publicPlan.origin, "");
  assert.equal(publicPlan.date, "");
  assert.deepEqual(publicPlan.edits, {});
  assert.deepEqual(publicPlan.s.classes, []);
  assert.equal(publicPlan.s.point, "Estación");
  assert.equal(publicPlan.s.coords, null);
  assert.throws(() => readShare("#viaje=###"));
  assert.throws(() =>
    schema.parse({ ...p, t: { ...p.t, route: ["inexistente"] } }),
  );
  assert.throws(() => schema.parse({ ...p, t: { ...p.t, travelers: -1 } }));
  const csv = expenseCSV(p, simulate(p));
  assert.doesNotMatch(csv, /Privado|Clase privada/);
});

test("Fin de semana, alojamiento propio y trayectos interurbanos pendientes de confirmación", () => {
  const p = {
    ...madrid,
    t: { ...madrid.t, days: 2, budget: 320 },
    s: { ...madrid.s, start: 480, end: 1320, nights: 1, cap: 320, meals: 3 },
  };
  const local = outing(p, [retiro]);
  assert.equal(local.costs.Alojamiento, 0);
  const trip = outing(p, [place("sagrada-familia")]);
  assert.ok(trip.costs.Alojamiento > 0);
  assert.ok(trip.costs.Transporte > 0);
  assert.equal(trip.legs.length, 2);
  assert.ok(trip.back > 1440 && trip.back <= trip.deadline);
  assert.equal(trip.confirmed, false);
  assert.ok(trip.pending.length);
  assert.ok(
    trip.stops.some((x) => x.kind === "descanso" && x.duration === 480),
  );
});
