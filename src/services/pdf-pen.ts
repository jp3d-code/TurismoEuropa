import type { jsPDF } from "jspdf";
import { printable } from "./pdf-common";

export const ink = "#302329",
  muted = "#695B5A",
  wine = "#791D41",
  clay = "#AB4122",
  alert = "#AC152A",
  line = "#DECEC3",
  cream = "#FAF1E5";
export const left = 16,
  right = 194,
  width = right - left,
  bottom = 275;
export type Face = "normal" | "bold" | "display" | "italic";

export function pen(doc: jsPDF) {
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
