import {
  addDate,
  city,
  clock,
  duration,
  fmt,
  place,
  time,
  type Plan,
} from "../models/plan";
import { categories } from "../engine/trip";
import { limit } from "../engine/outing";
import type { Simulation } from "../engine/schedule";
import { dailyForecast } from "../engine/spending";
import { ticketCount } from "../engine/tickets";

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

export async function itineraryPDF(p: Plan, sim: Simulation) {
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
    if (study && item.kind === "clase") continue;
    if (!byDay.has(item.day)) byDay.set(item.day, []);
    byDay.get(item.day)!.push(item);
  }

  let y = 0;
  const { doc, font, write, wrap, rule, head, finish } = await travelPDF(
    "Mi itinerario",
    study ? "BECA O INTERCAMBIO" : "VIAJE DE TURISMO",
  );
  function page(next = false) {
    head(next);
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
      const count = a.pid ? ticketCount(p.t, a.pid) : 0;
      const title =
        a.title +
        (a.pid === "eiffel" ? " (explanada)" : "") +
        (count
          ? " · " + count + (count === 1 ? " entrada" : " entradas")
          : "") +
        (a.pending ? " *" : "") +
        (conflict ? " · Solapamiento" : "");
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
  return finish();
}

export async function exportPDF(p: Plan, sim: Simulation): Promise<void> {
  const doc = await itineraryPDF(p, sim);
  await doc.save("TurismoEuropa-itinerario.pdf", { returnPromise: true });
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
