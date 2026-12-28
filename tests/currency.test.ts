import test from "node:test";
import assert from "node:assert/strict";
import { cities } from "../src/data/catalog";
import {
  destinationCurrency,
  localAmount,
  localFee,
} from "../src/models/currency";
import { initial, place, fmt, type Plan } from "../src/models/plan";

test("La moneda local cubre todas las ciudades del catálogo", () => {
  const outsideEuro = new Map([
    ["Polonia", "PLN"],
    ["Reino Unido", "GBP"],
    ["Suiza", "CHF"],
    ["Chequia", "CZK"],
    ["Hungría", "HUF"],
    ["Suecia", "SEK"],
    ["Dinamarca", "DKK"],
    ["Noruega", "NOK"],
    ["Islandia", "ISK"],
  ]);
  for (const c of cities) {
    const local = destinationCurrency(c.id);
    assert.ok(local && local.rate > 0, c.name);
    assert.equal(local.code, outsideEuro.get(c.country) ?? "EUR", c.name);
    const formatted = localAmount(10, c.id, initial);
    assert.ok(
      formatted.includes(local.code === "EUR" ? "€" : local.code),
      c.name,
    );
  }
});

test("Copérnico se estima en eslotis sin convertir la estimación en tarifa oficial", () => {
  const v = place("copernico");
  assert.equal(v.price, undefined);
  assert.match(localFee(v, initial), /^≈ 48,67\sPLN$/);
  assert.match(localFee(v, initial, true), /^≈ 48,67\sPLN \(11\s€\)$/);
  assert.match(localFee({ ...v, price: 10 }, initial), /^≈ 44,24\sPLN$/);
  assert.equal(localFee({ ...v, estimate: null }, initial), "Por confirmar");
  assert.equal(localFee({ ...v, price: 0 }, initial), "Gratis");
});

test("Los cambios personalizados solo afectan a la equivalencia del plan", () => {
  const p: Plan = {
    ...initial,
    currency: "PEN",
    rates: { ...initial.rates, PEN: 4 },
  };
  const v = place("copernico");
  assert.equal(localFee(v, p), localFee(v, initial));
  assert.match(localFee(v, p, true), /^≈ 48,67\sPLN \(44\sPEN\)$/);
  assert.equal(localFee(place("prado"), initial, true), fmt(15, initial));
  assert.match(localFee(place("prado"), p, true), /^15\s€ \(60\sPEN\)$/);
  assert.equal(localAmount(8, "", p, true), fmt(8, p));
});
