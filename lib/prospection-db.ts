/** Lecture et écriture des données de prospection dans Supabase (côté navigateur). */
import type { BrowserSupabase } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { DEFAULT_OBJECTIF, isResultat } from "./prospection";
import type { Porte, PorteSupprimee, ProspectionData } from "./prospection";

export type PorteDraft = Omit<Porte, "id">;

const INSERT_BATCH = 500;

function toPorte(row: Tables<"portes">): Porte | null {
  if (!isResultat(row.resultat)) return null;
  return {
    id: row.id,
    createdAt: new Date(row.created_at).toISOString(),
    rue: row.rue,
    numero: row.numero,
    resultat: row.resultat,
    commentaire: row.commentaire,
  };
}

function fail(action: string, error: { message: string }): never {
  throw new Error(`${action} : ${error.message}`);
}

/**
 * Portes actives et, pour un administrateur, portes supprimées (corbeille).
 * Les règles d'accès de la base ne renvoient jamais ses portes supprimées à un accompagnateur.
 */
export async function fetchProspection(supabase: BrowserSupabase, userId: string): Promise<ProspectionData> {
  const [portes, settings] = await Promise.all([
    supabase.from("portes").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("prospection_settings").select("objectif, last_export").eq("user_id", userId).maybeSingle(),
  ]);
  if (portes.error) fail("Chargement des portes", portes.error);
  if (settings.error) fail("Chargement de l'objectif", settings.error);

  const toutes = portes.data.map((row) => ({ row, porte: toPorte(row) }));
  const actives = toutes.filter(({ row, porte }) => porte && !row.supprime_le).map(({ porte }) => porte as Porte);
  const corbeille: PorteSupprimee[] = toutes
    .filter(({ row, porte }) => porte && row.supprime_le)
    .map(({ row, porte }) => ({ ...(porte as Porte), supprimeeLe: new Date(row.supprime_le as string).toISOString() }))
    .sort((a, b) => b.supprimeeLe.localeCompare(a.supprimeeLe));

  return {
    objectif: settings.data?.objectif ?? DEFAULT_OBJECTIF,
    lastExport: settings.data?.last_export ? new Date(settings.data.last_export).toISOString() : null,
    portes: actives,
    corbeille,
  };
}

/** Enregistre des portes et renvoie leur version enregistrée (identifiant définitif). */
export async function insertPortes(supabase: BrowserSupabase, drafts: PorteDraft[]): Promise<Porte[]> {
  const saved: Porte[] = [];
  for (let start = 0; start < drafts.length; start += INSERT_BATCH) {
    const rows = drafts.slice(start, start + INSERT_BATCH).map((draft) => ({
      created_at: draft.createdAt,
      rue: draft.rue,
      numero: draft.numero,
      resultat: draft.resultat,
      commentaire: draft.commentaire,
    }));
    const { data, error } = await supabase.from("portes").insert(rows).select();
    if (error) fail("Enregistrement des portes", error);
    saved.push(...data.map(toPorte).filter((porte): porte is Porte => porte !== null));
  }
  return saved;
}

export async function updatePortes(
  supabase: BrowserSupabase,
  ids: string[],
  changes: Partial<Pick<Porte, "rue" | "numero" | "resultat" | "commentaire" | "createdAt">>,
): Promise<void> {
  if (ids.length === 0) return;
  const { createdAt, ...rest } = changes;
  const row = createdAt ? { ...rest, created_at: createdAt } : rest;
  const { error } = await supabase.from("portes").update(row).in("id", ids);
  if (error) fail("Modification", error);
}

/**
 * Suppression masquée : la porte quitte l'espace de l'accompagnateur mais reste en base (corbeille de l'administrateur).
 * Fonction de la base : un simple UPDATE serait refusé, la porte devenant invisible pour son auteur.
 */
export async function deletePorte(supabase: BrowserSupabase, id: string): Promise<void> {
  const { error } = await supabase.rpc("supprimer_portes", { p_ids: [id] });
  if (error) fail("Suppression", error);
}

/** « Tout supprimer » : même suppression masquée, pour toutes les portes actives du compte. */
export async function deleteAllPortes(supabase: BrowserSupabase, userId: string): Promise<void> {
  const { error } = await supabase.rpc("supprimer_portes_du_compte", { p_user: userId });
  if (error) fail("Suppression", error);
}

/** Administrateur : remet des portes supprimées dans l'espace de leur auteur. */
export async function restorePortes(supabase: BrowserSupabase, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from("portes").update({ supprime_le: null }).in("id", ids);
  if (error) fail("Restauration", error);
}

/** Administrateur : efface définitivement une porte de la corbeille. */
export async function effacerPorte(supabase: BrowserSupabase, id: string): Promise<void> {
  const { error } = await supabase.from("portes").delete().eq("id", id);
  if (error) fail("Effacement définitif", error);
}

export async function saveSettings(
  supabase: BrowserSupabase,
  userId: string,
  settings: { objectif?: number; last_export?: string },
): Promise<void> {
  const { error } = await supabase.from("prospection_settings").upsert({ user_id: userId, ...settings });
  if (error) fail("Enregistrement des réglages", error);
}
