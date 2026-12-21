"use client";

import { useEffect, useRef } from "react";
import { resultatLabel } from "@/lib/prospection";
import type { Porte } from "@/lib/prospection";
import { adresseLabel, formatDateHeure, resultatEmoji, secondaryButtonClass } from "./ui";

/**
 * Adresse déjà enregistrée : rien n'est enregistré, on propose d'aller modifier la porte existante.
 * <dialog> natif : focus piégé et touche Échap gérés par le navigateur.
 */
export default function PorteExistanteDialog({
  porte,
  onModifier,
  onAnnuler,
}: {
  porte: Porte;
  onModifier: () => void;
  onAnnuler: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="porte-existante-titre"
      onCancel={(event) => {
        event.preventDefault();
        onAnnuler();
      }}
      onClick={(event) => {
        // Clic sur le fond (en dehors de la boîte) : on ferme.
        if (event.target === event.currentTarget) onAnnuler();
      }}
      className="mx-auto mb-4 mt-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-0 text-secondary shadow-2xl backdrop:bg-black/40 sm:mb-auto"
    >
      <div className="p-6">
        <h2 id="porte-existante-titre" className="text-lg font-bold">
          Cette porte existe déjà
        </h2>
        <p className="mt-3 rounded-2xl bg-black/[0.04] px-4 py-3 text-sm">
          <span className="block font-semibold">{adresseLabel(porte)}</span>
          <span className="text-black/65">
            <span aria-hidden="true">{resultatEmoji(porte.resultat)} </span>
            {resultatLabel(porte.resultat)}, le {formatDateHeure(porte.createdAt)}
          </span>
        </p>
        <p className="mt-3 text-sm text-black/60">Rien n&apos;a été enregistré. Vous pouvez modifier la porte existante.</p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            onClick={onModifier}
            autoFocus
            className="flex-1 rounded-xl bg-primary-dark px-4 py-3 text-base font-bold text-white transition-colors hover:bg-primary"
          >
            Modifier cette porte
          </button>
          <button type="button" onClick={onAnnuler} className={`${secondaryButtonClass} sm:flex-1`}>
            Annuler
          </button>
        </div>
      </div>
    </dialog>
  );
}
