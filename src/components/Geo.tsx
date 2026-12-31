"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { feature } from "topojson-client";
import atlas from "world-atlas/countries-50m.json";
import type { Topology, GeometryCollection } from "topojson-specification";
import { cities, type Place } from "../data/catalog";
import { city, place, fmt, duration, type Plan } from "../models/plan";
import { departure } from "../engine/outing";
import { simulate, type Simulation } from "../engine/schedule";
import type { TravelOption } from "../engine/routes";
import type { Edge } from "../engine/graph";
import styles from "./RouteMap.module.css";
import { useApp } from "../state/store";
const topo = atlas as unknown as Topology<{ countries: GeometryCollection }>;
const geo = feature(topo, topo.objects.countries);
// Mantener los anillos asiáticos en un hemisferio al cruzar el antimeridiano.
for (const f of geo.features) {
  if (f.geometry.type !== "MultiPolygon") continue;
  for (const polygon of f.geometry.coordinates)
    for (const ring of polygon) {
      if (ring.some(([x]) => x > 170) && ring.some(([x]) => x === -180)) {
        for (const coord of ring) if (coord[0] < 0) coord[0] += 360;
      }
    }
}
const countryPoints: Record<string, [number, number]> = {
  "Reino Unido": [53.6, -2.5],
  Austria: [47.5, 13.3],
  Bélgica: [50, 4.5],
  "Países Bajos": [53, 5.7],
  Alemania: [51, 10.7],
  Hungría: [47, 19.7],
  Francia: [46.8, 2.5],
  Croacia: [44.9, 16.4],
  Suiza: [46.7, 8.2],
  Polonia: [52, 19],
  Noruega: [61, 9],
  Italia: [42.8, 12.6],
};
const pathStyles = {
  tren: ["#0d9488", ""],
  avión: ["#fb6746", "12 8"],
  autobús: ["#395abb", "4 6"],
  ferry: ["#993aa3", "2 6 9 6"],
};
type Point = { lat: number; lng: number };
type Stop = Point & { name: string; cityId?: string; pid?: string };
type Segment = { from: Stop; to: Stop; edge?: Edge; local?: boolean };
const key = (p: Point) => p.lat + "," + p.lng;

function itinerary(plan: Plan, sim: Simulation) {
  const stops: Stop[] = sim.r.route.map((id) => ({ ...city(id), cityId: id }));
  const visits: Stop[] = sim.items.flatMap((a) =>
    a.pid ? [{ ...place(a.pid), pid: a.pid }] : [],
  );
  const lines: Segment[] = [];
  const short = plan.mode === "study";
  const local = short || new Set(sim.r.route).size <= 1;
  if (local && visits.length) {
    const base = city(sim.r.route[0] || place(visits[0].pid!).city);
    const origin: Stop = short
      ? departure(plan.s)
      : { lat: base.stationLat, lng: base.stationLng, name: base.station };
    const sequence = [
      origin,
      ...visits,
      ...(short || plan.t.calendar?.returnCity === base.id ? [origin] : []),
    ];
    sequence.slice(1).forEach((to, i) => lines.push({ from: sequence[i], to }));
    return { stops: sequence, lines, visits, local };
  }
  for (const edge of sim.r.legs.flat()) {
    lines.push({ from: city(edge.from), to: city(edge.to), edge });
  }
  // Only draw local sightseeing connections at street level.
  for (const id of new Set(sim.r.route)) {
    let from: Stop = city(id);
    for (const to of visits.filter((v) => place(v.pid!).city === id)) {
      lines.push({ from, to, local: true });
      from = to;
    }
  }
  return { stops, lines, visits, local };
}

// Separate routes sharing a connection on screen, keeping both endpoints fixed.
function curve(map: L.Map, from: Stop, to: Stop, lane: number) {
  const a = map.latLngToLayerPoint(from),
    b = map.latLngToLayerPoint(to);
  const delta = b.subtract(a),
    length = a.distanceTo(b);
  const bend =
    lane * (key(from) < key(to) ? 1 : -1) * Math.min(length * 0.14, 20);
  const coords: L.LatLng[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const distance = (4 * t * (1 - t) * bend) / (length || 1);
    coords.push(
      map.layerPointToLatLng(
        a
          .add(delta.multiplyBy(t))
          .add(L.point(-delta.y * distance, delta.x * distance)),
      ),
    );
  }
  return { coords, length, angle: Math.atan2(delta.y, delta.x) };
}

