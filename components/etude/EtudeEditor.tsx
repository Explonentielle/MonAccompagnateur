"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import EtudeImpression from "@/components/etude/EtudeImpression";
import EtudeResultats from "@/components/etude/EtudeResultats";
import type { EtudeSaisie } from "@/components/etude/EtudeResultats";
import { TAUX_PAR_DEFAUT, calculerEtude, formatEuros, parseMontant } from "@/lib/etude";
import { formatAdresse, formatDateFr, montantToInput } from "@/lib/etude-record";
import type { EtudeRecord } from "@/lib/etude-record";
import { TEXTE_ACCORD_CONTACT_PRO } from "@/lib/accord-contact";
import { createClient } from "@/lib/supabase/client";

interface Fiche {
  nom: string;
  email: string;
  telephone: string;
  adresse: string;
  codePostal: string;
  commune: string;
}

type Notice = { kind: "ok" | "error"; text: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputClass =
  "mt-1 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 disabled:bg-black/[0.03]";
const buttonClass =
  "rounded-xl border border-black/15 bg-white px-4 py-3 text-sm font-bold transition-colors hover:bg-black/5 disabled:opacity-50";

/** Fiche client + simulateur + actions (enregistrer, PDF, partage, envoi par email). */
export default function EtudeEditor({
  initial,
  accompagnateur,
  readOnly = false,
}: {
  initial: EtudeRecord | null;
  accompagnateur: string;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [supabase] = useState(createClient);
  const [id, setId] = useState(initial?.id ?? null);
  const [fiche, setFiche] = useState<Fiche>({
    nom: initial?.clientNom ?? "",
    email: initial?.clientEmail ?? "",
    telephone: initial?.clientTelephone ?? "",
    adresse: initial?.clientAdresse ?? "",
    codePostal: initial?.clientCodePostal ?? "",
    commune: initial?.clientCommune ?? "",
  });
  const [saisie, setSaisie] = useState<EtudeSaisie>({
    elec: montantToInput(initial?.elec ?? 0),
    gaz: montantToInput(initial?.gaz ?? 0),
    taux: initial?.taux ?? TAUX_PAR_DEFAUT,
  });
  const [envoyeeLe, setEnvoyeeLe] = useState(initial?.envoyeeLe ?? null);
  // Accord du client pour être recontacté (RGPD) : date du jour où la case est cochée, effacée si décochée.
  const [accordContactLe, setAccordContactLe] = useState<string | null>(
    initial?.accordContact ? (initial.accordContactLe ?? initial.createdAt) : null,
  );
  const [dirty, setDirty] = useState(initial === null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const elec = parseMontant(saisie.elec);
  const gaz = parseMontant(saisie.gaz);
  const etude = calculerEtude(elec, gaz, saisie.taux);
  const email = fiche.email.trim();

  function updateFiche(changes: Partial<Fiche>) {
    setFiche((current) => ({ ...current, ...changes }));
    setDirty(true);
  }

  function updateSaisie(next: EtudeSaisie) {
    setSaisie(next);
    setDirty(true);
  }

  /** Enregistre l'étude ; renvoie son identifiant, ou null en cas d'échec. */
  async function save(): Promise<string | null> {
    if (email && !EMAIL_PATTERN.test(email)) {
      setNotice({ kind: "error", text: "L'email du client n'est pas valide." });
      return null;
    }
    const row = {
      client_nom: fiche.nom.trim(),
      client_email: email || null,
      client_telephone: fiche.telephone.trim() || null,
      client_commune: fiche.commune.trim() || null,
      client_adresse: fiche.adresse.trim() || null,
      client_code_postal: fiche.codePostal.trim() || null,
      accord_contact: accordContactLe !== null,
      accord_contact_le: accordContactLe,
      elec_mensuel: elec,
      gaz_mensuel: gaz,
      taux: saisie.taux,
      updated_at: new Date().toISOString(),
    };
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
      const text = [
        `Étude de consommation${fiche.nom.trim() ? ` : ${fiche.nom.trim()}` : ""}`,
        `Aujourd'hui : ${formatEuros(etude.aujourdhui.mensuel)} / mois (${formatEuros(etude.aujourdhui.annuel)} par an)`,
        `Dans 5 ans : ${formatEuros(etude.dans5.mensuel)} / mois (${formatEuros(etude.dans5.annuel)} par an)`,
        `Dans 10 ans : ${formatEuros(etude.dans10.mensuel)} / mois (${formatEuros(etude.dans10.annuel)} par an)`,
        `Dépenses cumulées : ${formatEuros(etude.cumul5)} sur 5 ans, ${formatEuros(etude.cumul10)} sur 10 ans`,
        `Hypothèse : hausse de ${saisie.taux} % par an. Simulation indicative, non contractuelle.`,
      ].join("\n");
      try {
        if (navigator.share) {
          await navigator.share({ title: "Étude de consommation", text });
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

  const handleDelete = () =>
    run(async () => {
      if (!id || !window.confirm("Supprimer définitivement cette étude ?")) return;
      const { error } = await supabase.from("etudes").delete().eq("id", id);
      if (error) {
        setNotice({ kind: "error", text: "La suppression a échoué." });
        return;
      }
      router.push("/prospection/etudes");
      router.refresh();
    });

  const field = (
    key: keyof Fiche,
    label: string,
    props: {
      type?: string;
      autoComplete?: string;
      inputMode?: "tel" | "email" | "numeric";
      maxLength?: number;
      placeholder?: string;
    },
  ) => (
    <label className="block min-w-0 text-sm font-bold">
      {label}
      <input
        {...props}
        value={fiche[key]}
        onChange={(event) => updateFiche({ [key]: event.target.value })}
        disabled={readOnly}
        className={inputClass}
      />
    </label>
  );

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
              {initial ? ` · ${formatDateFr(initial.createdAt)}` : ""}
            </span>
            {envoyeeLe && (
              <span className="rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary-dark">
                Envoyée le {formatDateFr(envoyeeLe)}
              </span>
            )}
          </div>
        </div>

        <section className="rounded-3xl border border-black/10 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-semibold">Fiche client</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-1">{field("nom", "Nom", { autoComplete: "off" })}</div>
            {field("email", "Email", { type: "email", inputMode: "email", autoComplete: "off" })}
            {field("telephone", "Téléphone", { type: "tel", inputMode: "tel", autoComplete: "off" })}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem] lg:grid-cols-[minmax(0,2fr)_8rem_minmax(0,1fr)]">
            <div className="sm:col-span-2 lg:col-span-1">
              {field("adresse", "Adresse (facultatif)", {
                autoComplete: "off",
                maxLength: 200,
                placeholder: "Ex. : 12 rue des Lilas",
              })}
            </div>
            {field("codePostal", "Code postal", { autoComplete: "off", inputMode: "numeric", maxLength: 10 })}
            {field("commune", "Commune", { autoComplete: "off" })}
          </div>
          <label className="mt-4 flex items-start gap-3 rounded-2xl bg-black/[0.03] px-4 py-3 text-sm">
            <input
              type="checkbox"
              checked={accordContactLe !== null}
              disabled={readOnly}
              onChange={(event) => {
                setAccordContactLe(event.target.checked ? new Date().toISOString() : null);
                setDirty(true);
              }}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-black/20 accent-primary"
            />
            <span>
              {TEXTE_ACCORD_CONTACT_PRO}{" "}
              <span className="text-black/55">
                {accordContactLe
                  ? `Accord recueilli le ${formatDateFr(accordContactLe)}.`
                  : "À cocher uniquement si le client a donné son accord."}
              </span>
            </span>
          </label>
          <p className="mt-3 text-xs text-black/55">
            Informez le client que ses coordonnées et ses montants sont enregistrés pour le suivi de son étude
            (voir la <Link href="/confidentialite" className="underline">politique de confidentialité</Link>).
          </p>
        </section>

        <EtudeResultats saisie={saisie} etude={etude} onChange={readOnly ? () => undefined : updateSaisie} idPrefix="etude">
          <div className="flex flex-wrap gap-2">
            {!readOnly && (
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={busy}
                className="rounded-xl bg-primary-dark px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-primary disabled:opacity-50"
              >
                Enregistrer
              </button>
            )}
            <button type="button" onClick={() => void handlePdf()} disabled={busy} className={buttonClass}>
              Télécharger le PDF
            </button>
            <button type="button" onClick={() => void handleShare()} disabled={busy} className={buttonClass}>
              Partager
            </button>
            {!readOnly && (
              <button type="button" onClick={() => void handleSend()} disabled={busy} className={buttonClass}>
                Envoyer par email
              </button>
            )}
            {!readOnly && id && (
              <button
                type="button"
                onClick={() => void handleDelete()}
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
          {readOnly && <p className="text-sm text-black/55">Étude d&apos;un autre accompagnateur : consultation seule.</p>}
        </EtudeResultats>
      </div>

      <EtudeImpression
        etude={etude}
        elec={elec}
        gaz={gaz}
        client={{ nom: fiche.nom.trim(), adresse: formatAdresse(fiche) }}
        accompagnateur={accompagnateur}
        date={formatDateFr(initial?.createdAt ?? new Date().toISOString())}
      />
    </>
  );
}
