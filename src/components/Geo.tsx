"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import { feature } from "topojson-client";
import atlas from "world-atlas/countries-50m.json";
import type { Topology, GeometryCollection } from "topojson-specification";
import { cities, type Place } from "../data/catalog";
import { city } from "../models/plan";
import { departure } from "../engine/outing";
import type { Simulation } from "../engine/schedule";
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
export default function Geo({
  items,
  sim,
  pick,
}: {
  items?: Place[];
  sim?: Simulation;
  pick?: (p: Point) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { plan: p, set, detail, focus, filters: f, mapKey } = useApp();
  const { s, t } = p,
    study = p.mode === "study";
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
      .setAttribute("aria-label", "Mapa geográfico interactivo");
    const terrain = L.geoJSON(geo, {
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
    // Un polígono vectorial de Leaflet queda por encima del panel de teselas.
    // Quitar la base opaca mientras se ven las calles y restaurarla si falla la red.
    streets
      .on("add", () => terrain.remove())
      .on("remove", () => terrain.addTo(map));
    L.control.scale({ imperial: false, maxWidth: 100 }).addTo(map);
    const points = L.layerGroup().addTo(map),
      lines = L.layerGroup().addTo(map);
    const catalog = items || [];
    const available = items
      ? cities.filter((c) => catalog.some((v) => v.city === c.id))
      : cities;
    const route = study
      ? [
          s.base,
          ...t.visits
            .map((id) => catalog.find((v) => v.id === id)?.city || "")
            .filter(Boolean),
        ]
      : t.route;
    const positions = pick
      ? [departure(s)]
      : sim
        ? study
          ? [departure(s), ...catalog]
          : t.route.map(city)
        : study && catalog.length
          ? [departure(s), ...catalog]
          : catalog;
    const center = () => {
      if (!positions.length) map.setView([49, 7], 4);
      else
        map.fitBounds(
          L.latLngBounds(positions.map((a) => L.latLng(a.lat, a.lng))),
          {
            padding: [42, 58],
            maxZoom: pick ? 13 : study ? 14 : sim ? 7 : 15,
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
          ...(sim ? { Conexiones: lines } : {}),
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
        className: "geoPin " + cls,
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
      if (study)
        mark(
          departure(s),
          "Salida · " + departure(s).name,
          "A" + (z >= 10 ? "<span>" + departure(s).name + "</span>" : ""),
          "numbered base",
          () => map.setView(departure(s), 14),
        );
      if ((!sim && z >= 9) || (study && sim)) {
        for (const [i, v] of catalog.entries())
          mark(
            v,
            v.name,
            (sim ? String(i + 1) : "●") +
              (z >= 10 && catalog.length <= 3
                ? "<span>" + v.name + "</span>"
                : ""),
            "spot " + (focus === v.id ? "active" : ""),
            () => detail(v.id),
          );
      } else if (!sim && z < 4.8) {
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
        for (const c of sim ? cities : available) {
          const i = sim ? route.indexOf(c.id) : -1;
          mark(
            c,
            c.name,
            (i < 0 ? "" : String(i + 1)) + "<span>" + c.name + "</span>",
            i < 0 ? "town" : "numbered",
            () =>
              sim
                ? set({ dialog: "city", selectedCity: c.id })
                : map.fitBounds(
                    L.latLngBounds(catalog.filter((v) => v.city === c.id)),
                    { padding: [54, 54], maxZoom: 14 },
                  ),
          );
        }
      }
    }
    if (sim) {
      const edges = (study ? sim.o.legs : sim.r.legs).flat();
      if (study && catalog.length)
        L.polyline([departure(s), ...catalog, departure(s)], {
          color: "#0c899d",
          weight: 3,
          dashArray: "5 7",
          className: "running",
        }).addTo(lines);
      for (const e of edges) {
        const [color, dashArray] = pathStyles[e.mode];
        L.polyline([city(e.from), city(e.to)], {
          weight: 4,
          color,
          dashArray,
          className: dashArray ? "running" : "rail",
        })
          .addTo(lines)
          .bindTooltip(e.mode + " · " + e.km + " km");
      }
    }
    if (pick)
      map.on("click", (e) => pick({ lat: e.latlng.lat, lng: e.latlng.lng }));
    draw();
    map.on("zoomend", draw);
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      streets.off("remove");
      terrain.remove();
      map.remove();
    };
  }, [items, sim, pick, p, study, s, t, detail, set, f, focus, mapKey]);
  return <div className="geo" ref={ref} />;
}
