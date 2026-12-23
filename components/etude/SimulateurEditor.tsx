"use client";

import Link from "next/link";
import { useState } from "react";
import EtudeTypeTabs from "@/components/etude/EtudeTypeTabs";
import ClientExistantDialog from "@/components/etude/ClientExistantDialog";
import CorbeilleBandeau from "@/components/etude/CorbeilleBandeau";
import { useCorbeille } from "@/components/etude/useCorbeille";
import FicheClient, { EMAIL_PATTERN, enregistrerDossier, ficheDepuis, ficheDepuisClient, ficheVersLigne } from "@/components/etude/FicheClient";
import type { Fiche } from "@/components/etude/FicheClient";
import type { ClientRecord } from "@/lib/clients";
import PacForm from "@/components/etude/PacForm";
import PvForm from "@/components/etude/PvForm";
import SimulateurImpression from "@/components/etude/SimulateurImpression";
import SuiviCommercialBloc from "@/components/etude/SuiviCommercialBloc";
import { formatAdresse, formatDateFr } from "@/lib/etude-record";
import type { EtudeRecord } from "@/lib/etude-record";
import { calculerPac } from "@/lib/simulateurs/pac";
import { calculerPv } from "@/lib/simulateurs/pv";
import {
  analyserDimensionnement,
  analyserPac,
  analyserPv,
  resumerPac,
  resumerPv,
  saisiePacDepuis,
  saisiePvDepuis,
} from "@/lib/simulateurs/saisie";
import type { ResumeEtude, SaisiePac, SaisiePv, TypeSimulateur } from "@/lib/simulateurs/saisie";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/client";

type Notice = { kind: "ok" | "error"; text: string };

const buttonClass =
  "rounded-xl border border-black/15 bg-white px-4 py-3 text-sm font-bold transition-colors hover:bg-black/5 disabled:opacity-50";

/** Texte du partage (SMS, messagerie) à partir du résumé de l'étude. */
function texteResume(resume: ResumeEtude, client: string): string {
  return [
    `${resume.titre}${client ? ` : ${client}` : ""}`,
    ...resume.sections.flatMap((section) => section.lignes.map(([label, valeur]) => `${label} : ${valeur}`)),
    ...resume.cles.map(([label, valeur]) => `${label} : ${valeur}`),
    resume.limite,
  ].join("\n");
}

