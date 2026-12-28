import type { jsPDF } from "jspdf";
import { city, clock, time, type Plan } from "../models/plan";
import type { Simulation } from "../engine/schedule";
import { itineraryDays, itineraryStops, travelDates } from "./agenda";
import { budgetBreakdown, incomplete, printable } from "./pdf-common";
import { drawRouteMap } from "./itinerary-map";

const ink = "#302329",
  muted = "#695B5A",
  wine = "#791D41",
  clay = "#AB4122",
  alert = "#AC152A",
  line = "#DECEC3",
  cream = "#FAF1E5";
const left = 16,
  right = 194,
  width = right - left,
  bottom = 275,
  runningTop = 29;
type Face = "normal" | "bold" | "display" | "italic";

function pen(doc: jsPDF) {
  function font(size: number, face: Face = "normal") {
    return doc
      .setFont(
        face === "display" || face === "italic" ? "times" : "helvetica",
        face === "display" ? "normal" : face,
      )
      .setFontSize(size);
  }
  function wrap(
    text: string,
    max: number,
    size: number,
    face: Face = "normal",
  ): string[] {
    return text ? font(size, face).splitTextToSize(printable(text), max) : [];
  }
  function write(
    text: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    face: Face = "normal",
    align: "left" | "right" | "center" = "left",
    max = width,
  ) {
    const value = printable(text);
    const measured = font(size, face).getTextWidth(value);
    if (measured > max) doc.setFontSize((size * max) / measured);
    doc.setTextColor(color).text(value, x, y, { align });
  }
  function rule(
    y: number,
    color = line,
    start = left,
    finish = right,
    weight = 0.22,
  ) {
    doc.setDrawColor(color).setLineWidth(weight).line(start, y, finish, y);
  }
  function caps(
    text: string,
    x: number,
    y: number,
    color = wine,
    align: "left" | "right" = "left",
  ) {
    font(8, "bold")
      .setTextColor(color)
      .text(printable(text).toLocaleUpperCase("es"), x, y, {
        align,
        charSpace: 0.32,
      });
  }
  function brand() {
    // Avión de app/icon.svg en la paleta de impresión.
    const x = left,
      y = 10,
      k = 0.175;
    doc.setFillColor("#D45C31").lines(
      [
        [42, -17],
        [-14, 40],
        [-9, -15],
        [-10, 8],
        [2, -11],
      ],
      x + 3 * k,
      y + 21 * k,
      [k, k],
      "F",
      true,
    );
    doc.setFillColor(wine).lines(
      [
        [23, -15],
        [-15, 18],
        [-10, 8],
      ],
      x + 14 * k,
      y + 26 * k,
      [k, k],
      "F",
      true,
    );
    doc.setFillColor("#DB923A").circle(x + 7 * k, y + 40 * k, 3.5 * k, "F");
    write("TurismoEuropa", left + 10, 16, 12, wine, "bold");
  }
  return { write, wrap, rule, caps, brand, font };
}

