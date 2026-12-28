"use client";

import { useId, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { useApp } from "../state/store";
import { duration, time } from "../models/plan";
import { absolute, type Simulation } from "../engine/schedule";
import {
  DAY,
  buildGantt,
  ganttType,
  lanes,
  type Segment,
} from "../engine/gantt";
import styles from "./TripGantt.module.css";

const shortDate = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
function dateLabel(date: string) {
  return shortDate.format(new Date(date + "T12:00:00Z"));
}
function period(s: Segment) {
  return time(s.from) + " – " + (s.to % DAY === 0 ? "24:00" : time(s.to));
}
function axis(start: number, end: number, hourly: boolean) {
  const unit = hourly ? 60 : DAY;
  const count = (end - start) / unit;
  const interval = Math.ceil(count / 6);
  const labels = [];
  for (let i = 0; i <= count; i += interval) {
    if (i && i < count && count - i < interval * 0.65) break;
    if (!hourly && i === count) break;
    const tick = start + i * unit;
    labels.push({
      at: (100 * i) / count,
      text: hourly
        ? tick === end && tick % DAY === 0
          ? "24:00"
          : time(tick)
        : "D" + (i + 1),
    });
  }
  if (hourly && labels.at(-1)?.at !== 100)
    labels.push({ at: 100, text: end % DAY === 0 ? "24:00" : time(end) });
  return labels;
}

export function TripGantt({ sim }: { sim: Simulation }) {
  const p = useApp((s) => s.plan);
  const detailId = useId();
  const [selected, select] = useState(0);
  const [zoom, setZoom] = useState(false);
  const { stages, days, segments } = useMemo(
    () => buildGantt(p, sim),
    [p, sim],
  );
  const index = Math.min(selected, days.length - 1);
  const day = days[index];
  const hourly = days.length === 1 || zoom;
  const from = hourly ? day.from : 0,
    to = hourly ? day.to : days.length * DAY;
  const pct = (minutes: number) => (100 * minutes) / (to - from) + "%";
  const rows = hourly ? day.groups : stages;
  const ticks = axis(from, to, hourly);
  const legend = [
    ...new Set(
      (hourly ? day.pieces : segments).map((s) => ganttType(s.activity.kind)),
    ),
  ];
  const periodText =
    days.length === 1 && p.mode === "study" && p.s.end > p.s.start
      ? duration(p.s.end - p.s.start) + " disponibles"
      : p.t.days + (p.t.days === 1 ? " día" : " días");
  return (
    <section className={styles.gantt} aria-label="Cronograma de alto nivel">
      <div className={styles.header}>
        <div>
          <h2>Diagrama de Gantt</h2>
          <p>
            <CalendarDays aria-hidden />
            {hourly && days.length > 1
              ? "Día " +
                (index + 1) +
                " · " +
                day.stage.title +
                (day.date ? " · " + dateLabel(day.date) : "")
              : periodText}
            {p.date &&
              (!hourly || days.length === 1) &&
              " · " +
                dateLabel(p.date) +
                (p.t.days > 1
                  ? " – " + dateLabel(days[p.t.days - 1].date)
                  : "")}
          </p>
        </div>
        {days.length > 1 && (
          <div className="switch">
            <button aria-pressed={!hourly} onClick={() => setZoom(false)}>
              Por etapas
            </button>
            <button aria-pressed={hourly} onClick={() => setZoom(true)}>
              Por horas
            </button>
          </div>
        )}
      </div>
      {segments.length === 0 ? (
        <p className={styles.empty}>
          Añade una visita o una ciudad a tu itinerario para ver el cronograma.
        </p>
      ) : (
        <>
          <div className={styles.graph}>
            <div className={styles.row}>
              <strong className={styles.axisTitle}>
                {hourly ? "Hora local" : "Día de viaje"}
              </strong>
              <div className={styles.axis}>
                {ticks.map(({ at, text }, i) => (
                  <span
                    key={at}
                    data-hide={
                      i !== 0 &&
                      i !== ticks.length - 1 &&
                      i !== Math.floor(ticks.length / 2)
                    }
                    style={{
                      left: at + "%",
                      transform: "translateX(-" + at + "%)",
                    }}
                  >
                    {text}
                  </span>
                ))}
              </div>
            </div>
            {rows.map((row, i) => {
              const selectedStage = !hourly && row === day.stage;
              const graph = (
                <>
                  <span className={styles.label}>
                    <strong>{row.title}</strong>
                    {!hourly && (
                      <small>
                        {row.first === row.last
                          ? "Día " + (row.first + 1)
                          : "Días " + (row.first + 1) + " – " + (row.last + 1)}
                      </small>
                    )}
                  </span>
                  <span className={styles.plot} data-track="">
                    {ticks.map(({ at }) => (
                      <i key={at} style={{ left: at + "%" }} />
                    ))}
                    {!hourly && (
                      <span
                        className={styles.highlight}
                        style={{ left: pct(index * DAY), width: pct(DAY) }}
                      />
                    )}
                    {lanes(row.segments).map((lane, j) => (
                      <span key={j} className={styles.lane}>
                        {lane.map((s) => {
                          const a = s.activity;
                          return (
                            <span
                              key={a.id}
                              className={
                                s.conflict ? styles.conflict : styles.bar
                              }
                              style={{
                                left: pct(s.from - from),
                                width: pct(s.to - s.from),
                                backgroundColor: ganttType(a.kind).color,
                              }}
                              title={
                                a.title +
                                " · " +
                                (hourly
                                  ? period(s)
                                  : "Día " +
                                    a.day +
                                    " · " +
                                    time(s.from) +
                                    " · " +
                                    duration(a.duration))
                              }
                            />
                          );
                        })}
                      </span>
                    ))}
                  </span>
                </>
              );
              return hourly ? (
                <div className={styles.row} key={i}>
                  {graph}
                </div>
              ) : (
                <button
                  className={styles.row}
                  key={i}
                  aria-controls={detailId}
                  aria-pressed={selectedStage}
                  aria-label={
                    "Ver etapa de " +
                    row.title +
                    ", desde el día " +
                    (row.first + 1)
                  }
                  onClick={(event) => {
                    // Al pulsar una barra, mostrar el día situado bajo el dedo.
                    // Con teclado o al pulsar el nombre, abrir el inicio de la etapa.
                    const plot = event.currentTarget
                      .querySelector("[data-track]")!
                      .getBoundingClientRect();
                    const ratio = (event.clientX - plot.left) / plot.width;
                    const target = Math.floor(ratio * days.length);
                    select(
                      event.detail && target >= row.first && target <= row.last
                        ? target
                        : row.first,
                    );
                  }}
                >
                  {graph}
                </button>
              );
            })}
            {!rows.length && (
              <p className={styles.empty}>Sin actividades para este día.</p>
            )}
          </div>
          <div className={styles.legend}>
            {legend.map(({ name, color }) => (
              <span key={name}>
                <i style={{ background: color }} />
                {name}
              </span>
            ))}
            {sim.clashes.size > 0 && (
              <span>
                <i className={styles.warning} /> Horarios superpuestos
              </span>
            )}
          </div>
          {days.length > p.t.days && (
            <p className="alert">
              Hay actividades que terminan después del último día del plan.
            </p>
          )}
          <div className={styles.detail} id={detailId}>
            <div className={styles.controls}>
              <h3>
                <Clock3 aria-hidden /> {day.stage.title}
              </h3>
              {days.length > 1 && (
                <div className={styles.selector}>
                  <button
                    className="icon"
                    aria-label="Día anterior"
                    onClick={() => select(index - 1)}
                    disabled={index === 0}
                  >
                    <ChevronLeft />
                  </button>
                  <select
                    aria-label="Día del cronograma"
                    value={index + 1}
                    onChange={(e) => select(Number(e.target.value) - 1)}
                  >
                    {days.map((d, i) => (
                      <option key={i} value={i + 1}>
                        Día {i + 1}
                        {d.date && " · " + dateLabel(d.date)}
                      </option>
                    ))}
                  </select>
                  <button
                    className="icon"
                    aria-label="Día siguiente"
                    onClick={() => select(index + 1)}
                    disabled={index === days.length - 1}
                  >
                    <ChevronRight />
                  </button>
                </div>
              )}
            </div>
            <ul aria-label="Actividades del día">
              {day.pieces.map((s) => {
                const a = s.activity;
                return (
                  <li className={styles.item} key={a.id}>
                    <i style={{ background: ganttType(a.kind).color }} />
                    <span>{period(s)}</span>
                    <div>
                      {a.title}
                      {s.from > absolute(a) && (
                        <small>Comenzó el día anterior</small>
                      )}
                      {s.to < absolute(a) + a.duration && (
                        <small>Continúa al día siguiente</small>
                      )}
                      {s.conflict && (
                        <b className={styles.issue}>Horario superpuesto</b>
                      )}
                      {a.pending && <small>Por confirmar</small>}
                    </div>
                    <small>{duration(s.to - s.from)}</small>
                  </li>
                );
              })}
            </ul>
            {!day.pieces.length && !hourly && (
              <p className={styles.empty}>Sin actividades para este día.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
