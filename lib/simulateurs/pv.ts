/**
 * Rentabilité photovoltaïque (cahier des charges VA, page 3, § 1).
 * Q = production annuelle (kWh/an), p = prix TTC du kWh, r = hausse annuelle de l'électricité.
 * E0 = Q × p ; E(n) = E0 × (1 + r)^n ; cumul C(n) = E0 × Σ (1 + r)^t pour t = 1 à n ;
 * gain net à n ans = C(n) − investissement TTC. Production valorisée en totalité, constante.
 * Fichier sans import : il est aussi exécuté tel quel par les tests (node --test).
 */

export const TAUX_ELEC_PV = [3, 5, 7] as const;
export type TauxElecPv = (typeof TAUX_ELEC_PV)[number];
export const TAUX_ELEC_PV_DEFAUT: TauxElecPv = 5;

export const HORIZONS = [5, 10, 20] as const;

export interface EntreePv {
  production: number; // kWh/an
  prixKwh: number; // €/kWh TTC
  taux: TauxElecPv; // % par an
  investissement: number | null; // € TTC, null = pas encore saisi
}

export interface ResultatPv {
  economieInitiale: number; // E0, €/an
  economieAnnee: { 5: number; 10: number; 20: number };
  cumul: { 5: number; 10: number; 20: number };
  gainNet: { 10: number | null; 20: number | null };
}

/** Somme des (1 + r)^t pour t = 1 à n. */
export function facteurCumul(taux: number, n: number): number {
  const croissance = 1 + taux / 100;
  let total = 0;
  for (let t = 1; t <= n; t++) total += croissance ** t;
  return total;
}

export function calculerPv({ production, prixKwh, taux, investissement }: EntreePv): ResultatPv {
  const e0 = production * prixKwh;
  const croissance = 1 + taux / 100;
  const cumul = { 5: e0 * facteurCumul(taux, 5), 10: e0 * facteurCumul(taux, 10), 20: e0 * facteurCumul(taux, 20) };
  return {
    economieInitiale: e0,
    economieAnnee: { 5: e0 * croissance ** 5, 10: e0 * croissance ** 10, 20: e0 * croissance ** 20 },
    cumul,
    gainNet: {
      10: investissement === null ? null : cumul[10] - investissement,
      20: investissement === null ? null : cumul[20] - investissement,
    },
  };
}
