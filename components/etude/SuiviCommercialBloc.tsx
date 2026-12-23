"use client";

import { useEffect, useRef, useState } from "react";
import { inputClass } from "@/components/etude/FicheClient";
import { lireNombre, nombreVersChamp } from "@/lib/simulateurs/saisie";
import { PRIX_MAX, PRODUIT_MAX, STATUTS, isStatut, statutInfo } from "@/lib/suivi-commercial";
import type { Statut, SuiviCommercial } from "@/lib/suivi-commercial";

type Changes = { statut?: Statut | null; produit?: string; prixTtc?: number | null };
type Etat = { kind: "idle" } | { kind: "saving" } | { kind: "saved"; at: string } | { kind: "error"; text: string };

const DELAI_SAISIE_MS = 800;

/** « Enregistré à 18:42 » aujourd'hui, sinon « Mis à jour le 23/12 à 18:42 ». */
function libelleMaj(iso: string): string {
  const date = new Date(iso);
  const heure = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === new Date().toDateString()) return `Enregistré à ${heure}`;
  return `Mis à jour le ${date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })} à ${heure}`;
}

/** Lit le prix saisi : null si vide, NaN si invalide. */
function lirePrix(value: string): number | null {
  const prix = lireNombre(value);
  if (prix === null) return null;
  return Number.isNaN(prix) || prix < 0 || prix >= PRIX_MAX ? Number.NaN : prix;
}

/**
 * Suivi commercial sous l'étude : statut, produit, prix TTC.
 * Chaque modification est enregistrée automatiquement (tout de suite pour le statut,
 * après une courte pause de frappe ou à la sortie du champ pour le texte et le prix).
 */
