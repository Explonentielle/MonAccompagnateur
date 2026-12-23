"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TEXTE_ACCORD_CONTACT_PRO } from "@/lib/accord-contact";
import { toClientRecord } from "@/lib/clients";
import type { ClientRecord } from "@/lib/clients";
import { formatAdresse, formatDateFr } from "@/lib/etude-record";
import type { EtudeRecord } from "@/lib/etude-record";
import type { createClient } from "@/lib/supabase/client";

type SupabaseNavigateur = ReturnType<typeof createClient>;

/** Coordonnées du client, communes aux trois études (consommation, photovoltaïque, pompe à chaleur). */
export interface Fiche {
  /** Dossier client rattaché ; null = nouveau client, créé à l'enregistrement de l'étude. */
  clientId: string | null;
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

export const FICHE_VIDE: Fiche = {
  clientId: null,
  nom: "",
  email: "",
  telephone: "",
  adresse: "",
  codePostal: "",
  commune: "",
  accordContactLe: null,
};

/** Fiche d'une étude enregistrée, sinon celle du dossier client choisi (nouvelle étude depuis un dossier). */
export function ficheDepuis(initial: EtudeRecord | null, client: ClientRecord | null = null): Fiche {
  if (!initial && client) return ficheDepuisClient(client);
  return {
    clientId: initial?.clientId ?? null,
    nom: initial?.clientNom ?? "",
    email: initial?.clientEmail ?? "",
    telephone: initial?.clientTelephone ?? "",
    adresse: initial?.clientAdresse ?? "",
    codePostal: initial?.clientCodePostal ?? "",
    commune: initial?.clientCommune ?? "",
    accordContactLe: initial?.accordContact ? (initial.accordContactLe ?? initial.createdAt) : null,
  };
}

export function ficheDepuisClient(client: ClientRecord): Fiche {
  return {
    clientId: client.id,
    nom: client.nom,
    email: client.email,
    telephone: client.telephone,
    adresse: client.adresse,
    codePostal: client.codePostal,
    commune: client.commune,
    accordContactLe: client.accordContact ? (client.accordContactLe ?? client.createdAt) : null,
  };
}

/** Colonnes de la table `clients`. */
export function ficheVersClient(fiche: Fiche) {
  return {
    nom: fiche.nom.trim(),
    email: fiche.email.trim() || null,
    telephone: fiche.telephone.trim() || null,
    commune: fiche.commune.trim() || null,
    adresse: fiche.adresse.trim() || null,
    code_postal: fiche.codePostal.trim() || null,
    accord_contact: fiche.accordContactLe !== null,
    accord_contact_le: fiche.accordContactLe,
  };
}

/** Colonnes client de la table `etudes` (copie des coordonnées du dossier) et rattachement au dossier. */
export function ficheVersLigne(fiche: Fiche, clientId: string) {
  return {
    client_id: clientId,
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

export type ResultatDossier = { clientId: string } | { doublon: ClientRecord } | { erreur: string };

/**
 * Enregistre le dossier client de la fiche : mise à jour s'il est rattaché (la base répercute
 * les coordonnées sur toutes ses études), sinon création. Avant une création, un dossier existant
 * avec le même email (ou, sans email, le même téléphone) est signalé comme doublon.
 */
export async function enregistrerDossier(
  supabase: SupabaseNavigateur,
  fiche: Fiche,
  ignorerDoublon = false,
  /** false : étude d'un autre accompagnateur ouverte par un administrateur (le dossier doit déjà exister). */
  creationAutorisee = true,
): Promise<ResultatDossier> {
  if (!fiche.nom.trim()) return { erreur: "Indiquez le nom du client : il sert à retrouver son dossier." };
  const ligne = ficheVersClient(fiche);

  if (fiche.clientId) {
    const { error } = await supabase
      .from("clients")
      .update({ ...ligne, updated_at: new Date().toISOString() })
      .eq("id", fiche.clientId);
    if (error) {
      console.error(error);
      return { erreur: "Le dossier client n'a pas pu être mis à jour. Vérifiez votre connexion." };
    }
    return { clientId: fiche.clientId };
  }
  if (!creationAutorisee) {
    return { erreur: "Cette étude n'a pas de dossier client : seul son auteur peut en créer un." };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { erreur: "Session expirée : reconnectez-vous." };

  if (!ignorerDoublon && (ligne.email || ligne.telephone)) {
    const requete = supabase.from("clients").select("*").eq("user_id", session.user.id).is("supprime_le", null).limit(1);
    const { data } = await (ligne.email ? requete.ilike("email", ligne.email.replace(/[%_\\]/g, "\\$&")) : requete.eq("telephone", ligne.telephone ?? ""));
    if (data && data.length > 0) return { doublon: toClientRecord(data[0]) };
  }

  const { data, error } = await supabase.from("clients").insert(ligne).select("id").single();
  if (error || !data) {
    console.error(error);
    return { erreur: "Le dossier client n'a pas pu être créé. Vérifiez votre connexion." };
  }
  return { clientId: data.id };
}

/** Recherche dans les dossiers de l'accompagnateur connecté (nom, email, téléphone, commune). */
function RechercheClient({ supabase, onChoisir }: { supabase: SupabaseNavigateur; onChoisir: (client: ClientRecord) => void }) {
  const [texte, setTexte] = useState("");
  const [resultats, setResultats] = useState<ClientRecord[]>([]);
  const [etat, setEtat] = useState<"idle" | "recherche" | "vide" | "erreur">("idle");

  useEffect(() => {
    // Caractères réservés de la syntaxe de filtre retirés de la recherche.
    const terme = texte.replace(/[,()%*\\"]/g, " ").trim();
    if (terme.length < 2) return;
    let annule = false;
    const minuterie = setTimeout(async () => {
      setEtat("recherche");
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session || annule) return;
      const { data, error } = await supabase
        .from("clients")
        .select("*")
        .eq("user_id", session.user.id)
        .is("supprime_le", null)
        .or(`nom.ilike.%${terme}%,email.ilike.%${terme}%,telephone.ilike.%${terme}%,commune.ilike.%${terme}%`)
        .order("updated_at", { ascending: false })
        .limit(8);
      if (annule) return;
      if (error) {
        setEtat("erreur");
        return;
      }
      setResultats((data ?? []).map(toClientRecord));
      setEtat(data && data.length > 0 ? "idle" : "vide");
    }, 250);
    return () => {
      annule = true;
      clearTimeout(minuterie);
    };
  }, [texte, supabase]);

  const actif = texte.trim().length >= 2;

  return (
    <div className="rounded-2xl bg-primary/[0.06] px-4 py-3">
      <label className="block text-sm font-bold">
        Client existant ?
        <input
          type="search"
          value={texte}
          onChange={(event) => setTexte(event.target.value)}
          autoComplete="off"
          placeholder="Rechercher par nom, email, téléphone ou commune…"
          className={inputClass}
        />
      </label>
      {actif && etat === "recherche" && <p className="mt-2 text-sm text-black/55">Recherche…</p>}
      {actif && etat === "vide" && (
        <p className="mt-2 text-sm text-black/55">Aucun dossier trouvé : remplissez la fiche, le dossier sera créé à l&apos;enregistrement.</p>
      )}
      {actif && etat === "erreur" && <p className="mt-2 text-sm font-medium text-red-700">Recherche impossible. Vérifiez votre connexion.</p>}
      {actif && etat === "idle" && resultats.length > 0 && (
        <ul className="mt-2 divide-y divide-black/5 overflow-hidden rounded-xl border border-black/10 bg-white">
          {resultats.map((client) => (
            <li key={client.id}>
              <button
                type="button"
                onClick={() => onChoisir(client)}
                className="block w-full px-4 py-3 text-left transition-colors hover:bg-primary/[0.06]"
              >
                <span className="block font-bold">{client.nom || "Client sans nom"}</span>
                <span className="block break-words text-sm text-black/60">
                  {[client.email, client.telephone, formatAdresse(client)].filter(Boolean).join(" · ") || "Sans coordonnées"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!actif && <p className="mt-2 text-xs text-black/55">Sinon, remplissez la fiche : le dossier client sera créé à l&apos;enregistrement.</p>}
    </div>
  );
}

export default function FicheClient({
  fiche,
  onChange,
  readOnly,
  supabase,
  dansDossier = false,
  autreAuteur = false,
}: {
  fiche: Fiche;
  onChange: (changes: Partial<Fiche>) => void;
  readOnly: boolean;
  supabase: SupabaseNavigateur;
  /** Affichée dans la page du dossier client : sans recherche ni lien vers le dossier. */
  dansDossier?: boolean;
  /** Étude d'un autre accompagnateur ouverte par un administrateur : coordonnées modifiables, client non changeable. */
  autreAuteur?: boolean;
}) {
  const field = (
    key: Exclude<keyof Fiche, "accordContactLe" | "clientId">,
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
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold">{dansDossier ? "Coordonnées" : "Fiche client"}</h2>
        {fiche.clientId && !dansDossier && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Link href={`/prospection/clients/${fiche.clientId}`} className="font-semibold text-primary-dark underline">
              Voir le dossier client
            </Link>
            {!readOnly && !autreAuteur && (
              <button
                type="button"
                onClick={() => onChange(FICHE_VIDE)}
                className="font-semibold text-black/60 underline-offset-2 hover:underline"
              >
                Changer de client
              </button>
            )}
          </div>
        )}
      </div>

      {!readOnly && !fiche.clientId && !dansDossier && !autreAuteur && (
        <div className="mt-4">
          <RechercheClient supabase={supabase} onChoisir={(client) => onChange(ficheDepuisClient(client))} />
        </div>
      )}
      {!readOnly && fiche.clientId && (
        <p className="mt-2 text-xs text-black/55">
          {dansDossier
            ? "Une modification ici met à jour toutes les études de ce client."
            : "Fiche reprise du dossier client. Une modification ici met à jour le dossier et toutes les études de ce client."}
        </p>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-1">{field("nom", "Nom", { maxLength: 200 })}</div>
        {field("email", "Email", { type: "email", inputMode: "email", maxLength: 200 })}
        {field("telephone", "Téléphone", { type: "tel", inputMode: "tel", maxLength: 30 })}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem] lg:grid-cols-[minmax(0,2fr)_8rem_minmax(0,1fr)]">
        <div className="sm:col-span-2 lg:col-span-1">
          {field("adresse", "Adresse (facultatif)", { maxLength: 200, placeholder: "Ex. : 12 rue des Lilas" })}
        </div>
        {field("codePostal", "Code postal", { inputMode: "numeric", maxLength: 10 })}
        {field("commune", "Commune", { maxLength: 100 })}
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
