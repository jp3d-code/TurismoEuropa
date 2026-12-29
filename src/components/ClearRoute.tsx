import { useState } from "react";
import { Eraser } from "lucide-react";
import { useApp, blank } from "../state/store";
import type { Plan } from "../models/plan";

export function ClearRoute({
  onClear,
  draft,
}: {
  onClear?: () => void;
  draft?: Plan;
}) {
  const { plan, update, set, toast } = useApp();
  const p = draft ?? plan;
  const [ask, confirm] = useState(false);
  function clear() {
    const calendar = p.t.calendar;
    update({
      date: p.date,
      t: {
        ...p.t,
        visits: [],
        route: [],
        optional: [],
        tickets: undefined,
        transfers: undefined,
        calendar: calendar
          ? { ...calendar, startCity: "", returnCity: "" }
          : undefined,
      },
      edits: {},
    });
    set({
      filters: blank,
      focus: "",
      candidate: null,
      routeSearch: null,
      guide: -1,
    });
    confirm(false);
    onClear?.();
    toast("Recorrido limpio. Puedes deshacerlo en el simulador.");
  }
  return ask ? (
    <div className="tip stack" role="group" aria-label="Confirmar limpieza">
      <span>
        Se quitarán las ciudades, visitas y actividades del plan. Se conservan
        fechas, presupuesto, favoritos y gastos registrados.
      </span>
      <div className="row">
        <button className="btn" onClick={() => confirm(false)}>
          Cancelar
        </button>
        <button className="primary" onClick={clear}>
          Sí, limpiar
        </button>
      </div>
    </div>
  ) : (
    <button className="btn" onClick={() => confirm(true)}>
      <Eraser size={16} /> Limpiar recorrido
    </button>
  );
}
