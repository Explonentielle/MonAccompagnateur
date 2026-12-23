"use client";

import { formatDateFr } from "@/lib/etude-record";

/**
 * Élément supprimé (étude ou dossier client), visible seulement d'un administrateur :
 * restauration dans l'espace de son auteur, ou effacement définitif.
 */
export default function CorbeilleBandeau({
  libelle,
  supprimeLe,
  busy,
  onRestaurer,
  onEffacer,
}: {
  /** « Cette étude », « Ce dossier client »… */
  libelle: string;
  supprimeLe: string;
  busy: boolean;
  onRestaurer: () => void;
  onEffacer: () => void;
}) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-black/10 bg-black/[0.04] px-4 py-3 text-sm print:hidden">
      <p className="min-w-0 flex-1">
        <strong>
          {libelle} a été supprimé{libelle.startsWith("Cette") ? "e" : ""} le {formatDateFr(supprimeLe)}.
        </strong>{" "}
        <span className="text-black/60">Plus visible dans l&apos;espace de son auteur : seul un administrateur y a encore accès.</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onRestaurer}
          disabled={busy}
          className="rounded-xl bg-primary-dark px-4 py-2.5 font-bold text-white transition-colors hover:bg-primary disabled:opacity-50"
        >
          Restaurer
        </button>
        <button
          type="button"
          onClick={onEffacer}
          disabled={busy}
          className="rounded-xl border border-red-200 bg-white px-4 py-2.5 font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
        >
          Effacer définitivement
        </button>
      </div>
    </div>
  );
}
