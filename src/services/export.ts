import { addDate, city, type Plan } from "../models/plan";
import { categories } from "../engine/trip";
import type { Simulation } from "../engine/schedule";
import { budgetDays, itineraryStops } from "./agenda";
import { budgetBreakdown, incomplete, printable } from "./pdf-common";
import {
  pen,
  left,
  right,
  width,
  bottom,
  ink,
  wine,
  muted,
  line,
  cream,
  clay,
  alert as warning,
} from "./pdf-pen";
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
  function font(size: number, bold = false, color = ink) {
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
    color = ink,
    bold = false,
    align: "left" | "right" = "left",
  ) {
    font(size, bold, color).text(printable(value), x, top, { align });
  }
  function wrap(value: string, max: number, size = 10, bold = false): string[] {
    return font(size, bold).splitTextToSize(printable(value), max);
  }
  function rule(top: number, x = left, end = right) {
    doc.setLineWidth(0.25).setDrawColor(line).line(x, top, end, top);
  }
  function page(next = false) {
    if (next) doc.addPage();
    const pagePen = pen(doc);
    pagePen.brand();
    pagePen.caps(mode, right, 15.8, ink, "right");
    rule(21);
  }
  function finish() {
    const count = doc.getNumberOfPages();
    for (let i = 1; i <= count; i++) {
      doc.setPage(i);
      rule(281);
      write(
        "Importes estimados. Confirma tarifas y reservas antes de viajar.",
        left,
        287,
        8.5,
        muted,
      );
      write(i + " / " + count, right, 287, 8.5, muted, true, "right");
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
  const breakdown = budgetDays(p, sim);
  const route = itineraryStops(p, sim).map((id) => city(id).name);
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
    color = ink,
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
  pen(doc).write("Presupuesto de viaje", left, 37, 24, wine, "display");
  write(subtitle, left, 45, 10, muted);
  let y = 52;
  const routeText = routeLabel.join(" / ") || "Ruta por definir";
  for (const row of wrap(routeText, width, 10.5, true)) {
    write(row, left, y, 10.5, wine, true);
    y += 5;
  }
  y += 2;
  doc.setFillColor(cream).roundedRect(left, y, width, 23, 2, 2, "F");
  const stats = report.hasBudget
    ? ([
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
      ] as const)
    : ([
        ["Presupuesto", null],
        [partial ? "Subtotal conocido" : "Gasto previsto", report.total],
        ["Por persona", report.perPerson],
        ["Promedio diario", report.mean],
      ] as const);
  stats.forEach(([label, value], i) => {
    const x = left + 4 + i * (width / 4);
    const text = value === null ? "Sin definir" : money(value);
    write(label, x, y + 8, 8.5, muted);
    write(
      text,
      x,
      y + 16,
      fit(text, 37, 12, true),
      i === 2 && report.hasBudget ? (balance < 0 ? warning : wine) : ink,
      true,
    );
  });

  y += 34;
  write("Gastos por partida", left, y, 13, ink, true);
  write("Porcentaje del gasto previsto", right, y, 8.5, muted, false, "right");
  y += 5;
  doc.setFillColor(cream).rect(left, y, width, 9, "F");
  write("Concepto", left + 2, y + 6, 8.5, muted, true);
  write("Proporción", 115, y + 6, 8.5, muted, true, "right");
  write("Por persona", 153, y + 6, 8.5, muted, true, "right");
  write("Grupo", right - 2, y + 6, 8.5, muted, true, "right");
  y += 9;
  for (const row of report.rows) {
    write(row.name, left + 2, y + 7, 9.5);
    if (row.covered) {
      write("Cubierto", 115, y + 7, 8.5, wine, true, "right");
    } else {
      doc.setFillColor("#F0E7E1").rect(66, y + 4.5, 31, 2.6, "F");
      if (row.percent)
        doc
          .setFillColor(clay)
          .rect(66, y + 4.5, (31 * row.percent) / 100, 2.6, "F");
      write(
        row.percent.toLocaleString("es-ES") + " %",
        115,
        y + 7,
        8.5,
        muted,
        false,
        "right",
      );
    }
    amount(row.individual, 153, y + 7, 35);
    amount(row.group, right - 2, y + 7, 36, true);
    y += 11;
    rule(y);
  }
  doc.setFillColor(cream).rect(left, y, width, 12, "F");
  write(
    partial ? "Subtotal conocido" : "Total previsto",
    left + 2,
    y + 7.6,
    10.5,
    wine,
    true,
  );
  amount(report.perPerson, 153, y + 7.6, 35, true, wine);
  amount(report.total, right - 2, y + 7.6, 36, true, wine);
  y += 24;
  const notes: { text: string; color: string }[] = [];
  function note(text: string, color = muted) {
    notes.push({ text, color });
  }
  if (partial)
    note(
      "Faltan tarifas. El subtotal solo incluye los importes conocidos.",
      warning,
    );
  const alerts = sim.issues.filter(
    (issue) =>
      report.hasBudget || !issue.endsWith(" en el presupuesto del grupo."),
  );
  for (const issue of alerts.slice(0, 3)) note(issue, warning);
  if (!study && p.t.calendar)
    note(
      "Último día reservado para el vuelo de regreso. Confirma el horario y el traslado al aeropuerto. El vuelo a Latinoamérica no está incluido.",
    );
  if (alerts.length > 3)
    note("Consulta el simulador para revisar las demás alertas.", warning);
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
      "El desglose diario sigue la curva S. Los importes incluyen los gastos sin horario y la reserva repartidos entre los días del viaje.",
    );
  if (!notes.length)
    note(
      "Los importes corresponden al plan actual. Puedes cambiar los gastos y volver a descargar el presupuesto.",
    );
  write("Notas del cálculo", left, y, 11.5, ink, true);
  y += 7;
  for (const { text, color } of notes) {
    const lines = wrap(text, width, 9);
    if (y + lines.length * 4.5 > bottom) {
      head(true);
      write("Notas del cálculo (continuación)", left, 36, 13, ink, true);
      y = 44;
    }
    lines.forEach((row) => {
      write(row, left, y, 9, color);
      y += 4.5;
    });
    y += 1;
  }

  if (days > 1) {
    const pageSize = Math.ceil(days / Math.ceil(days / 19));
    const dailyX = report.hasBudget ? 120 : 146;
    const cumulativeX = report.hasBudget ? 156 : right - 2;
    for (let offset = 0; offset < days; offset += pageSize) {
      head(true);
      pen(doc).write("Presupuesto por día", left, 37, 22, wine, "display");
      write(subtitle, left, 45, 10, muted);
      write(
        "La previsión reparte el fondo y los gastos sin hora asignada a lo largo del viaje.",
        left,
        53,
        9,
        muted,
      );
      y = 59;
      doc.setFillColor(cream).rect(left, y, width, 9, "F");
      write("Día", left + 2, y + 6, 8.5, muted, true);
      write("Destino", 55, y + 6, 8.5, muted, true);
      write("Gasto diario", dailyX, y + 6, 8.5, muted, true, "right");
      write("Acumulado", cumulativeX, y + 6, 8.5, muted, true, "right");
      if (report.hasBudget)
        write("Saldo", right - 2, y + 6, 8.5, muted, true, "right");
      y += 9;
      for (const day of report.days.slice(offset, offset + pageSize)) {
        const rowTop = y + 6.4;
        const destination = breakdown[day.day - 1].destination || "Sin destino";
        write(
          String(day.day) + (p.date ? " · " + dayLabel(day.day - 1) : ""),
          left + 2,
          rowTop,
          9,
        );
        write(destination, 55, rowTop, fit(destination, dailyX - 91, 9), muted);
        amount(day.amount, dailyX, rowTop, 33);
        amount(day.cumulative, cumulativeX, rowTop, 33, true);
        const remaining = report.budget - day.cumulative;
        if (report.hasBudget)
          amount(
            remaining,
            right - 2,
            rowTop,
            33,
            false,
            remaining < 0 ? warning : wine,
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
        wine,
        true,
      );
      if (last) amount(report.total, right - 2, y + 10, 65, true, wine);
      y += 18;
    }
  }

  const double = days > 3;
  const colWidth = double ? (width - 8) / 2 : width;
  const amountWidth = double ? 29 : 40;
  const titleWidth = colWidth - amountWidth - 6;
  let x = left,
    columnTop = 0;
  function detailHeader(next: boolean) {
    if (next && double && x === left && columnTop) {
      y = columnTop;
      x = right - colWidth;
      return;
    }
    x = left;
    if (next) {
      head(true);
      y = 37;
    }
    pen(doc).write("Detalle de gastos", left, y, 17, wine, "display");
    write(
      (travelers > 1 ? "Importes del grupo en " : "Importes en ") + p.currency,
      right,
      y,
      10,
      muted,
      true,
      "right",
    );
    y += 5;
    columnTop = y;
  }
  let started = false;
  for (const { day, destination, plan, lines } of breakdown) {
    if (!lines.length) continue;
    const rows = lines.map(({ title, cents }) => {
      const parts = wrap(title, titleWidth, 10.5);
      return { parts, cents, height: 3 + 4.8 * parts.length };
    });
    const label =
      "Día " +
      day +
      (p.date ? " · " + dayLabel(day - 1).slice(0, 5) : "") +
      (destination ? " · " + destination : "");
    function dayTitle(continued = false) {
      const text = continued ? "Día " + day + " (continuación)" : label;
      doc.setFillColor(cream).rect(x, y, colWidth, 10, "F");
      write(text, x + 2, y + 6.5, fit(text, titleWidth, 11, true), wine, true);
      if (!continued)
        amount(plan, x + colWidth - 2, y + 6.5, amountWidth, true, wine);
      y += 10;
    }
    const height = 10 + rows.reduce((sum, row) => sum + row.height, 0);
    // Mantener cada día en un solo bloque salvo si ocupa más de una página.
    const firstPart = height <= bottom - 42 ? height : 10 + rows[0].height;
    if (y + firstPart + (started ? 0 : 13) > bottom) {
      // Al terminar el resumen diario pueden quedar dos columnas cortas.
      // Saltar ambas si el bloque no cabe en ninguna de ellas.
      if (columnTop + firstPart > bottom) columnTop = 0;
      detailHeader(true);
    } else if (!started) {
      y += 8;
      detailHeader(false);
    }
    started = true;
    dayTitle();
    for (const { parts, cents, height } of rows) {
      if (y + height > bottom) {
        detailHeader(true);
        dayTitle(true);
      }
      parts.forEach((line, i) => write(line, x + 2, y + 5.2 + i * 4.8, 10.5));
      if (cents === null)
        write(
          "Por confirmar",
          x + colWidth - 2,
          y + 5.2,
          10,
          warning,
          false,
          "right",
        );
      else amount(cents, x + colWidth - 2, y + 5.2, amountWidth);
      y += height;
      rule(y, x, x + colWidth);
    }
    y += 5;
  }
  return finish();
}

export async function exportBudgetPDF(p: Plan, sim: Simulation): Promise<void> {
  const doc = await budgetPDF(p, sim);
  await doc.save("TurismoEuropa-presupuesto.pdf", { returnPromise: true });
}
