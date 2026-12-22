/**
 * Saisie des simulateurs photovoltaïque et pompe à chaleur : lecture des nombres (virgule acceptée),
 * contrôles du cahier des charges, et résumé commun à l'écran, au PDF, au partage et à l'email.
 */
import { calculerPac, TAUX_ELEC_PAC, TAUX_ELEC_PAC_DEFAUT, TAUX_GAZ_PAC, TAUX_GAZ_PAC_DEFAUT } from "./pac";
import type { EntreePac, ResultatPac, TauxElecPac, TauxGazPac } from "./pac";
import { calculerPv, TAUX_ELEC_PV, TAUX_ELEC_PV_DEFAUT } from "./pv";
import type { EntreePv, ResultatPv, TauxElecPv } from "./pv";

export type TypeSimulateur = "pv" | "pac";
export type TypeEtude = "consommation" | TypeSimulateur;

export const TYPES_ETUDE: { value: TypeEtude; label: string; court: string }[] = [
  { value: "consommation", label: "Étude consommation", court: "Consommation" },
  { value: "pv", label: "Rentabilité photovoltaïque", court: "Photovoltaïque" },
  { value: "pac", label: "Rentabilité PAC air-eau", court: "Pompe à chaleur" },
];

export function isTypeEtude(value: unknown): value is TypeEtude {
  return TYPES_ETUDE.some((type) => type.value === value);
}

/* --------------------------------- Nombres -------------------------------- */

/** « 4,5 », « 6 600 », « 0.201 » → nombre ; vide → null ; illisible → NaN. */
export function lireNombre(value: string): number | null {
  const clean = value.replace(/[\s  ]/g, "").replace(",", ".");
  if (clean === "") return null;
  return /^-?\d*\.?\d+$/.test(clean) ? Number(clean) : Number.NaN;
}

/** Montant ou quantité pour un champ : « 4,5 ». */
export function nombreVersChamp(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? "" : String(value).replace(".", ",");
}

const euros2 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const decimales2 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const decimales4 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 4 });

/** « 1 326,60 € » : précision conservée dans les calculs, arrondi au centime à l'affichage. */
export function formatEurosCentimes(value: number): string {
  return `${euros2.format(value)} €`;
}

/** « 3 297,14 » ; jusqu'à 4 décimales pour un prix au kWh (« 0,2015 »). */
export function formatNombre(value: number, precision: 2 | 4 = 2): string {
  return (precision === 4 ? decimales4 : decimales2).format(value);
}

/* ------------------------------- Contrôles -------------------------------- */

type Regle = { min?: number; minExclu?: boolean; max?: number; requis?: boolean };

/** Message d'erreur pour une valeur saisie, ou null si elle est acceptable. */
function controler(value: string, regle: Regle): string | null {
  const nombre = lireNombre(value);
  if (nombre === null) return regle.requis ? "À renseigner." : null;
  if (Number.isNaN(nombre)) return "Nombre attendu (ex. 4,5).";
  if (regle.min !== undefined && (regle.minExclu ? nombre <= regle.min : nombre < regle.min)) {
    return regle.minExclu ? "Doit être supérieur à 0." : "Ne peut pas être négatif.";
  }
  if (regle.max !== undefined && nombre > regle.max) return `${formatNombre(regle.max)} au maximum.`;
  return null;
}

const POSITIF: Regle = { min: 0, minExclu: true };
const POSITIF_OU_NUL: Regle = { min: 0 };
const JOURS: Regle = { min: 0, minExclu: true, max: 365 };
const HEURES: Regle = { min: 0, minExclu: true, max: 24 };

/* ----------------------------- Photovoltaïque ----------------------------- */

export interface SaisiePv {
  puissance: string; // kWc, informatif
  panneaux: string; // informatif
  garantie: string; // ans, informatif
  production: string; // kWh/an
  prixKwh: string; // €/kWh TTC
  investissement: string; // € TTC
  taux: TauxElecPv;
}

export const SAISIE_PV_VIDE: SaisiePv = {
  puissance: "",
  panneaux: "",
  garantie: "",
  production: "",
  prixKwh: "",
  investissement: "",
  taux: TAUX_ELEC_PV_DEFAUT,
};

export type ErreursPv = Partial<Record<Exclude<keyof SaisiePv, "taux">, string>>;

