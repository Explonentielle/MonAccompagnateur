/** Lecture et écriture des données de prospection dans Supabase (côté navigateur). */
import type { BrowserSupabase } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { DEFAULT_OBJECTIF, isResultat } from "./prospection";
import type { Porte, ProspectionData } from "./prospection";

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

export async function fetchProspection(supabase: BrowserSupabase, userId: string): Promise<ProspectionData> {
  const [portes, settings] = await Promise.all([
    supabase.from("portes").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("prospection_settings").select("objectif, last_export").eq("user_id", userId).maybeSingle(),
  ]);
  if (portes.error) fail("Chargement des portes", portes.error);
  if (settings.error) fail("Chargement de l'objectif", settings.error);

  return {
    objectif: settings.data?.objectif ?? DEFAULT_OBJECTIF,
    lastExport: settings.data?.last_export ? new Date(settings.data.last_export).toISOString() : null,
    portes: portes.data.map(toPorte).filter((porte): porte is Porte => porte !== null),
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

export async function deletePorte(supabase: BrowserSupabase, id: string): Promise<void> {
  const { error } = await supabase.from("portes").delete().eq("id", id);
  if (error) fail("Suppression", error);
}

export async function deleteAllPortes(supabase: BrowserSupabase, userId: string): Promise<void> {
  const { error } = await supabase.from("portes").delete().eq("user_id", userId);
  if (error) fail("Réinitialisation", error);
}

export async function saveSettings(
  supabase: BrowserSupabase,
  userId: string,
  settings: { objectif?: number; last_export?: string },
): Promise<void> {
  const { error } = await supabase.from("prospection_settings").upsert({ user_id: userId, ...settings });
  if (error) fail("Enregistrement des réglages", error);
}
