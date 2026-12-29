import assert from "node:assert/strict";
import test from "node:test";
import { budgetBreakdown, budgetPDF } from "../src/services/export";
import { simulate } from "../src/engine/schedule";
import { dailyForecast } from "../src/engine/spending";
import { example, withTrip } from "../src/models/plan";
import { budgetDays } from "../src/services/agenda";

test("El presupuesto cierra al céntimo por grupo, persona y día para las tres monedas", () => {
  for (const currency of ["EUR", "USD", "PEN"] as const) {
    const p = withTrip(
      { ...example(2), currency },
      {
        travelers: 3,
        covered: ["Transporte urbano"],
        shopping: 13.21,
        extras: 9.07,
      },
    );
    const sim = simulate(p);
    const summary = budgetBreakdown(p, sim);
    assert.equal(
      summary.total,
      Math.round(sim.total * p.rates[currency] * 100),
    );
    assert.equal(
      summary.rows.reduce((n, r) => n + r.group, 0),
      summary.total,
    );
    assert.equal(
      summary.rows.reduce((n, r) => n + r.individual, 0),
      summary.perPerson,
    );
    assert.equal(
      summary.rows.reduce((n, r) => n + Math.round(r.percent * 10), 0),
      1000,
    );
    assert.equal(
      summary.days.reduce((n, d) => n + d.amount, 0),
      summary.total,
    );
    const daily = dailyForecast(p, sim);
    for (const { day, cumulative, amount } of summary.days) {
      assert.ok(amount >= 0);
      assert.equal(
        cumulative,
        Math.round(daily[day - 1] * p.rates[currency] * 100 + 1e-7),
      );
    }
    const row = summary.rows.find((r) => r.name === "Transporte urbano");
    assert.ok(row?.covered);
    assert.equal(row.group, 0);
  }
});

test("La salida usa el saldo mensual, admite una visita gratuita y cabe en una página", async () => {
  const p = withTrip(example(1), { visits: ["retiro"] });
  p.s = { ...p.s, period: "Mensual", cap: 75.5, spent: 65.25 };
  const sim = simulate(p);
  const summary = budgetBreakdown(p, sim);
  assert.equal(summary.budget, 1025);
  assert.equal(summary.total, 0);
  assert.ok(summary.rows.every((r) => r.percent === 0));
  const pdf = await budgetPDF(p, sim);
  assert.equal(pdf.getNumberOfPages(), 1);
  assert.equal(
    new TextDecoder().decode(pdf.output("arraybuffer").slice(0, 5)),
    "%PDF-",
  );
});

test("El desglose diario se pagina para viajes largos y acepta importes elevados", async () => {
  const p = withTrip(
    { ...example(2), date: "2027-01-08", currency: "USD" },
    { days: 60, travelers: 30, extras: 9999999.99, budget: 10000000 },
  );
  const sim = simulate(p);
  const summary = budgetBreakdown(p, sim);
  assert.ok(summary.total > summary.budget);
  assert.equal(summary.days.length, 60);
  assert.equal(summary.days.at(-1)?.cumulative, summary.total);
  const pdf = await budgetPDF(p, sim);
  // Además del resumen y sus cuatro tablas se imprimen los conceptos.
  assert.ok(pdf.getNumberOfPages() > 5 && pdf.getNumberOfPages() <= 15);
});

test("El detalle del grupo enumera cada gasto y cierra con la curva S sin asignar un presupuesto ficticio", () => {
  for (const currency of ["EUR", "PEN", "USD"] as const) {
    const p = withTrip(
      {
        ...example(0),
        currency,
        edits: {
          "new-taxi": {
            title: "Taxi al hotel",
            day: 1,
            start: 1100,
            duration: 30,
            price: 12.25,
          },
        },
      },
      {
        budget: 0,
        days: 5,
        route: ["madrid", "paris"],
        visits: ["prado", "louvre"],
        tickets: { prado: 3 },
        travelers: 2,
        shopping: 13.37,
      },
    );
    const sim = simulate(p);
    const summary = budgetBreakdown(p, sim);
    const days = budgetDays(p, sim);
    assert.equal(summary.hasBudget, false);
    assert.deepEqual(
      days.map((d) => d.lines.reduce((sum, l) => sum + (l.cents ?? 0), 0)),
      summary.days.map((d) => d.amount),
    );
    const names = days.flatMap((d) => d.lines.map((l) => l.title));
    for (const title of [
      "Desayuno",
      "Almuerzo",
      "Cena",
      "Taxi al hotel",
      "Museo del Prado · 3 entradas",
      "Alojamiento en Madrid",
      "Otros gastos y reserva",
    ])
      assert.ok(names.includes(title), title);
    assert.ok(names.some((s) => s.includes("de Madrid a")));
  }
});
