import { time } from "../models/plan";
import type { TravelCalendar } from "../engine/calendar";
import { Field, Num } from "./UI";

export type Edit = (patch: Partial<TravelCalendar>) => void;

export function Commitments({
  calendar: c,
  change,
}: {
  calendar: TravelCalendar;
  change: Edit;
}) {
  return (
    <>
      <Num
        label="Días al inicio"
        value={c.startDays}
        max={59}
        onChange={(startDays) => change({ startDays })}
      />
      <Num
        label="Días al final"
        value={c.endDays}
        max={59}
        onChange={(endDays) => change({ endDays })}
      />
      {c.startDays + c.endDays > 0 && (
        <Field label="Tardes libres desde">
          <select
            value={c.freeFrom}
            onChange={(e) => change({ freeFrom: Number(e.target.value) })}
          >
            <option value={0}>Sin salidas</option>
            {Array.from({ length: 11 }, (_, i) => 840 + i * 30).map(
              (minute) => (
                <option key={minute} value={minute}>
                  {time(minute)}
                </option>
              ),
            )}
          </select>
        </Field>
      )}
    </>
  );
}
