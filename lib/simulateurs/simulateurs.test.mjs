// Tests de référence du cahier des charges (page 4). Lancer : node --test lib/simulateurs/
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerPv, facteurCumul } from "./pv.ts";
import { calculerDimensionnement, calculerPac, calculerResteACharge } from "./pac.ts";

const proche = (actuel, attendu, tolerance = 0.01) =>
  assert.ok(Math.abs(actuel - attendu) <= tolerance, `${actuel} au lieu de ${attendu}`);

test("PV : repères à +5 %", () => {
  proche(1.05 ** 5, 1.2763, 0.0001);
  proche(facteurCumul(5, 5), 5.8019, 0.0001);
  proche(facteurCumul(5, 10), 13.2068, 0.0001);
  proche(facteurCumul(5, 20), 34.7193, 0.0001);
});

test("PV : cas de référence (6 600 kWh, 0,201 €/kWh, +5 %, 10 900 €)", () => {
  const r = calculerPv({ production: 6600, prixKwh: 0.201, taux: 5, investissement: 10900 });
  proche(r.economieInitiale, 1326.6);
  proche(r.cumul[10], 17520.12);
  proche(r.cumul[20], 46058.56);
  proche(r.gainNet[10], 6620.12);
  proche(r.gainNet[20], 35158.56);
});

test("PV : sans investissement, pas de gain net", () => {
  const r = calculerPv({ production: 6600, prixKwh: 0.201, taux: 5, investissement: null });
  assert.equal(r.gainNet[10], null);
});

const pacReference = {
  puissance: 12,
  scop: 4.5,
  jours: 180,
  heures: 6,
  ecs: { puissance: 2.4, jours: 365, heures: 1.5, coefficient: 3.15 },
  prixKwh: 0.201,
  gazActuel: 2500,
  elecEcsActuelle: 0,
  tauxElec: 5,
  tauxGaz: 7.2,
  resteACharge: 3900,
};

test("PAC : cas de référence (12 kW, SCOP 4,5, ECS 3,15, gaz 2 500 €, +5 % / +7,2 %, 3 900 €)", () => {
  const r = calculerPac(pacReference);
  proche(r.consommationEcs, 417.14);
  proche(r.consommationTotale, 3297.14);
  proche(r.depenseElectrique, 662.73);
  proche(r.cumul[10], 28627.25);
  proche(r.cumul[20], 89287.99);
  proche(r.gainNet[10], 24727.25);
  proche(r.gainNet[20], 85387.99);
});

test("PAC : ECS avec un ballon électrique (coefficient 1)", () => {
  const r = calculerPac({ ...pacReference, ecs: { ...pacReference.ecs, coefficient: 1 } });
  proche(r.consommationEcs, 1314);
});

test("PAC : sans ECS, chauffage seul et dépense ECS actuelle exclue", () => {
  const r = calculerPac({ ...pacReference, ecs: null, elecEcsActuelle: 500 });
  proche(r.consommationEcs, 0);
  proche(r.consommationTotale, 2880);
  proche(r.lignes[0].avant, 2500);
});

test("PAC : gains négatifs conservés", () => {
  const r = calculerPac({ ...pacReference, resteACharge: 200000 });
  assert.ok(r.gainNet[20] < 0);
});

// Complément « Ajout des aides » du 23/12/2026, § 04 Recette développeur.
test("PAC aides : reste à charge = prix total − aides", () => {
  assert.equal(calculerResteACharge(11500, 7600), 3900);
  assert.equal(calculerResteACharge(11500, 0), 11500);
  assert.equal(calculerResteACharge(11500, null), 11500);
  assert.equal(calculerResteACharge(11500, 11500), 0);
  assert.equal(calculerResteACharge(11500, 12000), -500);
  assert.equal(calculerResteACharge(null, 7600), null);
});

test("PAC aides : cas de référence (prix 11 500 €, aides 7 600 €)", () => {
  const r = calculerPac({ ...pacReference, resteACharge: calculerResteACharge(11500, 7600) });
  proche(r.cumul[5], 11628.53);
  proche(r.cumul[10], 28627.25);
  proche(r.cumul[20], 89287.99);
  proche(r.gainNet[5], 7728.53);
  proche(r.gainNet[10], 24727.25);
  proche(r.gainNet[20], 85387.99);
  assert.equal(r.retour, 2);
});

test("PAC aides : retour immédiat si reste à charge nul ou négatif, non atteint au-delà de 20 ans", () => {
  assert.equal(calculerPac({ ...pacReference, resteACharge: 0 }).retour, 0);
  assert.equal(calculerPac({ ...pacReference, resteACharge: -500 }).retour, 0);
  assert.equal(calculerPac({ ...pacReference, resteACharge: 200000 }).retour, null);
  assert.equal(calculerPac({ ...pacReference, resteACharge: null }).gainNet[5], null);
});

// Cahier « Dimensionnement PAC air-eau » du 23/12/2026 : exemple 120 × 2,50 = 300 m³ ; 300 × 1,20 × 25 = 9 000 W.
test("PAC dimensionnement : exemple du cahier (120 m², 2,50 m, G 1,20, ΔT 25)", () => {
  const d = calculerDimensionnement(120, 2.5, 1.2, 25);
  proche(d.volume, 300);
  proche(d.puissance, 9);
});

test("PAC dimensionnement : valeur manquante ou invalide → résultat concerné à compléter", () => {
  assert.deepEqual(calculerDimensionnement(null, null, null, null), { volume: null, puissance: null });
  // Volume calculable dès que surface et hauteur sont positives ; puissance seulement avec les 4 valeurs.
  assert.deepEqual(calculerDimensionnement(120, 2.5, null, 25), { volume: 300, puissance: null });
  assert.deepEqual(calculerDimensionnement(120, null, 1.2, 25), { volume: null, puissance: null });
  assert.deepEqual(calculerDimensionnement(120, 2.5, 1.2, 0), { volume: 300, puissance: null });
  assert.deepEqual(calculerDimensionnement(-120, 2.5, 1.2, 25), { volume: null, puissance: null });
  assert.deepEqual(calculerDimensionnement(120, 2.5, Number.NaN, 25), { volume: 300, puissance: null });
});