export async function itineraryPDF(p: Plan, sim: Simulation) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    format: "a4",
    unit: "mm",
    compress: true,
    putOnlyUsedFonts: true,
    floatPrecision: 4,
  });
  const { write, wrap, rule, caps, brand, font } = pen(doc);
  const study = p.mode === "study",
    partial = incomplete(p, sim);
  const report = budgetBreakdown(p, sim);
  const ids = itineraryStops(p, sim);
  const stops = ids.map((id) => city(id).name);
  const formatted = new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: p.currency,
  });
  const money = (cents: number) => printable(formatted.format(cents / 100));
  const days = itineraryDays(p, sim);
  const manyCities = new Set(ids).size > 1;
  const loop = manyCities && ids[0] === ids.at(-1);
  const route = stops.join(" / ");
  const title =
    stops.length > 3
      ? loop
        ? "Circuito desde " + stops[0]
        : "De " + stops[0] + " a " + stops.at(-1)
      : loop
        ? stops[0] + " a " + stops[1] + " y vuelta"
        : stops.length
          ? new Intl.ListFormat("es-ES", { type: "conjunction" }).format(stops)
          : "Mi itinerario";
  const dates = travelDates(p);
  const people = p.t.travelers;
  const tripLength = p.t.days + (p.t.days === 1 ? " día" : " días");
  const travelers = people + (people === 1 ? " viajero" : " viajeros");
  doc.setProperties({
    title: "Itinerario | " + printable(title),
    author: "TurismoEuropa",
  });
  doc.setLanguage("es");

  let y = 0;
  function head(next = false) {
    if (next) doc.addPage();
    brand();
    if (next) {
      write(
        stops.length <= 5 ? route || title : title,
        right,
        15.8,
        10,
        muted,
        "normal",
        "right",
        112,
      );
      rule(21);
    } else caps("Itinerario de viaje", right - 5, 15.7, ink, "right");
    y = runningTop;
  }
  const ensure = (height: number) => {
    if (y + height > bottom) head(true);
  };
  function note(text: string, warning = false) {
    const pieces = wrap(text, width - 5, 9.5);
    for (const row of pieces) {
      ensure(5.6);
      if (warning) doc.setFillColor(alert).circle(left + 1, y + 1.9, 0.7, "F");
      write(
        row,
        left + (warning ? 5 : 0),
        y + 3.1,
        9.5,
        warning ? alert : muted,
      );
      y += 5.6;
    }
  }
  function pair(
    label: string,
    value: string,
    x: number,
    top: number,
    max: number,
    tone = ink,
  ) {
    write(label, x, top, 9, muted, "normal", "left", max);
    write(value, x, top + 6.8, 13.5, tone, "bold", "left", max);
  }

  head();
  write(dates, left, 30, 10.5, clay, "bold", "left", 96);
  let size = 32;
  while (size > 20 && wrap(title, 96, size, "display").length > 2) size--;
  const lines = wrap(title, 96, size, "display");
  if (lines.length === 2) {
    const end = lines[0].match(/^(.+) (y|e|a|de|desde)$/i);
    if (end) {
      lines[0] = end[1];
      lines[1] = end[2] + " " + lines[1];
    }
  }
  const titleY = lines.length > 1 ? 42 : 46;
  lines.forEach((row, i) =>
    write(row, left, titleY + i * 11, size, wine, "display", "left", 96),
  );
  write(
    tripLength + "   ·   " + travelers,
    left,
    lines.length > 1 ? 60.5 : 55,
    10.5,
    muted,
  );
  pair(
    partial ? "Subtotal conocido" : "Gasto previsto",
    money(report.total),
    left,
    69.5,
    46,
    report.total > report.budget ? alert : wine,
  );
  pair("Presupuesto", money(report.budget), left + 48, 69.5, 46);
  if (manyCities) {
    await drawRouteMap(doc, ids, 118, 25, 76, 52);
  } else if (study) {
    rule(25, wine, 118, right, 0.55);
    for (const [i, [label, value]] of [
      ["Salida", time(p.s.start)],
      ["Regreso previsto", clock(sim.o.back)],
      ["Límite con margen", clock(sim.o.deadline)],
    ].entries()) {
      const top = 36 + i * 16;
      write(label, 118, top, 10, muted);
      write(value, right, top, 12, i === 1 ? wine : ink, "bold", "right", 35);
      rule(top + 5, line, 118, right);
    }
  } else {
    const entries = days.flatMap((d) => d.entries);
    const visits = entries.filter((e) => e.ticket);
    rule(25, wine, 118, right, 0.55);
    caps(visits.length ? "Visitas" : "Primer día", 118, 33);
    const items = visits.length
      ? visits.map((a) => a.title)
      : (days[0]?.entries ?? []).map(
          (a) => a.range.split(" - ")[0] + " · " + a.title,
        );
    items.slice(0, 4).forEach((text, i) => {
      const parts = wrap(text, 73, 10.5);
      const line = parts.length > 1 ? parts[0] + "..." : text;
      write(line, 118, 42 + i * 8, 10.5, ink, "normal", "left", 76);
    });
    if (items.length > 4)
      write("Y " + (items.length - 4) + " más", 118, 74, 9, muted);
  }
  y = 84;
  if (stops.length > 3) {
    note(route);
    y += 2;
  }
  if (study && manyCities)
    note(
      "Salida " +
        time(p.s.start) +
        " · Regreso previsto " +
        clock(sim.o.back) +
        " · Límite con margen " +
        clock(sim.o.deadline),
    );
  if (partial)
    note("El subtotal excluye los importes que aún no tienen tarifa.", true);
  for (const issue of new Set(sim.issues)) {
    const warning = issue
      .replace("Faltan 1 día(s)", "Falta un día")
      .replace("día(s)", "días");
    if (
      warning.startsWith("Faltan ") &&
      (warning.endsWith(" en el presupuesto del grupo.") ||
        warning.endsWith(" para esta salida.")) &&
      report.total > report.budget
    )
      note(
        "El gasto previsto supera el presupuesto en " +
          money(report.total - report.budget) +
          ".",
        true,
      );
    else note(warning, true);
  }
  if (study && sim.o.pending.length)
    note("Por confirmar · " + sim.o.pending.join(", "));
  if (!days.length)
    note("Selecciona una visita para ver el horario de tu recorrido.");

  type Day = (typeof days)[number];
  const axis = 49,
    textX = 55;
  function dayHeader(day: Day, continued = false) {
    if (!continued && days.length > 1)
      doc.outline.add(
        null,
        printable("Día " + day.day + " · " + day.location),
        {
          pageNumber: doc.getNumberOfPages(),
        },
      );
    doc.setFillColor(cream).rect(left, y, width, 13, "F");
    rule(y, wine, left, right, 0.35);
    caps("Día " + String(day.day).padStart(2, "0"), left + 3, y + 8.2, clay);
    write(
      (day.location || "Agenda") + (continued ? " (continuación)" : ""),
      textX,
      y + 8.7,
      18,
      wine,
      "display",
      "left",
      80,
    );
    if (day.date)
      write(day.date, right - 3, y + 8.2, 10, ink, "normal", "right", 53);
    y += 17;
    write("Horario", left, y, 8.5, muted, "bold");
    write("Actividad", textX, y, 8.5, muted, "bold");
    write("Duración", 156, y, 8.5, muted, "bold", "right");
    write(
      people === 1 ? "Importe" : "Grupo",
      right,
      y,
      8.5,
      muted,
      "bold",
      "right",
    );
    rule(y + 2.8);
    y += 3.6;
  }
  for (const day of days) {
    const rows = day.entries.map((a) => {
      const face: Face = a.ticket || a.travel || a.flight ? "bold" : "normal";
      const titles = wrap(a.title, 77, 10.5, face);
      const details = wrap(a.detail, a.flight ? width - 40 : 77, 8.8);
      const link = a.check ? "Ver horarios y reservas" : "";
      const linkFits =
        !!link &&
        details.length === 1 &&
        font(8.8).getTextWidth(details[0]) +
          font(8.8, "bold").getTextWidth(link) +
          5 <
          77;
      return {
        a,
        face,
        titles,
        details,
        link,
        linkFits,
        extra:
          (Math.max(1, titles.length) - 1) * 4.5 +
          (details.length + Number(!!link && !linkFits)) * 4.2,
      };
    });
    const normal = 9,
      endBlock = 15;
    const base =
      20.6 + endBlock + rows.reduce((sum, r) => sum + normal + r.extra, 0);
    const first = doc.getNumberOfPages() === 1 && day === days[0];
    if (
      base > bottom - y &&
      (base <= bottom - runningTop ||
        bottom - y < 20.6 + normal + rows[0].extra + endBlock)
    )
      head(true);
    const gap =
      first && y > 70 && base <= bottom - y
        ? Math.min(14, normal + (bottom - y - base - 2) / rows.length)
        : normal;
    dayHeader(day);
    for (const [
      index,
      { a, face, titles, details, link, linkFits, extra },
    ] of rows.entries()) {
      const h = gap + extra;
      if (y + h + (index === rows.length - 1 ? endBlock : 0) > bottom + 0.01) {
        head(true);
        dayHeader(day, true);
      }
      const top = y + gap / 2 + 1.2;
      const highlight = a.ticket || a.travel || a.flight;
      const tone = a.conflict
        ? alert
        : a.ticket
          ? clay
          : highlight
            ? wine
            : a.free
              ? muted
              : ink;
      // La línea une los horarios aunque una actividad ocupe varias líneas.
      const mid = top - 1.15;
      doc
        .setDrawColor(line)
        .setLineWidth(0.35)
        .line(
          axis,
          index === 0 ? mid : y,
          axis,
          index === rows.length - 1 ? mid : y + h,
        );
      if (highlight) {
        doc.setFillColor(tone).circle(axis, mid, 1.28, "F");
      } else {
        doc
          .setDrawColor("#B89C8B")
          .setFillColor("#FFFFFF")
          .circle(axis, mid, 0.84, "FD");
      }
      write(
        a.range,
        left,
        top,
        10,
        highlight ? tone : ink,
        highlight ? "bold" : "normal",
        "left",
        30,
      );
      titles.forEach((v, j) =>
        write(v, textX, top + j * 4.5, 10.5, tone, face, "left", 77),
      );
      const detailY = top + (Math.max(1, titles.length) - 1) * 4.5 + 4.2;
      details.forEach((v, j) =>
        write(v, textX, detailY + j * 4.2, 8.8, a.conflict ? alert : muted),
      );
      if (link && a.check) {
        const lx = linkFits
          ? textX + font(8.8).getTextWidth(details[0]) + 4
          : textX;
        const ly = linkFits ? detailY : detailY + details.length * 4.2;
        write(link, lx, ly, 8.8, tone, "bold");
        const len = font(8.8, "bold").getTextWidth(link);
        rule(ly + 0.6, tone, lx, lx + len, 0.15);
        doc.link(lx, ly - 3.2, len, 4.4, { url: a.check });
      }
      if (a.length)
        write(a.length, 156, top, 9.5, muted, "normal", "right", 21);
      const amount = a.unknown
        ? "Por confirmar"
        : a.amount != null || a.ticket
          ? money(a.amount ?? 0)
          : "";
      if (amount)
        write(
          amount,
          right,
          top,
          10.5,
          a.unknown ? alert : tone,
          face,
          "right",
          35,
        );
      y += h;
    }
    rule(y);
    if (day.unassigned)
      write(
        "Otros gastos y reserva · " + money(day.unassigned),
        left,
        y + 6,
        8.7,
        muted,
        "normal",
        "left",
        112,
      );
    const sum = partial ? "Subtotal" : "Total del día";
    write(sum, 156, y + 6, 9, ink, "bold", "right");
    write(money(day.plan), right, y + 6, 11, wine, "bold", "right", 35);
    y += endBlock;
  }

  const costs = report.rows.filter((r) => r.group || r.covered);
  if (costs.length) {
    const fixed =
      17 + 3 + 13 + (people > 1 ? 7 : 0) + (p.currency !== "EUR" ? 5.6 : 0);
    ensure(fixed + Math.ceil(costs.length / 2) * 7.5);
    if (days.length > 1)
      doc.outline.add(null, "Gastos del viaje", {
        pageNumber: doc.getNumberOfPages(),
      });
    const spacious = bottom - y >= fixed + costs.length * 10;
    const step = spacious ? 10 : 7.5;
    rule(y, wine, left, right, 0.35);
    write("Gastos del viaje", left, y + 11, 20, wine, "display");
    y += 17;
    costs.forEach((row, index) => {
      const x = left + (spacious ? 0 : (index % 2) * 93);
      const top = y + (spacious ? index : Math.floor(index / 2)) * step;
      write(row.name, x, top + 5.5, 10, ink);
      if (spacious && row.percent) {
        const from = left + 63;
        doc.setFillColor(cream).rect(from, top + 3, 66, 2, "F");
        doc
          .setFillColor(clay)
          .rect(from, top + 3, (66 * row.percent) / 100, 2, "F");
      }
      write(
        row.covered ? "Cubierto" : money(row.group),
        spacious ? right : x + 85,
        top + 5.5,
        10,
        ink,
        "normal",
        "right",
        37,
      );
    });
    y += step * (spacious ? costs.length : Math.ceil(costs.length / 2)) + 3;
    rule(y);
    write(
      partial ? "Subtotal conocido" : "Gasto previsto",
      left,
      y + 7,
      11,
      ink,
      "bold",
    );
    write(money(report.total), right, y + 7, 12, wine, "bold", "right", 55);
    if (people > 1) {
      write("Por persona", left, y + 14, 10, muted);
      write(
        money(report.perPerson),
        right,
        y + 14,
        10,
        ink,
        "normal",
        "right",
        55,
      );
      y += 7;
    }
    y += 13;
  }
  if (p.currency !== "EUR")
    note(
      "Tipo de cambio del plan · 1 EUR = " +
        p.rates[p.currency].toLocaleString("es-ES", {
          maximumFractionDigits: 6,
        }) +
        " " +
        p.currency +
        ".",
    );
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    rule(281);
    write(
      "Importes estimados en " +
        p.currency +
        ". Confirma los horarios y las reservas antes de viajar.",
      left,
      287,
      8.5,
      muted,
    );
    write(i + " / " + total, right, 287, 9, ink, "bold", "right");
  }
  return doc;
}