export function analyserPv(saisie: SaisiePv): { entree: EntreePv | null; erreurs: ErreursPv } {
  const erreurs: ErreursPv = {};
  const regles: [Exclude<keyof SaisiePv, "taux">, Regle][] = [
    ["puissance", POSITIF],
    ["panneaux", POSITIF],
    ["garantie", POSITIF],
    ["production", POSITIF],
    ["prixKwh", POSITIF],
    ["investissement", POSITIF_OU_NUL],
  ];
  for (const [champ, regle] of regles) {
    const erreur = controler(saisie[champ], regle);
    if (erreur) erreurs[champ] = erreur;
  }
  const production = lireNombre(saisie.production);
  const prixKwh = lireNombre(saisie.prixKwh);
  const investissement = lireNombre(saisie.investissement);
  const complet = production !== null && prixKwh !== null;
  if (!complet || Object.keys(erreurs).length > 0) return { entree: null, erreurs };
  return { entree: { production, prixKwh, taux: saisie.taux, investissement }, erreurs };
}

/** Relit une saisie enregistrée (colonne `donnees`), en ignorant ce qui n'est pas attendu. */
export function saisiePvDepuis(donnees: unknown): SaisiePv {
  const source = (donnees && typeof donnees === "object" ? donnees : {}) as Record<string, unknown>;
  const texte = (key: keyof SaisiePv) => (typeof source[key] === "string" ? (source[key] as string).slice(0, 30) : "");
  const taux = TAUX_ELEC_PV.find((t) => t === source.taux) ?? TAUX_ELEC_PV_DEFAUT;
  return {
    puissance: texte("puissance"),
    panneaux: texte("panneaux"),
    garantie: texte("garantie"),
    production: texte("production"),
    prixKwh: texte("prixKwh"),
    investissement: texte("investissement"),
    taux,
  };
}

/* ---------------------------- Pompe à chaleur ----------------------------- */

export interface SaisiePac {
  puissance: string; // kW
  scop: string;
  jours: string;
  heures: string;
  ecsPuissance: string; // kW
  ecsJours: string;
  ecsHeures: string;
  ecsCoefficient: string;
  prixKwh: string; // €/kWh TTC
  gazActuel: string; // €/an
  elecEcsActuelle: string; // €/an
  investissement: string; // € TTC net global
  tauxElec: TauxElecPac;
  tauxGaz: TauxGazPac;
}

export const SAISIE_PAC_VIDE: SaisiePac = {
  puissance: "",
  scop: "",
  jours: "",
  heures: "",
  ecsPuissance: "",
  ecsJours: "",
  ecsHeures: "",
  ecsCoefficient: "",
  prixKwh: "",
  gazActuel: "",
  elecEcsActuelle: "",
  investissement: "",
  tauxElec: TAUX_ELEC_PAC_DEFAUT,
  tauxGaz: TAUX_GAZ_PAC_DEFAUT,
};

type ChampPac = Exclude<keyof SaisiePac, "tauxElec" | "tauxGaz">;
export type ErreursPac = Partial<Record<ChampPac, string>>;

export const CHAMPS_ECS: ChampPac[] = ["ecsPuissance", "ecsJours", "ecsHeures", "ecsCoefficient"];

export type EtatEcs = "vide" | "partiel" | "complet";

/** ECS : 4 champs vides = chauffage seul ; partiellement remplis = données manquantes à demander. */
export function etatEcs(saisie: SaisiePac): EtatEcs {
  const remplis = CHAMPS_ECS.filter((champ) => saisie[champ].trim() !== "").length;
  return remplis === 0 ? "vide" : remplis === CHAMPS_ECS.length ? "complet" : "partiel";
}

export function analyserPac(saisie: SaisiePac): { entree: EntreePac | null; erreurs: ErreursPac; ecs: EtatEcs } {
  const ecs = etatEcs(saisie);
  const erreurs: ErreursPac = {};
  const regles: [ChampPac, Regle][] = [
    ["puissance", POSITIF],
    ["scop", POSITIF],
    ["jours", JOURS],
    ["heures", HEURES],
    ["ecsPuissance", { ...POSITIF, requis: ecs === "partiel" }],
    ["ecsJours", { ...JOURS, requis: ecs === "partiel" }],
    ["ecsHeures", { ...HEURES, requis: ecs === "partiel" }],
    ["ecsCoefficient", { ...POSITIF, requis: ecs === "partiel" }],
    ["prixKwh", POSITIF],
    ["gazActuel", POSITIF_OU_NUL],
    ["elecEcsActuelle", POSITIF_OU_NUL],
    ["investissement", POSITIF_OU_NUL],
  ];
  for (const [champ, regle] of regles) {
    const erreur = controler(saisie[champ], regle);
    if (erreur) erreurs[champ] = erreur;
  }

  const n = (champ: ChampPac) => lireNombre(saisie[champ]);
  const requis: ChampPac[] = ["puissance", "scop", "jours", "heures", "prixKwh", "gazActuel"];
  const complet = requis.every((champ) => n(champ) !== null) && ecs !== "partiel";
  if (!complet || Object.keys(erreurs).length > 0) return { entree: null, erreurs, ecs };

  const valeur = (champ: ChampPac) => n(champ) ?? 0;
  return {
    ecs,
    erreurs,
    entree: {
      puissance: valeur("puissance"),
      scop: valeur("scop"),
      jours: valeur("jours"),
      heures: valeur("heures"),
      ecs:
        ecs === "complet"
          ? {
              puissance: valeur("ecsPuissance"),
              jours: valeur("ecsJours"),
              heures: valeur("ecsHeures"),
              coefficient: valeur("ecsCoefficient"),
            }
          : null,
      prixKwh: valeur("prixKwh"),
      gazActuel: valeur("gazActuel"),
      elecEcsActuelle: valeur("elecEcsActuelle"),
      tauxElec: saisie.tauxElec,
      tauxGaz: saisie.tauxGaz,
      investissement: n("investissement"),
    },
  };
}

