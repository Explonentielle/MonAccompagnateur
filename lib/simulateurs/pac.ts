/**
 * Rentabilité pompe à chaleur air-eau, eau chaude sanitaire (ECS) intégrée
 * (cahier des charges VA, page 3, § 2 à 4).
 * Qpac = puissance × jours × heures / SCOP ; Qecs = puissance × jours × heures / coefficient ECS ;
 * D0 = (Qpac + Qecs) × prix du kWh ; Après(n) = D0 × (1 + r_elec)^n ;
 * Avant(n) = G0 × (1 + r_gaz)^n + A0 × (1 + r_elec)^n ; économie = Avant − Après ;
 * cumul = somme des économies de t = 1 à n.
 * Aides (complément du 23/12/2026) : reste à charge TTC = prix total TTC − aides ;
 * gain net à n ans = cumul(n) − reste à charge ; retour sur investissement = première année
 * où le cumul atteint le reste à charge (0 si reste à charge nul ou négatif).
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
  resteACharge: number | null; // € TTC, prix total − aides ; null = prix pas encore saisi ; négatif possible
}

/**
 * Dimensionnement (cahier des charges du 23/12/2026, méthode G × V × ΔT) :
 * volume (m³) = surface × hauteur ; puissance (kW) = volume × G × ΔT ÷ 1000.
 * Indicatif : n'alimente pas le calcul de rentabilité (la puissance machine reste saisie à la main).
 */
export interface DimensionnementPac {
  volume: number | null; // null = surface ou hauteur manquante ou invalide
  puissance: number | null; // kW thermiques ; null = l'une des 4 valeurs manquante ou invalide
}

export function calculerDimensionnement(
  surface: number | null,
  hauteur: number | null,
  coefficientG: number | null,
  deltaT: number | null,
): DimensionnementPac {
  const valide = (value: number | null): value is number => value !== null && Number.isFinite(value) && value > 0;
  const volume = valide(surface) && valide(hauteur) ? surface * hauteur : null;
  const puissance = volume !== null && valide(coefficientG) && valide(deltaT) ? (volume * coefficientG * deltaT) / 1000 : null;
  return { volume, puissance };
}

/** Horizon de l'étude : au-delà, le retour sur investissement est « non atteint ». */
export const HORIZON_PAC = 20;

/** Reste à charge TTC = prix total TTC − aides (aides absentes = 0). Un solde négatif reste théorique. */
export function calculerResteACharge(prixTotal: number | null, aides: number | null): number | null {
  return prixTotal === null ? null : prixTotal - (aides ?? 0);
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
  gainNet: { 5: number | null; 10: number | null; 20: number | null };
  /** Année du retour sur investissement ; null = non atteint dans l'horizon (ou reste à charge non saisi). */
  retour: number | null;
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
  // cumuls[n] = économies cumulées de l'année 1 à n
  const cumuls = [0];
  for (let t = 1; t <= HORIZON_PAC; t++) cumuls.push(cumuls[t - 1] + avant(t) - apres(t));
  const cumulJusqua = (n: number) => cumuls[n];
  const cumul = { 5: cumulJusqua(5), 10: cumulJusqua(10), 20: cumulJusqua(20) };
  const reste = entree.resteACharge;
  const gain = (n: 5 | 10 | 20) => (reste === null ? null : cumul[n] - reste);
  let retour: number | null = null;
  if (reste !== null) {
    const annee = cumuls.findIndex((valeur) => valeur >= reste);
    retour = reste <= 0 ? 0 : annee === -1 ? null : annee;
  }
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
    gainNet: { 5: gain(5), 10: gain(10), 20: gain(20) },
    retour,
  };
}
