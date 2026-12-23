"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import FicheClient, { EMAIL_PATTERN, enregistrerDossier, ficheDepuisClient } from "@/components/etude/FicheClient";
import type { Fiche } from "@/components/etude/FicheClient";
import type { ClientRecord } from "@/lib/clients";
import { createClient } from "@/lib/supabase/client";

type Notice = { kind: "ok" | "error"; text: string };

/** Coordonnées du dossier client : modification (répercutée sur ses études) et suppression d'un dossier vide. */
export default function ClientDossier({
  client,
  nombreEtudes,
  readOnly,
}: {
  client: ClientRecord;
  nombreEtudes: number;
  readOnly: boolean;
}) {
  const router = useRouter();
  const [supabase] = useState(createClient);
  const [fiche, setFiche] = useState<Fiche>(() => ficheDepuisClient(client));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  async function enregistrer() {
    const email = fiche.email.trim();
    if (email && !EMAIL_PATTERN.test(email)) {
      setNotice({ kind: "error", text: "L'email du client n'est pas valide." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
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
    } finally {
      setBusy(false);
    }
  }

  async function supprimer() {
    if (!window.confirm("Supprimer définitivement ce dossier client ?")) return;
    setBusy(true);
    const { error } = await supabase.from("clients").delete().eq("id", client.id);
    setBusy(false);
    if (error) {
      setNotice({ kind: "error", text: "La suppression a échoué." });
      return;
    }
    router.push("/prospection/clients");
    router.refresh();
  }

  return (
    <div className="space-y-3">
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
              onClick={() => void supprimer()}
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
      {readOnly && <p className="text-sm text-black/55">Dossier d&apos;un autre accompagnateur : consultation seule.</p>}
    </div>
  );
}
