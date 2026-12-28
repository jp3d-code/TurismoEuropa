import { addDate, city, fmt, place, type Plan } from "../models/plan";
import { categories } from "../engine/trip";
import type { Simulation } from "../engine/schedule";
import { ticketCount } from "../engine/tickets";
import { budgetBreakdown, incomplete, printable } from "./pdf-common";
import { itineraryPDF } from "./itinerary";

export { budgetBreakdown, itineraryPDF };

// Solo columnas controladas y números. Nunca serializar el objeto del plan,
// los títulos personalizados, las coordenadas o las clases en un CSV.
export function expenseCSV(p: Plan, sim: Simulation): string {
  const factor = p.rates[p.currency];
  const amount = (v: number, digits = 2) => v.toFixed(digits).replace(".", ",");
  const status = incomplete(p, sim)
    ? "Importe parcial"
    : "Estimaciones de demostración";
  const row = (name: string, value: number) =>
    [
      name,
      p.currency,
      amount(value * factor),
      amount((value * factor) / p.t.travelers),
      amount(value),
      p.t.travelers,
      amount(factor, 4),
      status,
    ].join(";");
  const labels =
    "Concepto;Moneda;Grupo;Por persona;Grupo EUR;Viajeros;Cambio por EUR (demostración);Estado";
  return (
    "\uFEFF" +
    [
      labels,
      ...categories.map((k) => row(k, sim.costs[k])),
      row("Total", sim.total),
      "",
    ].join("\r\n")
  );
}

