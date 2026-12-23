"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearLocalData,
  computeRelances,
  computeStats,
  computeStatsByRue,
  csvToPortes,
  emptyData,
  findPorteAdresse,
  loadLocalData,
  newId,
  porteSignature,
  portesToCsv,
  rueKey,
} from "@/lib/prospection";
import type { Porte, PorteSupprimee, ProspectionData } from "@/lib/prospection";
import {
  deleteAllPortes,
  deletePorte as deletePorteDb,
  effacerPorte,
  fetchProspection,
  insertPortes,
  restorePortes,
  saveSettings,
  updatePortes,
} from "@/lib/prospection-db";
import type { PorteDraft } from "@/lib/prospection-db";
import { createClient } from "@/lib/supabase/client";
import HistoriquePanel from "./HistoriquePanel";
import type { EditionPorte } from "./HistoriquePanel";
import PorteExistanteDialog from "./PorteExistanteDialog";
import PorteForm, { EMPTY_DRAFT } from "./PorteForm";
import type { PorteDraftState } from "./PorteForm";
import RelancesPanel from "./RelancesPanel";
import RuesPanel from "./RuesPanel";
import type { PassageChanges, PorteChanges } from "./ui";
import { TEMP_PREFIX, adresseLabel, formatDateCourte, isPending, secondaryButtonClass } from "./ui";

type Notice = { kind: "ok" | "error"; text: string };
type Tab = "saisir" | "relances" | "rues" | "historique";
export interface Member {
  id: string;
  name: string;
}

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

