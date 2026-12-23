"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { SCENARIOS, formatEuros, formatHausse } from "@/lib/etude";
import type { Etude, Taux } from "@/lib/etude";
import { formatNombre } from "@/lib/simulateurs/saisie";
import { Formule } from "./simulateur-ui";

export interface EtudeSaisie {
  elec: string;
  gaz: string;
  taux: Taux;
}

/** Garde chiffres et un séparateur décimal, 7 caractères au plus. */
function cleanMontant(value: string): string {
  const cleaned = value.replace(/[^\d,.]/g, "").replace(".", ",");
  const [entier, ...decimales] = cleaned.split(",");
  return (decimales.length ? `${entier},${decimales.join("").slice(0, 2)}` : entier).slice(0, 8);
}

function MontantInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="text-xs font-semibold text-white/70">
        {label}
      </label>
      <div className="relative mt-1">
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={value}
          onChange={(event) => onChange(cleanMontant(event.target.value))}
          className="h-[3.25rem] w-full rounded-2xl border-0 bg-white pl-4 pr-8 text-xl font-extrabold text-secondary outline-none focus:ring-4 focus:ring-primary-light/60"
        />
        <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-bold text-black/45">
          €
        </span>
      </div>
    </div>
  );
}

/**
 * Écran de résultats (maquette A « tableau de bord ») : saisie et cumuls à gauche,
 * trois échéances et histogramme des dix prochaines années à droite.
 */
