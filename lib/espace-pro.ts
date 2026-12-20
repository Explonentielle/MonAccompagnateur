import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "accompagnateur";

export interface Profile {
  id: string;
  email: string;
  nom: string | null;
  role: Role;
}

/** Profil de l'utilisateur connecté, ou null (pas de session, profil introuvable). */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase.from("profiles").select("id, email, nom, role").eq("id", user.id).single();
  if (error || !data) return null;
  return { ...data, role: data.role === "admin" ? "admin" : "accompagnateur" };
}

/** Pour les pages de l'espace pro : renvoie vers la connexion sans session valide. */
export async function requireProfile(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/prospection/login");
  return profile;
}

/** Nom affiché d'un accompagnateur : son nom, sinon son email. */
export function displayName(profile: Pick<Profile, "nom" | "email">): string {
  return profile.nom?.trim() || profile.email;
}
