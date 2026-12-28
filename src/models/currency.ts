import type { Place } from "../data/catalog";
import { city, fmt, type Plan } from "./plan";

// Unidades de moneda local por euro. La referencia fija permite usar la guía
// sin conexión y no modifica los importes en euros del motor de planificación.
export const exchangeSource = {
  date: "24 dic 2026",
  url: "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.es.html",
};
const perEuro = {
  EUR: 1,
  CHF: 0.9249,
  CZK: 24.493,
  DKK: 7.4748,
  GBP: 0.83718,
  HUF: 365.58,
  ISK: 135.8,
  NOK: 10.664,
  PLN: 4.4243,
  SEK: 11.238,
};
type Currency = keyof typeof perEuro;
const currencies: Record<string, Currency | undefined> = {
  Alemania: "EUR",
  Austria: "EUR",
  Bélgica: "EUR",
  Chequia: "CZK",
  Croacia: "EUR",
  Dinamarca: "DKK",
  España: "EUR",
  Finlandia: "EUR",
  Francia: "EUR",
  Grecia: "EUR",
  Hungría: "HUF",
  Irlanda: "EUR",
  Islandia: "ISK",
  Italia: "EUR",
  Noruega: "NOK",
  "Países Bajos": "EUR",
  Polonia: "PLN",
  Portugal: "EUR",
  "Reino Unido": "GBP",
  Suecia: "SEK",
  Suiza: "CHF",
};

export function destinationCurrency(cityId: string) {
  const code = currencies[city(cityId)?.country];
  return code && { code, rate: perEuro[code] };
}

const formatters = new Map<Currency, Intl.NumberFormat>();
export function localAmount(
  euros: number,
  cityId: string,
  p: Plan,
  equivalent = false,
) {
  const currency = destinationCurrency(cityId);
  if (!currency || currency.code === p.currency) return fmt(euros, p);
  const { code, rate } = currency;
  let formatter = formatters.get(code);
  if (!formatter) {
    formatter = new Intl.NumberFormat("es-ES", {
      style: "currency",
      currency: code,
      currencyDisplay: code === "EUR" ? "symbol" : "code",
      minimumFractionDigits: 0,
    });
    formatters.set(code, formatter);
  }
  const local = formatter.format(euros * rate);
  return equivalent ? local + " (" + fmt(euros, p) + ")" : local;
}

export function localVisitCost(
  v: Place,
  euros: number,
  p: Plan,
  equivalent = false,
) {
  const approximate =
    v.price == null || destinationCurrency(v.city)?.code !== "EUR";
  return (approximate ? "≈ " : "") + localAmount(euros, v.city, p, equivalent);
}

export function localFee(v: Place, p: Plan, equivalent = false) {
  if (v.price === 0) return "Gratis";
  const euros = v.price ?? v.estimate;
  if (euros == null) return "Por confirmar";
  return localVisitCost(v, euros, p, equivalent);
}