export default function SuiviCommercialBloc({
  etudeId,
  initial,
  modifiable,
}: {
  etudeId: string | null;
  initial: SuiviCommercial | null;
  modifiable: boolean;
}) {
  const [statut, setStatut] = useState<Statut | null>(initial?.statut ?? null);
  const [produit, setProduit] = useState(initial?.produit ?? "");
  const [prix, setPrix] = useState(nombreVersChamp(initial?.prixTtc));
  const [etat, setEtat] = useState<Etat>(initial?.majLe ? { kind: "saved", at: initial.majLe } : { kind: "idle" });
  const enregistre = useRef({ produit: initial?.produit ?? "", prixTtc: initial?.prixTtc ?? null });
  const minuteries = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const file = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const timers = minuteries.current;
    return () => Object.values(timers).forEach(clearTimeout);
  }, []);

  const prixLu = lirePrix(prix);
  const erreurPrix = Number.isNaN(prixLu) ? "Montant attendu en euros (ex. 11 500 ou 11 500,50)." : null;
  const desactive = !modifiable || !etudeId;

  /** Envoie les modifications, l'une après l'autre pour garder l'ordre de saisie. */
  function enregistrer(changes: Changes) {
    if (!etudeId) return;
    file.current = file.current.then(async () => {
      setEtat({ kind: "saving" });
      try {
        const response = await fetch(`/api/prospection/etudes/${etudeId}/suivi`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(changes),
        });
        const body: { error?: string; majLe?: string } | null = await response.json().catch(() => null);
        if (!response.ok || !body?.majLe) {
          setEtat({ kind: "error", text: body?.error ?? "L'enregistrement a échoué. Réessayez." });
          return;
        }
        if (changes.produit !== undefined) enregistre.current.produit = changes.produit;
        if (changes.prixTtc !== undefined) enregistre.current.prixTtc = changes.prixTtc;
        setEtat({ kind: "saved", at: body.majLe });
      } catch {
        setEtat({ kind: "error", text: "Connexion perdue : la modification n'est pas enregistrée." });
      }
    });
  }

  function planifier(champ: "produit" | "prixTtc", action: () => void, immediat = false) {
    clearTimeout(minuteries.current[champ]);
    if (immediat) action();
    else minuteries.current[champ] = setTimeout(action, DELAI_SAISIE_MS);
  }

  const enregistrerProduit = (value: string) => {
    const propre = value.trim();
    if (propre !== enregistre.current.produit) enregistrer({ produit: propre });
  };
  const enregistrerPrix = (value: string) => {
    const lu = lirePrix(value);
    if (!Number.isNaN(lu) && lu !== enregistre.current.prixTtc) enregistrer({ prixTtc: lu });
  };

  const info = statutInfo(statut);

  return (
    <section className="rounded-3xl border border-black/10 bg-white p-5 print:hidden sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold">Suivi commercial</h2>
        <p aria-live="polite" className="text-xs">
          {etat.kind === "saving" && <span className="text-black/55">Enregistrement…</span>}
          {/* Heure locale : peut différer entre le serveur et le navigateur (fuseau horaire). */}
          {etat.kind === "saved" && (
            <span suppressHydrationWarning className="text-primary-dark">
              ✓ {libelleMaj(etat.at)}
            </span>
          )}
          {etat.kind === "error" && (
            <span role="alert" className="font-semibold text-red-700">
              {etat.text}
            </span>
          )}
        </p>
      </div>
      {!etudeId && (
        <p className="mt-1 text-sm text-black/55">Enregistrez l&apos;étude pour renseigner son suivi commercial.</p>
      )}

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,11rem)]">
        <label className="block min-w-0 text-sm font-bold">
          Statut
          <span className="relative mt-1 block">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute left-4 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full ${
                info ? info.pastille : "border border-black/30"
              }`}
            />
            <select
              value={statut ?? ""}
              disabled={desactive}
              onChange={(event) => {
                const value = event.target.value;
                const suivant = isStatut(value) ? value : null;
                setStatut(suivant);
                enregistrer({ statut: suivant });
              }}
              className="w-full rounded-xl border border-black/15 bg-white py-3 pl-9 pr-4 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 disabled:bg-black/[0.03]"
            >
              <option value="">À renseigner</option>
              {STATUTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </span>
          <span className="mt-1 block text-xs font-normal text-black/55">{info ? info.description : "Aucun statut choisi."}</span>
        </label>

        <label className="block min-w-0 text-sm font-bold">
          Produit
          <input
            value={produit}
            maxLength={PRODUIT_MAX}
            disabled={desactive}
            autoComplete="off"
            placeholder="Ex. : PAC air-eau 8 kW avec ballon électrique"
            onChange={(event) => {
              const value = event.target.value;
              setProduit(value);
              planifier("produit", () => enregistrerProduit(value));
            }}
            onBlur={(event) => planifier("produit", () => enregistrerProduit(event.target.value), true)}
            className={inputClass}
          />
        </label>

        <label className="block min-w-0 text-sm font-bold">
          Prix TTC
          <span
            className={`mt-1 flex items-center rounded-xl border bg-white focus-within:ring-2 ${
              erreurPrix ? "border-red-400 focus-within:ring-red-200" : "border-black/15 focus-within:border-primary focus-within:ring-primary/30"
            } ${desactive ? "bg-black/[0.03]" : ""}`}
          >
            <input
              value={prix}
              inputMode="decimal"
              disabled={desactive}
              autoComplete="off"
              aria-invalid={erreurPrix ? true : undefined}
              onChange={(event) => {
                const value = event.target.value;
                setPrix(value);
                planifier("prixTtc", () => enregistrerPrix(value));
              }}
              onBlur={(event) => planifier("prixTtc", () => enregistrerPrix(event.target.value), true)}
              className="min-w-0 flex-1 rounded-xl bg-transparent px-4 py-3 text-base font-normal tabular-nums outline-none"
            />
            <span className="shrink-0 pr-4 text-sm font-normal text-black/50">€</span>
          </span>
          {erreurPrix && <span className="mt-1 block text-xs font-medium text-red-700">{erreurPrix}</span>}
        </label>
      </div>
      {!modifiable && etudeId && (
        <p className="mt-3 text-xs text-black/55">Seuls l&apos;auteur de l&apos;étude et un administrateur peuvent modifier ce suivi.</p>
      )}
    </section>
  );
}
