"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Clock3, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { z } from "zod";
import { useApp } from "../state/store";
import { addDate, fmt, minutes, place, time, type Plan } from "../models/plan";
import { destinationCurrency } from "../models/currency";
import type { Simulation } from "../engine/schedule";
import {
  dayEnd,
  dayMinutes,
  dayOf,
  dailySpending,
  expensesKey,
  forecast,
  spendingSeries,
  tripMinute,
  type Expense,
} from "../engine/spending";
import styles from "./SpendCurve.module.css";

const records = z.array(
  z.object({
    id: z.string().min(1),
    label: z.string().min(1).max(80),
    minute: z.number().int().min(0).max(dayEnd(60)),
    amount: z.number().positive().max(10000000),
    currency: z.string().regex(/^[A-Z]{3}$/),
    rate: z.number().positive().max(10000),
  }),
);

function load(key: string) {
  try {
    const items = records.parse(JSON.parse(localStorage.getItem(key) ?? "[]"));
    return { items, failed: false };
  } catch {
    return { items: [] as Expense[], failed: true };
  }
}

function dayLabel(p: Plan, n: number) {
  const iso = addDate(p.date, n - 1);
  return (
    "Día " + n + (iso ? " · " + iso.slice(8, 10) + "/" + iso.slice(5, 7) : "")
  );
}

function Moment({
  p,
  value,
  change,
  expense = false,
}: {
  p: Plan;
  value: number;
  change: (minute: number) => void;
  expense?: boolean;
}) {
  const day = dayOf(value);
  return (
    <div className={styles.moment}>
      <select
        aria-label={expense ? "Día del gasto" : "Día de comparación"}
        value={day}
        onChange={(e) =>
          change(
            (Number(e.target.value) - 1) * dayMinutes + (value % dayMinutes),
          )
        }
      >
        {Array.from({ length: p.t.days }, (_, i) => (
          <option key={i} value={i + 1}>
            {dayLabel(p, i + 1)}
          </option>
        ))}
      </select>
      <input
        type="time"
        required
        aria-label={expense ? "Hora del gasto" : "Hora de comparación"}
        value={time(value)}
        onChange={(e) =>
          e.target.value &&
          change((day - 1) * dayMinutes + minutes(e.target.value))
        }
      />
    </div>
  );
}

function ExpenseForm({
  p,
  initial,
  minute,
  save,
  close,
}: {
  p: Plan;
  initial?: Expense;
  minute: number;
  save: (item: Expense) => void;
  close: () => void;
}) {
  const [at, setAt] = useState(
    Math.min(initial?.minute ?? minute, dayEnd(p.t.days)),
  );
  const [currency, setCurrency] = useState(initial?.currency ?? p.currency);
  const [error, setError] = useState("");
  const rates: Record<string, number> = { ...p.rates };
  const cities = [...p.t.route, ...p.t.visits.map((id) => place(id).city)];
  if (p.mode === "study") cities.push(p.s.base);
  for (const id of cities) {
    const local = destinationCurrency(id);
    if (local) rates[local.code] = local.rate;
  }
  if (initial) rates[initial.currency] = initial.rate;
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const label = String(data.get("label")).trim();
        const amountText = String(data.get("amount")).trim().replace(",", ".");
        const amount = Number(amountText);
        if (!label) return setError("Escribe un concepto para el gasto.");
        if (
          !/^\d+(\.\d{1,2})?$/.test(amountText) ||
          amount <= 0 ||
          amount > 10000000
        ) {
          return setError(
            "Escribe un importe positivo con hasta dos decimales y un máximo de 10 millones.",
          );
        }
        save({
          id: initial?.id ?? crypto.randomUUID(),
          label,
          minute: at,
          amount,
          currency,
          rate: rates[currency],
        });
      }}
    >
      <div className="row apart">
        <h3>{initial ? "Editar gasto" : "Nuevo gasto"}</h3>
        <button
          type="button"
          className="icon"
          aria-label="Cerrar formulario de gasto"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <div className={styles.inputs}>
        <label>
          Concepto
          <input
            name="label"
            required
            defaultValue={initial?.label}
            maxLength={80}
            placeholder="Ej. Almuerzo"
          />
        </label>
        <div>
          <span>Importe</span>
          <div className={styles.money}>
            <input
              aria-label={"Importe (" + currency + ")"}
              name="amount"
              required
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              defaultValue={initial?.amount}
            />
            <select
              aria-label="Moneda del gasto"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {Object.keys(rates).map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <span>Cuándo pagaste</span>
          <Moment p={p} value={at} change={setAt} expense />
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="row apart">
        <small>
          {currency === p.currency
            ? "Registra el importe pagado por el grupo."
            : "Cambio orientativo de 1 € a " +
              rates[currency].toLocaleString("es-ES", {
                maximumFractionDigits: 5,
              }) +
              " " +
              currency +
              "."}
        </small>
        <div className="row">
          <button className="btn" type="button" onClick={close}>
            Cancelar
          </button>
          <button className="primary">
            {initial ? "Guardar cambios" : "Guardar gasto"}
          </button>
        </div>
      </div>
    </form>
  );
}

