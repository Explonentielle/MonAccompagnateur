"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  RESULTATS,
  computeStats,
  computeStatsByRue,
  csvToPortes,
  emptyData,
  loadData,
  newId,
  portesToCsv,
  resultatLabel,
  saveData,
} from "@/lib/prospection";
import type { ProspectionData, Resultat, RueStats } from "@/lib/prospection";

type Notice = { kind: "ok" | "error"; text: string };

const inputClass =
  "w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-base outline-none placeholder:text-black/35 focus:border-primary focus:ring-2 focus:ring-primary/30";

const secondaryButtonClass =
  "rounded-xl border border-black/15 bg-white px-4 py-3 text-sm font-semibold transition-colors hover:bg-black/5";

function resultatEmoji(value: Resultat): string {
  return RESULTATS.find((r) => r.value === value)?.emoji ?? "";
}

function rueMetrics(s: RueStats): [string, number][] {
  return [
    ["Vues", s.vues],
    ["Absents", s.absents],
    ["Discussions", s.discussions],
    ["RDV proposés", s.rdvProposes],
    ["RDV obtenus", s.rdvObtenus],
  ];
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ProspectionApp() {
  const [data, setData] = useState<ProspectionData>(emptyData);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState(false);

  const [rue, setRue] = useState("");
  const [numero, setNumero] = useState("");
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [commentaire, setCommentaire] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [editingObjectif, setEditingObjectif] = useState(false);
  const [objectifDraft, setObjectifDraft] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Chargement après l'hydratation (localStorage n'existe pas côté serveur).
  useEffect(() => {
    setData(loadData());
    setLoaded(true);
    // Demande au navigateur de ne pas purger ces données en cas de manque de place.
    navigator.storage?.persist?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (loaded) setStorageError(!saveData(data));
  }, [data, loaded]);

  const stats = computeStats(data.portes);
  const statsByRue = computeStatsByRue(data.portes);
  const progress = Math.min(100, Math.round((stats.total / data.objectif) * 100));

  function stepNumero(delta: number) {
    const current = Number.parseInt(numero, 10);
    setNumero(String(Math.max(1, (Number.isNaN(current) ? 0 : current) + delta)));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rue.trim()) return setFormError("Indiquez la rue ou le secteur.");
    if (!resultat) return setFormError("Choisissez le résultat de la visite.");

    setFormError(null);
    const porte = {
      id: newId(),
      createdAt: new Date().toISOString(),
      rue: rue.trim(),
      numero: numero.trim(),
      resultat,
      commentaire: commentaire.trim(),
    };
    setData((current) => ({ ...current, portes: [porte, ...current.portes] }));
    // On garde la rue et le numéro (porte suivante = +2), on repart de zéro pour le reste.
    setResultat(null);
    setCommentaire("");
    setNotice({ kind: "ok", text: "Porte enregistrée." });
  }

  function deletePorte(id: string) {
    if (!window.confirm("Supprimer cette porte ?")) return;
    setData((current) => ({ ...current, portes: current.portes.filter((p) => p.id !== id) }));
  }

  function saveObjectif() {
    const value = Number.parseInt(objectifDraft, 10);
    if (Number.isNaN(value) || value < 1) return;
    setData((current) => ({ ...current, objectif: value }));
    setEditingObjectif(false);
  }

  function exportCsv() {
    const blob = new Blob([portesToCsv(data.portes)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `prospection-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setData((current) => ({ ...current, lastExport: new Date().toISOString() }));
    setNotice({ kind: "ok", text: `${data.portes.length} porte(s) exportée(s).` });
  }

  async function importCsv(file: File) {
    try {
      const buffer = await file.arrayBuffer();
      let text = new TextDecoder("utf-8").decode(buffer);
      // Un CSV enregistré en « CSV (séparateur : point-virgule) » par Excel est en Windows-1252.
      if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buffer);

      const { portes, skipped } = csvToPortes(text);
      const known = new Set(data.portes.map((p) => p.id));
      const added = portes.filter((p, index) => !known.has(p.id) && portes.findIndex((q) => q.id === p.id) === index);

      setData((current) => ({
        ...current,
        portes: [...current.portes, ...added].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      }));
      setNotice({
        kind: "ok",
        text:
          `${added.length} porte(s) ajoutée(s), ${portes.length - added.length} déjà présente(s)` +
          (skipped > 0 ? `, ${skipped} ligne(s) ignorée(s).` : "."),
      });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Import impossible." });
    }
  }

  function resetPortes() {
    const hint = data.lastExport ? "" : "\n\nVous n'avez encore jamais exporté : pensez à sauvegarder d'abord.";
    if (!window.confirm(`Supprimer les ${data.portes.length} porte(s) enregistrée(s) ? Action irréversible.${hint}`)) return;
    setData((current) => ({ ...current, portes: [] }));
    setNotice({ kind: "ok", text: "Données réinitialisées." });
  }

  const tiles = [
    { label: "Portes", value: stats.total },
    { label: "Personnes vues", value: stats.vues },
    { label: "Absents", value: stats.absents },
    { label: "Discussions", value: stats.discussions },
    { label: "RDV proposés", value: stats.rdvProposes },
    { label: "RDV obtenus", value: stats.rdvObtenus },
  ];

  return (
    <section className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:space-y-8 lg:py-10">
      {/* Bandeau objectif */}
      <div className="rounded-3xl bg-[color-mix(in_srgb,var(--color-primary-dark)_55%,black)] p-5 text-white sm:p-7 lg:grid lg:grid-cols-[1fr_minmax(0,30rem)] lg:items-center lg:gap-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/70">Votre accompagnateur</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">Prospection terrain</h1>
        </div>

        <div className="mt-5 lg:mt-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {editingObjectif ? (
              <form
                className="flex items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveObjectif();
                }}
              >
                <label htmlFor="objectif" className="text-lg">
                  Objectif :
                </label>
                <input
                  id="objectif"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  autoFocus
                  value={objectifDraft}
                  onChange={(event) => setObjectifDraft(event.target.value)}
                  className="w-20 rounded-lg border border-white/30 bg-white/10 px-2 py-1 text-lg text-white outline-none focus:border-white"
                />
                <button type="submit" className="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-black">
                  OK
                </button>
              </form>
            ) : (
              <>
                <p className="text-lg">
                  Objectif : {stats.total} / {data.objectif} portes
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setObjectifDraft(String(data.objectif));
                    setEditingObjectif(true);
                  }}
                  className="rounded-xl border border-white/40 px-4 py-2 text-base font-semibold transition-colors hover:bg-white/10"
                >
                  Modifier
                </button>
              </>
            )}
          </div>

          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={data.objectif}
            aria-valuenow={Math.min(stats.total, data.objectif)}
            aria-label="Progression de l'objectif"
            className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/15"
          >
            <div className="h-full rounded-full bg-primary-light transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      {/* Compteurs */}
      <div className="grid grid-cols-3 gap-3 md:grid-cols-6 lg:gap-4">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="flex flex-col items-center justify-center rounded-2xl border border-black/10 bg-white px-2 py-4 text-center lg:py-6"
          >
            <p className="text-3xl font-bold leading-none lg:text-4xl">{tile.value}</p>
            <p className="mt-2 text-xs text-black/55 sm:text-sm">{tile.label}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-black/55">
        Taux de contact : {stats.tauxContact}% · Taux de RDV / portes : {stats.tauxRdv}%
      </p>

      {/*
        Mobile : une colonne, ordre saisie → listes → outils.
        Desktop : saisie + outils à gauche, listes à droite (le bloc « contents » disparaît du flux sur mobile).
      */}
      <div className="grid gap-8 lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[28rem_minmax(0,1fr)]">
        <div className="contents lg:block lg:space-y-8">
          {/* Saisie */}
          <div className="order-1 space-y-4">
            <form
              onSubmit={handleSubmit}
              className="space-y-5 lg:rounded-3xl lg:border lg:border-black/10 lg:bg-white lg:p-6"
              noValidate
            >
              <h2 className="text-2xl font-semibold">Nouvelle porte</h2>

              <div>
                <label htmlFor="rue" className="text-sm font-bold">
                  Rue / secteur
                </label>
                <input
                  id="rue"
                  value={rue}
                  onChange={(event) => setRue(event.target.value)}
                  placeholder="Nom de la rue"
                  autoComplete="off"
                  className={`${inputClass} mt-2`}
                />
              </div>

              <div>
                <label htmlFor="numero" className="text-sm font-bold">
                  Numéro de porte
                </label>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => stepNumero(-2)}
                    className={`${secondaryButtonClass} flex w-16 shrink-0 items-center justify-center text-lg`}
                  >
                    −2
                  </button>
                  <input
                    id="numero"
                    value={numero}
                    onChange={(event) => setNumero(event.target.value)}
                    placeholder="Ex. 24"
                    autoComplete="off"
                    className={`${inputClass} min-w-0`}
                  />
                  <button
                    type="button"
                    onClick={() => stepNumero(2)}
                    className={`${secondaryButtonClass} flex w-16 shrink-0 items-center justify-center text-lg`}
                  >
                    +2
                  </button>
                </div>
              </div>

              <fieldset>
                <legend className="text-sm font-bold">Résultat de la visite</legend>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {RESULTATS.map((option, index) => {
                    const selected = resultat === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setResultat(option.value)}
                        className={`flex min-h-[4.5rem] items-center justify-center gap-2 rounded-2xl border px-2 py-3 text-center text-[15px] font-semibold leading-tight transition-colors sm:gap-2.5 sm:px-3 sm:text-lg lg:text-base ${
                          index === RESULTATS.length - 1 ? "col-span-2" : ""
                        } ${
                          selected
                            ? "border-primary bg-primary/10 ring-2 ring-primary"
                            : "border-black/15 bg-white hover:bg-black/5"
                        }`}
                      >
                        <span aria-hidden="true" className="shrink-0 text-xl leading-none sm:text-2xl">
                          {option.emoji}
                        </span>
                        {/* Espaces insécables autour du tiret : « Vu — échange / rapide » sur 2 lignes, pas 3. */}
                        <span>{option.label.replace(" — ", " — ")}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label htmlFor="commentaire" className="text-sm font-bold">
                  Commentaire / date du RDV (facultatif)
                </label>
                <textarea
                  id="commentaire"
                  rows={2}
                  value={commentaire}
                  onChange={(event) => setCommentaire(event.target.value)}
                  placeholder="À repasser, intéressé PV, PAC, RDV mardi 18h..."
                  className={`${inputClass} mt-2 resize-none`}
                />
              </div>

              {formError && (
                <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="w-full rounded-2xl bg-primary-dark px-4 py-4 text-lg font-bold text-white transition-colors hover:bg-primary"
              >
                ✓ Enregistrer la porte
              </button>
            </form>

            {notice && (
              <p
                role={notice.kind === "ok" ? "status" : "alert"}
                className={`rounded-xl px-4 py-3 text-sm font-medium ${
                  notice.kind === "ok" ? "bg-primary/10 text-primary-dark" : "bg-red-50 text-red-700"
                }`}
              >
                {notice.text}
              </p>
            )}
            {storageError && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                Impossible d&apos;enregistrer sur cet appareil (navigation privée ou stockage plein). Exportez vos
                données maintenant.
              </p>
            )}
          </div>

          {/* Sauvegarde / import / reset */}
          <div className="order-3 space-y-4">
            <div className="space-y-3 rounded-2xl border border-black/10 bg-black/[0.02] p-4">
              <h2 className="text-lg font-semibold">Données</h2>
              <p className="text-sm text-black/60">
                Les portes sont stockées <strong>sur cet appareil uniquement</strong>. Exportez régulièrement : le
                fichier s&apos;ouvre dans Excel et permet de tout restaurer après un changement de téléphone.{" "}
                {data.lastExport ? `Dernier export : ${formatDate(data.lastExport)}.` : "Aucun export pour l'instant."}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={exportCsv}
                  disabled={data.portes.length === 0}
                  className={`${secondaryButtonClass} disabled:opacity-40`}
                >
                  Exporter (Excel/CSV)
                </button>
                <button type="button" onClick={() => fileInput.current?.click()} className={secondaryButtonClass}>
                  Importer un fichier
                </button>
              </div>
              <input
                ref={fileInput}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void importCsv(file);
                }}
              />
              <button
                type="button"
                onClick={resetPortes}
                disabled={data.portes.length === 0}
                className="w-full rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-40"
              >
                Réinitialiser les données
              </button>
            </div>

            <form method="post" action="/api/prospection/logout" className="text-center">
              <button type="submit" className="text-sm text-black/50 underline-offset-2 hover:underline">
                Se déconnecter
              </button>
            </form>
          </div>
        </div>

        {/* Listes */}
        <div className="order-2 space-y-8">
          {statsByRue.length > 0 && (
            <div>
              <h2 className="text-2xl font-semibold">Par rue / secteur ({statsByRue.length})</h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {statsByRue.map((rueStats) => (
                  <li key={rueStats.rue} className="rounded-2xl border border-black/10 bg-white px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 break-words font-semibold">{rueStats.rue}</p>
                      <p className="shrink-0 rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary-dark">
                        {rueStats.total} porte{rueStats.total > 1 ? "s" : ""}
                      </p>
                    </div>
                    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-black/60">
                      {rueMetrics(rueStats).map(([label, value]) => (
                        <li key={label} className="whitespace-nowrap">
                          {label} <strong className="font-semibold text-black/80">{value}</strong>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-black/45">
                      <span className="whitespace-nowrap">Contact {rueStats.tauxContact}%</span>
                      <span className="whitespace-nowrap">RDV / portes {rueStats.tauxRdv}%</span>
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h2 className="text-2xl font-semibold">Historique ({data.portes.length})</h2>
            {data.portes.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-dashed border-black/15 px-4 py-8 text-center text-sm text-black/55">
                Aucune porte enregistrée. À toi de jouer !
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data.portes.map((porte) => (
                  <li
                    key={porte.id}
                    className="flex items-start gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl leading-none"
                    >
                      {resultatEmoji(porte.resultat)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold">
                        {porte.numero ? `${porte.numero}, ` : ""}
                        {porte.rue}
                      </p>
                      <p className="text-sm text-black/60">
                        {resultatLabel(porte.resultat)}{" "}
                        <span className="whitespace-nowrap">· {formatDate(porte.createdAt)}</span>
                      </p>
                      {porte.commentaire && <p className="mt-1 break-words text-sm">{porte.commentaire}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => deletePorte(porte.id)}
                      aria-label={`Supprimer la porte ${porte.numero} ${porte.rue}`}
                      title="Supprimer"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg leading-none text-black/40 transition-colors hover:bg-red-50 hover:text-red-700"
                    >
                      <span aria-hidden="true">✕</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
