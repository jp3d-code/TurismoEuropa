import type { jsPDF } from "jspdf";
import type { GeometryCollection, Topology } from "topojson-specification";
import { city } from "../models/plan";

type Point = { x: number; y: number };
type Frame = Point & { w: number; h: number };

// Recorta los anillos antes de enviarlos al PDF. Así no se incluyen miles de
// vértices de otras costas en una viñeta que ocupa apenas unos centímetros.
function clip(points: Point[], frame: Frame) {
  for (const axis of ["x", "y"] as const) {
    const other = axis === "x" ? "y" : "x";
    const start = frame[axis] - 0.5;
    const end = frame[axis] + (axis === "x" ? frame.w : frame.h) + 0.5;
    for (const limit of [start, end]) {
      const inside = (p: Point) =>
        limit === start ? p[axis] >= limit : p[axis] <= limit;
      const result: Point[] = [];
      let a = points[points.length - 1];
      for (const b of points) {
        if (inside(a) !== inside(b)) {
          const t = (limit - a[axis]) / (b[axis] - a[axis]);
          const hit = { ...a };
          hit[axis] = limit;
          hit[other] += t * (b[other] - a[other]);
          result.push(hit);
        }
        if (inside(b)) result.push(b);
        a = b;
      }
      if (result.length < 3) return [];
      points = result;
    }
  }
  return points;
}

async function land(
  doc: jsPDF,
  frame: Frame,
  project: (lng: number, lat: number) => Point,
) {
  const [{ feature }, { default: atlas }] = await Promise.all([
    import("topojson-client"),
    import("world-atlas/countries-50m.json"),
  ]);
  const topo = atlas as unknown as Topology<{ countries: GeometryCollection }>;
  doc.setFillColor("#FFFAEF").setDrawColor("#C7AA92").setLineWidth(0.14);
  for (const { geometry: g } of feature(topo, topo.objects.countries)
    .features) {
    const polygons =
      g.type === "Polygon"
        ? [g.coordinates]
        : g.type === "MultiPolygon"
          ? g.coordinates
          : [];
    for (const polygon of polygons) {
      let drawn = false;
      for (const ring of polygon) {
        // Un anillo que cruza el antimeridiano no debe atravesar Europa.
        const east = ring.some(([lng]) => lng > 160);
        const projected = ring.map(([lng, lat]) =>
          project(east && lng < -160 ? lng + 360 : lng, lat),
        );
        const points = clip(projected, frame);
        if (!points.length) continue;
        let last = points[0];
        doc.moveTo(last.x, last.y);
        for (const p of points) {
          if (Math.hypot(last.x - p.x, last.y - p.y) < 0.22) continue;
          doc.lineTo(p.x, p.y);
          last = p;
        }
        doc.close();
        drawn = true;
      }
      if (drawn) doc.fillStrokeEvenOdd();
    }
  }
}

// Intersección del tramo [a,b] con el rectángulo del topónimo.
function crosses(a: Point, b: Point, r: Frame) {
  let min = 0,
    max = 1;
  for (const axis of ["x", "y"] as const) {
    const delta = b[axis] - a[axis];
    const lo = r[axis] - a[axis],
      hi = lo + (axis === "x" ? r.w : r.h);
    if (delta === 0) {
      if (lo > 0 || hi < 0) return false;
    } else {
      min = Math.max(min, Math.min(lo / delta, hi / delta));
      max = Math.min(max, Math.max(lo / delta, hi / delta));
    }
  }
  return min <= max;
}

function labels(doc: jsPDF, box: Frame, stops: (Point & { name: string })[]) {
  const taken: Frame[] = stops.map((p) => ({
    x: p.x - 1.9,
    y: p.y - 1.9,
    w: 3.8,
    h: 3.8,
  }));
  const unique = [...new Set([stops[0], stops[stops.length - 1], ...stops])];
  const size = unique.length > 6 ? 8 : 8.7;
  doc.setFont("helvetica", "bold").setFontSize(size).setTextColor("#471B32");
  for (const p of unique) {
    const w = doc.getTextWidth(p.name) + 1.8,
      h = 4.4;
    const left = p.x - w - 1.95,
      right = p.x + 1.95;
    const middle = p.y - h / 2,
      above = p.y - h - 1.95,
      below = p.y + 1.95;
    const center = Math.min(
      box.x + box.w - w - 1,
      Math.max(box.x + 1, p.x - w / 2),
    );
    for (const [x, y] of [
      [right, middle],
      [left, middle],
      [center, above],
      [center, below],
      [right, above],
      [left, above],
      [right, below],
      [left, below],
    ]) {
      if (
        x < box.x + 0.8 ||
        x + w > box.x + box.w - 0.8 ||
        y < box.y + 0.8 ||
        y + h > box.y + box.h - 0.8
      )
        continue;
      if (
        taken.some(
          (r) => x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y,
        )
      )
        continue;
      const rect = { x, y, w, h };
      if (stops.some((b, i) => i > 0 && crosses(stops[i - 1], b, rect)))
        continue;
      doc.text(p.name, x + 0.9, y + 3.25);
      taken.push(rect);
      break;
    }
  }
}

export async function drawRouteMap(
  doc: jsPDF,
  ids: string[],
  x: number,
  y: number,
  w: number,
  h: number,
): Promise<void> {
  if (!ids.length || w < 24 || h < 18) return;
  const cities = ids.map(city);
  const lon = cities.map((c) => c.lng),
    lat = cities.map((c) => c.lat);
  const left = Math.min(...lon),
    right = Math.max(...lon),
    south = Math.min(...lat),
    north = Math.max(...lat);
  const midLat = (north + south) / 2,
    midLon = (left + right) / 2;
  const cos = Math.cos((midLat * Math.PI) / 180);
  const scale = Math.min(
    (w - 20) / (Math.max(right - left, 0.5) * cos),
    (h - 16) / Math.max(north - south, 0.5),
  );
  const project = (lng: number, lat: number) => ({
    x: x + w / 2 + (lng - midLon) * cos * scale,
    y: y + h / 2 - (lat - midLat) * scale,
  });
  const frame = { x, y, w, h };
  const markers = new Map(
    cities.map((c) => [c.id, { ...project(c.lng, c.lat), name: c.name }]),
  );
  const stops = ids.map((id) => markers.get(id)!);
  const dense = markers.size > 8;
  const line = doc.getLineWidth(),
    stroke = doc.getDrawColor(),
    fill = doc.getFillColor();
  doc.saveGraphicsState();
  try {
    doc.rect(x, y, w, h, null).clip().discardPath();
    doc.setFillColor("#F3DFCD").rect(x, y, w, h, "F");
    await land(doc, frame, project);
    doc.setDrawColor("#791D41").setLineWidth(dense ? 0.4 : 0.68);
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1],
        b = stops[i];
      doc.line(a.x, a.y, b.x, b.y);
    }
    doc.setDrawColor("#FFFFFF").setFillColor("#D55E26");
    for (const p of markers.values()) {
      let radius = dense ? 0.9 : 1.42;
      for (const other of markers.values()) {
        if (other !== p)
          radius = Math.min(
            radius,
            Math.hypot(p.x - other.x, p.y - other.y) * 0.4,
          );
      }
      radius = Math.max(0.46, radius);
      doc.setLineWidth(radius * 0.32).circle(p.x, p.y, radius, "FD");
    }
    labels(doc, frame, stops);
  } finally {
    doc.setLineWidth(line).setDrawColor(stroke).setFillColor(fill);
    doc.restoreGraphicsState();
  }
}