export default function ProspectionApp({
  userId,
  isAdmin = false,
  members = [],
  initialMemberId,
}: {
  userId: string;
  /** Administrateur : voit la corbeille (portes supprimées) et peut restaurer ou effacer définitivement. */
  isAdmin?: boolean;
  /** Membres de l'équipe (administrateur uniquement) : permet de consulter leur prospection. */
  members?: Member[];
  initialMemberId?: string;
}) {
  const [supabase] = useState(createClient);
  const [viewedId, setViewedId] = useState(initialMemberId ?? userId);
  const readOnly = viewedId !== userId;
  const viewedName = members.find((m) => m.id === viewedId)?.name;

  const [data, setData] = useState<ProspectionData>(emptyData);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [localData, setLocalData] = useState<ProspectionData | null>(null);
  const [importingLocal, setImportingLocal] = useState(false);

  const [draft, setDraft] = useState<PorteDraftState>(EMPTY_DRAFT);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [tab, setTab] = useState<Tab>(readOnly ? "relances" : "saisir");
  const [rueFilter, setRueFilter] = useState<string | null>(null);
  const [editingObjectif, setEditingObjectif] = useState(false);
  const [objectifDraft, setObjectifDraft] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  // Adresse déjà enregistrée au moment d'enregistrer : fenêtre « porte existante ».
  const [doublon, setDoublon] = useState<Porte | null>(null);
  // Porte ouverte en modification dans l'historique.
  const [edition, setEdition] = useState<EditionPorte | null>(null);

  const reload = useCallback(async () => {
    try {
      setData(await fetchProspection(supabase, viewedId));
      setLoaded(true);
      setLoadError(false);
    } catch (error) {
      console.error(error);
      setLoadError(true);
    }
  }, [supabase, viewedId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    // Portes saisies sur cet appareil avant la mise en ligne : proposées à l'import.
    const local = loadLocalData();
    if (local.portes.length > 0) setLocalData(local);
  }, []);

  // Le message de confirmation s'efface tout seul.
  useEffect(() => {
    if (notice?.kind !== "ok") return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function switchMember(id: string) {
    setViewedId(id);
    setLoaded(false);
    setData(emptyData());
    setRueFilter(null);
    setEdition(null);
    setTab(id === userId ? "saisir" : "relances");
    const url = id === userId ? "/prospection" : `/prospection?membre=${id}`;
    window.history.replaceState(null, "", url);
  }

  /** Échec d'écriture : on prévient et on recharge l'état réel depuis la base. */
  function syncFailed(text: string, error: unknown) {
    console.error(error);
    setNotice({ kind: "error", text: `${text} Vérifiez votre connexion.` });
    void reload();
  }

  const stats = computeStats(data.portes);
  const statsByRue = computeStatsByRue(data.portes);
  const relances = computeRelances(data.portes);
  const nbRelances = [...relances.values()].reduce((sum, list) => sum + list.length, 0);
  const progress = Math.min(100, Math.round((stats.total / data.objectif) * 100));
  const activeRue = statsByRue.find((s) => s.key === rueFilter) ?? null;
  // Sur ordinateur, la saisie est toujours à gauche : l'onglet « Saisir » y affiche les relances.
  const panelTab: Exclude<Tab, "saisir"> = tab === "saisir" ? "relances" : tab;

  function addPorte(porteDraft: PorteDraft, message: string) {
    // Affichage immédiat, puis remplacement par la version enregistrée.
    const tempId = `${TEMP_PREFIX}${newId()}`;
    setData((current) => ({ ...current, portes: [{ id: tempId, ...porteDraft }, ...current.portes] }));
    insertPortes(supabase, [porteDraft])
      .then(([saved]) =>
        setData((current) => ({ ...current, portes: current.portes.map((p) => (p.id === tempId ? saved : p)) })),
      )
      .catch((error: unknown) => syncFailed("La porte n'a pas été enregistrée.", error));
    setNotice({ kind: "ok", text: message });
  }

  /** Une porte pas encore confirmée par la base ne peut pas être modifiée. */
  function porteModifiable(porte: Porte): boolean {
    if (!isPending(porte)) return true;
    setNotice({ kind: "error", text: "Cette porte est encore en cours d'enregistrement. Réessayez dans un instant." });
    return false;
  }

  /** Ouvre la fiche de modification d'une porte dans l'historique. */
  function ouvrirEdition(porte: Porte, passage: boolean, saisie?: Pick<EditionPorte, "resultat" | "commentaire">) {
    if (!porteModifiable(porte)) return;
    setEdition({ id: porte.id, passage, ...saisie, cle: Date.now() });
    setTab("historique");
  }

  function handleSubmit() {
    if (!draft.rue.trim()) return setFormError("Indiquez la rue ou le secteur.");
    if (!draft.resultat) return setFormError("Choisissez le résultat de la visite.");
    setFormError(null);
    // Une adresse (rue + numéro) n'est enregistrée qu'une fois : on propose de modifier l'existante.
    const existante = findPorteAdresse(data.portes, draft.rue, draft.numero);
    if (existante) return setDoublon(existante);
    const adresse = adresseLabel({ rue: draft.rue.trim(), numero: draft.numero.trim() });
    addPorte(
      {
        createdAt: new Date().toISOString(),
        rue: draft.rue.trim(),
        numero: draft.numero.trim(),
        resultat: draft.resultat,
        commentaire: draft.commentaire.trim(),
      },
      `Porte enregistrée : ${adresse}.`,
    );
    // On garde la rue et le numéro (porte suivante = ±2), on repart de zéro pour le reste.
    setDraft((current) => ({ ...current, resultat: null, commentaire: "" }));
  }

  /** Fenêtre « porte existante » : on emmène la saisie en cours vers la fiche de la porte. */
  function modifierDoublon() {
    if (!doublon) return;
    ouvrirEdition(doublon, true, { resultat: draft.resultat ?? undefined, commentaire: draft.commentaire.trim() || undefined });
    setDoublon(null);
    setDraft((current) => ({ ...current, resultat: null, commentaire: "" }));
  }

  function enregistrerEdition(id: string, changes: PorteChanges) {
    const passage = edition?.id === id && edition.passage;
    updatePorte(id, passage ? { ...changes, createdAt: new Date().toISOString() } : changes);
    setEdition(null);
    setNotice({ kind: "ok", text: `Porte modifiée : ${adresseLabel(changes)}.` });
  }

  function rdvObtenu(porte: Porte) {
    if (!porteModifiable(porte)) return;
    const commentaire = window.prompt(`RDV obtenu au ${adresseLabel(porte)}.\nDate du RDV ou commentaire (facultatif) :`, "");
    if (commentaire === null) return;
    updatePorte(porte.id, { createdAt: new Date().toISOString(), resultat: "rdv_obtenu", commentaire: commentaire.trim() });
    setNotice({ kind: "ok", text: `RDV obtenu enregistré : ${adresseLabel(porte)}.` });
  }

  /** Suppression masquée : la porte quitte l'espace ; un administrateur la retrouve dans la corbeille. */
  function deletePorte(id: string) {
    if (!window.confirm(isAdmin ? "Mettre cette porte à la corbeille ?" : "Supprimer cette porte ?")) return;
    const supprimeeLe = new Date().toISOString();
    setData((current) => {
      const porte = current.portes.find((p) => p.id === id);
      return {
        ...current,
        portes: current.portes.filter((p) => p.id !== id),
        corbeille: isAdmin && porte ? [{ ...porte, supprimeeLe }, ...(current.corbeille ?? [])] : current.corbeille,
      };
    });
    deletePorteDb(supabase, id).catch((error: unknown) => syncFailed("La suppression a échoué.", error));
  }

  /** Administrateur : remet des portes de la corbeille dans l'espace de leur auteur. */
  function restaurer(portes: PorteSupprimee[]) {
    const ids = new Set(portes.map((p) => p.id));
    setData((current) => ({
      ...current,
      portes: [
        ...current.portes,
        ...portes.map((p) => ({ id: p.id, createdAt: p.createdAt, rue: p.rue, numero: p.numero, resultat: p.resultat, commentaire: p.commentaire })),
      ].sort(byDateDesc),
      corbeille: (current.corbeille ?? []).filter((p) => !ids.has(p.id)),
    }));
    restorePortes(supabase, [...ids])
      .then(() => setNotice({ kind: "ok", text: `${ids.size} porte(s) restaurée(s).` }))
      .catch((error: unknown) => syncFailed("La restauration a échoué.", error));
  }

  /** Administrateur : effacement définitif depuis la corbeille. */
  function effacerDefinitivement(porte: PorteSupprimee) {
    if (!window.confirm(`Effacer définitivement ${adresseLabel(porte)} ? Action irréversible.`)) return;
    setData((current) => ({ ...current, corbeille: (current.corbeille ?? []).filter((p) => p.id !== porte.id) }));
    effacerPorte(supabase, porte.id).catch((error: unknown) => syncFailed("L'effacement a échoué.", error));
  }

  function updatePorte(id: string, changes: Partial<PorteChanges & PassageChanges>) {
    setData((current) => ({
      ...current,
      portes: current.portes.map((p) => (p.id === id ? { ...p, ...changes } : p)),
    }));
    updatePortes(supabase, [id], changes).catch((error: unknown) => syncFailed("La modification a échoué.", error));
  }

  function renameRue(key: string, name: string) {
    const ids = data.portes.filter((p) => rueKey(p.rue) === key && !isPending(p)).map((p) => p.id);
    setData((current) => ({
      ...current,
      portes: current.portes.map((p) => (rueKey(p.rue) === key ? { ...p, rue: name } : p)),
    }));
    updatePortes(supabase, ids, { rue: name }).catch((error: unknown) => syncFailed("Le renommage a échoué.", error));
    if (rueFilter === key) setRueFilter(rueKey(name));
  }

  function voirPortesRue(key: string) {
    setRueFilter(key);
    setTab("historique");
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
    const suffix = readOnly && viewedName ? `-${viewedName.replace(/[^\w-]+/g, "-")}` : "";
    link.download = `prospection${suffix}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    if (!readOnly) {
      const lastExport = new Date().toISOString();
      setData((current) => ({ ...current, lastExport }));
      saveSettings(supabase, userId, { last_export: lastExport }).catch((error: unknown) => console.error(error));
    }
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

  /** « Tout supprimer » : suppression masquée de toutes les portes du compte (corbeille pour un administrateur). */
  function resetPortes() {
    const message = isAdmin
      ? `Mettre les ${data.portes.length} porte(s) à la corbeille ? Vous pourrez les restaurer.`
      : `Supprimer les ${data.portes.length} porte(s) enregistrée(s) ?`;
    if (!window.confirm(message)) return;
    const supprimeeLe = new Date().toISOString();
    setData((current) => ({
      ...current,
      portes: [],
      corbeille: isAdmin ? [...current.portes.map((p) => ({ ...p, supprimeeLe })), ...(current.corbeille ?? [])] : current.corbeille,
    }));
    deleteAllPortes(supabase, userId)
      .then(() => setNotice({ kind: "ok", text: "Portes supprimées." }))
      .catch((error: unknown) => syncFailed("La suppression a échoué.", error));
  }

  const kpis = [
    { label: "Portes", value: stats.total, detail: `${stats.absents} absent${stats.absents > 1 ? "s" : ""}` },
    { label: "Personnes vues", value: stats.vues, detail: `${stats.tauxContact} % des portes` },
    { label: "RDV obtenus", value: stats.rdvObtenus, detail: `${stats.rdvProposes} proposé${stats.rdvProposes > 1 ? "s" : ""}` },
    { label: "À relancer", value: nbRelances, detail: "voir la liste", tab: "relances" as const },
  ];

  const tabs: { id: Tab; label: string; count?: number; mobileOnly?: boolean }[] = [
    ...(readOnly ? [] : [{ id: "saisir" as const, label: "Saisir", mobileOnly: true }]),
    { id: "relances", label: "À relancer", count: nbRelances },
    { id: "rues", label: "Rues", count: statsByRue.length },
    { id: "historique", label: "Historique", count: data.portes.length },
  ];

  return (
    <section className="mx-auto w-full max-w-6xl space-y-5 px-4 py-5 sm:px-6 lg:py-8">
      {members.length > 1 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3">
          <label htmlFor="membre" className="text-sm font-bold">
            Prospection de
          </label>
          <select
            id="membre"
            value={viewedId}
            onChange={(event) => switchMember(event.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-3 py-2 text-base outline-none focus:border-primary sm:flex-none"
          >
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.id === userId ? `${member.name} (moi)` : member.name}
              </option>
            ))}
          </select>
          {readOnly && <span className="text-sm text-black/55">Consultation seule</span>}
        </div>
      )}

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          <span>Impossible de charger les données. Vérifiez votre connexion.</span>
          <button type="button" onClick={() => void reload()} className="font-bold underline">
            Réessayer
          </button>
        </div>
      )}
      {!readOnly && loaded && localData && (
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

      {/* En-tête : titre + objectif */}
      <div className="rounded-3xl bg-[color-mix(in_srgb,var(--color-primary-dark)_55%,black)] px-5 py-4 text-white sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">Prospection terrain</h1>
            {readOnly && viewedName && <p className="text-sm text-white/70">{viewedName}</p>}
          </div>
          <div className="w-full sm:w-auto sm:min-w-[18rem]">
            {editingObjectif ? (
              <form
                className="flex items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveObjectif();
                }}
              >
                <label htmlFor="objectif">Objectif :</label>
                <input
                  id="objectif"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  autoFocus
                  value={objectifDraft}
                  onChange={(event) => setObjectifDraft(event.target.value)}
                  className="w-20 rounded-lg border border-white/30 bg-white/10 px-2 py-1 text-white outline-none focus:border-white"
                />
                <button type="submit" className="rounded-lg bg-white px-3 py-1 text-sm font-bold text-black">
                  OK
                </button>
                <button type="button" onClick={() => setEditingObjectif(false)} className="text-sm text-white/75 underline">
                  Annuler
                </button>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <p>
                  Objectif : <strong className="text-xl tabular-nums">{stats.total}</strong> / {data.objectif} portes
                </p>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      setObjectifDraft(String(data.objectif));
                      setEditingObjectif(true);
                    }}
                    className="rounded-lg border border-white/40 px-3 py-1 text-sm font-semibold transition-colors hover:bg-white/10"
                  >
                    Modifier
                  </button>
                )}
              </div>
            )}
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={data.objectif}
              aria-valuenow={Math.min(stats.total, data.objectif)}
              aria-label="Progression de l'objectif"
              className="mt-2 h-2 overflow-hidden rounded-full bg-white/15"
            >
              <div className="h-full rounded-full bg-primary-light transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Chiffres clés */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {kpis.map((kpi) => {
          const content = (
            <>
              <p className="text-2xl font-extrabold leading-none tabular-nums sm:text-3xl">{loaded ? kpi.value : "–"}</p>
              <p className="mt-1.5 text-[11px] font-semibold leading-tight text-black/70 sm:text-sm">{kpi.label}</p>
              <p className="mt-0.5 hidden text-xs text-black/45 sm:block">{kpi.detail}</p>
            </>
          );
          const className = "rounded-2xl border bg-white px-2 py-3 text-center sm:px-4 sm:py-4 sm:text-left";
          return kpi.tab ? (
            <button
              key={kpi.label}
              type="button"
              onClick={() => setTab(kpi.tab)}
              className={`${className} border-accent/40 transition-colors hover:border-accent`}
            >
              {content}
            </button>
          ) : (
            <div key={kpi.label} className={`${className} border-black/10`}>
              {content}
            </div>
          );
        })}
      </div>

      {/* Message fixé en bas de l'écran : visible quel que soit le défilement (téléphone, tablette).
          Sur téléphone, placé au-dessus de la bulle du chatbot. */}
      {notice && (
        <div
          role={notice.kind === "ok" ? "status" : "alert"}
          className={`fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-xl sm:bottom-6 ${
            notice.kind === "ok" ? "bg-primary-dark text-white" : "bg-red-600 text-white"
          }`}
        >
          <span aria-hidden="true">{notice.kind === "ok" ? "✓" : "!"}</span>
          <span className="flex-1">{notice.text}</span>
          {notice.kind === "error" && (
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Fermer le message"
              className="-mr-1 rounded-lg px-2 py-1 text-white/80 hover:bg-white/15 hover:text-white"
            >
              ✕
            </button>
          )}
        </div>
      )}

      {doublon && <PorteExistanteDialog porte={doublon} onModifier={modifierDoublon} onAnnuler={() => setDoublon(null)} />}

      <div className={`grid gap-6 ${readOnly ? "" : "lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[26rem_minmax(0,1fr)]"}`}>
        {!readOnly && (
          <div className={`lg:sticky lg:top-4 ${tab === "saisir" ? "" : "hidden lg:block"}`}>
            <PorteForm
              draft={draft}
              onChange={(changes) => setDraft((current) => ({ ...current, ...changes }))}
              onSubmit={handleSubmit}
              error={formError}
              rues={statsByRue.map((s) => s.rue)}
            />
          </div>
        )}

        <div className={`min-w-0 space-y-4 ${tab === "saisir" ? "order-first lg:order-none" : ""}`}>
          <div role="tablist" aria-label="Vues de la prospection" className="flex gap-1 rounded-2xl bg-black/[0.04] p-1">
            {tabs.map((item) => {
              // Téléphone : l'onglet choisi ; ordinateur : le panneau affiché à droite.
              const mobileActive = item.id === tab;
              const desktopActive = item.id === panelTab;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={mobileActive}
                  onClick={() => setTab(item.id)}
                  className={`flex-1 whitespace-nowrap rounded-xl px-1 py-2.5 text-[13px] font-bold transition-colors sm:px-2 sm:text-sm ${
                    item.mobileOnly ? "lg:hidden" : ""
                  } ${mobileActive ? "bg-white text-primary-dark shadow-sm" : "text-secondary/60 hover:text-secondary"} ${
                    desktopActive
                      ? "lg:bg-white lg:text-primary-dark lg:shadow-sm"
                      : "lg:bg-transparent lg:text-secondary/60 lg:shadow-none"
                  }`}
                >
                  {item.label}
                  {item.count !== undefined && (
                    <span className="ml-1 font-semibold text-black/40 tabular-nums">{item.count}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className={tab === "saisir" ? "hidden lg:block" : ""}>
            {!loaded && !loadError ? (
              <p role="status" className="py-8 text-center text-sm text-black/55">
                Chargement…
              </p>
            ) : panelTab === "relances" ? (
              <RelancesPanel relances={relances} readOnly={readOnly} onNouveauPassage={(porte) => ouvrirEdition(porte, true)} onRdvObtenu={rdvObtenu} />
            ) : panelTab === "rues" ? (
              <RuesPanel statsByRue={statsByRue} readOnly={readOnly} onVoirPortes={voirPortesRue} onRename={renameRue} />
            ) : (
              <HistoriquePanel
                portes={data.portes}
                rueFilter={activeRue ? { key: activeRue.key, label: activeRue.rue } : null}
                onClearRue={() => setRueFilter(null)}
                readOnly={readOnly}
                edition={edition}
                onEdit={(porte) => ouvrirEdition(porte, false)}
                onCancelEdit={() => setEdition(null)}
                onUpdate={enregistrerEdition}
                onDelete={deletePorte}
              />
            )}
          </div>
        </div>
      </div>

      {/* Outils : repliés, rarement utilisés */}
      <details className="group rounded-2xl border border-black/10 bg-black/[0.02] [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-secondary/75">
          <span>Outils : export Excel{readOnly ? "" : ", import, suppression"}</span>
          <span aria-hidden="true" className="transition-transform group-open:rotate-180">
            ▾
          </span>
        </summary>
        <div className="space-y-3 border-t border-black/5 px-4 pb-4 pt-3">
          <p className="text-sm text-black/60">
            Les portes sont enregistrées dans le compte et retrouvées sur tous les appareils. L&apos;export s&apos;ouvre dans
            Excel.{" "}
            {!readOnly && (data.lastExport ? `Dernier export : ${formatDateCourte(data.lastExport)}.` : "Aucun export pour l'instant.")}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportCsv}
              disabled={data.portes.length === 0}
              className={`${secondaryButtonClass} disabled:opacity-40`}
            >
              Exporter (Excel/CSV)
            </button>
            {!readOnly && (
              <>
                <button type="button" onClick={() => fileInput.current?.click()} className={secondaryButtonClass}>
                  Importer un fichier
                </button>
                <button
                  type="button"
                  onClick={resetPortes}
                  disabled={data.portes.length === 0}
                  className="rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-40"
                >
                  Tout supprimer
                </button>
              </>
            )}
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
        </div>
      </details>

      {/* Corbeille : administrateur seulement (les accompagnateurs ne voient pas leurs portes supprimées). */}
      {isAdmin && (data.corbeille?.length ?? 0) > 0 && (
        <details className="group rounded-2xl border border-black/10 bg-black/[0.02] [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-secondary/75">
            <span>
              Corbeille : {data.corbeille?.length} porte{(data.corbeille?.length ?? 0) > 1 ? "s" : ""} supprimée
              {(data.corbeille?.length ?? 0) > 1 ? "s" : ""}
            </span>
            <span aria-hidden="true" className="transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <div className="space-y-3 border-t border-black/5 px-4 pb-4 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-black/60">
                Portes supprimées par {readOnly ? viewedName ?? "ce membre" : "vous"} : masquées dans son espace, conservées ici.
              </p>
              <button type="button" onClick={() => restaurer(data.corbeille ?? [])} className={secondaryButtonClass}>
                Tout restaurer
              </button>
            </div>
            <ul className="divide-y divide-black/5 rounded-xl border border-black/10 bg-white">
              {(data.corbeille ?? []).map((porte) => (
                <li key={porte.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{adresseLabel(porte)}</span>
                    <span className="block text-black/55">
                      Saisie le {formatDateCourte(porte.createdAt)} · supprimée le {formatDateCourte(porte.supprimeeLe)}
                      {porte.commentaire ? ` · ${porte.commentaire}` : ""}
                    </span>
                  </span>
                  <button type="button" onClick={() => restaurer([porte])} className="font-semibold text-primary-dark underline">
                    Restaurer
                  </button>
                  <button type="button" onClick={() => effacerDefinitivement(porte)} className="font-semibold text-red-700 underline">
                    Effacer
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
    </section>
  );
}
