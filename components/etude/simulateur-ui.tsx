import type { ReactNode } from "react";

/**
 * Briques d'écran des simulateurs (maquette du cahier des charges) :
 * cases blanches = saisie, cases vert pâle = résultats automatiques.
 */

export function Section({ numero, titre, children }: { numero: number; titre: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold sm:text-xl">
        {numero}. {titre}
      </h2>
      {children}
    </section>
  );
}

export function Champ({
  id,
  label,
  unite,
  value,
  onChange,
  erreur,
  readOnly,
  aide,
  inputMode = "decimal",
}: {
  id: string;
  label: string;
  unite?: string;
  value: string;
  onChange: (value: string) => void;
  erreur?: string;
  readOnly: boolean;
  aide?: string;
  inputMode?: "decimal" | "numeric";
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-bold text-secondary/80">
        {label}
      </label>
      <div
        className={`mt-1 flex items-center rounded-xl border bg-white focus-within:ring-2 ${
          erreur ? "border-red-400 focus-within:ring-red-200" : "border-black/15 focus-within:border-primary focus-within:ring-primary/30"
        } ${readOnly ? "bg-black/[0.03]" : ""}`}
      >
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={readOnly}
          inputMode={inputMode}
          autoComplete="off"
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur ? `${id}-erreur` : aide ? `${id}-aide` : undefined}
          className="min-w-0 flex-1 rounded-xl bg-transparent px-4 py-3 text-base tabular-nums outline-none"
        />
        {unite && <span className="shrink-0 pr-4 text-sm text-black/50">{unite}</span>}
      </div>
      {erreur ? (
        <p id={`${id}-erreur`} className="mt-1 text-xs font-medium text-red-700">
          {erreur}
        </p>
      ) : (
        aide && (
          <p id={`${id}-aide`} className="mt-1 text-xs text-black/55">
            {aide}
          </p>
        )
      )}
    </div>
  );
}

/** Case de résultat automatique (vert pâle). `valeur` null = données incomplètes. */
export function Resultat({ label, valeur, unite, fort = false }: { label: string; valeur: string | null; unite?: string; fort?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-sm font-bold text-secondary/80">{label}</p>
      <p
        className={`mt-1 flex items-baseline justify-between gap-2 rounded-xl border border-primary/20 bg-primary/[0.07] px-4 py-3 tabular-nums ${
          fort ? "text-lg font-extrabold text-primary-dark" : "font-bold text-primary-dark"
        }`}
      >
        <span className="min-w-0 break-words">{valeur ?? <span className="font-semibold text-black/35">À compléter</span>}</span>
        {unite && valeur !== null && <span className="shrink-0 text-sm font-normal text-black/50">{unite}</span>}
      </p>
    </div>
  );
}

export function ChoixTaux<T extends number>({
  label,
  options,
  value,
  onChange,
  readOnly,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  readOnly: boolean;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-bold text-secondary/80">{label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option === value;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              disabled={readOnly}
              onClick={() => onChange(option)}
              className={`min-w-[4.5rem] rounded-xl border px-4 py-2.5 text-sm font-bold tabular-nums transition-colors disabled:cursor-default ${
                selected ? "border-primary-dark bg-primary/10 text-primary-dark" : "border-black/15 bg-white text-black/60 hover:border-primary/40"
              }`}
            >
              {String(option).replace(".", ",")} %
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Tableau de projection : tableau classique dès la tablette, cartes empilées sur téléphone. */
export function TableauProjection({ colonnes, lignes }: { colonnes: string[]; lignes: { cle: string; cellules: string[] }[] }) {
  return (
    <>
      <table className="hidden w-full overflow-hidden rounded-2xl text-sm sm:table">
        <thead>
          <tr className="bg-primary/[0.07] text-left">
            {colonnes.map((colonne) => (
              <th key={colonne} scope="col" className="px-4 py-3 font-bold">
                {colonne}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr key={ligne.cle} className="border-b border-black/10 last:border-0">
              {ligne.cellules.map((cellule, index) => (
                <td key={index} className={`px-4 py-2.5 tabular-nums ${index === 0 ? "" : "font-bold text-primary-dark"}`}>
                  {cellule}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="space-y-2 sm:hidden">
        {lignes.map((ligne) => (
          <li key={ligne.cle} className="rounded-2xl border border-black/10 bg-white px-4 py-3">
            <p className="font-bold">{ligne.cellules[0]}</p>
            <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
              {ligne.cellules.slice(1).map((cellule, index) => (
                <div key={index} className="min-w-0">
                  <dt className="text-black/55">{colonnes[index + 1]}</dt>
                  <dd className="font-bold tabular-nums text-primary-dark">{cellule}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
