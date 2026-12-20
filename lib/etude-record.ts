import type { Tables } from "@/lib/supabase/database.types";
import { TAUX_PAR_DEFAUT, isTaux } from "@/lib/etude";
import type { Taux } from "@/lib/etude";

/** Étude enregistrée, telle qu'utilisée par l'interface. */
export interface EtudeRecord {
  id: string;
  userId: string;
  clientNom: string;
  clientEmail: string;
  clientTelephone: string;
  clientCommune: string;
  elec: number;
  gaz: number;
  taux: Taux;
  envoyeeLe: string | null;
  createdAt: string;
}

export function toEtudeRecord(row: Tables<"etudes">): EtudeRecord {
  const taux = Number(row.taux);
  return {
    id: row.id,
    userId: row.user_id,
    clientNom: row.client_nom,
    clientEmail: row.client_email ?? "",
    clientTelephone: row.client_telephone ?? "",
    clientCommune: row.client_commune ?? "",
    elec: Number(row.elec_mensuel),
    gaz: Number(row.gaz_mensuel),
    taux: isTaux(taux) ? taux : TAUX_PAR_DEFAUT,
    envoyeeLe: row.envoyee_le,
    createdAt: row.created_at,
  };
}

/** Montant pour un champ de saisie : « 89,9 », vide pour 0. */
export function montantToInput(value: number): string {
  return value > 0 ? String(value).replace(".", ",") : "";
}

export function formatDateFr(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}
