import type { Json, Tables } from "@/lib/supabase/database.types";
import { TAUX_PAR_DEFAUT, isTaux } from "@/lib/etude";
import type { Taux } from "@/lib/etude";
import { isTypeEtude } from "@/lib/simulateurs/saisie";
import type { TypeEtude } from "@/lib/simulateurs/saisie";

/** Étude enregistrée, telle qu'utilisée par l'interface. */
export interface EtudeRecord {
  id: string;
  userId: string;
  /** consommation, pv (photovoltaïque) ou pac (pompe à chaleur). */
  type: TypeEtude;
  /** Saisies des simulateurs pv et pac (vide pour une étude de consommation). */
  donnees: Json;
  clientNom: string;
  clientEmail: string;
  clientTelephone: string;
  clientCommune: string;
  clientAdresse: string;
  clientCodePostal: string;
  elec: number;
  gaz: number;
  taux: Taux;
  envoyeeLe: string | null;
  /** Accord du client pour être recontacté par Votre Accompagnateur (et lui seul), avec sa date. */
  accordContact: boolean;
  accordContactLe: string | null;
  createdAt: string;
}

export function toEtudeRecord(row: Tables<"etudes">): EtudeRecord {
  const taux = Number(row.taux);
  return {
    id: row.id,
    userId: row.user_id,
    type: isTypeEtude(row.type) ? row.type : "consommation",
    donnees: row.donnees,
    clientNom: row.client_nom,
    clientEmail: row.client_email ?? "",
    clientTelephone: row.client_telephone ?? "",
    clientCommune: row.client_commune ?? "",
    clientAdresse: row.client_adresse ?? "",
    clientCodePostal: row.client_code_postal ?? "",
    elec: Number(row.elec_mensuel),
    gaz: Number(row.gaz_mensuel),
    taux: isTaux(taux) ? taux : TAUX_PAR_DEFAUT,
    envoyeeLe: row.envoyee_le,
    accordContact: row.accord_contact,
    accordContactLe: row.accord_contact_le,
    createdAt: row.created_at,
  };
}

/** « 12 rue des Lilas, 33000 Bordeaux » à partir des morceaux renseignés (chaîne vide si aucun). */
export function formatAdresse(parts: { adresse: string; codePostal: string; commune: string }): string {
  const ville = [parts.codePostal.trim(), parts.commune.trim()].filter(Boolean).join(" ");
  return [parts.adresse.trim(), ville].filter(Boolean).join(", ");
}

/** Montant pour un champ de saisie : « 89,9 », vide pour 0. */
export function montantToInput(value: number): string {
  return value > 0 ? String(value).replace(".", ",") : "";
}

export function formatDateFr(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}
