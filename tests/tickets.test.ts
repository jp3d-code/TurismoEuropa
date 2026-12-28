import { test } from "node:test";
import assert from "node:assert/strict";
import {
  example,
  readShare,
  schema,
  share,
  withTrip,
} from "../src/models/plan";
import { simulate } from "../src/engine/schedule";
import { dailyForecast } from "../src/engine/spending";
import { ticketCount, withTicketCount } from "../src/engine/tickets";
import { budgetBreakdown } from "../src/services/export";

function madrid() {
  return withTrip(example(0), {
    days: 2,
    route: ["madrid"],
    visits: ["prado", "retiro"],
  });
}

test("Cada visita usa una entrada por viajero hasta que se cambia la cantidad", () => {
  const one = madrid();
  assert.equal(ticketCount(one.t, "prado"), 1);
  const group = withTrip(one, { travelers: 3 });
  const before = simulate(group);
  const adjusted = withTicketCount(group, "prado", 2);
  const after = simulate(adjusted);
  assert.equal(ticketCount(adjusted.t, "retiro"), 3);
  assert.equal(ticketCount(group.t, "prado"), 3);
  assert.equal(before.costs.Entradas, 45);
  assert.equal(after.costs.Entradas, 30);
  assert.equal(after.items.find((a) => a.pid === "prado")?.price, 30);
  assert.equal(after.costs.Alimentación, before.costs.Alimentación);
  assert.equal(after.costs.Alojamiento, before.costs.Alojamiento);
  assert.equal(
    after.costs["Transporte urbano"],
    before.costs["Transporte urbano"],
  );
  assert.equal(after.total, Math.round((before.total - 15 * 1.08) * 100) / 100);
  assert.equal(dailyForecast(adjusted, after).at(-1), after.total);
  const reset = withTicketCount(adjusted, "prado", 3);
  assert.equal(ticketCount(withTrip(reset, { travelers: 4 }).t, "prado"), 4);
});

test("El presupuesto de dos ciudades combina cantidades por visita y coincide con el PDF", () => {
  const plan = withTicketCount(
    withTicketCount(
      withTrip(example(0), {
        route: ["madrid", "barcelona"],
        visits: ["prado", "sagrada-familia"],
        travelers: 2,
        days: 5,
      }),
      "prado",
      3,
    ),
    "sagrada-familia",
    1,
  );
  const sim = simulate(plan);
  assert.deepEqual(sim.issues, []);
  assert.equal(sim.costs.Entradas, 15 * 3 + 26);
  assert.equal(
    sim.items.filter((a) => a.pid).reduce((sum, a) => sum + a.price, 0),
    sim.costs.Entradas,
  );
  assert.equal(
    budgetBreakdown(plan, sim).rows.find((r) => r.name === "Entradas")?.group,
    7100,
  );
});

test("Un cambio de entradas actualiza el saldo y el tiempo de la salida queda intacto", () => {
  const weekend = example(1);
  const base = withTrip(
    { ...weekend, s: { ...weekend.s, start: 600, end: 1180, cap: 20 } },
    { visits: ["prado"], route: ["madrid"] },
  );
  const first = simulate(base);
  const second = simulate(withTicketCount(base, "prado", 2));
  assert.equal(first.o.compatible, true);
  assert.equal(second.o.compatible, false);
  assert.equal(second.o.back, first.o.back);
  assert.equal(second.costs.Entradas, 30);
  assert.equal(second.items.find((a) => a.pid === "prado")?.price, 30);
  assert.ok(second.issues.some((reason) => reason.includes("Faltan")));
});

test("El número de asistentes no añade costos a entradas gratis ni cubiertas", () => {
  const plan = withTicketCount(madrid(), "retiro", 4);
  assert.equal(simulate(plan).costs.Entradas, 15);
  for (const mode of ["tour", "study"] as const) {
    const covered = withTrip({ ...plan, mode }, { covered: ["Entradas"] });
    const result = simulate(withTicketCount(covered, "prado", 30));
    assert.equal(result.costs.Entradas, 0);
    assert.ok(result.items.filter((a) => a.pid).every((a) => a.price === 0));
  }
});

test("Restaurar la tarifa de una visita conserva el horario y título editados", () => {
  const p = madrid();
  const visit = simulate(p).items.find((a) => a.pid === "prado")!;
  const edit = {
    start: visit.start + 5,
    duration: visit.duration - 5,
    day: visit.day,
    title: "Visita especial",
    price: 24,
  };
  const changed = { ...p, edits: { [visit.id]: edit } };
  assert.equal(simulate(changed).costs.Entradas, 24);
  const reset = withTicketCount(changed, "prado", 2, {
    activityId: visit.id,
    unitPrice: 15,
  });
  assert.deepEqual(reset.edits[visit.id], { ...edit, price: 30 });
  assert.equal(simulate(reset).costs.Entradas, 30);
  assert.equal(changed.edits[visit.id].price, 24);
});

test("Las cantidades viajan con el plan y se rechazan las no válidas", () => {
  const p = madrid();
  const updated = withTicketCount(p, "prado", 4);
  assert.equal(ticketCount(readShare(share(updated)).t, "prado"), 4);
  for (const n of [0, -1, 0.8, 31, NaN]) {
    assert.equal(withTicketCount(p, "prado", n), p);
    assert.equal(
      schema.safeParse(withTrip(p, { tickets: { prado: n } })).success,
      false,
    );
  }
  assert.equal(
    schema.safeParse(withTrip(p, { tickets: { "sin-visita": 3 } })).success,
    false,
  );
});
