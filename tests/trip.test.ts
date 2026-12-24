import test from "node:test";
import assert from "node:assert/strict";
import { cities, places } from "../src/data/catalog";
import { simulate } from "../src/engine/schedule";
import { example } from "../src/models/plan";
import { expenseCSV, itineraryPDF } from "../src/services/export";
import {
  alternatives,
  calculate,
  categories,
  connection,
  defaults,
  kmBetween,
  modes,
  profiles,
  type Trip,
} from "../src/engine/trip";

const vacation: Trip = {
  ...defaults,
  route: ["madrid", "barcelona", "paris", "amsterdam", "venecia", "roma"],
  travelers: 2,
  days: 15,
  budget: 4000,
};
const solo: Trip = { ...defaults, route: ["madrid"], days: 2, reserve: 0 };

test("distancia de gran círculo, identidad y simetría", () => {
  for (const a of cities) {
    assert.equal(kmBetween(a, a), 0);
    for (const b of cities) assert.equal(kmBetween(a, b), kmBetween(b, a));
  }
  const d = kmBetween(
    cities.find((c) => c.id === "madrid")!,
    cities.find((c) => c.id === "barcelona")!,
  );
  assert.ok(d > 490 && d < 520);
});

test("Dijkstra suma todas las partes de un viaje con transbordo y respeta los modos", () => {
  const rail = connection("madrid", "amsterdam", ["tren"]);
  assert.ok(rail.length > 1);
  assert.equal(rail[0].from, "madrid");
  assert.equal(rail.at(-1)?.to, "amsterdam");
  for (const [i, e] of rail.entries()) {
    assert.equal(e.mode, "tren");
    assert.equal(e.total, e.access + e.wait + e.minutes + e.exit);
    assert.ok(e.km > 0 && e.price > 0 && e.minutes > 0);
    if (i) assert.equal(e.from, rail[i - 1].to);
  }
  assert.deepEqual(connection("madrid", "reikiavik", ["tren", "autobús"]), []);
  assert.equal(connection("londres", "dublin", ["ferry"])[0].mode, "ferry");
  assert.equal(connection("madrid", "reikiavik", modes)[0].mode, "avión");
});

test("el ejemplo C ofrece cuatro alternativas distintas y viables, sin vuelos desde Lima", () => {
  const options = alternatives(vacation);
  assert.deepEqual(
    options.map((o) => o.profile),
    profiles,
  );
  assert.equal(new Set(options.map((o) => JSON.stringify(o.legs))).size, 4);
  for (const o of options) {
    assert.ok(o.feasible && o.total <= 4000);
    assert.equal(
      o.daysByCity.reduce((a, b) => a + b, 0),
      15,
    );
    assert.ok(o.daysByCity.every((d) => d > 0));
    assert.equal(o.legs[0][0].from, "madrid");
    assert.equal(o.legs.at(-1)?.at(-1)?.to, "roma");
    assert.equal(
      o.legs.flat().reduce((a, e) => a + e.price * 2, 0),
      o.costs.Transporte,
    );
    assert.equal(
      Math.round((o.legs.flat().reduce((a, e) => a + e.total, 0) / 60) * 100) /
        100,
      o.travelHours,
    );
    for (const scale of [o.fatigue, o.risk, o.satisfaction, o.comfort]) {
      assert.ok(scale >= 0 && scale <= 100);
    }
    assert.deepEqual(
      calculate({ ...vacation, profile: o.profile, route: o.route }).legs,
      o.legs,
    );
  }
  const [cheap, balanced, fast, comfortable] = options;
  assert.ok(cheap.total < balanced.total);
  assert.ok(fast.travelHours < balanced.travelHours);
  assert.ok(comfortable.comfort > fast.comfort);
});

test("añadir, mover y quitar una ciudad recalcula conexiones y gastos sin mutar el original", () => {
  const route = ["madrid", "paris", "roma"];
  const original = calculate({ ...vacation, route });
  const next = [...route, "barcelona"];
  const added = calculate({ ...vacation, route: next });
  const moved = calculate({
    ...vacation,
    route: ["madrid", "barcelona", "paris", "roma"],
  });
  assert.notEqual(original.total, added.total);
  assert.notEqual(moved.total, added.total);
  assert.notEqual(moved.travelHours, added.travelHours);
  assert.deepEqual(
    calculate({ ...vacation, route: next.slice(0, -1) }),
    original,
  );
  assert.deepEqual(route, ["madrid", "paris", "roma"]);
});

test("el vecino más cercano y 2-opt conservan extremos incluso en una ruta circular", () => {
  const t = {
    ...vacation,
    route: ["madrid", "roma", "barcelona", "paris", "madrid"],
  };
  const ordered = calculate(t, true);
  assert.equal(ordered.route[0], "madrid");
  assert.equal(ordered.route.at(-1), "madrid");
  assert.deepEqual([...ordered.route].sort(), [...t.route].sort());
  assert.ok(ordered.score < calculate(t).score);
});

test("solo permitir descartes opcionales al optimizar y mantener las fechas", () => {
  const t = {
    ...vacation,
    route: ["madrid", "paris", "roma"],
    days: 2,
    optional: ["paris"],
    visits: ["eiffel"],
  };
  const fixed = calculate(t);
  assert.ok(!fixed.feasible);
  assert.ok(fixed.reasons.some((r) => r.includes("día")));
  assert.equal(
    fixed.daysByCity.reduce((a, b) => a + b, 0),
    2,
  );
  const optimized = calculate(t, true);
  assert.ok(optimized.feasible);
  assert.deepEqual(optimized.route, ["madrid", "roma"]);
  assert.ok(optimized.warnings.some((w) => w.includes("París")));
  assert.ok(!calculate({ ...t, optional: [] }, true).feasible);
});

