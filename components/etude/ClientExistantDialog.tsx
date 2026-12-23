"use client";

import { useEffect, useRef } from "react";
import type { ClientRecord } from "@/lib/clients";
import { formatAdresse } from "@/lib/etude-record";

/**
 * Nouveau client avec l'email (ou le téléphone) d'un dossier existant : rien n'est enregistré,
 * on propose de reprendre ce dossier, ou d'en créer quand même un autre (ex. deux personnes, un même email).
 * <dialog> natif : focus piégé et touche Échap gérés par le navigateur.
 */
export default function ClientExistantDialog({
  client,
  onUtiliser,
  onCreerQuandMeme,
  onAnnuler,
}: {
  client: ClientRecord;
  onUtiliser: () => void;
  onCreerQuandMeme: () => void;
  onAnnuler: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  const adresse = formatAdresse(client);

  return (
    <dialog
      ref={ref}
      aria-labelledby="client-existant-titre"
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
        <h2 id="client-existant-titre" className="text-lg font-bold">
          Ce client existe déjà
        </h2>
        <p className="mt-3 rounded-2xl bg-black/[0.04] px-4 py-3 text-sm">
          <span className="block font-semibold">{client.nom || "Client sans nom"}</span>
          <span className="block break-words text-black/65">
            {[client.email, client.telephone, adresse].filter(Boolean).join(" · ")}
          </span>
        </p>
        <p className="mt-3 text-sm text-black/60">
          Rien n&apos;a été enregistré. Reprenez son dossier pour y ajouter cette étude, sans ressaisir ses coordonnées.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onUtiliser}
            autoFocus
            className="rounded-xl bg-primary-dark px-4 py-3 text-base font-bold text-white transition-colors hover:bg-primary"
          >
            Reprendre ce dossier
          </button>
          <button
            type="button"
            onClick={onCreerQuandMeme}
            className="rounded-xl border border-black/15 bg-white px-4 py-3 text-sm font-bold transition-colors hover:bg-black/5"
          >
            Créer un autre dossier
          </button>
          <button type="button" onClick={onAnnuler} className="rounded-xl px-4 py-2 text-sm font-semibold text-black/60 hover:underline">
            Annuler
          </button>
        </div>
      </div>
    </dialog>
  );
}