function CurveChart({
  p,
  sim,
  items,
  cutoff,
}: {
  p: Plan;
  sim: Simulation;
  items: Expense[];
  cutoff: number;
}) {
  const data = useMemo(
    () => spendingSeries(p, sim, items, cutoff),
    [p, sim, items, cutoff],
  );
  const single = p.t.days === 1;
  const start = data[0].minute,
    finish = data[data.length - 1].minute;
  const stride = Math.ceil(p.t.days / 7);
  const ticks = single
    ? Array.from({ length: 5 }, (_, i) =>
        Math.round(start + ((finish - start) * i) / 4),
      )
    : [
        0,
        ...Array.from({ length: Math.floor((p.t.days - 1) / stride) }, (_, i) =>
          dayEnd((i + 1) * stride),
        ),
        finish,
      ];
  const rate = p.rates[p.currency];
  const compact = new Intl.NumberFormat("es-ES", {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  return (
    <div className={styles.chart} aria-label="Gasto acumulado previsto y real">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ left: 0, top: 14, right: 22, bottom: 0 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--line)"
            strokeDasharray="4 4"
          />
          <XAxis
            dataKey="minute"
            type="number"
            domain={["dataMin", "dataMax"]}
            ticks={[...new Set(ticks)]}
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            tickLine={false}
            tickMargin={8}
            axisLine={{ stroke: "var(--line)" }}
            interval="preserveStartEnd"
            minTickGap={16}
            tickFormatter={(n) =>
              single ? time(n) : n === 0 ? "Inicio" : "Día " + dayOf(n)
            }
          />
          <YAxis
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={54}
            tickMargin={9}
            tickFormatter={(n) => compact.format(n * rate)}
          />
          <Tooltip
            labelFormatter={(n) =>
              dayLabel(p, dayOf(Number(n))) + " · " + time(Number(n))
            }
            formatter={(v) => fmt(Number(v), p)}
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderRadius: 12,
              fontSize: 13,
            }}
            cursor={{ stroke: "var(--muted)", strokeDasharray: "3 4" }}
            isAnimationActive={false}
          />
          {cutoff >= start && cutoff < finish && (
            <ReferenceLine
              x={cutoff}
              stroke="var(--muted)"
              strokeDasharray="4 4"
            />
          )}
          <Line
            name="Previsto"
            dataKey="plan"
            stroke="var(--forecast)"
            strokeWidth={2.7}
            dot={
              data.length < 26
                ? { r: 3.1, fill: "var(--surface)", strokeWidth: 2 }
                : false
            }
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
          <Line
            name="Real"
            dataKey="actual"
            stroke="var(--brand)"
            strokeWidth={3}
            dot={{
              r: 2.8,
              fill: "var(--brand)",
              stroke: "var(--surface)",
              strokeWidth: 1,
            }}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SpendCurve({ sim }: { sim: Simulation }) {
  const p = useApp((s) => s.plan);
  const key = expensesKey(p);
  return <Ledger key={key} storageKey={key} p={p} sim={sim} />;
}

type DailyReport = ReturnType<typeof dailySpending>;

function DailyLedger({
  report,
  cutoff,
  format,
}: {
  report: DailyReport;
  cutoff: number;
  format: (cents: number) => string;
}) {
  function amounts(
    {
      plan,
      expected,
      actual,
      difference,
    }: DailyReport["days"][number] | DailyReport["totals"],
    total = false,
  ) {
    return (
      <>
        <span>
          <small>{total ? "Plan total" : "Plan del día"}</small>
          {format(plan)}
        </span>
        <span>
          <small>Previsto al corte</small>
          {expected === null ? "—" : format(expected)}
        </span>
        <span>
          <small>Gasto real</small>
          {actual === null ? "—" : format(actual)}
        </span>
        <span
          className={
            difference === null
              ? undefined
              : difference > 0
                ? styles.over
                : styles.under
          }
        >
          <small>Diferencia</small>
          {difference === null
            ? "—"
            : (difference > 0 ? "+" : "") + format(difference)}
        </span>
      </>
    );
  }
  return (
    <section className={styles.list} aria-label="Detalle de gastos por día">
      <div className="row apart">
        <h3>Detalle de gastos por día</h3>
        <span className={styles.asOf}>
          <Clock3 aria-hidden size={15} />
          {cutoff < 0
            ? "Antes del viaje"
            : "Hasta el día " + dayOf(cutoff) + " · " + time(cutoff)}
        </span>
      </div>
      <small>
        Abre cada día para ver las partidas. La diferencia compara lo registrado
        con lo previsto hasta la hora elegida. Un guion indica que no hay datos.
      </small>
      <div className={styles.columnNames} aria-hidden="true">
        <span>Día y destino</span>
        <span>Plan del día</span>
        <span>Previsto al corte</span>
        <span>Gasto real</span>
        <span>Diferencia</span>
      </div>
      {report.days.map((row) => (
        <details key={row.day} className={styles.day}>
          <summary className={styles.dayRow}>
            <span>
              Día {row.day}
              {row.date && (
                <time dateTime={row.date}>
                  {" "}
                  · {row.date.slice(8, 10)}/{row.date.slice(5, 7)}
                </time>
              )}
              {row.destination && <small>{row.destination}</small>}
            </span>
            {amounts(row)}
            <ChevronDown aria-hidden size={17} />
          </summary>
          <div className={styles.detail}>
            <div>
              <h4>Plan del día</h4>
              {row.planned.map((event, i) => (
                <p key={i}>
                  <span>
                    {time(event.minute)} · {event.label}
                  </span>
                  <b>{format(event.cents)}</b>
                </p>
              ))}
              {row.unassigned > 0 && (
                <p>
                  <span>Reserva y gastos sin horario</span>
                  <b>{format(row.unassigned)}</b>
                </p>
              )}
              {!row.plan && <small>Sin gastos previstos.</small>}
            </div>
            <div>
              <h4>Gastos hasta el corte</h4>
              {row.entries.map((item) => (
                <p key={item.id}>
                  <span>
                    {time(item.minute)} · {item.label}
                  </span>
                  <b>{format(item.cents)}</b>
                </p>
              ))}
              {!row.entries.length && (
                <small>
                  {row.expected === null
                    ? "Este día es posterior al corte."
                    : "Sin gastos registrados hasta la hora elegida."}
                </small>
              )}
            </div>
          </div>
        </details>
      ))}
      <div className={styles.totalRow}>
        <span>
          Total del viaje<small>Comparación hasta el corte</small>
        </span>
        {amounts(report.totals, true)}
      </div>
    </section>
  );
}

function Ledger({
  p,
  sim,
  storageKey,
}: {
  p: Plan;
  sim: Simulation;
  storageKey: string;
}) {
  const [{ items, failed }, setBook] = useState(() => load(storageKey));
  const [draft, edit] = useState<Expense | "new" | null>(null);
  const [deleting, remove] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [manual, select] = useState<number | null>(null);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 15000);
    const sync = (e: StorageEvent) => {
      if (e.key === storageKey || e.key === null) setBook(load(storageKey));
    };
    window.addEventListener("storage", sync);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", refresh);
    };
  }, [storageKey]);

  const { first, last, end } = useMemo(() => forecast(p, sim), [p, sim]);
  const current = p.date
    ? tripMinute(p.date, now)
    : Math.max(
        last,
        ...items
          .filter((item) => item.minute <= end)
          .map((item) => item.minute),
      );
  const cutoff = Math.max(-1, Math.min(end, manual ?? current));
  const shown = Math.max(0, cutoff);
  const report = useMemo(
    () => dailySpending(p, sim, items, cutoff),
    [p, sim, items, cutoff],
  );
  const { actual, expected, difference: delta } = report.totals;
  const formatter = useMemo(
    () =>
      new Intl.NumberFormat("es-ES", {
        style: "currency",
        currency: p.currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }),
    [p.currency],
  );
  const format = (cents: number) => formatter.format(cents / 100);
  const auto = !!p.date && manual === null;

  function commit(rows: Expense[]) {
    let failed = false;
    try {
      if (rows.length) localStorage.setItem(storageKey, JSON.stringify(rows));
      else localStorage.removeItem(storageKey);
    } catch {
      failed = true;
    }
    setBook({ items: rows, failed });
    edit(null);
    remove("");
  }

  return (
    <section className={styles.root} aria-label="Curva S de gastos">
      <div className="row apart">
        <div>
          <h2>Curva S de gastos</h2>
          <p>
            Acumulado del grupo en {p.currency} · Plan completo de{" "}
            {fmt(sim.total, p)}
          </p>
        </div>
        {!draft && (
          <button
            className="primary"
            onClick={() => {
              remove("");
              edit("new");
            }}
          >
            <Plus />
            Registrar gasto
          </button>
        )}
      </div>
      {failed && (
        <p className="alert" role="alert">
          El almacenamiento local no está disponible. Los cambios podrían
          perderse al salir.
        </p>
      )}
      {draft === "new" && (
        <ExpenseForm
          p={p}
          minute={cutoff < 0 ? first : shown}
          close={() => edit(null)}
          save={(item) => {
            if (!auto && item.minute > cutoff) select(item.minute);
            commit([item, ...items]);
          }}
        />
      )}
      <div className={styles.panel}>
        <div className={styles.cutoff}>
          <span>
            <Clock3 />
            Comparar hasta
          </span>
          <Moment p={p} value={shown} change={select} />
          {p.date && (
            <button
              className="textBtn"
              aria-pressed={auto}
              onClick={() => {
                setNow(new Date());
                select(null);
              }}
            >
              {auto
                ? current < 0
                  ? "Viaje por iniciar"
                  : current > end
                    ? "Viaje finalizado"
                    : "En vivo · Hora local"
                : "Volver a hoy"}
            </button>
          )}
          {!p.date && (
            <small>Sin fecha de inicio. Elige el día y la hora.</small>
          )}
        </div>
        <div className={styles.sums} aria-live="polite">
          <div>
            <span>
              <i />
              Previsto
            </span>
            <strong>{format(expected)}</strong>
          </div>
          <div>
            <span>
              <i />
              Gasto real
            </span>
            <strong>{actual === null ? "—" : format(actual)}</strong>
          </div>
          <div>
            <span>
              {delta === null
                ? "Diferencia"
                : delta > 0
                  ? "Por encima del plan"
                  : delta < 0
                    ? "Por debajo del plan"
                    : "Según el plan"}
            </span>
            <strong
              className={delta !== null && delta > 0 ? styles.over : undefined}
            >
              {delta === null ? "—" : format(Math.abs(delta))}
            </strong>
          </div>
        </div>
        <CurveChart p={p} sim={sim} items={items} cutoff={cutoff} />
        <small>
          {actual === null && (
            <b>Aún no hay gastos registrados hasta este momento. </b>
          )}
          La previsión cuenta cada actividad al inicio y reparte los gastos sin
          horario y el fondo de emergencia durante el viaje. El gasto real suma
          tus registros hasta la hora elegida.
        </small>
      </div>
      <div className={styles.list}>
        <h3>Gastos registrados · {items.length}</h3>
        <small>
          Solo en este navegador, por modalidad, fecha de inicio y ruta. En las
          salidas cortas y los viajes de una ciudad se distinguen también las
          visitas. Compartir el plan no incluye tus gastos.
        </small>
        {[...items]
          .sort((a, b) => b.minute - a.minute)
          .map((item) =>
            draft !== "new" && draft?.id === item.id ? (
              <ExpenseForm
                key={item.id}
                initial={item}
                minute={shown}
                p={p}
                close={() => edit(null)}
                save={(updated) =>
                  commit(items.map((x) => (x.id === item.id ? updated : x)))
                }
              />
            ) : (
              <div className={styles.entry} key={item.id}>
                <div>
                  <strong>{item.label}</strong>
                  <small>
                    {dayLabel(p, dayOf(item.minute))} · {time(item.minute)}
                    {item.minute > end
                      ? " · Fuera del viaje"
                      : item.minute > cutoff
                        ? " · Posterior al corte"
                        : ""}
                  </small>
                </div>
                <div>
                  <b>{fmt(item.amount / item.rate, p)}</b>
                  {(p.currency !== item.currency ||
                    p.rates[p.currency] !== item.rate) && (
                    <small>
                      {item.amount.toLocaleString("es-ES")} {item.currency}
                    </small>
                  )}
                </div>
                {deleting === item.id ? (
                  <div className="row">
                    <button className="textBtn" onClick={() => remove("")}>
                      Cancelar
                    </button>
                    <button
                      className="btn"
                      onClick={() =>
                        commit(items.filter((x) => x.id !== item.id))
                      }
                    >
                      Confirmar eliminación
                    </button>
                  </div>
                ) : (
                  <div className={styles.actions}>
                    <button
                      className="icon"
                      aria-label={"Editar gasto " + item.label}
                      onClick={() => {
                        remove("");
                        edit(item);
                      }}
                    >
                      <Pencil />
                    </button>
                    <button
                      className="icon"
                      aria-label={"Eliminar gasto " + item.label}
                      onClick={() => {
                        edit(null);
                        remove(item.id);
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                )}
              </div>
            ),
          )}
      </div>
      <DailyLedger cutoff={cutoff} report={report} format={format} />
    </section>
  );
}
