import {
  addDate,
  city,
  clock,
  duration,
  place,
  time,
  type Plan,
} from "../models/plan";
import { categories } from "../engine/trip";
import { limit } from "../engine/outing";
import type { Simulation } from "../engine/schedule";

function incomplete(p: Plan, sim: Simulation) {
  if (p.mode === "study")
    return (
      sim.o.unknown || sim.issues.some((s) => s.startsWith("Sin transporte"))
    );
  return sim.r.reasons.some((s) => s.includes("parcial"));
}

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

// Helvetica estándar de PDF usa WinAnsi. Se conservan la ñ y las tildes,
// se transliteran otras letras latinas y se evitan glifos de control.
function printable(input: string) {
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

const navy = "#102A43",
  teal = "#08766D",
  gray = "#526A80",
  coral = "#A7402B",
  line = "#DCE5EE";
const left = 16,
  right = 194,
  width = right - left,
  bottom = 275;

export async function itineraryPDF(p: Plan, sim: Simulation) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    format: "a4",
    unit: "mm",
    compress: true,
    putOnlyUsedFonts: true,
  });
  doc.setProperties({
    title: "Mi itinerario | TurismoEuropa",
    author: "TurismoEuropa",
  });
  const study = p.mode === "study";
  const people = p.t.travelers;
  const days = p.t.days;
  const formatter = new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: p.currency,
  });
  const money = (n: number) =>
    printable(formatter.format(n * p.rates[p.currency]));
  const partial = incomplete(p, sim);
  const budget = study ? limit(p.s) : p.t.budget;
  const byDay = new Map<number, Simulation["items"]>();
  for (const item of sim.items) {
    if (item.kind === "clase") continue;
    if (!byDay.has(item.day)) byDay.set(item.day, []);
    byDay.get(item.day)!.push(item);
  }

  let y = 0;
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
    write(
      study ? "BECA O INTERCAMBIO" : "VIAJE DE TURISMO",
      right,
      17.5,
      8.5,
      teal,
      true,
      "right",
    );
    rule(24);
    y = 34;
  }
  function ensure(height: number) {
    if (y + height > bottom) page(true);
  }
  function paragraph(text: string, color = gray, size = 9) {
    for (const row of wrap(text, width, size)) {
      ensure(5);
      write(row, left, y, size, color);
      y += 4.8;
    }
  }

  page();
  write(
    study ? "Salida desde " + city(p.s.base).name : "Mi itinerario",
    left,
    y + 3,
    21,
    navy,
    true,
  );
  y += 12;
  if (study) {
    paragraph(
      "Salida " +
        time(p.s.start) +
        "   ·   Regreso previsto " +
        clock(sim.o.back) +
        "   ·   Hora límite con margen " +
        clock(sim.o.deadline),
      navy,
      10.5,
    );
  } else if (sim.r.route.length) {
    paragraph(sim.r.route.map((id) => city(id).name).join("  /  "), navy, 10.5);
  }
  y += 4;
  doc.setFillColor("#F0F7F9").roundedRect(left, y, width, 21, 2, 2, "F");
  const stats = [
    ["Duración", days + (days === 1 ? " día" : " días")],
    ["Viajeros", String(people)],
    [partial ? "Subtotal conocido" : "Gasto del grupo", money(sim.total)],
    ["Presupuesto", money(budget)],
  ];
  stats.forEach(([label, value], i) => {
    const x = left + 5 + i * 43;
    write(label, x, y + 7, 8.5, gray);
    const size = Math.min(
      12,
      (12 * 38) / Math.max(1, font(12, true).getTextWidth(value)),
    );
    write(
      value,
      x,
      y + 14.5,
      size,
      i === 2 && sim.total > budget ? coral : navy,
      true,
    );
  });
  y += 29;
  if (partial)
    paragraph(
      "Faltan importes. El subtotal no incluye las partidas pendientes de tarifa.",
      coral,
    );
  for (const issue of [...new Set(sim.issues)]) paragraph(issue, coral);
  if (study && sim.o.pending.length)
    paragraph("Por confirmar · " + sim.o.pending.join(", ") + ".");
  if (!study && sim.items.some((a) => a.pending))
    paragraph(
      "Verifica horarios, tarifas y reservas de las visitas marcadas con un asterisco.",
    );
  y += 2;

  function heading(day: number, continued = false) {
    const iso = addDate(p.date, day - 1);
    const date = iso
      ? new Date(iso + "T12:00Z").toLocaleDateString("es-ES", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        })
      : "Fecha abierta";
    write(
      "Día " + day + (continued ? " (continuación)" : ""),
      left,
      y,
      12,
      teal,
      true,
    );
    write(date, right, y, 9, gray, false, "right");
    y += 5;
    doc.setFillColor("#F5F7FA").rect(left, y, width, 8, "F");
    write("Horario", left + 2, y + 5.3, 8.5, gray, true);
    write("Actividad", left + 36, y + 5.3, 8.5, gray, true);
    write("Duración", right - 58, y + 5.3, 8.5, gray, true);
    write("Grupo", right - 2, y + 5.3, 8.5, gray, true, "right");
    y += 8;
  }
  for (const [day, items] of byDay) {
    const rows = items.map((a) => {
      const v = a.pid ? place(a.pid) : null;
      const unknown =
        v &&
        v.price == null &&
        v.estimate == null &&
        !p.t.covered.includes("Entradas");
      const conflict = sim.clashes.has(a.id);
      const title =
        a.title + (a.pending ? " *" : "") + (conflict ? " · Solapamiento" : "");
      const lines = wrap(title, 80, 9.5);
      return {
        a,
        unknown,
        conflict,
        lines,
        height: 9 + 4.2 * (lines.length - 1),
      };
    });
    const whole = rows.reduce((h, row) => h + row.height, 13);
    ensure(whole <= bottom - 34 ? whole : 13 + rows[0].height);
    heading(day);
    for (const { a, unknown, conflict, lines, height } of rows) {
      if (y + height > bottom) {
        page(true);
        heading(day, true);
      }
      const top = y + 5.8;
      const range =
        time(a.start) +
        " - " +
        time(a.start + a.duration) +
        (a.start + a.duration >= 1440 ? " (+1)" : "");
      write(range, left + 2, top, 9, gray);
      lines.forEach((row, i) =>
        write(row, left + 36, top + 4.2 * i, 9.5, conflict ? coral : navy),
      );
      write(duration(a.duration), right - 58, top, 9, gray);
      const price = unknown
        ? "Por confirmar"
        : a.price || a.pid
          ? money(a.price)
          : "—";
      const size = Math.min(
        9.5,
        (9.5 * 32) / Math.max(1, font(9.5).getTextWidth(price)),
      );
      write(
        price,
        right - 2,
        top,
        size,
        unknown ? coral : navy,
        false,
        "right",
      );
      y += height;
      rule(y);
    }
    y += 10;
  }
  if (!byDay.size)
    paragraph("Selecciona una visita para ver el horario de tu recorrido.");
  ensure(77);
  write("Presupuesto del grupo", left, y, 13, navy, true);
  y += 6;
  rule(y);
  categories.forEach((name, i) => {
    const offset = i < 4 ? 0 : 93;
    const top = y + 7 + 8 * (i % 4);
    write(name, left + offset, top, 9, gray);
    const value = money(sim.costs[name]);
    const size = Math.min(
      9.5,
      (9.5 * 40) / Math.max(1, font(9.5).getTextWidth(value)),
    );
    write(value, left + offset + 85, top, size, navy, false, "right");
  });
  y += 35;
  rule(y);
  write(
    partial ? "Subtotal conocido por persona" : "Total por persona",
    left,
    y + 8,
    10,
    teal,
    true,
  );
  write(money(sim.total / people), right, y + 8, 11, teal, true, "right");
  y += 17;
  paragraph(
    "El total incluye gastos sin horario asignado. Las cifras pueden variar unos céntimos por redondeo.",
  );
  if (p.currency !== "EUR")
    paragraph(
      "Cambio de demostración · 1 EUR = " +
        p.rates[p.currency].toLocaleString("es-ES") +
        " " +
        p.currency +
        ".",
    );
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

export async function exportPDF(p: Plan, sim: Simulation): Promise<void> {
  const doc = await itineraryPDF(p, sim);
  await doc.save("TurismoEuropa-itinerario.pdf", { returnPromise: true });
}
