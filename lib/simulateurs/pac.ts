/**
 * Rentabilité pompe à chaleur air-eau, eau chaude sanitaire (ECS) intégrée
 * (cahier des charges VA, page 3, § 2 à 4).
 * Qpac = puissance × jours × heures / SCOP ; Qecs = puissance × jours × heures / coefficient ECS ;
 * D0 = (Qpac + Qecs) × prix du kWh ; Après(n) = D0 × (1 + r_elec)^n ;
 * Avant(n) = G0 × (1 + r_gaz)^n + A0 × (1 + r_elec)^n ; économie = Avant − Après ;
 * cumul = somme des économies de t = 1 à n ; gain net = cumul − investissement net global TTC.
 * Sans ECS (4 champs vides), A0 est exclu : calcul chauffage seul.
 * Fichier sans import : il est aussi exécuté tel quel par les tests (node --test).
 */

export const TAUX_ELEC_PAC = [3, 5, 7] as const;
export type TauxElecPac = (typeof TAUX_ELEC_PAC)[number];
export const TAUX_ELEC_PAC_DEFAUT: TauxElecPac = 5;

export const TAUX_GAZ_PAC = [3, 5, 7, 7.2] as const;
export type TauxGazPac = (typeof TAUX_GAZ_PAC)[number];
export const TAUX_GAZ_PAC_DEFAUT: TauxGazPac = 7.2;

export interface EcsPac {
  puissance: number; // kW thermique équivalente
  jours: number; // jours / an
  heures: number; // heures équivalentes / jour
  coefficient: number; // 1 pour un ballon électrique, ex. 3,15 pour un thermodynamique
}

export interface EntreePac {
  puissance: number; // kW thermique PAC
  scop: number;
  jours: number; // jours de chauffe / an
  heures: number; // heures équivalentes / jour
  ecs: EcsPac | null; // null = 4 champs ECS vides
  prixKwh: number; // €/kWh électrique TTC
  gazActuel: number; // G0, €/an (usages remplacés)
  elecEcsActuelle: number; // A0, €/an (ignorée sans ECS)
  tauxElec: TauxElecPac;
  tauxGaz: TauxGazPac;
  investissement: number | null; // € TTC net global, null = pas encore saisi
}

export interface LignePac {
  annee: number; // 0 = aujourd'hui
  avant: number;
  apres: number;
  economie: number;
  cumul: number | null; // null aujourd'hui
}

export interface ResultatPac {
  consommationPac: number; // kWh/an
  consommationEcs: number; // kWh/an
  consommationTotale: number; // kWh/an
  depenseElectrique: number; // D0, €/an
  lignes: LignePac[]; // aujourd'hui, 5, 10, 20 ans
  cumul: { 5: number; 10: number; 20: number };
  gainNet: { 10: number | null; 20: number | null };
}

export function calculerPac(entree: EntreePac): ResultatPac {
  const consommationPac = (entree.puissance * entree.jours * entree.heures) / entree.scop;
  const consommationEcs = entree.ecs
    ? (entree.ecs.puissance * entree.ecs.jours * entree.ecs.heures) / entree.ecs.coefficient
    : 0;
  const consommationTotale = consommationPac + consommationEcs;
  const d0 = consommationTotale * entree.prixKwh;
  const a0 = entree.ecs ? entree.elecEcsActuelle : 0;
  const elec = 1 + entree.tauxElec / 100;
  const gaz = 1 + entree.tauxGaz / 100;

  const avant = (n: number) => entree.gazActuel * gaz ** n + a0 * elec ** n;
  const apres = (n: number) => d0 * elec ** n;
  const cumulJusqua = (n: number) => {
    let total = 0;
    for (let t = 1; t <= n; t++) total += avant(t) - apres(t);
    return total;
  };
  const cumul = { 5: cumulJusqua(5), 10: cumulJusqua(10), 20: cumulJusqua(20) };
  const lignes = [0, 5, 10, 20].map((annee) => ({
    annee,
    avant: avant(annee),
    apres: apres(annee),
    economie: avant(annee) - apres(annee),
    cumul: annee === 0 ? null : cumulJusqua(annee),
  }));

  return {
    consommationPac,
    consommationEcs,
    consommationTotale,
    depenseElectrique: d0,
    lignes,
    cumul,
    gainNet: {
      10: entree.investissement === null ? null : cumul[10] - entree.investissement,
      20: entree.investissement === null ? null : cumul[20] - entree.investissement,
    },
  };
}
