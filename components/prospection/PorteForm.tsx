"use client";

import type { FormEvent } from "react";
import { RESULTATS, resultatLabel } from "@/lib/prospection";
import type { Porte, Resultat } from "@/lib/prospection";
import { formatDateHeure, inputClass, resultatEmoji, secondaryButtonClass } from "./ui";

export interface PorteDraftState {
  rue: string;
  numero: string;
  resultat: Resultat | null;
  commentaire: string;
}

export const EMPTY_DRAFT: PorteDraftState = { rue: "", numero: "", resultat: null, commentaire: "" };

/** Saisie d'une porte : pensée pour le terrain (gros boutons, numéro ±2). */
export default function PorteForm({
  draft,
  onChange,
  onSubmit,
  error,
  rues,
  existante,
}: {
  draft: PorteDraftState;
  onChange: (changes: Partial<PorteDraftState>) => void;
  onSubmit: () => void;
  error: string | null;
  rues: string[];
  /** Porte déjà enregistrée à cette adresse : l'enregistrement la mettra à jour. */
  existante: Porte | null;
}) {
  function stepNumero(delta: number) {
    const current = Number.parseInt(draft.numero, 10);
    onChange({ numero: String(Math.max(1, (Number.isNaN(current) ? 0 : current) + delta)) });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-3xl border border-black/10 bg-white p-4 sm:p-6">
      <h2 className="text-xl font-bold">Nouvelle porte</h2>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <div>
          <label htmlFor="rue" className="text-sm font-bold">
            Rue / secteur
          </label>
          <input
            id="rue"
            list="rues-connues"
            value={draft.rue}
            onChange={(event) => onChange({ rue: event.target.value })}
            placeholder="Nom de la rue"
            autoComplete="off"
            className={`${inputClass} mt-2`}
          />
          <datalist id="rues-connues">
            {rues.map((rue) => (
              <option key={rue} value={rue} />
            ))}
          </datalist>
        </div>

        <div>
          <label htmlFor="numero" className="text-sm font-bold">
            Numéro de porte
          </label>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => stepNumero(-2)}
              aria-label="Numéro moins 2"
              className={`${secondaryButtonClass} flex w-16 shrink-0 items-center justify-center text-lg`}
            >
              −2
            </button>
            <input
              id="numero"
              value={draft.numero}
              onChange={(event) => onChange({ numero: event.target.value })}
              placeholder="Ex. 24"
              inputMode="numeric"
              autoComplete="off"
              className={`${inputClass} min-w-0 text-center text-lg font-semibold`}
            />
            <button
              type="button"
              onClick={() => stepNumero(2)}
              aria-label="Numéro plus 2"
              className={`${secondaryButtonClass} flex w-16 shrink-0 items-center justify-center text-lg`}
            >
              +2
            </button>
          </div>
          {existante && (
            <p role="status" className="mt-2 rounded-xl border border-accent/30 bg-accent/10 px-3 py-2.5 text-sm text-secondary">
              <span className="font-semibold">Déjà enregistrée :</span>{" "}
              <span aria-hidden="true">{resultatEmoji(existante.resultat)} </span>
              {resultatLabel(existante.resultat)}, le {formatDateHeure(existante.createdAt)}.
              <br />
              <span className="text-black/60">L&apos;enregistrement mettra à jour cette porte.</span>
            </p>
          )}
        </div>
      </div>

      <fieldset>
        <legend className="text-sm font-bold">Résultat de la visite</legend>
        <div className="mt-2 grid grid-cols-2 gap-2.5">
          {RESULTATS.map((option) => {
            const selected = draft.resultat === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange({ resultat: option.value })}
                className={`flex min-h-[4rem] items-center justify-start gap-1.5 rounded-2xl border px-2 py-2.5 text-left text-[13px] sm:gap-3 sm:px-4 sm:text-[15px] font-semibold leading-tight transition-colors ${
                  selected ? "border-primary bg-primary/10 ring-2 ring-primary" : "border-black/15 bg-white hover:bg-black/5"
                }`}
              >
                <span aria-hidden="true" className="w-6 shrink-0 text-center text-xl leading-none sm:w-7">
                  {option.emoji}
                </span>
                {/* « Rendez-vous » ne doit pas être coupé au trait d'union sur téléphone. */}
                <span>
                  {option.label
                    .split(/(Rendez-vous)/)
                    .map((part, i) => (part === "Rendez-vous" ? <span key={i} className="whitespace-nowrap">{part}</span> : part))}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="commentaire" className="text-sm font-bold">
          Commentaire / date du RDV <span className="font-normal text-black/50">(facultatif)</span>
        </label>
        <textarea
          id="commentaire"
          rows={2}
          value={draft.commentaire}
          onChange={(event) => onChange({ commentaire: event.target.value })}
          placeholder="À repasser le soir, intéressé PV, RDV mardi 18h…"
          className={`${inputClass} mt-2 resize-none`}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="w-full rounded-2xl bg-primary-dark px-4 py-4 text-lg font-bold text-white transition-colors hover:bg-primary"
      >
        {existante ? "✓ Mettre à jour la porte" : "✓ Enregistrer la porte"}
      </button>
    </form>
  );
}
