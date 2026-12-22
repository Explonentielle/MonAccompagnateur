"use client";

import Link from "next/link";
import { TEXTE_ACCORD_CONTACT_PRO } from "@/lib/accord-contact";
import { formatDateFr } from "@/lib/etude-record";
import type { EtudeRecord } from "@/lib/etude-record";

/** Coordonnées du client, communes aux trois études (consommation, photovoltaïque, pompe à chaleur). */
export interface Fiche {
  nom: string;
  email: string;
  telephone: string;
  adresse: string;
  codePostal: string;
  commune: string;
  /** Date de l'accord pour être recontacté par Votre Accompagnateur ; null = pas d'accord. */
  accordContactLe: string | null;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const inputClass =
  "mt-1 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 disabled:bg-black/[0.03]";

export function ficheDepuis(initial: EtudeRecord | null): Fiche {
  return {
    nom: initial?.clientNom ?? "",
    email: initial?.clientEmail ?? "",
    telephone: initial?.clientTelephone ?? "",
    adresse: initial?.clientAdresse ?? "",
    codePostal: initial?.clientCodePostal ?? "",
    commune: initial?.clientCommune ?? "",
    accordContactLe: initial?.accordContact ? (initial.accordContactLe ?? initial.createdAt) : null,
  };
}

/** Colonnes client de la table `etudes`. */
export function ficheVersLigne(fiche: Fiche) {
  return {
    client_nom: fiche.nom.trim(),
    client_email: fiche.email.trim() || null,
    client_telephone: fiche.telephone.trim() || null,
    client_commune: fiche.commune.trim() || null,
    client_adresse: fiche.adresse.trim() || null,
    client_code_postal: fiche.codePostal.trim() || null,
    accord_contact: fiche.accordContactLe !== null,
    accord_contact_le: fiche.accordContactLe,
  };
}

export default function FicheClient({
  fiche,
  onChange,
  readOnly,
}: {
  fiche: Fiche;
  onChange: (changes: Partial<Fiche>) => void;
  readOnly: boolean;
}) {
  const field = (
    key: Exclude<keyof Fiche, "accordContactLe">,
    label: string,
    props: {
      type?: string;
      inputMode?: "tel" | "email" | "numeric";
      maxLength?: number;
      placeholder?: string;
    },
  ) => (
    <label className="block min-w-0 text-sm font-bold">
      {label}
      <input
        {...props}
        autoComplete="off"
        value={fiche[key]}
        onChange={(event) => onChange({ [key]: event.target.value })}
        disabled={readOnly}
        className={inputClass}
      />
    </label>
  );

  return (
    <section className="rounded-3xl border border-black/10 bg-white p-5 sm:p-6">
      <h2 className="text-xl font-semibold">Fiche client</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-1">{field("nom", "Nom", {})}</div>
        {field("email", "Email", { type: "email", inputMode: "email" })}
        {field("telephone", "Téléphone", { type: "tel", inputMode: "tel" })}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem] lg:grid-cols-[minmax(0,2fr)_8rem_minmax(0,1fr)]">
        <div className="sm:col-span-2 lg:col-span-1">
          {field("adresse", "Adresse (facultatif)", { maxLength: 200, placeholder: "Ex. : 12 rue des Lilas" })}
        </div>
        {field("codePostal", "Code postal", { inputMode: "numeric", maxLength: 10 })}
        {field("commune", "Commune", {})}
      </div>
      <label className="mt-4 flex items-start gap-3 rounded-2xl bg-black/[0.03] px-4 py-3 text-sm">
        <input
          type="checkbox"
          checked={fiche.accordContactLe !== null}
          disabled={readOnly}
          onChange={(event) => onChange({ accordContactLe: event.target.checked ? new Date().toISOString() : null })}
          className="mt-0.5 h-5 w-5 shrink-0 rounded border-black/20 accent-primary"
        />
        <span>
          {TEXTE_ACCORD_CONTACT_PRO}{" "}
          <span className="text-black/55">
            {fiche.accordContactLe
              ? `Accord recueilli le ${formatDateFr(fiche.accordContactLe)}.`
              : "À cocher uniquement si le client a donné son accord."}
          </span>
        </span>
      </label>
      <p className="mt-3 text-xs text-black/55">
        Informez le client que ses coordonnées et ses données d&apos;étude sont enregistrées pour son suivi (voir la{" "}
        <Link href="/confidentialite" className="underline">
          politique de confidentialité
        </Link>
        ).
      </p>
    </section>
  );
}