export default function EtudeResultats({
  saisie,
  etude,
  onChange,
  titre = "Combien vous coûtera votre énergie demain ?",
  idPrefix = "etude",
  formules = false,
  children,
}: {
  saisie: EtudeSaisie;
  etude: Etude;
  onChange: (saisie: EtudeSaisie) => void;
  titre?: string;
  idPrefix?: string;
  /** Espace pro : lien « Comment est-ce calculé ? » avec les formules appliquées aux chiffres saisis. */
  formules?: boolean;
  /** Contenu ajouté sous l'histogramme (boutons d'action, appel au contact…). */
  children?: ReactNode;
}) {
  const [anneeChoisie, setAnneeChoisie] = useState(10);
  const max = etude.dans10.annuel || 1;
  const periodes = [
    { label: "Aujourd’hui", badge: "Actuel", annee: etude.aujourdhui },
    { label: "Dans 5 ans", badge: formatHausse(etude.hausse5), annee: etude.dans5 },
    { label: "Dans 10 ans", badge: formatHausse(etude.hausse10), annee: etude.dans10 },
  ];
  const choisie = etude.annees[anneeChoisie];
  const libelleAnnee = (annee: number) => (annee === 0 ? "Aujourd’hui" : `Dans ${annee} an${annee > 1 ? "s" : ""}`);

  return (
    <div className="isolate grid overflow-hidden rounded-[2rem] shadow-2xl shadow-black/10 ring-1 ring-black/[0.06] lg:grid-cols-[20rem_minmax(0,1fr)]">
      {/* Saisie et cumuls */}
      <div className="relative flex flex-col gap-6 overflow-hidden bg-secondary p-6 text-white sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-primary/45 blur-[90px]" />
        <h2 className="relative text-2xl font-extrabold leading-tight tracking-tight">{titre}</h2>

        <div className="relative space-y-5">
          <fieldset>
            <legend className="text-xs font-bold uppercase tracking-[0.12em] text-white/80">Vos factures mensuelles</legend>
            <div className="mt-2 flex gap-3">
              <MontantInput
                id={`${idPrefix}-elec`}
                label="Électricité"
                value={saisie.elec}
                onChange={(elec) => onChange({ ...saisie, elec })}
              />
              <MontantInput
                id={`${idPrefix}-gaz`}
                label="Gaz"
                value={saisie.gaz}
                onChange={(gaz) => onChange({ ...saisie, gaz })}
              />
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-bold uppercase tracking-[0.12em] text-white/80">
              Hausse annuelle du prix de l&apos;énergie
            </legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {SCENARIOS.map((scenario) => {
                const actif = scenario.taux === saisie.taux;
                return (
                  <button
                    key={scenario.taux}
                    type="button"
                    aria-pressed={actif}
                    onClick={() => onChange({ ...saisie, taux: scenario.taux })}
                    className={`flex h-[3.25rem] flex-col items-center justify-center rounded-2xl border text-white transition-colors ${
                      actif ? "border-primary bg-primary-dark" : "border-white/30 hover:bg-white/10"
                    }`}
                  >
                    <span className="text-lg font-extrabold leading-tight">{scenario.taux}&nbsp;%</span>
                    <span className="text-[11px] font-bold">{scenario.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div className="relative mt-auto space-y-4 rounded-3xl bg-primary-dark p-5" aria-live="polite">
          <div>
            <p className="text-sm font-bold">Dépenses cumulées sur 5 ans</p>
            <p className="text-[2.6rem] font-extrabold leading-tight tracking-tight tabular-nums">{formatEuros(etude.cumul5)}</p>
          </div>
          <div className="h-px bg-white/30" />
          <div>
            <p className="text-sm font-bold">Dépenses cumulées sur 10 ans</p>
            <p className="text-[3rem] font-extrabold leading-tight tracking-tight tabular-nums">{formatEuros(etude.cumul10)}</p>
          </div>
        </div>
      </div>

      {/* Échéances et histogramme */}
      <div className="flex min-w-0 flex-col gap-5 bg-[#f4f7f3] p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          {periodes.map((periode) => (
            <div key={periode.label} className="rounded-3xl border border-black/[0.07] bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-extrabold">{periode.label}</p>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-extrabold text-primary-dark">
                  {periode.badge}
                </span>
              </div>
              <p className="mt-2 text-[2.6rem] font-extrabold leading-tight tracking-tight tabular-nums">
                {formatEuros(periode.annee.mensuel)}
                <span className="ml-1.5 text-sm font-semibold tracking-normal text-black/55">/ mois</span>
              </p>
              <p className="mt-1 text-lg font-extrabold text-primary-dark tabular-nums">{formatEuros(periode.annee.annuel)} par an</p>
            </div>
          ))}
        </div>

        <div className="flex flex-1 flex-col rounded-3xl border border-black/[0.07] bg-white p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="text-lg font-extrabold">Votre dépense annuelle d&apos;énergie</h3>
            <p className="text-sm font-bold text-black/55 tabular-nums">
              {libelleAnnee(anneeChoisie)} : {formatEuros(choisie.annuel)} par an
            </p>
          </div>

          <div className="mt-4 flex h-52 gap-1 border-b border-black/20 sm:h-72 sm:gap-2" role="list" aria-label="Dépense annuelle sur 10 ans">
            {etude.annees.map((annee) => {
              const cle = annee.annee % 5 === 0;
              const active = annee.annee === anneeChoisie;
              return (
                <button
                  key={annee.annee}
                  type="button"
                  role="listitem"
                  aria-label={`${libelleAnnee(annee.annee)} : ${formatEuros(annee.annuel)} par an`}
                  aria-pressed={active}
                  onClick={() => setAnneeChoisie(annee.annee)}
                  onMouseEnter={() => setAnneeChoisie(annee.annee)}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span className={`whitespace-nowrap text-xs font-extrabold tabular-nums ${cle || active ? "" : "invisible"}`}>
                    {formatEuros(annee.annuel)}
                  </span>
                  <span
                    className={`block w-full max-w-11 rounded-t ${
                      active ? "bg-primary-dark" : cle ? "bg-primary" : "bg-primary/35"
                    }`}
                    style={{ height: `${(annee.annuel / max) * 82}%` }}
                  />
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex gap-1 sm:gap-2" aria-hidden="true">
            {etude.annees.map((annee) => (
              <span
                key={annee.annee}
                className={`min-w-0 flex-1 whitespace-nowrap text-center text-xs font-semibold text-black/55 ${
                  annee.annee % 5 === 0 ? "" : "invisible sm:visible"
                }`}
              >
                {annee.annee === 0 ? "Auj." : `${annee.annee} an${annee.annee > 1 ? "s" : ""}`}
              </span>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xl font-extrabold tracking-tight">
            Et si vous repreniez <span className="text-primary-dark">le contrôle de vos factures&nbsp;?</span>
          </p>
          <p className="mt-1 text-xs text-black/55">
            Simulation indicative à consommation constante, avec une hausse annuelle hypothétique de {etude.taux}&nbsp;%,
            appliquée dès la première année. Non contractuelle.
          </p>
        </div>

        {formules && (
          <Formule
            lignes={[
              "Facture mensuelle dans n ans = facture mensuelle actuelle × (1 + hausse)ⁿ",
              "Dépense annuelle = 12 × facture mensuelle",
              "Dépenses cumulées sur n ans = somme des dépenses annuelles des années 1 à n (l'année en cours n'est pas comptée)",
              `Hausse choisie : ${etude.taux} % par an, appliquée dès la première année.`,
              `Dans 10 ans : ${formatEuros(etude.aujourdhui.mensuel)} × ${formatNombre((1 + etude.taux / 100) ** 10, 4)} = ${formatEuros(etude.dans10.mensuel)} / mois, soit ${formatEuros(etude.dans10.annuel)} par an`,
            ]}
          />
        )}

        {children}
      </div>
    </div>
  );
}
