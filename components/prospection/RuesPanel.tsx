"use client";

import { useState } from "react";
import type { RueStats } from "@/lib/prospection";
import { inputClass, smallButtonClass } from "./ui";

/** Renommage d'une rue : s'applique à toutes ses portes (fusionne si le nom existe déjà). */
function RueRenameForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) onSave(name.trim());
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input
        aria-label="Nouveau nom de la rue"
        value={name}
        onChange={(event) => setName(event.target.value)}
        autoFocus
        autoComplete="off"
        className={`${inputClass} min-w-[11rem] flex-1 py-2`}
      />
      <button type="submit" className="rounded-xl bg-primary-dark px-4 py-2 text-sm font-bold text-white">
        OK
      </button>
      <button type="button" onClick={onCancel} className="rounded-xl border border-black/15 px-3 py-2 text-sm font-semibold">
        Annuler
      </button>
    </form>
  );
}

/** Bilan par rue : volume, taux de contact, RDV. */
export default function RuesPanel({
  statsByRue,
  readOnly,
  onVoirPortes,
  onRename,
}: {
  statsByRue: RueStats[];
  readOnly: boolean;
  onVoirPortes: (key: string) => void;
  onRename: (key: string, name: string) => void;
}) {
  const [renamingKey, setRenamingKey] = useState<string | null>(null);

  if (statsByRue.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-black/15 px-4 py-10 text-center text-sm text-black/55">
        Aucune rue pour l&apos;instant.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {statsByRue.map((rue) => (
        <li key={rue.key} className="rounded-2xl border border-black/10 bg-white px-4 py-3">
          {renamingKey === rue.key ? (
            <RueRenameForm
              initial={rue.rue}
              onSave={(name) => {
                onRename(rue.key, name);
                setRenamingKey(null);
              }}
              onCancel={() => setRenamingKey(null)}
            />
          ) : (
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
              <p className="min-w-0 break-words font-semibold">{rue.rue}</p>
              <p className="shrink-0 text-sm text-black/55">
                <strong className="text-secondary">{rue.total}</strong> porte{rue.total > 1 ? "s" : ""}
              </p>
            </div>
          )}

          <div className="mt-2 flex items-center gap-3">
            <div
              role="meter"
              aria-label={`Taux de contact ${rue.rue}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={rue.tauxContact}
              className="h-2 flex-1 overflow-hidden rounded-full bg-black/5"
            >
              <div className="h-full rounded-full bg-primary" style={{ width: `${rue.tauxContact}%` }} />
            </div>
            <span className="w-24 shrink-0 text-right text-xs text-black/55">{rue.tauxContact} % vus</span>
          </div>

          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-black/60">
            <span>
              Absents <strong className="text-black/80">{rue.absents}</strong>
            </span>
            <span>
              Discussions <strong className="text-black/80">{rue.discussions}</strong>
            </span>
            <span>
              RDV obtenus <strong className="text-black/80">{rue.rdvObtenus}</strong>
            </span>
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => onVoirPortes(rue.key)} className={smallButtonClass}>
              Voir les portes
            </button>
            {!readOnly && renamingKey !== rue.key && (
              <button type="button" onClick={() => setRenamingKey(rue.key)} className={smallButtonClass}>
                Renommer
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
