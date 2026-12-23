"use client";

import { useId, useState } from "react";
import type { ReactNode } from "react";

/**
 * Briques d'écran des simulateurs (maquette du cahier des charges) :
 * cases blanches = saisie, cases vert pâle = résultats automatiques.
 */

/** Bouton « i » : affiche ou masque le calcul (au toucher sur tablette, au clic sur ordinateur). */
function BoutonFormule({ ouvert, onToggle, cible }: { ouvert: boolean; onToggle: () => void; cible: string }) {
  return (
    <button
      type="button"
      aria-expanded={ouvert}
      aria-controls={cible}
      onClick={onToggle}
      title="Voir le calcul"
      className="-my-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full print:hidden"
    >
      <span
        aria-hidden="true"
        className={`inline-flex h-6 w-6 items-center justify-center rounded-full border font-serif text-sm font-bold italic transition-colors ${
          ouvert ? "border-primary-dark bg-primary-dark text-white" : "border-primary/40 bg-white text-primary-dark hover:bg-primary/10"
        }`}
      >
        i
      </span>
      <span className="sr-only">{ouvert ? "Masquer le calcul" : "Voir le calcul"}</span>
    </button>
  );
}

/** Encadré du calcul : formule, puis application aux chiffres de l'étude quand ils sont connus. */
function EncadreFormule({ id, lignes }: { id: string; lignes: string[] }) {
  return (
    <div id={id} className="mt-2 space-y-1 rounded-xl border border-primary/25 bg-white px-4 py-3 text-sm text-secondary/85 print:hidden">
      <p className="text-xs font-bold uppercase tracking-wide text-primary-dark">Calcul</p>
      {lignes.map((ligne) => (
        <p key={ligne} className="break-words tabular-nums">
          {ligne}
        </p>
      ))}
    </div>
  );
}

/** Lien « Comment est-ce calculé ? » pour un tableau ou un bloc entier. */
export function Formule({ lignes, libelle = "Comment est-ce calculé ?" }: { lignes: string[]; libelle?: string }) {
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  return (
    <div className="print:hidden">
      <button
        type="button"
        aria-expanded={ouvert}
        aria-controls={id}
        onClick={() => setOuvert((valeur) => !valeur)}
        className="inline-flex items-center gap-2 py-1 text-sm font-semibold text-primary-dark"
      >
        <span
          aria-hidden="true"
          className={`inline-flex h-6 w-6 items-center justify-center rounded-full border font-serif text-sm font-bold italic ${
            ouvert ? "border-primary-dark bg-primary-dark text-white" : "border-primary/40 bg-white"
          }`}
        >
          i
        </span>
        <span className="underline-offset-2 hover:underline">{ouvert ? "Masquer le calcul" : libelle}</span>
      </button>
      {ouvert && <EncadreFormule id={id} lignes={lignes} />}
    </div>
  );
}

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

/**
 * Case de résultat automatique (vert pâle). `valeur` null = données incomplètes.
 * `formule` : lignes du calcul, affichées sous la case par le bouton « i ».
 */
export function Resultat({
  label,
  valeur,
  unite,
  fort = false,
  formule,
}: {
  label: string;
  valeur: string | null;
  unite?: string;
  fort?: boolean;
  formule?: string[];
}) {
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-secondary/80">{label}</p>
        {formule && <BoutonFormule ouvert={ouvert} onToggle={() => setOuvert((valeur) => !valeur)} cible={id} />}
      </div>
      <p
        className={`mt-1 flex items-baseline justify-between gap-2 rounded-xl border border-primary/20 bg-primary/[0.07] px-4 py-3 tabular-nums ${
          fort ? "text-lg font-extrabold text-primary-dark" : "font-bold text-primary-dark"
        }`}
      >
        <span className="min-w-0 break-words">{valeur ?? <span className="font-semibold text-black/35">À compléter</span>}</span>
        {unite && valeur !== null && <span className="shrink-0 text-sm font-normal text-black/50">{unite}</span>}
      </p>
      {formule && ouvert && <EncadreFormule id={id} lignes={formule} />}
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
