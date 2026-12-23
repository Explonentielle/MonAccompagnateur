"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import CorbeilleBandeau from "@/components/etude/CorbeilleBandeau";
import FicheClient, { EMAIL_PATTERN, enregistrerDossier, ficheDepuisClient } from "@/components/etude/FicheClient";
import { useCorbeille } from "@/components/etude/useCorbeille";
import type { Fiche } from "@/components/etude/FicheClient";
import type { ClientRecord } from "@/lib/clients";
import { createClient } from "@/lib/supabase/client";

type Notice = { kind: "ok" | "error"; text: string };

/**
 * Coordonnées du dossier client : modification (répercutée sur ses études) et suppression masquée d'un dossier
 * sans étude active. Un administrateur modifie les dossiers de toute l'équipe et gère la corbeille.
 */
export default function ClientDossier({
  client,
  nombreEtudes,
  readOnly: lectureSeule,
  isAdmin,
}: {
  client: ClientRecord;
  /** Études actives du dossier. */
  nombreEtudes: number;
  readOnly: boolean;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [supabase] = useState(createClient);
  const [fiche, setFiche] = useState<Fiche>(() => ficheDepuisClient(client));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const readOnly = lectureSeule || client.supprimeLe !== null;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  const corbeille = useCorbeille({
    table: "clients",
    id: client.id,
    isAdmin,
    retour: "/prospection/clients",
    libelle: "ce dossier client",
    setNotice,
    run,
  });

  const enregistrer = () =>
    run(async () => {
      const email = fiche.email.trim();
      if (email && !EMAIL_PATTERN.test(email)) {
        setNotice({ kind: "error", text: "L'email du client n'est pas valide." });
        return;
      }
      const resultat = await enregistrerDossier(supabase, fiche);
      if ("erreur" in resultat) {
        setNotice({ kind: "error", text: resultat.erreur });
        return;
      }
      setDirty(false);
      setNotice({
        kind: "ok",
        text: nombreEtudes > 0 ? "Dossier enregistré, coordonnées mises à jour dans ses études." : "Dossier enregistré.",
      });
      router.refresh();
    });

  return (
    <div className="space-y-3">
      {client.supprimeLe && (
        <CorbeilleBandeau
          libelle="Ce dossier client"
          supprimeLe={client.supprimeLe}
          busy={busy}
          onRestaurer={() => void corbeille.restaurer()}
          onEffacer={() => void corbeille.effacer()}
        />
      )}
      <FicheClient
        fiche={fiche}
        onChange={(changes) => {
          setFiche((current) => ({ ...current, ...changes }));
          setDirty(true);
        }}
        readOnly={readOnly}
        supabase={supabase}
        dansDossier
      />
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void enregistrer()}
            disabled={busy || !dirty}
            className="rounded-xl bg-primary-dark px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-primary disabled:opacity-50"
          >
            Enregistrer les coordonnées
          </button>
          {nombreEtudes === 0 && (
            <button
              type="button"
              onClick={() => void corbeille.supprimer()}
              disabled={busy}
              className="ml-auto rounded-xl px-4 py-3 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
            >
              Supprimer le dossier
            </button>
          )}
        </div>
      )}
      {notice && (
        <p
          role={notice.kind === "ok" ? "status" : "alert"}
          className={`rounded-xl px-4 py-3 text-sm font-medium ${notice.kind === "ok" ? "bg-primary/10 text-primary-dark" : "bg-red-50 text-red-700"}`}
        >
          {notice.text}
        </p>
      )}
      {lectureSeule && <p className="text-sm text-black/55">Dossier d&apos;un autre accompagnateur : consultation seule.</p>}
    </div>
  );
}