export function exportCSV(p: Plan, sim: Simulation): void {
  const file = new Blob([expenseCSV(p, sim)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "TurismoEuropa-gastos.csv";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

const navy = "#102A43",
  teal = "#08766D",
  gray = "#526A80",
  coral = "#A7402B",
  line = "#DCE5EE";
const left = 16,
  right = 194,
  width = right - left,
  bottom = 275;

async function travelPDF(title: string, mode: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    format: "a4",
    unit: "mm",
    compress: true,
    putOnlyUsedFonts: true,
  });
  doc.setProperties({
    title: title + " | TurismoEuropa",
    author: "TurismoEuropa",
  });
  function font(size: number, bold = false, color = navy) {
    return doc
      .setFont("helvetica", bold ? "bold" : "normal")
      .setFontSize(size)
      .setTextColor(color);
  }
  function write(
    value: string,
    x: number,
    top: number,
    size = 10,
    color = navy,
    bold = false,
    align: "left" | "right" = "left",
  ) {
    font(size, bold, color).text(printable(value), x, top, { align });
  }
  function wrap(value: string, max: number, size = 10, bold = false): string[] {
    return font(size, bold).splitTextToSize(printable(value), max);
  }
  function rule(top: number) {
    doc.setLineWidth(0.25).setDrawColor(line).line(left, top, right, top);
  }
  function page(next = false) {
    if (next) doc.addPage();
    doc.setFillColor("#14B8A6").roundedRect(left, 13, 2.2, 6.5, 1, 1, "F");
    write("TurismoEuropa", left + 5, 18.1, 14, navy, true);
    write(mode, right, 17.5, 8.5, teal, true, "right");
    rule(24);
  }
  function finish() {
    const count = doc.getNumberOfPages();
    for (let i = 1; i <= count; i++) {
      doc.setPage(i);
      rule(281);
      write(
        "Estimaciones de demostración · Confirma las condiciones antes de viajar.",
        left,
        287,
        8.5,
        gray,
      );
      write(i + " / " + count, right, 287, 8.5, gray, true, "right");
    }
    return doc;
  }
  return { doc, font, write, wrap, rule, head: page, finish };
}

export async function exportPDF(p: Plan, sim: Simulation): Promise<void> {
  const doc = await itineraryPDF(p, sim);
  await doc.save("TurismoEuropa-itinerario.pdf", { returnPromise: true });
}

export async function budgetPDF(p: Plan, sim: Simulation) {
  const study = p.mode === "study";
  const { days, travelers } = p.t;
  const report = budgetBreakdown(p, sim);
  const partial = incomplete(p, sim);
  const balance = report.budget - report.total;
  const formatter = new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: p.currency,
  });
  const money = (cents: number) => printable(formatter.format(cents / 100));
  const { doc, head, write, rule, wrap, font, finish } = await travelPDF(
    "Presupuesto de viaje",
    study ? "SALIDA CORTA" : "VIAJE DE VARIOS DÍAS",
  );
  const dayLabel = (i: number) =>
    p.date
      ? addDate(p.date, i).split("-").reverse().join("/")
      : "Fecha abierta";
  const itinerary = study
    ? [p.s.base, ...p.t.visits.map((v) => place(v).city), p.s.base]
    : sim.r.route;
  const route = itinerary
    .filter((id, i) => !i || id !== itinerary[i - 1])
    .map((id) => city(id).name);
  const routeLabel =
    route.length > 8
      ? [
          ...route.slice(0, 4),
          "+" + (route.length - 6) + " etapas",
          ...route.slice(-2),
        ]
      : route;
  const date =
    p.date && days > 1 ? dayLabel(0) + " - " + dayLabel(days - 1) : dayLabel(0);
  const subtitle = [
    date,
    days + (days === 1 ? " día" : " días"),
    travelers + (travelers === 1 ? " viajero" : " viajeros"),
    p.currency,
  ].join(" · ");
  function fit(value: string, maxWidth: number, size: number, bold = false) {
    return Math.min(
      size,
      (size * maxWidth) / Math.max(1, font(size, bold).getTextWidth(value)),
    );
  }
  function amount(
    n: number,
    x: number,
    top: number,
    maxWidth: number,
    bold = false,
    color = navy,
  ) {
    const text = money(n);
    write(
      text,
      x,
      top,
      fit(text, maxWidth, bold ? 10.5 : 9.5, bold),
      color,
      bold,
      "right",
    );
  }
  head();
  write("Presupuesto de viaje", left, 37, 21, navy, true);
  write(subtitle, left, 45, 10, gray);
  let y = 52;
  const routeText = routeLabel.join(" / ") || "Ruta por definir";
  for (const row of wrap(routeText, width, 10.5, true)) {
    write(row, left, y, 10.5, teal, true);
    y += 5;
  }
  y += 2;
  doc.setFillColor("#F0F7F9").roundedRect(left, y, width, 23, 2, 2, "F");
  const stats = [
    ["Presupuesto", report.budget],
    [partial ? "Subtotal conocido" : "Gasto previsto", report.total],
    [
      balance < 0
        ? "Exceso"
        : partial
          ? "Saldo provisional"
          : "Saldo disponible",
      Math.abs(balance),
    ],
    ["Promedio diario", report.mean],
  ] as const;
  stats.forEach(([label, value], i) => {
    const x = left + 4 + i * (width / 4);
    const text = money(value);
    write(label, x, y + 8, 8.5, gray);
    write(
      text,
      x,
      y + 16,
      fit(text, 37, 12, true),
      i === 2 ? (balance < 0 ? coral : teal) : navy,
      true,
    );
  });

  y += 34;
  write("Gastos por partida", left, y, 13, navy, true);
  write("Porcentaje del gasto previsto", right, y, 8.5, gray, false, "right");
  y += 5;
  doc.setFillColor("#F5F7FA").rect(left, y, width, 9, "F");
  write("Concepto", left + 2, y + 6, 8.5, gray, true);
  write("Proporción", 115, y + 6, 8.5, gray, true, "right");
  write("Por persona", 153, y + 6, 8.5, gray, true, "right");
  write("Grupo", right - 2, y + 6, 8.5, gray, true, "right");
  y += 9;
  for (const row of report.rows) {
    write(row.name, left + 2, y + 7, 9.5);
    if (row.covered) {
      write("Cubierto", 115, y + 7, 8.5, teal, true, "right");
    } else {
      doc.setFillColor("#EAF0F4").rect(66, y + 4.5, 31, 2.6, "F");
      if (row.percent)
        doc
          .setFillColor("#10A395")
          .rect(66, y + 4.5, (31 * row.percent) / 100, 2.6, "F");
      write(
        row.percent.toLocaleString("es-ES") + " %",
        115,
        y + 7,
        8.5,
        gray,
        false,
        "right",
      );
    }
    amount(row.individual, 153, y + 7, 35);
    amount(row.group, right - 2, y + 7, 36, true);
    y += 11;
    rule(y);
  }
  doc.setFillColor("#E8F6F3").rect(left, y, width, 12, "F");
  write(
    partial ? "Subtotal conocido" : "Total previsto",
    left + 2,
    y + 7.6,
    10.5,
    teal,
    true,
  );
  amount(report.perPerson, 153, y + 7.6, 35, true, teal);
  amount(report.total, right - 2, y + 7.6, 36, true, teal);
  y += 24;
  const notes: { text: string; color: string }[] = [];
  function note(text: string, color = gray) {
    notes.push({ text, color });
  }
  if (partial)
    note(
      "Faltan tarifas. El subtotal y el saldo solo incluyen los importes conocidos.",
      coral,
    );
  for (const issue of sim.issues.slice(0, 3)) note(issue, coral);
  if (!study && p.t.calendar)
    note(
      "Último día reservado para el vuelo de regreso. Confirma el horario y el traslado al aeropuerto. El vuelo a Latinoamérica no está incluido.",
    );
  for (const item of sim.items) {
    if (!item.pid) continue;
    const n = ticketCount(p.t, item.pid);
    const v = place(item.pid);
    note(
      v.name +
        (v.id === "eiffel" ? " (explanada)" : "") +
        " · " +
        n +
        (n === 1 ? " entrada" : " entradas") +
        " · " +
        (v.price == null &&
        v.estimate == null &&
        !p.t.covered.includes("Entradas")
          ? "Precio por confirmar"
          : fmt(item.price, p)),
    );
  }
  if (sim.issues.length > 3)
    note("Consulta el simulador para revisar las demás alertas.", coral);
  if (study && p.s.period === "Mensual")
    note("El presupuesto descuenta lo que ya gastaste este mes.");
  if (p.t.covered.length)
    note("Las partidas cubiertas se excluyen del importe que pagará el grupo.");
  if (report.total && sim.costs["Fondo de emergencia"])
    note(
      "El fondo de emergencia ya está incluido. Equivale al " +
        p.t.reserve.toLocaleString("es-ES") +
        " % de los demás gastos.",
    );
  if (p.currency !== "EUR")
    note(
      "Cambio del plan · 1 EUR = " +
        p.rates[p.currency].toLocaleString("es-ES", {
          maximumFractionDigits: 6,
        }) +
        " " +
        p.currency +
        ".",
    );
  if (study && sim.o.pending.length)
    note(
      "Por confirmar · " +
        sim.o.pending.slice(0, 3).join(", ") +
        (sim.o.pending.length > 3 ? " y otros conceptos." : "."),
    );
  else if (sim.items.some((item) => item.pending))
    note(
      "Verifica las tarifas y los horarios de las visitas marcadas en el cronograma.",
    );
  if (days > 1)
    note(
      "El desglose diario de la página siguiente sigue la misma previsión que la curva S.",
    );
  if (!notes.length)
    note(
      "Los importes corresponden al plan actual. Puedes cambiar los gastos y volver a descargar el presupuesto.",
    );
  write("Notas del cálculo", left, y, 11.5, navy, true);
  y += 7;
  for (const { text, color } of notes) {
    const lines = wrap(text, width, 9);
    if (y + lines.length * 4.5 > bottom) {
      head(true);
      write("Notas del cálculo (continuación)", left, 36, 13, navy, true);
      y = 44;
    }
    lines.forEach((row) => {
      write(row, left, y, 9, color);
      y += 4.5;
    });
    y += 1;
  }

  if (days > 1) {
    const cities = sim.r.route.flatMap((id, i) =>
      Array<string>(sim.r.daysByCity[i]).fill(city(id).name),
    );
    const pageSize = Math.ceil(days / Math.ceil(days / 19));
    for (let offset = 0; offset < days; offset += pageSize) {
      head(true);
      write("Presupuesto por día", left, 37, 19, navy, true);
      write(subtitle, left, 45, 10, gray);
      write(
        "La previsión reparte el fondo y los gastos sin hora asignada a lo largo del viaje.",
        left,
        53,
        9,
        gray,
      );
      y = 59;
      doc.setFillColor("#F5F7FA").rect(left, y, width, 9, "F");
      write("Día", left + 2, y + 6, 8.5, gray, true);
      write("Destino", 55, y + 6, 8.5, gray, true);
      write("Gasto diario", 120, y + 6, 8.5, gray, true, "right");
      write("Acumulado", 156, y + 6, 8.5, gray, true, "right");
      write("Saldo", right - 2, y + 6, 8.5, gray, true, "right");
      y += 9;
      for (const day of report.days.slice(offset, offset + pageSize)) {
        const rowTop = y + 6.4;
        const stop = study
          ? sim.items.find((a) => a.day === day.day && (a.cityId || a.pid))
          : undefined;
        const destination = study
          ? city(stop?.cityId ?? (stop?.pid ? place(stop.pid).city : p.s.base))
              .name
          : (cities[day.day - 1] ?? "Sin destino");
        write(
          String(day.day) + (p.date ? " · " + dayLabel(day.day - 1) : ""),
          left + 2,
          rowTop,
          9,
        );
        write(destination, 55, rowTop, fit(destination, 29, 9), gray);
        amount(day.amount, 120, rowTop, 33);
        amount(day.cumulative, 156, rowTop, 33, true);
        const remaining = report.budget - day.cumulative;
        amount(
          remaining,
          right - 2,
          rowTop,
          33,
          false,
          remaining < 0 ? coral : teal,
        );
        y += 9.7;
        rule(y);
      }
      const last = offset + pageSize >= days;
      write(
        last
          ? partial
            ? "Subtotal conocido"
            : "Total previsto del grupo"
          : "Continúa en la página siguiente",
        left,
        y + 10,
        10,
        teal,
        true,
      );
      if (last) amount(report.total, right - 2, y + 10, 65, true, teal);
    }
  }
  return finish();
}

export async function exportBudgetPDF(p: Plan, sim: Simulation): Promise<void> {
  const doc = await budgetPDF(p, sim);
  await doc.save("TurismoEuropa-presupuesto.pdf", { returnPromise: true });
}
