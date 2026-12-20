"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  RESULTATS,
  clearLocalData,
  computeStats,
  computeStatsByRue,
  csvToPortes,
  emptyData,
  loadLocalData,
  newId,
  porteSignature,
  portesToCsv,
  resultatLabel,
  rueKey,
} from "@/lib/prospection";
import type { Porte, ProspectionData, Resultat, RueStats } from "@/lib/prospection";
import {
  deleteAllPortes,
  deletePorte as deletePorteDb,
  fetchProspection,
  insertPortes,
  saveSettings,
  updatePortes,
} from "@/lib/prospection-db";
import type { PorteDraft } from "@/lib/prospection-db";
import { createClient } from "@/lib/supabase/client";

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

type PorteChanges = Pick<Porte, "rue" | "numero" | "resultat" | "commentaire">;

/** Une porte en cours d'enregistrement porte un identifiant provisoire. */
const TEMP_PREFIX = "tmp-";
const isPending = (porte: Porte) => porte.id.startsWith(TEMP_PREFIX);

/** Portes de `candidates` absentes de `existing` (comparaison par empreinte). */
function newDrafts(existing: Porte[], candidates: Porte[]): PorteDraft[] {
  const known = new Set(existing.map(porteSignature));
  const drafts: PorteDraft[] = [];
  for (const porte of candidates) {
    const signature = porteSignature(porte);
    if (known.has(signature)) continue;
    known.add(signature);
    drafts.push({
      createdAt: porte.createdAt,
      rue: porte.rue,
      numero: porte.numero,
      resultat: porte.resultat,
      commentaire: porte.commentaire,
    });
  }
  return drafts;
}

const byDateDesc = (a: Porte, b: Porte) => b.createdAt.localeCompare(a.createdAt);

const fieldLabelClass = "block text-sm font-bold";

/** Formulaire d'édition affiché à la place d'une ligne de l'historique. */
function PorteEditForm({
  porte,
  onSave,
  onCancel,
}: {
  porte: Porte;
  onSave: (changes: PorteChanges) => void;
  onCancel: () => void;
}) {
  const [rue, setRue] = useState(porte.rue);
  const [numero, setNumero] = useState(porte.numero);
  const [resultat, setResultat] = useState<Resultat>(porte.resultat);
  const [commentaire, setCommentaire] = useState(porte.commentaire);
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rue.trim()) return setError("Indiquez la rue ou le secteur.");
    onSave({ rue: rue.trim(), numero: numero.trim(), resultat, commentaire: commentaire.trim() });
  }

  return (
    <form onSubmit={submit} noValidate className="w-full space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
        <label className={fieldLabelClass}>
          Rue / secteur
          <input
            value={rue}
            onChange={(event) => setRue(event.target.value)}
            autoFocus
            autoComplete="off"
            className={`${inputClass} mt-1 font-normal`}
          />
        </label>
        <label className={fieldLabelClass}>
          Numéro
          <input
            value={numero}
            onChange={(event) => setNumero(event.target.value)}
            autoComplete="off"
            className={`${inputClass} mt-1 font-normal`}
          />
        </label>
      </div>
      <label className={fieldLabelClass}>
        Résultat
        <select
          value={resultat}
          onChange={(event) => {
            const option = RESULTATS.find((r) => r.value === event.target.value);
            if (option) setResultat(option.value);
          }}
          className={`${inputClass} mt-1 font-normal`}
        >
          {RESULTATS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.emoji} {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className={fieldLabelClass}>
        Commentaire
        <textarea
          rows={2}
          value={commentaire}
          onChange={(event) => setCommentaire(event.target.value)}
          className={`${inputClass} mt-1 resize-none font-normal`}
        />
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          className="flex-1 rounded-xl bg-primary-dark px-4 py-3 text-base font-bold text-white transition-colors hover:bg-primary"
        >
          Enregistrer
        </button>
        <button type="button" onClick={onCancel} className={secondaryButtonClass}>
          Annuler
        </button>
      </div>
    </form>
  );
}

/** Renommage d'une rue : s'applique à toutes ses portes (fusionne si le nom existe déjà). */
function RueRenameForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) onSave(name.trim());
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input
        aria-label="Nouveau nom de la rue"
        value={name}
        onChange={(event) => setName(event.target.value)}
        autoFocus
        autoComplete="off"
        className={`${inputClass} min-w-[11rem] flex-1 py-2`}
      />
      <button type="submit" className="rounded-xl bg-primary-dark px-4 py-2 text-sm font-bold text-white">
        OK
      </button>
      <button type="button" onClick={onCancel} className="rounded-xl border border-black/15 px-3 py-2 text-sm font-semibold">
        Annuler
      </button>
    </form>
  );
}