export function saisiePacDepuis(donnees: unknown): SaisiePac {
  const source = (donnees && typeof donnees === "object" ? donnees : {}) as Record<string, unknown>;
  const texte = (key: ChampPac) => (typeof source[key] === "string" ? (source[key] as string).slice(0, 30) : "");
  const champs = Object.keys(SAISIE_PAC_VIDE).filter((key) => key !== "tauxElec" && key !== "tauxGaz") as ChampPac[];
  return {
    ...(Object.fromEntries(champs.map((champ) => [champ, texte(champ)])) as Record<ChampPac, string>),
    tauxElec: TAUX_ELEC_PAC.find((t) => t === source.tauxElec) ?? TAUX_ELEC_PAC_DEFAUT,
    tauxGaz: TAUX_GAZ_PAC.find((t) => t === source.tauxGaz) ?? TAUX_GAZ_PAC_DEFAUT,
  };
}

/* ------------------------------ Résumé commun ----------------------------- */

export interface ResumeEtude {
  titre: string;
  /** Tableaux du PDF et de l'email : titre de section + lignes [libellé, valeur]. */
  sections: { titre: string; lignes: [string, string][] }[];
  /** Les chiffres clés, mis en avant (gain net). */
  cles: [string, string][];
  hypotheses: string[];
  limite: string;
}

export const LIMITE_PV =
  "Projection haute à production constante, sans entretien ni remplacement. Économies réelles non garanties.";
export const LIMITE_PAC =
  "Estimation à performances constantes, sans frais d'entretien, de financement ni de remplacement. Seuls les usages remplacés sont comptés. Économies réelles non garanties.";

const signe = (value: number) => (value < 0 ? `${formatEurosCentimes(value)} (perte)` : formatEurosCentimes(value));

export function resumerPv(saisie: SaisiePv, resultat: ResultatPv | null): ResumeEtude {
  const projet: [string, string][] = [];
  const ajouter = (label: string, value: string, unite: string, precision: 2 | 4 = 2) => {
    const nombre = lireNombre(value);
    if (nombre !== null && Number.isFinite(nombre)) projet.push([label, `${formatNombre(nombre, precision)}${unite}`]);
  };
  ajouter("Puissance installée", saisie.puissance, " kWc");
  ajouter("Nombre de panneaux", saisie.panneaux, "");
  ajouter("Garantie", saisie.garantie, " ans");
  ajouter("Production annuelle estimée", saisie.production, " kWh/an");
  ajouter("Prix actuel du kWh TTC", saisie.prixKwh, " €/kWh", 4);
  const investissement = lireNombre(saisie.investissement);

  const sections: ResumeEtude["sections"] = [{ titre: "Votre projet", lignes: projet }];
  const cles: [string, string][] = [];
  if (resultat) {
    sections.push({
      titre: "Économies d'électricité",
      lignes: [
        ["Aujourd'hui", `${formatEurosCentimes(resultat.economieInitiale)} / an`],
        ["Année 5", `${formatEurosCentimes(resultat.economieAnnee[5])} / an`],
        ["Année 10", `${formatEurosCentimes(resultat.economieAnnee[10])} / an`],
        ["Année 20", `${formatEurosCentimes(resultat.economieAnnee[20])} / an`],
        ["Économies cumulées sur 5 ans", formatEurosCentimes(resultat.cumul[5])],
        ["Économies cumulées sur 10 ans", formatEurosCentimes(resultat.cumul[10])],
        ["Économies cumulées sur 20 ans", formatEurosCentimes(resultat.cumul[20])],
      ],
    });
    if (investissement !== null && resultat.gainNet[10] !== null && resultat.gainNet[20] !== null) {
      sections.push({
        titre: "Bilan global",
        lignes: [["Investissement TTC", formatEurosCentimes(investissement)]],
      });
      cles.push(["Gain net estimé à 10 ans", signe(resultat.gainNet[10])], ["Gain net estimé à 20 ans", signe(resultat.gainNet[20])]);
    }
  }
  return {
    titre: "Étude photovoltaïque",
    sections,
    cles,
    hypotheses: [
      `Hausse annuelle de l'électricité : ${saisie.taux} % par an, appliquée dès la première année.`,
      "Production valorisée en totalité au prix du kWh TTC, constante sur toute la période.",
      "Investissement saisi net des aides éventuelles.",
    ],
    limite: LIMITE_PV,
  };
}