/** Étude photovoltaïque ou pompe à chaleur : fiche client, simulateur, enregistrement, PDF, partage, email. */
export default function SimulateurEditor({
  type,
  initial,
  accompagnateur,
  readOnly: lectureSeule = false,
  suiviModifiable = true,
  client = null,
  isAdmin = false,
  autreAuteur = false,
}: {
  type: TypeSimulateur;
  initial: EtudeRecord | null;
  /** Nouvelle étude ouverte depuis un dossier client : fiche préremplie. */
  client?: ClientRecord | null;
  accompagnateur: string;
  readOnly?: boolean;
  /** Suivi commercial : modifiable par l'auteur et par un administrateur. */
  suiviModifiable?: boolean;
  /** Administrateur : suppression vers la corbeille, restauration et effacement définitif. */
  isAdmin?: boolean;
  /** Étude d'un autre accompagnateur, ouverte par un administrateur. */
  autreAuteur?: boolean;
}) {
  // Une étude supprimée (visible d'un administrateur seulement) se consulte sans modification, jusqu'à sa restauration.
  const supprimeLe = initial?.supprimeLe ?? null;
  const readOnly = lectureSeule || supprimeLe !== null;
  const [supabase] = useState(createClient);
  const [id, setId] = useState(initial?.id ?? null);
  const [fiche, setFiche] = useState<Fiche>(() => ficheDepuis(initial, client));
  const [doublon, setDoublon] = useState<ClientRecord | null>(null);
  const [saisiePv, setSaisiePv] = useState<SaisiePv>(() => saisiePvDepuis(initial?.donnees));
  const [saisiePac, setSaisiePac] = useState<SaisiePac>(() => saisiePacDepuis(initial?.donnees));
  const [envoyeeLe, setEnvoyeeLe] = useState(initial?.envoyeeLe ?? null);
  const [dirty, setDirty] = useState(initial === null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Recalcul immédiat à chaque changement.
  const analysePv = analyserPv(saisiePv);
  const resultatPv = type === "pv" && analysePv.entree ? calculerPv(analysePv.entree) : null;
  const analysePac = analyserPac(saisiePac);
  const resultatPac = type === "pac" && analysePac.entree ? calculerPac(analysePac.entree) : null;
  const resume = type === "pv" ? resumerPv(saisiePv, resultatPv) : resumerPac(saisiePac, resultatPac, analysePac.ecs);
  const dimensionnement = analyserDimensionnement(saisiePac);
  const erreursSaisie =
    type === "pv"
      ? Object.keys(analysePv.erreurs).length > 0
      : Object.keys({ ...analysePac.erreurs, ...dimensionnement.erreurs }).length > 0 || analysePac.ecs === "partiel";

  const date = formatDateFr(initial?.createdAt ?? new Date().toISOString());
  const email = fiche.email.trim();

  function updateFiche(changes: Partial<Fiche>) {
    setFiche((current) => ({ ...current, ...changes }));
    setDirty(true);
  }

  /** Enregistre l'étude ; renvoie son identifiant, ou null en cas d'échec. */
  async function save(ignorerDoublon = false): Promise<string | null> {
    if (email && !EMAIL_PATTERN.test(email)) {
      setNotice({ kind: "error", text: "L'email du client n'est pas valide." });
      return null;
    }
    if (erreursSaisie) {
      setNotice({ kind: "error", text: "Corrigez les champs signalés avant d'enregistrer." });
      return null;
    }
    // Dossier client d'abord (création ou mise à jour), puis l'étude qui s'y rattache.
    const dossier = await enregistrerDossier(supabase, fiche, ignorerDoublon, !autreAuteur);
    if ("doublon" in dossier) {
      setDoublon(dossier.doublon);
      return null;
    }
    if ("erreur" in dossier) {
      setNotice({ kind: "error", text: dossier.erreur });
      return null;
    }
    setFiche((current) => ({ ...current, clientId: dossier.clientId }));
    const donnees = (type === "pv" ? saisiePv : saisiePac) as unknown as Json;
    // PAC : résultats de rentabilité + dimensionnement (volume et puissance calculés), conservés dans la fiche étude.
    const resultats = (
      type === "pv"
        ? (resultatPv ?? {})
        : { ...(resultatPac ?? {}), dimensionnement: { volume: dimensionnement.volume, puissance: dimensionnement.puissance } }
    ) as unknown as Json;
    const row = { ...ficheVersLigne(fiche, dossier.clientId), type, donnees, resultats, updated_at: new Date().toISOString() };
    const result = id
      ? await supabase.from("etudes").update(row).eq("id", id).select("id").single()
      : await supabase.from("etudes").insert(row).select("id").single();
    if (result.error) {
      console.error(result.error);
      setNotice({ kind: "error", text: "L'enregistrement a échoué. Vérifiez votre connexion." });
      return null;
    }
    setDirty(false);
    if (!id) {
      setId(result.data.id);
      window.history.replaceState(null, "", `/prospection/etudes/${result.data.id}`);
    }
    return result.data.id;
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  const handleSave = () =>
    run(async () => {
      if (await save()) setNotice({ kind: "ok", text: "Étude enregistrée." });
    });

  const handlePdf = () =>
    run(async () => {
      if (!readOnly && dirty && !(await save())) return;
      window.print();
    });

  const handleShare = () =>
    run(async () => {
      const text = texteResume(resume, fiche.nom.trim());
      try {
        if (navigator.share) {
          await navigator.share({ title: resume.titre, text });
        } else {
          await navigator.clipboard.writeText(text);
          setNotice({ kind: "ok", text: "Résumé copié : collez-le dans un SMS ou un message." });
        }
      } catch (error) {
        // Partage annulé par l'utilisateur : rien à signaler.
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setNotice({ kind: "error", text: "Partage impossible sur cet appareil." });
        }
      }
    });

  const handleSend = () =>
    run(async () => {
      if (!EMAIL_PATTERN.test(email)) {
        setNotice({ kind: "error", text: "Indiquez l'email du client pour lui envoyer l'étude." });
        return;
      }
      if (resume.cles.length === 0 && resume.sections.length < 2) {
        setNotice({ kind: "error", text: "Complétez l'étude avant de l'envoyer." });
        return;
      }
      const savedId = dirty || !id ? await save() : id;
      if (!savedId) return;
      const response = await fetch(`/api/prospection/etudes/${savedId}/envoyer`, { method: "POST" });
      const body: { error?: string; envoyeeLe?: string } | null = await response.json().catch(() => null);
      if (!response.ok || !body?.envoyeeLe) {
        setNotice({ kind: "error", text: body?.error ?? "L'envoi a échoué. Réessayez plus tard." });
        return;
      }
      setEnvoyeeLe(body.envoyeeLe);
      setNotice({ kind: "ok", text: `Étude envoyée à ${email}.` });
    });

  const corbeille = useCorbeille({ table: "etudes", id, isAdmin, retour: "/prospection/etudes", libelle: "cette étude", setNotice, run });

  return (
    <>
      <div className="space-y-6 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/prospection/etudes" className="text-sm font-semibold text-primary-dark hover:underline">
            ← Toutes les études
          </Link>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-secondary/5 px-3 py-1 font-semibold text-secondary/80">
              Par {accompagnateur}
              {initial ? ` · ${date}` : ""}
            </span>
            {envoyeeLe && (
              <span className="rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary-dark">
                Envoyée le {formatDateFr(envoyeeLe)}
              </span>
            )}
          </div>
        </div>

        <EtudeTypeTabs actif={type} nouvelle={initial === null} clientId={client?.id ?? null} />

        {supprimeLe && (
          <CorbeilleBandeau
            libelle="Cette étude"
            supprimeLe={supprimeLe}
            busy={busy}
            onRestaurer={() => void corbeille.restaurer()}
            onEffacer={() => void corbeille.effacer()}
          />
        )}

        <FicheClient fiche={fiche} onChange={updateFiche} readOnly={readOnly} supabase={supabase} autreAuteur={autreAuteur} />

        {type === "pv" ? (
          <PvForm
            saisie={saisiePv}
            onChange={(changes) => {
              setSaisiePv((current) => ({ ...current, ...changes }));
              setDirty(true);
            }}
            erreurs={analysePv.erreurs}
            resultat={resultatPv}
            readOnly={readOnly}
            date={date}
            accompagnateur={accompagnateur}
          />
        ) : (
          <PacForm
            saisie={saisiePac}
            onChange={(changes) => {
              setSaisiePac((current) => ({ ...current, ...changes }));
              setDirty(true);
            }}
            erreurs={analysePac.erreurs}
            ecs={analysePac.ecs}
            resultat={resultatPac}
            readOnly={readOnly}
            date={date}
            accompagnateur={accompagnateur}
            client={fiche.nom.trim()}
          />
        )}

        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            {!readOnly && (
              <button type="button" onClick={() => void handleSave()} disabled={busy} className={buttonClass}>
                Enregistrer l&apos;étude
              </button>
            )}
            <button
              type="button"
              onClick={() => void handlePdf()}
              disabled={busy}
              className="rounded-xl bg-primary-dark px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-primary disabled:opacity-50"
            >
              Générer le PDF
            </button>
            {!readOnly && (
              <button type="button" onClick={() => void handleSend()} disabled={busy} className={buttonClass}>
                Envoyer par e-mail
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void handleShare()} disabled={busy} className={buttonClass}>
              Partager
            </button>
            {!readOnly && id && (
              <button
                type="button"
                onClick={() => void corbeille.supprimer()}
                disabled={busy}
                className="ml-auto rounded-xl px-4 py-3 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
              >
                Supprimer
              </button>
            )}
          </div>
          {notice && (
            <p
              role={notice.kind === "ok" ? "status" : "alert"}
              className={`rounded-xl px-4 py-3 text-sm font-medium ${
                notice.kind === "ok" ? "bg-primary/10 text-primary-dark" : "bg-red-50 text-red-700"
              }`}
            >
              {notice.text}
            </p>
          )}
          {lectureSeule && (
            <p className="text-sm text-black/55">
              Étude d&apos;un autre accompagnateur : consultation seule{suiviModifiable ? ", sauf le suivi commercial" : ""}.
            </p>
          )}
        </div>

        <SuiviCommercialBloc etudeId={id} initial={initial?.suivi ?? null} modifiable={suiviModifiable && supprimeLe === null} />
      </div>

      {doublon && (
        <ClientExistantDialog
          client={doublon}
          onUtiliser={() => {
            updateFiche(ficheDepuisClient(doublon));
            setDoublon(null);
            setNotice({ kind: "ok", text: "Fiche reprise du dossier client : vérifiez-la puis enregistrez l'étude." });
          }}
          onCreerQuandMeme={() => {
            setDoublon(null);
            void run(async () => {
              if (await save(true)) setNotice({ kind: "ok", text: "Étude enregistrée." });
            });
          }}
          onAnnuler={() => setDoublon(null)}
        />
      )}

      <SimulateurImpression
        resume={resume}
        client={{ nom: fiche.nom.trim(), adresse: formatAdresse(fiche) }}
        accompagnateur={accompagnateur}
        date={date}
      />
    </>
  );
}
