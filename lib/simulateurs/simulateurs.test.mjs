// Tests de référence du cahier des charges (page 4). Lancer : node --test lib/simulateurs/
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerPv, facteurCumul } from "./pv.ts";
import { calculerPac } from "./pac.ts";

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
  investissement: 3900,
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
  const r = calculerPac({ ...pacReference, investissement: 200000 });
  assert.ok(r.gainNet[20] < 0);
});
