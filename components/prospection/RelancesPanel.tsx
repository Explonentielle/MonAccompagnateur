"use client";

import { useState } from "react";
import { RELANCE_TYPES, formatAge, resultatLabel } from "@/lib/prospection";
import type { Porte, Relance, Resultat } from "@/lib/prospection";
import { adresseLabel, isPending, resultatEmoji, smallButtonClass } from "./ui";

const VISIBLE_PAR_DEFAUT = 5;

/** Portes à relancer, par priorité : RDV à confirmer, à recontacter, à repasser. */
export default function RelancesPanel({
  relances,
  readOnly,
  onNouveauPassage,
  onRdvObtenu,
}: {
  relances: Map<Resultat, Relance[]>;
  readOnly: boolean;
  onNouveauPassage: (porte: Porte) => void;
  onRdvObtenu: (porte: Porte) => void;
}) {
  const [ouverts, setOuverts] = useState<Set<Resultat>>(new Set());
  const total = [...relances.values()].reduce((sum, list) => sum + list.length, 0);

  if (total === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-black/15 px-4 py-10 text-center text-sm text-black/55">
        Rien à relancer pour l&apos;instant. Les RDV proposés, discussions et absents apparaîtront ici.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-black/55">
        Dernier passage à chaque adresse. Une porte sort de la liste dès qu&apos;un nouveau passage donne un autre
        résultat.
      </p>
      {RELANCE_TYPES.map((type) => {
        const list = relances.get(type.resultat) ?? [];
        if (list.length === 0) return null;
        const ouvert = ouverts.has(type.resultat);
        const visibles = ouvert ? list : list.slice(0, VISIBLE_PAR_DEFAUT);
        return (
          <section key={type.resultat} aria-labelledby={`relance-${type.resultat}`}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 id={`relance-${type.resultat}`} className="text-lg font-bold">
                <span aria-hidden="true">{resultatEmoji(type.resultat)} </span>
                {type.titre} <span className="font-semibold text-black/45">({list.length})</span>
              </h3>
            </div>
            <p className="text-sm text-black/55">{type.aide}</p>
            <ul className="mt-3 space-y-2">
              {visibles.map(({ porte, passages }) => (
                <li key={porte.id} className="rounded-2xl border border-black/10 bg-white px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <p className="min-w-0 break-words font-semibold">{adresseLabel(porte)}</p>
                    <p className="shrink-0 text-sm text-black/50">
                      {formatAge(porte.createdAt)}
                      {passages > 1 ? ` · ${passages} passages` : ""}
                    </p>
                  </div>
                  {porte.commentaire ? (
                    <p className="mt-1 break-words text-sm">{porte.commentaire}</p>
                  ) : (
                    <p className="mt-1 text-sm text-black/45">{resultatLabel(porte.resultat)}</p>
                  )}
                  {!readOnly && !isPending(porte) && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => onNouveauPassage(porte)} className={smallButtonClass}>
                        Nouveau passage
                      </button>
                      {porte.resultat !== "absent" && (
                        <button type="button" onClick={() => onRdvObtenu(porte)} className={smallButtonClass}>
                          📅 RDV obtenu
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {list.length > VISIBLE_PAR_DEFAUT && (
              <button
                type="button"
                onClick={() =>
                  setOuverts((current) => {
                    const next = new Set(current);
                    if (next.has(type.resultat)) next.delete(type.resultat);
                    else next.add(type.resultat);
                    return next;
                  })
                }
                className="mt-2 py-1 text-sm font-semibold text-primary-dark hover:underline"
              >
                {ouvert ? "Réduire" : `Afficher les ${list.length - VISIBLE_PAR_DEFAUT} autres`}
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
