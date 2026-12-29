import { categories } from "../engine/trip";
import { limit } from "../engine/outing";
import { dailyForecast } from "../engine/spending";
import type { Plan } from "../models/plan";
import type { Simulation } from "../engine/schedule";

export function incomplete(p: Plan, sim: Simulation) {
  if (p.mode === "study")
    return (
      sim.o.unknown || sim.issues.some((s) => s.startsWith("Sin transporte"))
    );
  return sim.r.reasons.some((s) => s.includes("parcial"));
}

// Helvetica estándar de PDF usa WinAnsi. Se conservan la ñ y las tildes,
// se transliteran otras letras latinas y se evitan glifos de control.
export function printable(input: string) {
  return input
    .replaceAll("→", "a")
    .replaceAll("Ł", "L")
    .replaceAll("ł", "l")
    .replace(/\s+/gu, " ")
    .replace(
      /[^ -~\u00A0-\u00FF€–—]/gu,
      (letter) => letter.normalize("NFD").replace(/[^ -~]/gu, "") || "?",
    );
}

// Asigna los céntimos sobrantes a los mayores residuos tras la conversión.
// Así las columnas del PDF suman exactamente el importe del resumen.
function apportion(units: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum) return weights.map(() => 0);
  const amounts = weights.map((w) => (w / sum) * units);
  const whole = amounts.map(Math.floor);
  const remaining = units - whole.reduce((a, b) => a + b, 0);
  const order = amounts
    .map((v, i) => ({ i, remainder: v - whole[i] }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { i } of order.slice(0, remaining)) whole[i]++;
  return whole;
}

export function budgetBreakdown(p: Plan, sim: Simulation) {
  const budget = p.mode === "study" ? limit(p.s) : p.t.budget;
  const cents = (euros: number) => {
    const value = euros * p.rates[p.currency] * 100;
    return Math.round(value + Number.EPSILON * value);
  };
  const total = cents(sim.total);
  const perPerson = cents(sim.total / p.t.travelers);
  const costs = categories.map((key) => sim.costs[key]);
  const group = apportion(total, costs);
  const individual = apportion(perPerson, costs);
  const shares = apportion(1000, costs);
  const cumulative = dailyForecast(p, sim).map(cents);
  return {
    hasBudget: p.mode === "study" || p.t.budget > 0,
    budget: cents(budget),
    total,
    perPerson,
    mean: cents(sim.total / p.t.days),
    rows: categories.map((name, i) => ({
      name,
      group: group[i],
      individual: individual[i],
      percent: shares[i] / 10,
      covered: p.t.covered.includes(name),
    })),
    days: cumulative.map((amount, i) => ({
      day: i + 1,
      amount: amount - (cumulative[i - 1] ?? 0),
      cumulative: amount,
    })),
  };
}