export default function ProspectionApp({ userId }: { userId: string }) {
  const [supabase] = useState(createClient);
  const [data, setData] = useState<ProspectionData>(emptyData);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [localData, setLocalData] = useState<ProspectionData | null>(null);
  const [importingLocal, setImportingLocal] = useState(false);

  const [rue, setRue] = useState("");
  const [numero, setNumero] = useState("");
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [commentaire, setCommentaire] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [editingObjectif, setEditingObjectif] = useState(false);
  const [objectifDraft, setObjectifDraft] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);

  const [filterRue, setFilterRue] = useState<string | null>(null);
  const [filterResultat, setFilterResultat] = useState<Resultat | "all">("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    try {
      setData(await fetchProspection(supabase, userId));
      setLoaded(true);
      setLoadError(false);
    } catch (error) {
      console.error(error);
      setLoadError(true);
    }
  }, [supabase, userId]);

  useEffect(() => {
    void reload();
    // Portes saisies sur cet appareil avant la mise en ligne : proposées à l'import.
    const local = loadLocalData();
    if (local.portes.length > 0) setLocalData(local);
  }, [reload]);

  /** Échec d'écriture : on prévient et on recharge l'état réel depuis la base. */
  function syncFailed(text: string, error: unknown) {
    console.error(error);
    setNotice({ kind: "error", text: `${text} Vérifiez votre connexion.` });
    void reload();
  }

  const stats = computeStats(data.portes);
  const statsByRue = computeStatsByRue(data.portes);
  const progress = Math.min(100, Math.round((stats.total / data.objectif) * 100));

  // Un filtre sur une rue qui n'existe plus (renommée, supprimée) est ignoré.
  const activeRueKey = statsByRue.some((s) => s.key === filterRue) ? filterRue : null;
  const filtersActive = activeRueKey !== null || filterResultat !== "all";
  const filteredPortes = data.portes.filter(
    (p) =>
      (activeRueKey === null || rueKey(p.rue) === activeRueKey) &&
      (filterResultat === "all" || p.resultat === filterResultat),
  );

  function stepNumero(delta: number) {
    const current = Number.parseInt(numero, 10);
    setNumero(String(Math.max(1, (Number.isNaN(current) ? 0 : current) + delta)));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rue.trim()) return setFormError("Indiquez la rue ou le secteur.");
    if (!resultat) return setFormError("Choisissez le résultat de la visite.");

    setFormError(null);
    const draft: PorteDraft = {
      createdAt: new Date().toISOString(),
      rue: rue.trim(),
      numero: numero.trim(),
      resultat,
      commentaire: commentaire.trim(),
    };
    // Affichage immédiat, puis remplacement par la version enregistrée.
    const tempId = `${TEMP_PREFIX}${newId()}`;
    setData((current) => ({ ...current, portes: [{ id: tempId, ...draft }, ...current.portes] }));
    insertPortes(supabase, [draft])
      .then(([saved]) =>
        setData((current) => ({ ...current, portes: current.portes.map((p) => (p.id === tempId ? saved : p)) })),
      )
      .catch((error: unknown) => syncFailed("La porte n'a pas été enregistrée.", error));
    // On garde la rue et le numéro (porte suivante = +2), on repart de zéro pour le reste.
    setResultat(null);
    setCommentaire("");
    setNotice({ kind: "ok", text: "Porte enregistrée." });
  }

  function deletePorte(id: string) {
    if (!window.confirm("Supprimer cette porte ?")) return;
    setData((current) => ({ ...current, portes: current.portes.filter((p) => p.id !== id) }));
    deletePorteDb(supabase, id).catch((error: unknown) => syncFailed("La suppression a échoué.", error));
  }

  function updatePorte(id: string, changes: PorteChanges) {
    setData((current) => ({
      ...current,
      portes: current.portes.map((p) => (p.id === id ? { ...p, ...changes } : p)),
    }));
    updatePortes(supabase, [id], changes).catch((error: unknown) => syncFailed("La modification a échoué.", error));
    setEditingId(null);
    // Une porte qui sort du filtre actif disparaîtrait de la liste : on lève le filtre pour la garder visible.
    const stillMatches =
      (activeRueKey === null || rueKey(changes.rue) === activeRueKey) &&
      (filterResultat === "all" || changes.resultat === filterResultat);
    if (!stillMatches) resetFilters();
  }

  function renameRue(key: string, name: string) {
    const ids = data.portes.filter((p) => rueKey(p.rue) === key && !isPending(p)).map((p) => p.id);
    setData((current) => ({
      ...current,
      portes: current.portes.map((p) => (rueKey(p.rue) === key ? { ...p, rue: name } : p)),
    }));
    updatePortes(supabase, ids, { rue: name }).catch((error: unknown) => syncFailed("Le renommage a échoué.", error));
    if (activeRueKey === key) setFilterRue(rueKey(name));
    setRenamingKey(null);
  }

  function toggleRueFilter(key: string) {
    const alreadyActive = activeRueKey === key;
    setFilterRue(alreadyActive ? null : key);
    setFilterResultat("all");
    if (!alreadyActive) document.getElementById("historique")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function resetFilters() {
    setFilterRue(null);
    setFilterResultat("all");
  }

  function saveObjectif() {
    const value = Number.parseInt(objectifDraft, 10);
    if (Number.isNaN(value) || value < 1 || value > 10000) return;
    setData((current) => ({ ...current, objectif: value }));
    saveSettings(supabase, userId, { objectif: value }).catch((error: unknown) =>
      syncFailed("L'objectif n'a pas été enregistré.", error),
    );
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
    const lastExport = new Date().toISOString();
    setData((current) => ({ ...current, lastExport }));
    saveSettings(supabase, userId, { last_export: lastExport }).catch((error: unknown) => console.error(error));
    setNotice({ kind: "ok", text: `${data.portes.length} porte(s) exportée(s).` });
  }

  /** Ajoute des portes au compte (doublons ignorés) et renvoie le nombre ajouté. */
  async function addPortes(candidates: Porte[]): Promise<number> {
    const drafts = newDrafts(data.portes, candidates);
    const saved = await insertPortes(supabase, drafts);
    setData((current) => ({ ...current, portes: [...current.portes, ...saved].sort(byDateDesc) }));
    return saved.length;
  }

  async function importLocalData() {
    if (!localData) return;
    setImportingLocal(true);
    try {
      const added = await addPortes(localData.portes);
      clearLocalData();
      setLocalData(null);
      setNotice({ kind: "ok", text: `${added} porte(s) récupérée(s) dans votre compte.` });
    } catch (error) {
      syncFailed("La récupération a échoué : les portes restent sur cet appareil.", error);
    } finally {
      setImportingLocal(false);
    }
  }

  async function importCsv(file: File) {
    try {
      const buffer = await file.arrayBuffer();
      let text = new TextDecoder("utf-8").decode(buffer);
      // Un CSV enregistré en « CSV (séparateur : point-virgule) » par Excel est en Windows-1252.
      if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buffer);

      const { portes, skipped } = csvToPortes(text);
      const added = await addPortes(portes);
      setNotice({
        kind: "ok",
        text:
          `${added} porte(s) ajoutée(s), ${portes.length - added} déjà présente(s)` +
          (skipped > 0 ? `, ${skipped} ligne(s) ignorée(s).` : "."),
      });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Import impossible." });
      void reload();
    }
  }

  function resetPortes() {
    const hint = data.lastExport ? "" : "\n\nVous n'avez encore jamais exporté : pensez à sauvegarder d'abord.";
    if (!window.confirm(`Supprimer les ${data.portes.length} porte(s) enregistrée(s) ? Action irréversible.${hint}`)) return;
    setData((current) => ({ ...current, portes: [] }));
    deleteAllPortes(supabase, userId)
      .then(() => setNotice({ kind: "ok", text: "Données réinitialisées." }))
      .catch((error: unknown) => syncFailed("La réinitialisation a échoué.", error));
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
      {loadError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          <span>Impossible de charger vos données. Vérifiez votre connexion.</span>
          <button type="button" onClick={() => void reload()} className="font-bold underline">
            Réessayer
          </button>
        </div>
      )}
      {!loaded && !loadError && (
        <p role="status" className="text-sm text-black/55">
          Chargement de vos portes…
        </p>
      )}
      {loaded && localData && (
        <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-sm">
            <strong>{localData.portes.length} porte(s)</strong> saisies sur cet appareil avant la mise en ligne n&apos;ont
            pas encore été enregistrées dans votre compte.
          </p>
          <button
            type="button"
            onClick={() => void importLocalData()}
            disabled={importingLocal}
            className="rounded-xl bg-primary-dark px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-primary disabled:opacity-60"
          >
            {importingLocal ? "Récupération…" : "Les récupérer dans mon compte"}
          </button>
        </div>
      )}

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
          </div>

          {/* Sauvegarde / import / reset */}
          <div className="order-3 space-y-4">
            <div className="space-y-3 rounded-2xl border border-black/10 bg-black/[0.02] p-4">
              <h2 className="text-lg font-semibold">Données</h2>
              <p className="text-sm text-black/60">
                Les portes sont enregistrées <strong>dans votre compte</strong> et retrouvées sur tous vos appareils.
                L&apos;export s&apos;ouvre dans Excel ; l&apos;import ajoute des portes depuis un fichier.{" "}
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
          </div>
        </div>

        {/* Listes */}
        <div className="order-2 space-y-8">
          {statsByRue.length > 0 && (
            <div>
              <h2 className="text-2xl font-semibold">Par rue / secteur ({statsByRue.length})</h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {statsByRue.map((rueStats) => {
                  const isActive = activeRueKey === rueStats.key;
                  return (
                    <li
                      key={rueStats.key}
                      className={`rounded-2xl border bg-white px-4 py-3 ${
                        isActive ? "border-primary ring-2 ring-primary/40" : "border-black/10"
                      }`}
                    >
                      {renamingKey === rueStats.key ? (
                        <RueRenameForm
                          initial={rueStats.rue}
                          onSave={(name) => renameRue(rueStats.key, name)}
                          onCancel={() => setRenamingKey(null)}
                        />
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <p className="min-w-0 break-words font-semibold">{rueStats.rue}</p>
                          <p className="shrink-0 rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary-dark">
                            {rueStats.total} porte{rueStats.total > 1 ? "s" : ""}
                          </p>
                        </div>
                      )}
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
                      <div className="mt-3 flex gap-5 border-t border-black/5 pt-2 text-sm font-semibold text-primary-dark">
                        <button type="button" onClick={() => toggleRueFilter(rueStats.key)} className="py-1 hover:underline">
                          {isActive ? "Afficher tout" : "Voir les portes"}
                        </button>
                        <button type="button" onClick={() => setRenamingKey(rueStats.key)} className="py-1 hover:underline">
                          Renommer
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div>
            <h2 id="historique" className="scroll-mt-24 text-2xl font-semibold">
              Historique ({filtersActive ? `${filteredPortes.length} / ${data.portes.length}` : data.portes.length})
            </h2>

            {data.portes.length > 0 && (
              <div className="mt-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className={`${fieldLabelClass} min-w-0`}>
                    Rue
                    <select
                      value={activeRueKey ?? ""}
                      onChange={(event) => setFilterRue(event.target.value || null)}
                      className={`${inputClass} mt-1 truncate py-2.5 font-normal`}
                    >
                      <option value="">Toutes</option>
                      {statsByRue.map((rueStats) => (
                        <option key={rueStats.key} value={rueStats.key}>
                          {rueStats.rue} ({rueStats.total})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`${fieldLabelClass} min-w-0`}>
                    Résultat
                    <select
                      value={filterResultat}
                      onChange={(event) =>
                        setFilterResultat(RESULTATS.find((r) => r.value === event.target.value)?.value ?? "all")
                      }
                      className={`${inputClass} mt-1 truncate py-2.5 font-normal`}
                    >
                      <option value="all">Tous</option>
                      {RESULTATS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.emoji} {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {filtersActive && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-2 py-1 text-sm font-semibold text-primary-dark hover:underline"
                  >
                    Effacer les filtres
                  </button>
                )}
              </div>
            )}

            {data.portes.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-dashed border-black/15 px-4 py-8 text-center text-sm text-black/55">
                Aucune porte enregistrée. À toi de jouer !
              </p>
            ) : filteredPortes.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-dashed border-black/15 px-4 py-8 text-center text-sm text-black/55">
                Aucune porte ne correspond aux filtres.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {filteredPortes.map((porte) =>
                  editingId === porte.id ? (
                    <li key={porte.id} className="rounded-2xl border-2 border-primary/50 bg-white px-4 py-4">
                      <PorteEditForm
                        porte={porte}
                        onSave={(changes) => updatePorte(porte.id, changes)}
                        onCancel={() => setEditingId(null)}
                      />
                    </li>
                  ) : (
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
                      <div className={`flex shrink-0 gap-1 ${isPending(porte) ? "invisible" : ""}`}>
                        <button
                          type="button"
                          onClick={() => setEditingId(porte.id)}
                          aria-label={`Modifier la porte ${porte.numero} ${porte.rue}`}
                          title="Modifier"
                          className="flex h-9 w-9 items-center justify-center rounded-full text-black/40 transition-colors hover:bg-primary/10 hover:text-primary-dark"
                        >
                          <svg viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]" aria-hidden="true">
                            <path
                              d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePorte(porte.id)}
                          aria-label={`Supprimer la porte ${porte.numero} ${porte.rue}`}
                          title="Supprimer"
                          className="flex h-9 w-9 items-center justify-center rounded-full text-lg leading-none text-black/40 transition-colors hover:bg-red-50 hover:text-red-700"
                        >
                          <span aria-hidden="true">✕</span>
                        </button>
                      </div>
                    </li>
                  ),
                )}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