export function resumerPac(saisie: SaisiePac, resultat: ResultatPac | null, ecs: EtatEcs): ResumeEtude {
  const projet: [string, string][] = [];
  const ajouter = (label: string, value: string, unite: string, precision: 2 | 4 = 2) => {
    const nombre = lireNombre(value);
    if (nombre !== null && Number.isFinite(nombre)) projet.push([label, `${formatNombre(nombre, precision)}${unite}`]);
  };
  ajouter("Puissance thermique PAC", saisie.puissance, " kW");
  ajouter("SCOP PAC", saisie.scop, "");
  ajouter("Jours de chauffe", saisie.jours, " j/an");
  ajouter("Heures par jour", saisie.heures, " h");
  if (ecs === "complet") {
    ajouter("Eau chaude : puissance", saisie.ecsPuissance, " kW");
    ajouter("Eau chaude : jours", saisie.ecsJours, " j/an");
    ajouter("Eau chaude : heures par jour", saisie.ecsHeures, " h");
    ajouter("Eau chaude : SCOP / COP", saisie.ecsCoefficient, "");
  }
  ajouter("Prix du kWh électrique TTC", saisie.prixKwh, " €/kWh", 4);
  ajouter("Gaz actuel (usages remplacés)", saisie.gazActuel, " €/an");
  if (ecs === "complet") ajouter("Électricité actuelle de l'eau chaude", saisie.elecEcsActuelle, " €/an");
  const investissement = lireNombre(saisie.investissement);

  const sections: ResumeEtude["sections"] = [{ titre: "Votre projet", lignes: projet }];
  const cles: [string, string][] = [];
  if (resultat) {
    sections.push({
      titre: "Dépense énergétique globale",
      lignes: [
        ["Consommation PAC + eau chaude", `${formatNombre(resultat.consommationTotale)} kWh/an`],
        ["Dépense électrique totale", `${formatEurosCentimes(resultat.depenseElectrique)} / an`],
      ],
    });
    const libelle = (annee: number) => (annee === 0 ? "Aujourd'hui" : `Dans ${annee} ans`);
    sections.push({
      titre: "Projection des économies (avant / après / économie / cumul)",
      lignes: resultat.lignes.map((ligne) => [
        libelle(ligne.annee),
        `${formatEurosCentimes(ligne.avant)} / ${formatEurosCentimes(ligne.apres)} / ${formatEurosCentimes(ligne.economie)}${
          ligne.cumul === null ? "" : ` / ${formatEurosCentimes(ligne.cumul)}`
        }`,
      ]),
    });
    if (investissement !== null && resultat.gainNet[10] !== null && resultat.gainNet[20] !== null) {
      sections.push({ titre: "Investissement", lignes: [["Investissement net global TTC", formatEurosCentimes(investissement)]] });
      cles.push(["Gain net à 10 ans", signe(resultat.gainNet[10])], ["Gain net à 20 ans", signe(resultat.gainNet[20])]);
    }
  }
  return {
    titre: "Rentabilité pompe à chaleur",
    sections,
    cles,
    hypotheses: [
      `Hausse annuelle de l'électricité : ${saisie.tauxElec} % ; du gaz : ${formatNombre(saisie.tauxGaz)} %, appliquées dès la première année.`,
      ecs === "complet"
        ? "Chauffage et eau chaude sanitaire : une seule facture électrique projetée."
        : "Chauffage seul : aucune eau chaude sanitaire incluse dans l'étude.",
      "Heures de chauffe exprimées en heures équivalentes à pleine puissance.",
      "Investissement net global TTC (chauffage et eau chaude installés), aides éventuelles déduites.",
    ],
    limite: LIMITE_PAC,
  };
}

/** Résumé d'une étude enregistrée (PDF côté serveur, email, liste). */
export function resumerDepuisDonnees(type: TypeSimulateur, donnees: unknown) {
  if (type === "pv") {
    const saisie = saisiePvDepuis(donnees);
    const { entree } = analyserPv(saisie);
    const resultat = entree ? calculerPv(entree) : null;
    return { resume: resumerPv(saisie, resultat), resultat };
  }
  const saisie = saisiePacDepuis(donnees);
  const { entree, ecs } = analyserPac(saisie);
  const resultat = entree ? calculerPac(entree) : null;
  return { resume: resumerPac(saisie, resultat, ecs), resultat };
}
