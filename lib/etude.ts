/**
 * Moteur de calcul de l'étude de consommation.
 * Hypothèse : consommation constante, hausse annuelle des prix appliquée dès la première année.
 * Les cumuls additionnent les dépenses des années 1 à n (l'année en cours n'est pas comptée).
 */

export const SCENARIOS = [
  { taux: 3, label: "Modéré" },
  { taux: 5, label: "Intermédiaire" },
  { taux: 7, label: "Élevé" },
] as const;

export type Taux = (typeof SCENARIOS)[number]["taux"];

export const TAUX_PAR_DEFAUT: Taux = 5;

export function isTaux(value: unknown): value is Taux {
  return SCENARIOS.some((scenario) => scenario.taux === value);
}

export interface Annee {
  annee: number; // 0 = aujourd'hui
  mensuel: number;
  annuel: number;
}

export interface Etude {
  taux: Taux;
  annees: Annee[]; // de 0 à 10
  aujourdhui: Annee;
  dans5: Annee;
  dans10: Annee;
  hausse5: number; // en fraction : 0.28 = +28 %
  hausse10: number;
  cumul5: number;
  cumul10: number;
}

export const MONTANT_MAX = 99999;

/** Montant mensuel saisi (« 150 », « 89,90 ») ; 0 si vide ou invalide. */
export function parseMontant(value: string): number {
  const number = Number.parseFloat(value.replace(",", ".").replace(/\s/g, ""));
  if (!Number.isFinite(number) || number < 0) return 0;
  return Math.min(number, MONTANT_MAX);
}

export function calculerEtude(elecMensuel: number, gazMensuel: number, taux: Taux): Etude {
  const actuel = Math.max(0, elecMensuel) + Math.max(0, gazMensuel);
  const croissance = 1 + taux / 100;
  const annees = Array.from({ length: 11 }, (_, annee) => {
    const mensuel = actuel * croissance ** annee;
    return { annee, mensuel, annuel: mensuel * 12 };
  });
  const cumul = (n: number) => annees.slice(1, n + 1).reduce((total, a) => total + a.annuel, 0);

  return {
    taux,
    annees,
    aujourdhui: annees[0],
    dans5: annees[5],
    dans10: annees[10],
    hausse5: croissance ** 5 - 1,
    hausse10: croissance ** 10 - 1,
    cumul5: cumul(5),
    cumul10: cumul(10),
  };
}

/** « 17 406 € » : arrondi à l'euro, séparateurs français. */
export function formatEuros(value: number): string {
  return `${Math.round(value).toLocaleString("fr-FR")} €`;
}

/** « +28 % » */
export function formatHausse(fraction: number): string {
  return `+${Math.round(fraction * 100)} %`;
}

export const MENTION_SIMULATION =
  "Simulation indicative à consommation constante, avec une hausse annuelle hypothétique appliquée dès la première année. Non contractuelle.";
