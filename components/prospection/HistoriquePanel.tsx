"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { RESULTATS, groupByDay, matchesSearch, resultatLabel, rueKey } from "@/lib/prospection";
import type { Porte, Resultat } from "@/lib/prospection";
import type { PorteChanges } from "./ui";

/**
 * Porte ouverte en modification. `passage` : nouveau passage (la date passera à aujourd'hui),
 * avec éventuellement le résultat et le commentaire déjà saisis. `cle` change à chaque demande.
 */
export interface EditionPorte {
  id: string;
  passage: boolean;
  resultat?: Resultat;
  commentaire?: string;
  cle: number;
}
import {
  adresseLabel,
  fieldLabelClass,
  formatDateHeure,
  inputClass,
  isPending,
  resultatEmoji,
  secondaryButtonClass,
} from "./ui";

const PAGE = 60;

/** Formulaire d'édition affiché à la place d'une ligne de l'historique. */
function PorteEditForm({
  porte,
  edition,
  onSave,
  onCancel,
}: {
  porte: Porte;
  edition: EditionPorte;
  onSave: (changes: PorteChanges) => void;
  onCancel: () => void;
}) {
  const [rue, setRue] = useState(porte.rue);
  const [numero, setNumero] = useState(porte.numero);
  const [resultat, setResultat] = useState<Resultat>(edition.resultat ?? porte.resultat);
  const [commentaire, setCommentaire] = useState(edition.commentaire ?? porte.commentaire);
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rue.trim()) return setError("Indiquez la rue ou le secteur.");
    onSave({ rue: rue.trim(), numero: numero.trim(), resultat, commentaire: commentaire.trim() });
  }

  return (
    <form onSubmit={submit} noValidate className="w-full space-y-3">
      {edition.passage && (
        <div className="rounded-xl bg-black/[0.04] px-3 py-2.5 text-sm">
          <p className="font-bold">Nouveau passage : la date passera à aujourd&apos;hui.</p>
          <p className="text-black/60">
            Avant : <span aria-hidden="true">{resultatEmoji(porte.resultat)} </span>
            {resultatLabel(porte.resultat)}, le {formatDateHeure(porte.createdAt)}
            {porte.commentaire ? ` (${porte.commentaire})` : ""}
          </p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
        <label className={fieldLabelClass}>
          Rue / secteur
          <input
            value={rue}
            onChange={(event) => setRue(event.target.value)}
            autoFocus={!edition.passage}
            autoComplete="off"
            className={`${inputClass} mt-1 font-normal`}
          />
        </label>
        <label className={fieldLabelClass}>
          Numéro
          <input
            value={numero}
            onChange={(event) => setNumero(event.target.value)}
            autoComplete="off"
            className={`${inputClass} mt-1 font-normal`}
          />
        </label>
      </div>
      <label className={fieldLabelClass}>
        Résultat
        <select
          value={resultat}
          onChange={(event) => {
            const option = RESULTATS.find((r) => r.value === event.target.value);
            if (option) setResultat(option.value);
          }}
          className={`${inputClass} mt-1 font-normal`}
        >
          {RESULTATS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.emoji} {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className={fieldLabelClass}>
        Commentaire
        <textarea
          rows={2}
          value={commentaire}
          onChange={(event) => setCommentaire(event.target.value)}
          className={`${inputClass} mt-1 resize-none font-normal`}
        />
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          className="flex-1 rounded-xl bg-primary-dark px-4 py-3 text-base font-bold text-white transition-colors hover:bg-primary"
        >
          Enregistrer
        </button>
        <button type="button" onClick={onCancel} className={secondaryButtonClass}>
          Annuler
        </button>
      </div>
    </form>
  );
}

function chipClass(active: boolean): string {
  return `shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
    active ? "border-primary-dark bg-primary-dark text-white" : "border-black/10 bg-white text-secondary/75 hover:border-primary/40"
  }`;
}

/** Toutes les portes, par jour, avec recherche et filtres. */
export default function HistoriquePanel({
  portes,
  rueFilter,
  onClearRue,
  readOnly,
  edition,
  onEdit,
  onCancelEdit,
  onUpdate,
  onDelete,
}: {
  portes: Porte[];
  rueFilter: { key: string; label: string } | null;
  onClearRue: () => void;
  readOnly: boolean;
  edition: EditionPorte | null;
  onEdit: (porte: Porte) => void;
  onCancelEdit: () => void;
  onUpdate: (id: string, changes: PorteChanges) => void;
  onDelete: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [resultat, setResultat] = useState<Resultat | "all">("all");
  const [limit, setLimit] = useState(PAGE);

  // La porte en cours de modification reste affichée, même hors filtres ou au-delà de la page.
  const filtered = portes.filter(
    (porte) =>
      porte.id === edition?.id ||
      ((!rueFilter || rueKey(porte.rue) === rueFilter.key) &&
        (resultat === "all" || porte.resultat === resultat) &&
        matchesSearch(porte, search)),
  );
  const page = filtered.slice(0, limit);
  const enEdition = edition ? filtered.find((porte) => porte.id === edition.id) : undefined;
  if (enEdition && !page.includes(enEdition)) page.push(enEdition);
  const days = groupByDay(page);
  const filtersActive = Boolean(rueFilter) || resultat !== "all" || search.trim() !== "";

  // Modification demandée depuis ailleurs (fenêtre « porte existante », relances) : on l'amène à l'écran.
  useEffect(() => {
    if (!edition) return;
    const timer = window.setTimeout(
      () => document.getElementById(`porte-${edition.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
      60,
    );
    return () => window.clearTimeout(timer);
  }, [edition]);

  function save(id: string, changes: PorteChanges) {
    onUpdate(id, changes);
    // Une porte qui sort des filtres disparaîtrait : on les lève pour la garder visible.
    if (resultat !== "all" && changes.resultat !== resultat) setResultat("all");
    if (rueFilter && rueKey(changes.rue) !== rueFilter.key) onClearRue();
  }

  if (portes.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-black/15 px-4 py-10 text-center text-sm text-black/55">
        Aucune porte enregistrée pour l&apos;instant.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setLimit(PAGE);
          }}
          placeholder="Rechercher une rue, un numéro, un commentaire…"
          aria-label="Rechercher dans l'historique"
          className={`${inputClass} py-2.5`}
        />
        {/* Mobile : une ligne qui défile sans barre visible. Tablette et ordinateur : les filtres passent à la ligne. */}
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
          <button type="button" onClick={() => setResultat("all")} className={chipClass(resultat === "all")}>
            Tous
          </button>
          {RESULTATS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setResultat(option.value)}
              title={option.label}
              className={chipClass(resultat === option.value)}
            >
              <span aria-hidden="true">{option.emoji} </span>
              {option.court}
            </button>
          ))}
        </div>
        {rueFilter && (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary-dark">
              Rue : {rueFilter.label}
            </span>
            <button type="button" onClick={onClearRue} className="font-semibold text-primary-dark hover:underline">
              Toutes les rues
            </button>
          </p>
        )}
        {filtersActive && (
          <p className="text-sm text-black/55">
            {filtered.length} porte{filtered.length > 1 ? "s" : ""} sur {portes.length}
          </p>
        )}
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-black/15 px-4 py-8 text-center text-sm text-black/55">
          Aucune porte ne correspond.
        </p>
      ) : (
        days.map((day) => (
          <section key={day.label}>
            <h3 className="sticky top-0 z-[1] bg-[var(--background,#fff)]/95 py-1.5 text-sm font-bold uppercase tracking-wide text-black/50 first-letter:uppercase">
              {day.label} <span className="font-semibold normal-case tracking-normal">· {day.portes.length}</span>
            </h3>
            <ul className="mt-1 space-y-2">
              {day.portes.map((porte) =>
                edition?.id === porte.id ? (
                  <li
                    key={`${porte.id}-${edition.cle}`}
                    id={`porte-${porte.id}`}
                    className="scroll-mt-24 rounded-2xl border-2 border-primary/50 bg-white px-4 py-4"
                  >
                    <PorteEditForm porte={porte} edition={edition} onSave={(changes) => save(porte.id, changes)} onCancel={onCancelEdit} />
                  </li>
                ) : (
                  <li key={porte.id} className="flex items-start gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3">
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl leading-none"
                    >
                      {resultatEmoji(porte.resultat)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold">{adresseLabel(porte)}</p>
                      <p className="text-sm text-black/60">
                        {resultatLabel(porte.resultat)} <span className="whitespace-nowrap">· {formatDateHeure(porte.createdAt)}</span>
                      </p>
                      {porte.commentaire && <p className="mt-1 break-words text-sm">{porte.commentaire}</p>}
                    </div>
                    {!readOnly && (
                      <div className={`flex shrink-0 gap-1 ${isPending(porte) ? "invisible" : ""}`}>
                        <button
                          type="button"
                          onClick={() => onEdit(porte)}
                          aria-label={`Modifier la porte ${adresseLabel(porte)}`}
                          title="Modifier"
                          className="flex h-9 w-9 items-center justify-center rounded-full text-black/40 transition-colors hover:bg-primary/10 hover:text-primary-dark"
                        >
                          <svg viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]" aria-hidden="true">
                            <path
                              d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(porte.id)}
                          aria-label={`Supprimer la porte ${adresseLabel(porte)}`}
                          title="Supprimer"
                          className="flex h-9 w-9 items-center justify-center rounded-full text-lg leading-none text-black/40 transition-colors hover:bg-red-50 hover:text-red-700"
                        >
                          <span aria-hidden="true">✕</span>
                        </button>
                      </div>
                    )}
                  </li>
                ),
              )}
            </ul>
          </section>
        ))
      )}

      {filtered.length > limit && (
        <button type="button" onClick={() => setLimit((current) => current + PAGE)} className={`${secondaryButtonClass} w-full`}>
          Afficher plus ({filtered.length - limit} restantes)
        </button>
      )}
    </div>
  );
}
