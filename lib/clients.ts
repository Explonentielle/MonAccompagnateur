import type { Tables } from "@/lib/supabase/database.types";

/**
 * Dossier client commun (réponse de Willy du 23/12/2026) : les coordonnées d'un client, saisies une fois,
 * partagées par toutes ses études. Les colonnes client_* de `etudes` en sont une copie tenue à jour en base.
 */
export interface ClientRecord {
  id: string;
  userId: string;
  nom: string;
  email: string;
  telephone: string;
  adresse: string;
  codePostal: string;
  commune: string;
  accordContact: boolean;
  accordContactLe: string | null;
  createdAt: string;
}

export function toClientRecord(row: Tables<"clients">): ClientRecord {
  return {
    id: row.id,
    userId: row.user_id,
    nom: row.nom,
    email: row.email ?? "",
    telephone: row.telephone ?? "",
    adresse: row.adresse ?? "",
    codePostal: row.code_postal ?? "",
    commune: row.commune ?? "",
    accordContact: row.accord_contact,
    accordContactLe: row.accord_contact_le,
    createdAt: row.created_at,
  };
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
