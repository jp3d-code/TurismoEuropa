"use client";
import { useMemo } from "react";
import { TicketQuantities } from "./TicketQuantities";
import { ClearRoute } from "./ClearRoute";
import {
  PieChart,
  Pie,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUp,
  ArrowLeft,
  ArrowDown,
  GripVertical,
  Trash2,
  Undo2,
  Redo2,
  Save,
  Route,
  ArrowRightLeft,
  RotateCcw,
  Share2,
  Compass,
  CalendarDays,
  Download,
  Settings2,
  Wallet,
} from "lucide-react";
import {
  city,
  place,
  fmt,
  clock,
  duration,
  toggle,
  type Plan,
} from "../models/plan";
import { calculate, categories, modes, type Result } from "../engine/trip";
import { limit } from "../engine/outing";
import { simulate, type Simulation } from "../engine/schedule";
import { useApp } from "../state/store";
import { exportCSV } from "../services/export";
import { Geo, Num, Pick, demo } from "./UI";
import { Settings, Cash, removeAt } from "./Settings";
import { Deliverables } from "./Deliverables";

export const palette = [
  "#14b8a6",
  "#416dad",
  "#ff8869",
  "#f2b546",
  "#8d72ca",
  "#30a6cf",
  "#7f95a8",
  "#c1588a",
];