export default function Geo({
  items,
  sim: supplied,
  pick,
  choices,
  current,
  catalogOnly,
  highlight = 0,
  colors,
}: {
  items?: Place[];
  sim?: Simulation;
  pick?: (p: Point) => void;
  choices?: TravelOption[];
  current?: number;
  catalogOnly?: boolean;
  highlight?: number;
  colors?: string[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { plan: p, set, detail, focus, filters: f, mapKey, page } = useApp();
  const { s, t } = p,
    study = p.mode === "study";
  const [show, switchView] = useState(() => ({
    key: mapKey,
    route: !f.near && !(focus && place(focus)?.name === f.q),
  }));
  const planMap =
    !catalogOnly &&
    !choices &&
    !supplied &&
    !pick &&
    page === "Mapa" &&
    (study ? !!t.visits.length : !!t.route.length);
  const showRoute =
    planMap && (show.key === mapKey ? show.route : !f.q && !f.near && !f.city);
  const sim = useMemo(
    () => supplied ?? (planMap ? simulate(p) : undefined),
    [p, planMap, supplied],
  );
  useEffect(() => {
    if (!ref.current) return;
    const map = L.map(ref.current, {
      zoomSnap: 0.25,
      zoomControl: false,
      minZoom: 2,
      maxZoom: 18,
      attributionControl: true,
    });
    map.attributionControl.setPrefix(false);
    map
      .getContainer()
      .setAttribute(
        "aria-label",
        choices ? "Comparación de rutas" : "Mapa geográfico interactivo",
      );
    // Keep land beneath both street tiles and lines, even on network errors.
    map.createPane("baseGeografica").style.zIndex = "150";
    L.geoJSON(geo, {
      pane: "baseGeografica",
      style: () => ({
        color: "#b3c9ce",
        weight: 1,
        fillColor: "#fbfcf7",
        fillOpacity: 1,
      }),
      interactive: false,
      attribution: "Natural Earth",
    }).addTo(map);
    const streets = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
    );
    L.control.scale({ imperial: false, maxWidth: 100 }).addTo(map);
    const points = L.layerGroup().addTo(map),
      lines = L.layerGroup().addTo(map);
    const catalog = items || [];
    const available = items
      ? cities.filter((c) => catalog.some((v) => v.city === c.id))
      : cities;
    const routes =
      choices?.map(({ plan, sim }) => itinerary(plan, sim)) ??
      (sim ? [itinerary(p, sim)] : []);
    const routeFocus = !!choices || !!supplied || showRoute;
    const shown =
      highlight && routes[highlight - 1] ? [routes[highlight - 1]] : routes;
    const bounds = shown.flatMap((r) => [
      ...r.stops,
      ...r.lines.flatMap((l) => [l.from, l.to]),
    ]);
    const local = shown.every((r) => r.local);
    const positions = pick
      ? [departure(s)]
      : routeFocus && bounds.length
        ? bounds
        : study && catalog.length
          ? [departure(s), ...catalog]
          : catalog;
    const center = () => {
      const { x, y } = map.getSize();
      if (!positions.length || x <= 100 || y <= 150)
        map.setView([49, 7], 4, { animate: false });
      else
        map.fitBounds(
          L.latLngBounds(positions.map((a) => L.latLng(a.lat, a.lng))),
          {
            paddingTopLeft: [50, 42],
            paddingBottomRight: [50, supplied ? 108 : 65],
            maxZoom: pick ? 13 : study ? 14 : routeFocus && !local ? 8 : 15,
            animate: false,
          },
        );
    };
    center();
    L.control
      .zoom({ zoomInTitle: "Acercar", zoomOutTitle: "Alejar" })
      .addTo(map);
    const fit = new L.Control({ position: "topleft" });
    fit.onAdd = () => {
      const b = L.DomUtil.create("button", "fit leaflet-bar");
      b.title = "Centrar mapa";
      b.setAttribute("aria-label", b.title);
      b.textContent = "◎";
      L.DomEvent.disableClickPropagation(b);
      b.onclick = center;
      return b;
    };
    fit.addTo(map);
    const layers = L.control
      .layers(
        {},
        {
          "Calles · OpenStreetMap": streets,
          Marcadores: points,
          ...(routes.length ? { Conexiones: lines } : {}),
        },
        { collapsed: true },
      )
      .addTo(map);
    layers.getContainer()?.querySelector("a")?.setAttribute("title", "Capas");
    let auto = true;
    map.on("overlayremove", (e) => {
      if (e.layer === streets) auto = false;
    });
    map.on("overlayadd", (e) => {
      if (e.layer === streets) auto = false;
    });
    let errs = 0;
    streets.on("tileerror", () => {
      if (++errs === 4) {
        streets.remove();
        auto = false;
        useApp
          .getState()
          .toast("Calles no disponibles. Se conserva el mapa local.");
      }
    });
    function mark(
      point: Point,
      label: string,
      html: string,
      cls: string,
      on: () => void,
    ) {
      const icon = L.divIcon({
        className: cls === styles.dot ? cls : "geoPin " + cls,
        html,
        iconAnchor: [15, 15],
        iconSize: [30, 30],
      });
      const m = L.marker(point, {
        icon,
        title: label,
        alt: label,
        riseOnHover: true,
        zIndexOffset: cls.includes("numbered") ? 600 : 0,
      }).addTo(points);
      m.getElement()?.setAttribute("aria-label", label);
      m.bindTooltip(label, { direction: "top", offset: [0, -12] }).on(
        "click",
        on,
      );
      return m;
    }
    function trace(z: number) {
      lines.clearLayers();
      const segments = routes.flatMap(({ lines }, i) =>
        lines
          .filter((l) => !l.local || z >= 9)
          .map((line) => ({
            ...line,
            route: i + 1,
            key: [key(line.from), key(line.to)].sort().join("/"),
          })),
      );
      const groups = new Map<string, typeof segments>();
      for (const item of segments) {
        const group = groups.get(item.key) ?? [];
        group.push(item);
        groups.set(item.key, group);
      }
      for (const segment of segments) {
        const { from, to, edge, route } = segment;
        const group = groups.get(segment.key)!;
        // Even two different legs may be nearly collinear (e.g. Sevilla,
        // Madrid and Paris). Fan out the three paths in the overview.
        const lane =
          group.length === 1 && choices && choices.length > 1 && !highlight
            ? ((choices.length + 1) / 2 - route) * 0.92
            : group.indexOf(segment) - (group.length - 1) / 2;
        const { coords, length, angle } = curve(map, from, to, lane);
        const faded = !!highlight && route !== highlight;
        const color =
          colors?.[route - 1] ?? (edge ? pathStyles[edge.mode][0] : "#007970");
        const dashArray = choices || !edge ? "" : pathStyles[edge.mode][1];
        const title =
          (choices ? "Ruta " + route + " · " : "") +
          from.name +
          " → " +
          to.name +
          (edge
            ? " · " +
              edge.mode +
              " · " +
              edge.km +
              " km · " +
              duration(edge.total) +
              " · " +
              (t.covered.includes("Transporte")
                ? "Cubierto"
                : fmt(
                    edge.price *
                      (choices?.[route - 1]?.plan.t.travelers ?? t.travelers),
                    p,
                  ))
            : "");
        const path = L.polyline(coords, {
          className: "trip-line route-" + route,
          weight: faded ? 3 : 4,
          color,
          opacity: faded ? 0.22 : 0.95,
          dashArray,
          smoothFactor: 0.3,
          interactive: !faded,
        })
          .addTo(lines)
          .bindTooltip(title)
          .bindPopup(title);
        path.getElement()?.setAttribute("aria-label", title);
        if (length < 50 || faded) continue;
        const arrow = document.createElement("span");
        arrow.style.transform = "rotate(" + angle + "rad)";
        arrow.style.borderLeftColor = color;
        L.marker(coords[10], {
          icon: L.divIcon({
            className: styles.arrow,
            html: arrow,
            iconSize: [10, 12],
          }),
          interactive: false,
          keyboard: false,
          zIndexOffset: -500,
        }).addTo(lines);
      }
    }
    function routePins(z: number) {
      const pins = new Set<string>();
      const overview = shown.length > 1;
      const labels: { point: L.Point; label: HTMLElement }[] = [];
      const { x: width, y: height } = map.getSize();
      const taken = [
        L.bounds([0, 0], [50, 123]),
        L.bounds([width - 64, 0], [width, 65]),
        L.bounds([0, height - 22], [width, height]),
      ];
      const radius = overview && !current ? 9 : 18;
      const active = current && overview ? routes[current - 1] : undefined;
      const ordered = active
        ? [active, ...shown.filter((route) => route !== active)]
        : shown;
      for (const r of ordered) {
        const dot = overview && r !== active;
        const stops = !r.local && z >= 9 ? [...r.stops, ...r.visits] : r.stops;
        for (const [i, v] of stops.entries()) {
          if (pins.has(key(v))) continue;
          pins.add(key(v));
          const point = map.latLngToContainerPoint(v);
          const edge = L.point(radius, radius);
          taken.push(L.bounds(point.subtract(edge), point.add(edge)));
          const text = "<span>" + v.name + "</span>";
          const number = r.local && i === 0 ? "A" : String(r.local ? i : i + 1);
          const cls = dot ? styles.dot : v.pid ? "spot" : "numbered";
          const marker = mark(
            v,
            v.name,
            (dot ? "" : number) + text,
            cls,
            () => {
              if ((!choices || current) && v.pid) return detail(v.pid);
              if ((!choices || current) && v.cityId)
                return set({ dialog: "city", selectedCity: v.cityId });
              const visits = r.visits.filter(
                (p) => v.cityId && p.pid && place(p.pid).city === v.cityId,
              );
              map.fitBounds(L.latLngBounds([v, ...visits]), {
                maxZoom: 14,
                padding: [42, 42],
              });
            },
          );
          const label = marker.getElement()?.querySelector("span");
          if (label) labels.push({ point, label });
        }
      }
      // Fit labels around stops and controls on narrow screens.
      for (const {
        point: { x, y },
        label,
      } of labels) {
        const w = label.offsetWidth,
          h = label.offsetHeight;
        const left = Math.max(3, Math.min(x - w / 2, width - w - 3));
        const vertical = y - h / 2;
        const fit = [
          [left, y + radius],
          [left, y - radius - h],
          [x + radius, vertical],
          [x - radius - w, vertical],
        ].find(
          ([l, t]) =>
            l >= 0 &&
            l + w <= width &&
            t >= 0 &&
            t + h <= height &&
            !taken.some((rect) =>
              rect.overlaps(L.bounds([l, t], [l + w, t + h])),
            ),
        );
        if (!fit) {
          label.remove();
          continue;
        }
        const [l, t] = fit;
        taken.push(L.bounds([l - 1, t - 1], [l + w + 1, t + h + 1]));
        label.style.left = l - x + 15 + "px";
        label.style.top = t - y + 15 + "px";
      }
    }
    function draw() {
      points.clearLayers();
      const z = map.getZoom();
      if (auto && z > 8 && !map.hasLayer(streets)) {
        streets.addTo(map);
        auto = true;
      } else if (auto && z <= 8 && map.hasLayer(streets)) {
        streets.remove();
        auto = true;
      }
      if (pick) {
        mark(departure(s), "Salida actual", "●", "numbered", () =>
          pick(departure(s)),
        );
        return;
      }
      trace(z);
      if (routeFocus && bounds.length) {
        routePins(z);
        return;
      }
      if (study)
        mark(
          departure(s),
          "Salida · " + departure(s).name,
          "A" + (z >= 10 ? "<span>" + departure(s).name + "</span>" : ""),
          "numbered base",
          () => map.setView(departure(s), 14),
        );
      if (z >= 9) {
        for (const v of catalog)
          mark(
            v,
            v.name,
            "●" +
              (z >= 10 && catalog.length <= 3
                ? "<span>" + v.name + "</span>"
                : ""),
            "spot " + (focus === v.id ? "active" : ""),
            () => detail(v.id),
          );
      } else if (z < 4.8) {
        for (const name of new Set(available.map((c) => c.country))) {
          const list = available.filter((c) => c.country === name);
          const center = countryPoints[name];
          const label = center ? { lat: center[0], lng: center[1] } : list[0];
          mark(
            label,
            name,
            z < 3.7 ? "" : "<span>" + name + "</span>",
            z < 3.7 ? "compact countryPoint" : "country",
            () =>
              map.fitBounds(L.latLngBounds(list), {
                padding: [36, 36],
                maxZoom: 7,
              }),
          );
        }
      } else {
        for (const c of available) {
          mark(c, c.name, "<span>" + c.name + "</span>", "town", () =>
            supplied
              ? set({ dialog: "city", selectedCity: c.id })
              : map.fitBounds(
                  L.latLngBounds(catalog.filter((v) => v.city === c.id)),
                  { padding: [54, 54], maxZoom: 14 },
                ),
          );
        }
      }
    }
    if (pick)
      map.on("click", (e) => pick({ lat: e.latlng.lat, lng: e.latlng.lng }));
    draw();
    map.on("zoomend", draw);
    const ro = new ResizeObserver(() => {
      const before = map.getSize();
      map.invalidateSize();
      if ((!before.x || !before.y) && map.getSize().x && map.getSize().y) {
        center();
        draw();
      }
    });
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      streets.off("tileerror");
      map.remove();
    };
  }, [
    items,
    sim,
    pick,
    p,
    study,
    s,
    t,
    detail,
    set,
    focus,
    mapKey,
    choices,
    current,
    supplied,
    highlight,
    colors,
    showRoute,
  ]);
  return (
    <>
      {planMap && (
        <div role="group" aria-label="Vista del mapa" className={styles.bar}>
          <button
            aria-pressed={showRoute}
            onClick={() => switchView({ key: mapKey, route: true })}
          >
            Mi recorrido
          </button>
          <button
            aria-pressed={!showRoute}
            onClick={() => switchView({ key: mapKey, route: false })}
          >
            Lugares
          </button>
          <small>Trazado orientativo</small>
        </div>
      )}
      <div className="geo" ref={ref} />
    </>
  );
}
