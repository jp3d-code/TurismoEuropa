import test from "node:test";
import assert from "node:assert/strict";
import { cities } from "../src/data/catalog";
import { operatorFor } from "../src/data/operators";
import { modes } from "../src/engine/graph";

test("Los vuelos entre Madrid, Roma, París y Barcelona llevan a la ruta en el sentido elegido", () => {
  const stops = ["madrid", "roma", "paris", "barcelona"];
  for (const from of stops)
    for (const to of stops) {
      if (from === to) continue;
      const link = operatorFor({ from, to, mode: "avión" });
      assert.ok(link?.verifiedRoute);
      const path = new URL(link.url).pathname.toLowerCase();
      assert.ok(
        path.indexOf(from) >= 0 && path.indexOf(from) < path.lastIndexOf(to),
      );
    }
});
test("París a Barcelona enlaza con páginas distintas según el medio de transporte", () => {
  const leg = { from: "paris", to: "barcelona" };
  assert.equal(
    operatorFor({ ...leg, mode: "avión" })?.url,
    "https://www.vueling.com/es/vuelos-baratos-de-paris-a-barcelona",
  );
  assert.equal(
    operatorFor({ ...leg, mode: "tren" })?.url,
    "https://www.sncf-connect.com/es-es/tren/horarios/paris/barcelona",
  );
  assert.equal(
    operatorFor({ ...leg, mode: "autobús" })?.url,
    "https://www.flixbus.es/rutas/paris-barcelona",
  );
  assert.equal(operatorFor({ ...leg, mode: "ferry" }), undefined);
});
test("Solo muestra fuentes oficiales conocidas y diferencia el buscador general de la ruta", () => {
  assert.equal(
    operatorFor({ from: "bruselas", to: "brujas", mode: "tren" })
      ?.verifiedRoute,
    false,
  );
  assert.equal(
    operatorFor({ from: "reikiavik", to: "roma", mode: "tren" }),
    undefined,
  );
  assert.equal(
    operatorFor({ from: "madrid", to: "?destino=paris", mode: "avión" }),
    undefined,
  );
  for (const { id: from } of cities)
    for (const { id: to } of cities)
      for (const mode of modes) {
        const source = operatorFor({ from, to, mode });
        if (!source) continue;
        const url = new URL(source.url);
        assert.equal(url.protocol, "https:");
        assert.equal(url.search, "");
        assert.doesNotMatch(url.pathname, /undefined|\s/);
        assert.notEqual(from, to);
        assert.equal(
          operatorFor({ from: to, to: from, mode })?.verifiedRoute,
          source.verifiedRoute,
        );
      }
});
