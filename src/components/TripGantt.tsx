"use client";

import {
  Fragment,
  useId,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { useApp } from "../state/store";
import { duration, time, toggle } from "../models/plan";
import { absolute, type Simulation } from "../engine/schedule";
import {
  DAY,
  buildGantt,
  ganttType,
  lanes,
  type DayRange,
  type GanttStep,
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
function rangeLabel({ first, last }: DayRange) {
  return first === last
    ? "Día " + (first + 1)
    : "Días " + (first + 1) + "–" + (last + 1);
}
function period(s: Pick<Segment, "from" | "to">) {
  return time(s.from) + "–" + (s.to % DAY === 0 ? "24:00" : time(s.to));
}
function inSummary(step: GanttStep) {
  return (
    step.kind === "clase" || step.kind === "vuelo" || step.kind === "trayecto"
  );
}
function axis(start: number, end: number, hourly: boolean) {
  const unit = hourly ? 60 : DAY;
  const count = (end - start) / unit;
  const last = hourly ? count : count - 1;
  const intervals = Math.min(6, last);
  return Array.from({ length: intervals + 1 }, (_, position) => {
    const i = Math.round((position * last) / (intervals || 1));
    const tick = start + i * unit;
    return {
      at: (100 * i) / count,
      text: hourly
        ? tick === end && tick % DAY === 0
          ? "24:00"
          : time(tick)
        : "D" + (i + 1),
    };
  });
}

export function TripGantt({ sim }: { sim: Simulation }) {
  const p = useApp((s) => s.plan);
  const detailId = useId();
  const detail = useRef<HTMLDivElement>(null);
  const [selected, select] = useState(0);
  const [expanded, setExpanded] = useState<number[]>([]);
  const [zoom, setZoom] = useState(false);
  const { stages, days, segments } = useMemo(
    () => buildGantt(p, sim),
    [p, sim],
  );
  const index = Math.min(selected, days.length - 1);
  const day = days[index];
  const onlyHourly = days.length === 1 && p.mode === "study";
  const hourly = onlyHourly || zoom;
  const from = hourly ? day.from : 0,
    to = hourly ? day.to : days.length * DAY;
  const pct = (minutes: number) => (100 * minutes) / (to - from) + "%";
  const ticks = axis(from, to, hourly);
  const expandable = stages
    .filter((s) => s.steps.some((step) => !inSummary(step)))
    .map((s) => s.first);
  const showAll = expandable.every((id) => expanded.includes(id));
  const types = hourly
    ? day.pieces.map((s) => s.activity.kind)
    : [
        "etapa",
        ...stages.flatMap((s) =>
          s.steps
            .filter((step) => expanded.includes(s.first) || inSummary(step))
            .map((step) => step.kind),
        ),
      ];
  const legend = [...new Set(types.map(ganttType))];
  const guides = ticks.map(({ at }) => (
    <i key={at} style={{ left: at + "%" }} />
  ));
  // Una sola línea por ciudad. Las actividades tienen filas propias y
  // comparten la escala temporal para distinguir las que ocurren el mismo día.
  function dayTrack(bar: GanttStep) {
    const start = bar.timing?.from ?? bar.first * DAY;
    const end = bar.timing?.to ?? (bar.last + 1) * DAY;
    return (
      <span className={styles.plot} data-track="" aria-hidden>
        {guides}
        <span
          className={styles.highlight}
          style={{ left: pct(index * DAY), width: pct(DAY) }}
        />
        <span className={styles.lane}>
          <span
            data-gantt-bar=""
            className={[
              bar.kind === "etapa" ? styles.stageBar : styles.bar,
              bar.conflict ? styles.conflict : "",
            ].join(" ")}
            style={{
              left: pct(start),
              width: pct(end - start),
              backgroundColor: ganttType(bar.kind).color,
            }}
          />
        </span>
      </span>
    );
  }
  function dayAt(event: MouseEvent<HTMLButtonElement>, range: DayRange) {
    if (event.detail) {
      const plot = event.currentTarget
        .querySelector("[data-track]")!
        .getBoundingClientRect();
      const target = Math.floor(
        ((event.clientX - plot.left) / plot.width) * days.length,
      );
      if (target >= range.first && target <= range.last) return target;
    }
    return range.first;
  }
  function stepRow(step: GanttStep, i: number) {
    const slot = step.timing;
    return (
      <button
        key={i}
        className={styles.row + " " + styles.step}
        aria-controls={detailId}
        onClick={(event) => {
          select(dayAt(event, step));
          detail.current?.focus();
        }}
      >
        <span className={styles.label}>
          <strong>
            <i
              aria-hidden
              style={{ backgroundColor: ganttType(step.kind).color }}
            />
            {step.kind === "trayecto" && (
              <span className="sr-only">Traslado </span>
            )}
            {step.title}
          </strong>
          <small>
            {slot ? (
              <>
                <span>
                  D{step.first + 1} · {period(slot)}
                </span>
                {step.last > step.first && (
                  <span> (+{step.last - step.first})</span>
                )}
                {step.kind === "trayecto" && (
                  <span> · {duration(slot.to - slot.from)}</span>
                )}
              </>
            ) : (
              rangeLabel(step)
            )}
          </small>
          {step.conflict && <b className={styles.issue}>Horario superpuesto</b>}
        </span>
        {dayTrack(step)}
      </button>
    );
  }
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
        {!onlyHourly && (
          <div className="switch">
            <button aria-pressed={!hourly} onClick={() => setZoom(false)}>
              Por ciudad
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
          {!hourly && expandable.length > 0 && (
            <div className={styles.overview}>
              <p>Abre una ciudad para ver visitas y días libres.</p>
              <button onClick={() => setExpanded(showAll ? [] : expandable)}>
                {showAll ? "Contraer todo" : "Desplegar todo"}
              </button>
            </div>
          )}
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
            {hourly
              ? day.groups.map((row) => (
                  <div className={styles.row} key={row.title}>
                    <span className={styles.label}>
                      <strong>{row.title}</strong>
                    </span>
                    <span className={styles.plot}>
                      {guides}
                      {lanes(row.segments).map((lane, j) => (
                        <span key={j} className={styles.lane}>
                          {lane.map((s) => (
                            <span
                              key={s.activity.id}
                              className={
                                s.conflict ? styles.conflict : styles.bar
                              }
                              style={{
                                left: pct(s.from - from),
                                width: pct(s.to - s.from),
                                backgroundColor: ganttType(s.activity.kind)
                                  .color,
                              }}
                            />
                          ))}
                        </span>
                      ))}
                    </span>
                  </div>
                ))
              : stages.map((stage) => {
                  const hasDetails = expandable.includes(stage.first);
                  const open = hasDetails && expanded.includes(stage.first);
                  const groupId = detailId + "-city-" + stage.first;
                  const visits = stage.steps.filter(
                    (s) => s.kind === "visita",
                  ).length;
                  const conflict = stage.segments.some((s) => s.conflict);
                  return (
                    <Fragment key={stage.first}>
                      <button
                        className={styles.row}
                        aria-controls={hasDetails ? groupId : detailId}
                        aria-expanded={hasDetails ? open : undefined}
                        aria-current={stage === day.stage ? "step" : undefined}
                        onClick={(event) => {
                          select(dayAt(event, stage));
                          if (hasDetails)
                            setExpanded(toggle(expanded, stage.first));
                        }}
                      >
                        <span className={styles.label}>
                          <strong>
                            {hasDetails && <ChevronRight aria-hidden />}
                            {stage.title}
                            {visits > 0 && (
                              <small className={styles.count}>
                                {visits === 1
                                  ? "1 visita"
                                  : visits + " visitas"}
                              </small>
                            )}
                          </strong>
                          <small>
                            {rangeLabel(stage)}
                            {days[stage.first].date && (
                              <span className={styles.dates}>
                                {" · " + dateLabel(days[stage.first].date)}
                                {stage.first !== stage.last &&
                                  " – " + dateLabel(days[stage.last].date)}
                              </span>
                            )}
                          </small>
                          {conflict && (
                            <b className={styles.issue}>Horario superpuesto</b>
                          )}
                        </span>
                        {dayTrack({
                          ...stage,
                          kind: "etapa",
                          conflict,
                        })}
                      </button>
                      {!open && stage.steps.filter(inSummary).map(stepRow)}
                      {hasDetails && (
                        <div
                          id={groupId}
                          role="group"
                          aria-label={"Actividades en " + stage.title}
                          hidden={!open}
                        >
                          {open && stage.steps.map(stepRow)}
                        </div>
                      )}
                    </Fragment>
                  );
                })}
            {hourly && !day.groups.length && (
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
          <div
            className={styles.detail}
            id={detailId}
            ref={detail}
            tabIndex={-1}
          >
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