test("las restricciones de transporte y presupuesto excluyen planes sin solución", () => {
  const impossible: Trip = { ...vacation, modes: [] };
  assert.deepEqual(alternatives(impossible), []);
  assert.match(calculate(impossible).reasons[0], /Sin conexión/);
  assert.deepEqual(alternatives({ ...vacation, budget: 500 }), []);
  const shortfall = calculate({ ...vacation, budget: 1800 });
  assert.ok(!shortfall.feasible && shortfall.savings.length > 0);
  assert.match(shortfall.savings[0], /€/);
  assert.ok(shortfall.reasons.some((r) => r.includes("presupuesto")));
});

test("priorizar la rapidez y cambiar el ritmo altera los cálculos", () => {
  const base = calculate(vacation);
  const fast = calculate({
    ...vacation,
    weights: { ...vacation.weights, speed: 100 },
  });
  const slow = calculate({ ...vacation, pace: "Tranquilo" });
  assert.ok(fast.travelHours < base.travelHours);
  assert.ok(slow.tourismHours < base.tourismHours);
  assert.ok(calculate({ ...vacation, sleep: 6 }).fatigue > base.fatigue);
});

test("presupuesto del grupo, reserva y gastos cubiertos, sin doble cobro en casa", () => {
  const out = calculate({
    ...solo,
    travelers: 2,
    home: "madrid",
    covered: ["Alimentación", "Compras"],
    shopping: 45,
    extras: 6,
    reserve: 10,
  });
  assert.equal(out.costs.Alojamiento, 0);
  assert.equal(out.costs.Alimentación, 0);
  assert.equal(out.costs.Compras, 0);
  assert.equal(out.costs.Extras, 6);
  assert.equal(out.costs["Transporte urbano"], 20.8);
  assert.equal(out.costs["Fondo de emergencia"], 2.68);
  assert.equal(out.total, 29.48);
  assert.equal(out.daily, 14.74);
  assert.equal(out.perPerson, 14.74);
  assert.equal(
    Math.round(categories.reduce((n, k) => n + out.costs[k], 0) * 100),
    2948,
  );
  assert.ok(calculate(solo).costs.Alojamiento > 0);
  assert.equal(calculate({ ...solo, days: 1 }).costs.Alojamiento, 0);
});

test("la gratuidad de entrada no elimina el transporte y no se presupone un descuento", () => {
  const garden = calculate({ ...solo, visits: ["retiro"] });
  assert.equal(garden.costs.Entradas, 0);
  assert.ok(garden.costs["Transporte urbano"] > 0);
  const prado = calculate({ ...solo, travelers: 2, visits: ["prado"] });
  assert.equal(prado.costs.Entradas, 30);
  const covered = calculate({
    ...solo,
    visits: ["prado"],
    covered: ["Entradas"],
  });
  assert.equal(covered.costs.Entradas, 0);
});

test("una tarifa desconocida sin estimación impide presentar un total como viable", () => {
  const garden = places.find((p) => p.id === "retiro")!;
  const original = { ...garden };
  try {
    delete garden.price;
    garden.estimate = null;
    const open = calculate({ ...solo, visits: [garden.id] });
    assert.ok(!open.feasible);
    assert.match(open.reasons.join(" "), /tarifa/);
    garden.estimate = 11;
    const estimated = calculate({ ...solo, visits: [garden.id] });
    assert.equal(estimated.costs.Entradas, 11);
    assert.ok(estimated.warnings.some((w) => w.includes("estimada")));
    garden.opening = [800, 801];
    const closed = calculate({ ...solo, visits: [garden.id] });
    assert.ok(!closed.feasible);
    assert.match(closed.reasons.join(" "), /apertura/);
  } finally {
    Object.assign(garden, original);
  }
});

test("el CSV refleja la moneda seleccionada y excluye las entradas libres del usuario", () => {
  const p = example(2);
  p.origin = "=FÓRMULA";
  p.currency = "PEN";
  p.rates = { ...p.rates, PEN: 4.11 };
  const sim = simulate(p);
  const csv = expenseCSV(p, sim);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.ok(!csv.includes(p.origin));
  const rows = csv
    .trim()
    .split("\r\n")
    .map((row) => row.split(";"));
  assert.equal(rows.length, categories.length + 2);
  const total = rows.at(-1)!;
  assert.equal(total[0], "Total");
  assert.equal(total[1], "PEN");
  assert.equal(
    total[2],
    (sim.total * p.rates.PEN).toFixed(2).replace(".", ","),
  );
  assert.equal(
    total[3],
    ((sim.total * p.rates.PEN) / p.t.travelers).toFixed(2).replace(".", ","),
  );
});

test("la salida cabe en una hoja y los 15 días producen un PDF paginado", async () => {
  const madrid = example(1);
  madrid.t.visits = ["retiro"];
  const short = await itineraryPDF(madrid, simulate(madrid));
  assert.equal(short.getNumberOfPages(), 1);
  const trip = example(2);
  const long = await itineraryPDF(trip, simulate(trip));
  assert.ok(long.getNumberOfPages() > 1);
  assert.equal(
    new TextDecoder().decode(long.output("arraybuffer").slice(0, 5)),
    "%PDF-",
  );
});
