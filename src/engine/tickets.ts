import type { Plan } from "../models/plan";
import type { Trip } from "./trip";

export function ticketCount(t: Trip, id: string): number {
  return t.tickets?.[id] ?? t.travelers;
}

// La compra de entradas es independiente del grupo que comparte el transporte.
// Si coincide con el número de viajeros, vuelve a seguir al grupo.
export function withTicketCount(
  plan: Plan,
  id: string,
  count: number,
  edited?: { activityId: string; unitPrice: number },
): Plan {
  if (!Number.isInteger(count) || count < 1 || count > 30) return plan;
  const tickets = { ...plan.t.tickets };
  if (count === plan.t.travelers) delete tickets[id];
  else tickets[id] = count;
  const t = { ...plan.t, tickets };
  if (!edited || !plan.edits[edited.activityId]) return { ...plan, t };
  const { activityId, unitPrice } = edited;
  return {
    ...plan,
    t,
    edits: {
      ...plan.edits,
      [activityId]: {
        ...plan.edits[activityId],
        price: Math.round(count * unitPrice * 100) / 100,
      },
    },
  };
}
