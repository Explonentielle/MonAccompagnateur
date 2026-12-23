/**
 * Suivi commercial des études (cahier des charges « Statuts des études », 23/12/2026) :
 * statut, produit (texte libre) et prix de vente TTC, sur les trois types d'étude.
 * Modifiable par l'auteur de l'étude ou un administrateur, enregistré à chaque modification.
 */

export type Statut = "vendu" | "devis_envoye" | "devis_a_faire" | "en_relance" | "pas_vendu";

export const STATUTS: { value: Statut; label: string; description: string; pastille: string }[] = [
  { value: "vendu", label: "Vendu", description: "Vente concrétisée.", pastille: "bg-[#1f8a3c]" },
  { value: "devis_envoye", label: "Devis envoyé", description: "Devis transmis au client.", pastille: "bg-[#2f6fd6]" },
  { value: "devis_a_faire", label: "Devis à faire", description: "Devis restant à préparer.", pastille: "bg-[#e07b16]" },
  { value: "en_relance", label: "En relance", description: "Client à recontacter.", pastille: "bg-[#b8a21c]" },
  { value: "pas_vendu", label: "Pas vendu", description: "Dossier non concrétisé.", pastille: "bg-[#d23c3c]" },
];

export const PRODUIT_MAX = 300;
export const PRIX_MAX = 100_000_000;

export function isStatut(value: unknown): value is Statut {
  return STATUTS.some((statut) => statut.value === value);
}

export function statutInfo(value: Statut | null) {
  return STATUTS.find((statut) => statut.value === value) ?? null;
}

export interface SuiviCommercial {
  statut: Statut | null;
  produit: string;
  prixTtc: number | null;
  /** Dernière modification du suivi ; null = jamais renseigné. */
  majLe: string | null;
}
