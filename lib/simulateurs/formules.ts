/**
 * Formules affichées sous les résultats (bouton « i ») : la règle du cahier des charges,
 * puis son application aux chiffres de l'étude quand ils sont connus. Pour justifier un résultat en rendez-vous.
 */
import type { DimensionnementPac, ResultatPac } from "./pac";
import { facteurCumul } from "./pv";
import type { ResultatPv } from "./pv";
import { formatDeuxDecimales, formatEurosCentimes, formatNombre, lireNombre } from "./saisie";
import type { SaisiePac, SaisiePv } from "./saisie";

const e = formatEurosCentimes;
const n = (value: number, precision: 2 | 4 = 2) => formatNombre(value, precision);

/** Valeur saisie lisible (finie), sinon null. */
function lu(value: string): number | null {
  const nombre = lireNombre(value);
  return nombre === null || !Number.isFinite(nombre) ? null : nombre;
}

/* ----------------------------- Photovoltaïque ----------------------------- */

export function formulesPv(saisie: SaisiePv, resultat: ResultatPv | null) {
  const production = lu(saisie.production);
  const prix = lu(saisie.prixKwh);
  const r = saisie.taux / 100;
  const investissement = lu(saisie.investissement);

  const cumul = (annees: 5 | 10 | 20) => [
    `Économies sur ${annees} ans = somme des économies des années 1 à ${annees}`,
    `= économie d'aujourd'hui × [(1 + hausse) + (1 + hausse)² + … + (1 + hausse)^${annees}]`,
    ...(resultat ? [`${e(resultat.economieInitiale)} × ${n(facteurCumul(saisie.taux, annees), 4)} = ${e(resultat.cumul[annees])}`] : []),
  ];

  return {
    production: [
      "Production en euros = production annuelle × prix du kWh TTC",
      ...(resultat && production !== null && prix !== null
        ? [`${n(production)} kWh × ${n(prix, 4)} €/kWh = ${e(resultat.economieInitiale)} / an`]
        : []),
    ],
    tableau: [
      "Économie de l'année n = économie d'aujourd'hui × (1 + hausse)ⁿ",
      `Hausse choisie : ${saisie.taux} % par an, appliquée dès la première année.`,
      ...(resultat ? [`Année 10 : ${e(resultat.economieInitiale)} × ${n((1 + r) ** 10, 4)} = ${e(resultat.economieAnnee[10])}`] : []),
    ],
    cumul: { 5: cumul(5), 10: cumul(10), 20: cumul(20) },
    bilan: [
      "Gain net = économies cumulées − investissement TTC (aides déduites)",
      ...(resultat && investissement !== null && resultat.gainNet[10] !== null && resultat.gainNet[20] !== null
        ? [
            `10 ans : ${e(resultat.cumul[10])} − ${e(investissement)} = ${e(resultat.gainNet[10])}`,
            `20 ans : ${e(resultat.cumul[20])} − ${e(investissement)} = ${e(resultat.gainNet[20])}`,
          ]
        : []),
    ],
  };
}

/* ---------------------------- Pompe à chaleur ----------------------------- */

export function formulesPac(
  saisie: SaisiePac,
  resultat: ResultatPac | null,
  dimensionnement: DimensionnementPac,
  reste: number | null,
) {
  const v = (champ: keyof SaisiePac) => lu(String(saisie[champ]));
  const surface = v("surface");
  const hauteur = v("hauteur");
  const g = v("coefficientG");
  const deltaT = v("deltaT");
  const prixTotal = v("prixTotal");
  const aides = v("aides") ?? 0;
  const prixKwh = v("prixKwh");

  const consommation = ["Chauffage = puissance × jours de chauffe × heures par jour ÷ SCOP"];
  consommation.push("Eau chaude = puissance × jours × heures par jour ÷ SCOP / COP ECS ; total = chauffage + eau chaude");
  if (resultat) {
    consommation.push(
      `Chauffage : ${n(v("puissance") ?? 0)} kW × ${n(v("jours") ?? 0)} j × ${n(v("heures") ?? 0)} h ÷ ${n(v("scop") ?? 0)} = ${n(resultat.consommationPac)} kWh`,
    );
    consommation.push(
      resultat.consommationEcs > 0
        ? `Eau chaude : ${n(v("ecsPuissance") ?? 0)} kW × ${n(v("ecsJours") ?? 0)} j × ${n(v("ecsHeures") ?? 0)} h ÷ ${n(v("ecsCoefficient") ?? 0)} = ${n(resultat.consommationEcs)} kWh`
        : "Eau chaude : non incluse (chauffage seul).",
    );
    consommation.push(`Total : ${n(resultat.consommationTotale)} kWh / an`);
  }

  const gain = (annees: 5 | 10 | 20) => {
    const valeur = resultat?.gainNet[annees];
    return [
      `Gain net à ${annees} ans = économies cumulées sur ${annees} ans − reste à charge TTC`,
      ...(resultat && reste !== null && valeur !== null && valeur !== undefined
        ? [`${e(resultat.cumul[annees])} − ${e(reste)} = ${e(valeur)}`]
        : []),
    ];
  };

  return {
    volume: [
      "Volume chauffé = surface chauffée × hauteur moyenne sous plafond",
      ...(dimensionnement.volume !== null && surface !== null && hauteur !== null
        ? [`${n(surface)} m² × ${n(hauteur)} m = ${n(dimensionnement.volume)} m³`]
        : []),
    ],
    puissance: [
      "Puissance (kW) = volume × coefficient G × ΔT ÷ 1 000",
      ...(dimensionnement.puissance !== null && dimensionnement.volume !== null && g !== null && deltaT !== null
        ? [`${n(dimensionnement.volume)} m³ × ${n(g)} × ${n(deltaT)} °C ÷ 1 000 = ${formatDeuxDecimales(dimensionnement.puissance)} kW`]
        : []),
      "Besoin de chauffage du logement (méthode G × V × ΔT), pas la puissance électrique absorbée.",
    ],
    consommation,
    depense: [
      "Dépense électrique = consommation totale × prix du kWh TTC",
      ...(resultat && prixKwh !== null
        ? [`${n(resultat.consommationTotale)} kWh × ${n(prixKwh, 4)} €/kWh = ${e(resultat.depenseElectrique)} / an`]
        : []),
    ],
    projection: [
      "Avant (année n) = gaz actuel × (1 + hausse gaz)ⁿ + électricité actuelle de l'eau chaude × (1 + hausse élec.)ⁿ",
      "Après (année n) = dépense électrique × (1 + hausse élec.)ⁿ",
      "Économie = avant − après ; cumul = somme des économies des années 1 à n.",
      `Hausses choisies : électricité ${saisie.tauxElec} %, gaz ${n(saisie.tauxGaz)} % par an, dès la première année.`,
    ],
    reste: [
      "Reste à charge TTC = prix total TTC − aides et primes",
      ...(reste !== null && prixTotal !== null ? [`${e(prixTotal)} − ${e(aides)} = ${e(reste)}`] : []),
    ],
    gain: { 5: gain(5), 10: gain(10), 20: gain(20) },
    retour: [
      "Première année où les économies cumulées atteignent le reste à charge.",
      "Immédiat si le reste à charge est nul ou négatif ; « non atteint » s'il n'est pas couvert en 20 ans.",
    ],
  };
}
