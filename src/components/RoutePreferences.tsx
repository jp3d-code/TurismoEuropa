import { Check, X } from "lucide-react";
import { interests as categories, places } from "../data/catalog";
import { city, toggle } from "../models/plan";
import styles from "./RoutePreferences.module.css";

type Props = {
  interests: string[];
  required: string[];
  onInterests: (values: string[]) => void;
  onRequired: (values: string[]) => void;
  fixed: string[];
  saved: string[];
};

const order = new Intl.Collator("es", { sensitivity: "base" });
const catalog = places
  .map(({ id, name, city: cityId }) => ({ id, name, city: city(cityId).name }))
  .sort(
    (a, b) => order.compare(a.city, b.city) || order.compare(a.name, b.name),
  );

function options(items: typeof catalog) {
  return items.map((item) => (
    <option key={item.id} value={item.id}>
      {item.city} · {item.name}
    </option>
  ));
}

export function RoutePreferences({
  interests,
  required,
  onInterests,
  onRequired,
  fixed,
  saved,
}: Props) {
  const included = new Set(fixed);
  const selected = new Set([...fixed, ...required]);
  const available = catalog.filter((item) => !selected.has(item.id));
  const favorites = available.filter((item) => saved.includes(item.id));
  return (
    <div className={styles.preferences}>
      <fieldset>
        <legend>¿Qué te interesa?</legend>
        <div className={styles.chips}>
          {categories.map((name) => {
            const active = interests.includes(name);
            return (
              <button
                key={name}
                type="button"
                aria-pressed={active}
                onClick={() => onInterests(toggle(interests, name))}
              >
                {active && <Check aria-hidden />}
                {name}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className={styles.mustSee}>
        <label className="field">
          <span>Lugares imprescindibles</span>
          <select
            aria-label="Añadir lugar imprescindible"
            value=""
            disabled={!available.length}
            onChange={(e) => {
              const id = e.target.value;
              if (id && !selected.has(id)) onRequired([...required, id]);
            }}
          >
            <option value="">
              {available.length ? "Añadir un lugar" : "Todos incluidos"}
            </option>
            {favorites.length ? (
              <>
                <optgroup label="Favoritos">{options(favorites)}</optgroup>
                <optgroup label="Por ciudad">
                  {options(
                    available.filter((item) => !saved.includes(item.id)),
                  )}
                </optgroup>
              </>
            ) : (
              options(available)
            )}
          </select>
        </label>
        {selected.size > 0 && (
          <div className={styles.chips} aria-live="polite">
            {catalog
              .filter((item) => selected.has(item.id))
              .map(({ id, name }) =>
                included.has(id) ? (
                  <span key={id}>
                    <Check aria-hidden />
                    Ya incluido · {name}
                  </span>
                ) : (
                  <button
                    key={id}
                    type="button"
                    aria-label={"Quitar " + name}
                    onClick={() => onRequired(required.filter((x) => x !== id))}
                  >
                    {name}
                    <X aria-hidden />
                  </button>
                ),
              )}
          </div>
        )}
      </div>
    </div>
  );
}
