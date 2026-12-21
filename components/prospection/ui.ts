/** Classes et petits utilitaires partagés par les écrans de prospection. */
import { RESULTATS } from "@/lib/prospection";
import type { Porte, Resultat } from "@/lib/prospection";

export const inputClass =
  "w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-base outline-none placeholder:text-black/35 focus:border-primary focus:ring-2 focus:ring-primary/30";

export const secondaryButtonClass =
  "rounded-xl border border-black/15 bg-white px-4 py-3 text-sm font-semibold transition-colors hover:bg-black/5";

export const smallButtonClass =
  "rounded-lg border border-black/10 bg-white px-3 py-1.5 text-sm font-semibold text-secondary/80 transition-colors hover:border-primary/40 hover:text-primary-dark";

export const fieldLabelClass = "block text-sm font-bold";

export function resultatEmoji(value: Resultat): string {
  return RESULTATS.find((r) => r.value === value)?.emoji ?? "";
}

export function adresseLabel(porte: Pick<Porte, "numero" | "rue">): string {
  return `${porte.numero ? `${porte.numero}, ` : ""}${porte.rue}`;
}

export function formatHeure(iso: string): string {
  return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

/** « 15/12 à 19:39 » */
export function formatDateHeure(iso: string): string {
  const jour = new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
  return `${jour} à ${formatHeure(iso)}`;
}

export function formatDateCourte(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Une porte en cours d'enregistrement porte un identifiant provisoire. */
export const TEMP_PREFIX = "tmp-";
export const isPending = (porte: Porte) => porte.id.startsWith(TEMP_PREFIX);

export type PorteChanges = Pick<Porte, "rue" | "numero" | "resultat" | "commentaire">;

/** Nouveau passage à une adresse déjà enregistrée : nouveau résultat, commentaire et date. */
export type PassageChanges = Pick<Porte, "resultat" | "commentaire" | "createdAt">;