function Donut({ sim }: { sim: Simulation }) {
  const { plan: p } = useApp();
  const data = categories
    .map((name, i) => ({ name, value: sim.costs[name], fill: palette[i] }))
    .filter((x) => x.value);
  return (
    <div className="donut">
      <ResponsiveContainer width="100%" height={176}>
        <PieChart>
          <Pie
            data={
              data.length
                ? data
                : [{ name: "Sin gastos", value: 1, fill: "#d9e4ec" }]
            }
            dataKey="value"
            outerRadius={79}
            innerRadius={61}
            stroke="none"
            paddingAngle={1}
            isAnimationActive={false}
          />
          <Tooltip formatter={(v) => fmt(data.length ? Number(v) : 0, p)} />
        </PieChart>
      </ResponsiveContainer>
      <span>
        <small>Gasto previsto</small>
        <strong>{fmt(sim.total, p)}</strong>
      </span>
    </div>
  );
}
export function Issues({ sim }: { sim: Simulation }) {
  const { plan: p } = useApp();
  const warnings =
    p.mode === "tour"
      ? sim.r.warnings
      : sim.o.pending.length
        ? ["Por confirmar · " + sim.o.pending.join(", ")]
        : [];
  return (
    <>
      {sim.issues.map((x) => (
        <div className="alert" key={x}>
          {x}
        </div>
      ))}
      {warnings.map((x) => (
        <small key={x}>{x}</small>
      ))}
    </>
  );
}
function Summary({ sim }: { sim: Simulation }) {
  const { plan: p, go, trip, set, detail } = useApp(),
    { t } = p,
    { o, r } = sim,
    student = p.mode === "study";
  const budget = student ? limit(p.s) : t.budget,
    balance = budget - sim.total;
  const arr = student ? t.visits : t.route;
  function move(i: number, j: number) {
    if (
      !student &&
      t.calendar &&
      [i, j].some((n) => n === 0 || n === arr.length - 1)
    )
      return;
    const list = [...arr];
    list.splice(j, 0, ...list.splice(i, 1));
    trip(student ? { visits: list } : { route: list });
  }
  const metrics = [
    ["Países", new Set(t.route.map((id) => city(id).country)).size],
    ["Ciudades", new Set(t.route).size],
    ["Duración", t.days + " d"],
    ["Traslados", duration(student ? o.transit : r.travelHours * 60)],
    [
      "Turismo",
      duration(
        student
          ? t.visits.reduce((n, id) => n + place(id).minutes, 0)
          : r.tourismHours * 60,
      ),
    ],
    ["Distancia", Math.round(student ? o.km : r.km) + " km"],
    [
      "Fatiga",
      (student ? Math.min(100, Math.round(o.transit / 3)) : r.fatigue) + "/100",
    ],
    ["Media diaria", fmt(sim.total / t.days, p)],
  ];
  return (
    <div className="stack">
      <div className="row apart">
        <h3>Tu {student ? "salida" : "viaje"}</h3>
        <button className="textBtn" onClick={() => go("Presupuesto")}>
          <Wallet /> Gastos
        </button>
      </div>
      <Donut sim={sim} />
      {student || budget ? (
        <div className="pair">
          <div>
            Presupuesto<strong>{fmt(budget, p)}</strong>
          </div>
          <div>
            Saldo
            <strong className={balance < 0 ? "bad" : "good"}>
              {fmt(balance, p)}
            </strong>
          </div>
        </div>
      ) : (
        <button className="textBtn" onClick={() => go("Presupuesto")}>
          Definir presupuesto del grupo
        </button>
      )}
      <div className="stats">
        {metrics.map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      {student && arr.length > 0 && (
        <strong>
          Regreso a las {clock(o.back)} · margen {p.s.margin} min
        </strong>
      )}
      <Issues sim={sim} />
      <h3>{student ? "Visitas" : "Orden de visita"}</h3>
      {student && !!arr.length && (
        <button className="btn" onClick={() => go("Explorar")}>
          Añadir otra visita
        </button>
      )}
      {!arr.length && (
        <button className="btn" onClick={() => go("Explorar")}>
          <Compass /> Descubrir lugares
        </button>
      )}
      <ol>
        {arr.map((id, i) => {
          const label = student ? place(id).name : city(id).name;
          return (
            <li
              key={id + i}
              draggable={
                student || !t.calendar || (i > 0 && i < arr.length - 1)
              }
              onDragStart={(e) =>
                e.dataTransfer.setData("text/plain", String(i))
              }
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const from = Number(e.dataTransfer.getData("text/plain"));
                if (Number.isInteger(from) && arr[from]) move(from, i);
              }}
            >
              <div className="row stop">
                <GripVertical />
                <b>{i + 1}</b>
                <button
                  className="stopName"
                  onClick={() =>
                    student
                      ? detail(id)
                      : set({ selectedCity: id, dialog: "city" })
                  }
                >
                  {label}
                </button>
                <button
                  className="icon"
                  disabled={
                    !i ||
                    (!student &&
                      !!t.calendar &&
                      (i === 1 || i === arr.length - 1))
                  }
                  aria-label={"Subir " + label}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp />
                </button>
                <button
                  className="icon"
                  aria-label={"Bajar " + label}
                  disabled={
                    i === arr.length - 1 ||
                    (!student &&
                      !!t.calendar &&
                      (i === 0 || i === arr.length - 2))
                  }
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown />
                </button>
                <button
                  className="icon"
                  aria-label={"Eliminar " + label}
                  disabled={
                    !student &&
                    !!t.calendar &&
                    (i === 0 || i === arr.length - 1)
                  }
                  onClick={() =>
                    trip(
                      student
                        ? {
                            visits: arr.filter((x) => x !== id),
                            route: [
                              ...new Set(
                                arr
                                  .filter((x) => x !== id)
                                  .map((v) => place(v).city),
                              ),
                            ],
                          }
                        : removeAt(p, i),
                    )
                  }
                >
                  <Trash2 />
                </button>
              </div>
              {!student && i > 0 && i < arr.length - 1 && (
                <label className="check optional">
                  <input
                    type="checkbox"
                    checked={t.optional.includes(id)}
                    onChange={() => trip({ optional: toggle(t.optional, id) })}
                  />
                  Opcional
                </label>
              )}
              {!student &&
                r.legs[i]?.map((e, j) => (
                  <details key={j} className="linkInfo">
                    <summary>
                      {e.mode} · {duration(e.total)} ·{" "}
                      {fmt(e.price * t.travelers, p)}
                    </summary>
                    <small>
                      {city(e.from).name} → {city(e.to).name} · {e.km} km
                      <br />
                      Acceso {e.access} + espera {e.wait} + viaje {e.minutes} +
                      salida {e.exit} min
                    </small>
                  </details>
                ))}
            </li>
          );
        })}
      </ol>
      <button className="primary" onClick={() => go("Mi itinerario")}>
        <CalendarDays /> Ver itinerario
      </button>
      {arr.length > 0 && <ClearRoute />}
      {demo}
    </div>
  );
}
function optimized(p: Plan, r: Result): Plan {
  return {
    ...p,
    t: {
      ...p.t,
      profile: r.profile,
      route: r.route,
      visits: p.t.visits.filter((id) => r.route.includes(place(id).city)),
      optional: p.t.optional.filter((id) => r.route.includes(id)),
    },
  };
}
export function Planner({ sim }: { sim: Simulation }) {
  const {
    plan: p,
    go,
    back,
    past,
    future,
    undo,
    open,
    update,
    toast,
    plannerTab: tab,
    set,
  } = useApp();
  const student = p.mode === "study",
    items = useMemo(
      () => (student ? p.t.visits.map(place) : undefined),
      [student, p.t.visits],
    );
  function optimize() {
    const best = calculate(p.t, true);
    const check = simulate(optimized(p, best));
    if (!best.feasible || check.issues.length)
      return toast(check.issues.join(" ") || best.reasons.join(" "));
    update(optimized(p, best));
    toast("Orden optimizado · " + fmt(best.total, p));
  }
  return (
    <main className="planner">
      <div className="toolbar row apart">
        <div className="row">
          <button className="textBtn planner-back" onClick={back}>
            <ArrowLeft aria-hidden /> Volver
          </button>
          <h2>Simulador</h2>
          <button
            className="icon"
            aria-label="Deshacer"
            title="Deshacer el último cambio del plan"
            disabled={!past.length}
            onClick={() => undo()}
          >
            <Undo2 />
          </button>
          <button
            aria-label="Rehacer"
            title="Rehacer el último cambio del plan"
            disabled={!future.length}
            className="icon"
            onClick={() => undo(true)}
          >
            <Redo2 />
          </button>
          <button
            title="Reiniciar"
            className="icon"
            onClick={() => open("reset")}
          >
            <RotateCcw />
          </button>
        </div>
        <div className="row">
          <button className="btn" onClick={() => open("compare")}>
            <ArrowRightLeft /> Ver 3 rutas
          </button>
          <button className="btn" onClick={() => open("versions")}>
            <Save /> Versiones
          </button>
          <button className="btn" onClick={() => open("share")}>
            <Share2 /> Compartir
          </button>
          {!student && (
            <>
              <button className="primary" onClick={optimize}>
                <Route /> Optimizar
              </button>
            </>
          )}
          {student && (
            <button className="primary" onClick={() => go("Explorar")}>
              <Compass /> Buscar planes
            </button>
          )}
        </div>
      </div>
      <div className="switch tabs">
        {["Preferencias", "Mapa", "Resumen"].map((v, i) => (
          <button
            aria-pressed={tab === i}
            key={v}
            onClick={() => set({ plannerTab: i })}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="panels">
        <aside className={tab === 0 ? "active" : ""}>
          <h3>
            <Settings2 /> Preferencias
          </h3>
          <Settings />
        </aside>
        <div className={"mapFrame " + (tab === 1 ? "active" : "")}>
          <Geo items={items} sim={sim} />
          <div className="legend">
            <b>Trazados esquemáticos</b>
            {student ? (
              " · Ida y vuelta"
            ) : (
              <div className="row">
                {modes.map((v, i) => (
                  <span key={v}>
                    <i className={"dash" + i} />
                    {v}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <aside className={tab === 2 ? "active" : ""}>
          <Summary sim={sim} />
        </aside>
      </div>
    </main>
  );
}
export function Budget({ sim }: { sim: Simulation }) {
  const { plan: p, go, trip, study, update, open, routeSearch } = useApp(),
    { t, s } = p;
  const student = p.mode === "study",
    budget = student ? limit(s) : t.budget;
  const options = student
    ? ([
        ["Ir a pie", { ...p, s: { ...s, local: "A pie" as const } }],
        [
          "Elegir comidas económicas",
          { ...p, t: { ...t, food: "Ahorro" as const } },
        ],
        ["Prescindir de las compras", { ...p, t: { ...t, shopping: 0 } }],
      ] as const)
    : [];
  const savings = student
    ? options
        .map(([name, v]) => ({ name, v, sim: simulate(v) }))
        .filter((x) => x.sim.total < sim.total && !x.sim.o.late)
        .map((x) => x.name + " ahorra " + fmt(sim.total - x.sim.total, p))
    : sim.r.savings;
  return (
    <main className="wrap section">
      <div className="row apart">
        <div>
          <h1>Presupuesto</h1>
          {!student && !!t.route.length && (
            <p className="itineraryCities">
              {routeSearch?.selected === p && (
                <b>Ruta {routeSearch.number} · </b>
              )}
              {t.route.map((id) => city(id).name).join(" → ")}
            </p>
          )}
        </div>
        <div className="row">
          <button className="btn" onClick={() => open("compare")}>
            <ArrowRightLeft /> Ver 3 rutas
          </button>
          <button className="btn" onClick={() => exportCSV(p, sim)}>
            <Download /> Gastos en CSV
          </button>
          <button className="primary" onClick={() => go("Simulador")}>
            <Route /> Simulador
          </button>
        </div>
      </div>
      {!!sim.items.length && <Deliverables sim={sim} />}
      <TicketQuantities sim={sim} />
      <div className="columns">
        <section className="box stack">
          <h2>
            Gastos de {t.travelers} {t.travelers === 1 ? "viajero" : "viajeros"}
          </h2>
          <Donut sim={sim} />
          <table>
            <thead>
              <tr>
                <th>Categoría</th>
                <th>Por persona</th>
                <th>Grupo</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c, i) => (
                <tr key={c}>
                  <td>
                    <i className="dot" style={{ background: palette[i] }} />
                    {c}
                    {t.covered.includes(c) && " (cubierto)"}
                  </td>
                  <td>{fmt(sim.costs[c] / t.travelers, p)}</td>
                  <td>{fmt(sim.costs[c], p)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>Total</th>
                <th>{fmt(sim.total / t.travelers, p)}</th>
                <th>{fmt(sim.total, p)}</th>
              </tr>
            </tfoot>
          </table>
          <p>
            Tarifa general por defecto. Los descuentos y franjas de gratuidad
            requieren comprobación. Los vuelos intercontinentales quedan fuera
            del cálculo.
          </p>
          {demo}
        </section>
        <section className="stack">
          <div className="box stack">
            {student || budget ? (
              <h2 className={sim.total > budget ? "bad" : "good"}>
                Saldo · {fmt(budget - sim.total, p)}
              </h2>
            ) : (
              <h2>Presupuesto del grupo</h2>
            )}
            {!student && (
              <small>
                El límite es opcional. Deja el campo vacío para calcular el
                viaje sin un tope de gasto.
              </small>
            )}
            <div className="pair">
              <Cash
                label={student ? s.period : "Presupuesto"}
                optional={!student}
                value={student ? s.cap : budget}
                onChange={(x) =>
                  student ? study({ cap: x }) : trip({ budget: x })
                }
              />
              <Pick
                label="Moneda"
                value={p.currency}
                list={["EUR", "PEN", "USD"] as const}
                onChange={(currency) => update({ currency })}
              />
              <Cash
                label="Compras"
                value={t.shopping}
                onChange={(shopping) => trip({ shopping })}
              />
              <Cash
                label="Gastos adicionales"
                value={t.extras}
                onChange={(extras) => trip({ extras })}
              />
              <Num
                label="Emergencias (%)"
                value={t.reserve}
                max={100}
                onChange={(reserve) => trip({ reserve })}
              />
              <Num
                label="Viajeros"
                value={t.travelers}
                min={1}
                max={30}
                onChange={(travelers) => trip({ travelers })}
              />
            </div>
            {student && (
              <button className="btn" onClick={() => go("Simulador")}>
                Ajustar ocio mensual y gastos cubiertos
              </button>
            )}
            <Issues sim={sim} />
            {(student || budget > 0) && sim.total > budget && (
              <div className="tip">
                <strong>Cómo ahorrar</strong>
                {savings.length ? (
                  savings.map((v) => <p key={v}>{v}</p>)
                ) : (
                  <p>
                    Con las opciones actuales necesitas{" "}
                    {fmt(sim.total - budget, p)} adicionales. Prueba una visita
                    más cercana.
                  </p>
                )}
              </div>
            )}
          </div>
          <div className="box stack">
            <h3>Tipos de cambio de demostración</h3>
            <div className="pair">
              {(["USD", "PEN"] as const).map((x) => (
                <Num
                  key={x}
                  label={"1 EUR en " + x}
                  min={0.01}
                  max={25}
                  step={0.01}
                  value={p.rates[x]}
                  onChange={(v) => update({ rates: { ...p.rates, [x]: v } })}
                />
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export function Compare({
  routes,
}: {
  routes?: { name: string; plan: Plan }[];
}) {
  const saved = !routes;
  const { plan: p, versions, update, go } = useApp();
  const list = useMemo(() => {
    const autos = routes ?? versions.slice(-4);
    return autos
      .filter((v) => saved || !simulate(v.plan).issues.length)
      .map(({ name, plan }, i) => {
        const sim = simulate(plan),
          { r, o } = sim,
          study = plan.mode === "study";
        const fatigue = study
          ? Math.min(100, Math.round(o.transit / 3))
          : r.fatigue;
        return {
          name,
          plan,
          r,
          price: sim.total,
          hours: study ? o.transit / 60 : r.travelHours,
          comfort: study ? 100 - fatigue : r.comfort,
          fatigue,
          fill: palette[i],
        };
      });
  }, [routes, saved, versions]);
  if (!list.length) return null;
  const dims = ["Ahorro", "Tiempo libre", "Ciudades", "Comodidad", "Energía"];
  const data = dims.map((dim, i) =>
    Object.fromEntries([
      ["dim", dim],
      ...list.map((x, j) => [
        "r" + j,
        [
          100 *
            (1 - (x.price / Math.max(1, ...list.map((v) => v.price))) * 0.8),
          100 * (1 - x.hours / (24 * x.plan.t.days)),
          (100 * x.plan.t.route.length) /
            Math.max(1, ...list.map((v) => v.plan.t.route.length)),
          x.comfort,
          100 - x.fatigue,
        ][i],
      ]),
    ]),
  );
  return (
    <div className="stack">
      <div className="pair charts">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={list}>
            <XAxis dataKey="name" fontSize={11} />
            <YAxis
              width={65}
              fontSize={11}
              tickFormatter={(v) => String(Math.round(v * p.rates[p.currency]))}
            />
            <Tooltip formatter={(v) => fmt(Number(v), p)} />
            <Bar
              dataKey="price"
              name={"Total · " + p.currency}
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
        <ResponsiveContainer width="100%" height={220}>
          <RadarChart data={data} outerRadius="66%">
            <PolarGrid />
            <PolarAngleAxis dataKey="dim" tick={{ fontSize: 10 }} />
            <PolarRadiusAxis domain={[0, 100]} tick={false} />
            {list.map((x, i) => (
              <Radar
                key={i}
                dataKey={"r" + i}
                name={x.name}
                stroke={x.fill}
                fill={x.fill}
                fillOpacity={0.13}
              />
            ))}
          </RadarChart>
        </ResponsiveContainer>
      </div>
      {saved && (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Ruta</th>
                <th>Total</th>
                <th>Traslado</th>
                <th>Ciudades</th>
                <th>Comodidad</th>
                <th>Fatiga</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((x, i) => (
                <tr key={i}>
                  <td>
                    <i className="dot" style={{ background: x.fill }} />
                    {x.name}
                  </td>
                  <td>{fmt(x.price, p)}</td>
                  <td>{duration(x.hours * 60)}</td>
                  <td>{new Set(x.plan.t.route).size}</td>
                  <td>{x.comfort}/100</td>
                  <td>{x.fatigue}/100</td>
                  <td>
                    <button
                      className="btn"
                      onClick={() => {
                        update(x.plan);
                        go("Simulador");
                      }}
                    >
                      Cargar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {saved &&
        list.map((x, i) => (
          <p key={i}>
            <b>{x.name}</b> ·{" "}
            {x.plan.t.route.map((id) => city(id).name).join(" → ")}
            <br />
            {x.price === Math.min(...list.map((v) => v.price))
              ? "Menor costo. "
              : "Cuesta " +
                fmt(x.price - Math.min(...list.map((v) => v.price)), p) +
                " más que la más barata. "}
            {x.hours === Math.min(...list.map((v) => v.hours))
              ? "Menor tiempo de traslado."
              : "Requiere " +
                duration(
                  (x.hours - Math.min(...list.map((v) => v.hours))) * 60,
                ) +
                " más que la más rápida."}{" "}
            {x.r.warnings.join(" ")}
          </p>
        ))}
      <small>
        Radar en escala de 0 a 100. Más superficie indica más ahorro, tiempo
        disponible, destinos, comodidad y energía. Solo se muestran
        combinaciones distintas.
        {saved ? " Las versiones pueden incluir borradores." : ""}
      </small>
      {demo}
    </div>
  );
}
