/**
 * Données, statistiques et import/export CSV de l'espace prospection.
 * Les portes sont enregistrées dans Supabase (voir prospection-db.ts) ; le stockage local
 * ne sert plus qu'à récupérer les portes saisies avant la mise en ligne.
 */

export type Resultat = "absent" | "vu_rapide" | "etude" | "rdv_propose" | "etude_envoyee" | "rdv_obtenu";

/** Ordre de la grille de saisie (2 colonnes), tel que demandé par le client. `court` sert aux filtres. */
export const RESULTATS: { value: Resultat; label: string; court: string; emoji: string }[] = [
  { value: "absent", label: "Absent", court: "Absent", emoji: "🚪" },
  { value: "vu_rapide", label: "Vu, échange rapide", court: "Vu", emoji: "👋" },
  { value: "etude", label: "Étude de consommation", court: "Étude", emoji: "📊" },
  { value: "rdv_propose", label: "Rendez-vous proposé", court: "RDV proposé", emoji: "📋" },
  { value: "etude_envoyee", label: "Étude de consommation envoyée", court: "Étude envoyée", emoji: "📨" },
  { value: "rdv_obtenu", label: "Rendez-vous obtenu", court: "RDV obtenu", emoji: "📅" },
];

/** Anciens libellés ou valeurs encore acceptés à l'import CSV (clés passées par normalize). */
const RESULTATS_ANCIENS: Record<string, Resultat> = {
  discussion: "etude",
  vraiediscussion: "etude",
  rdvpropose: "rdv_propose",
  rdvobtenu: "rdv_obtenu",
};

export interface Porte {
  id: string;
  createdAt: string; // ISO 8601
  rue: string;
  numero: string;
  resultat: Resultat;
  commentaire: string;
}

/** Porte supprimée par son auteur : masquée pour lui, conservée en base, visible et restaurable par un administrateur. */
export interface PorteSupprimee extends Porte {
  supprimeeLe: string; // ISO 8601
}

export interface ProspectionData {
  objectif: number;
  portes: Porte[];
  lastExport: string | null; // ISO 8601
  /** Corbeille : renseignée seulement pour un administrateur. */
  corbeille?: PorteSupprimee[];
}

export const DEFAULT_OBJECTIF = 60;

export function emptyData(): ProspectionData {
  return { objectif: DEFAULT_OBJECTIF, portes: [], lastExport: null };
}

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function resultatLabel(value: Resultat): string {
  return RESULTATS.find((r) => r.value === value)?.label ?? value;
}

export function isResultat(value: unknown): value is Resultat {
  return RESULTATS.some((r) => r.value === value);
}

/** Empreinte d'une porte, pour repérer les doublons lors d'un import (les identifiants changent). */
export function porteSignature(porte: Pick<Porte, "createdAt" | "rue" | "numero" | "resultat">): string {
  return `${new Date(porte.createdAt).toISOString()}|${rueKey(porte.rue)}|${porte.numero.trim()}|${porte.resultat}`;
}

/* ------------------------------ Statistiques ------------------------------ */

/**
 * Un RDV obtenu compte aussi comme RDV proposé ; une étude envoyée compte aussi comme étude.
 * Seul « Absent » n'est pas une personne vue.
 */
export function computeStats(portes: Porte[]) {
  const count = (...results: Resultat[]) => portes.filter((p) => results.includes(p.resultat)).length;
  const total = portes.length;
  const absents = count("absent");
  const vues = total - absents;
  const rdvObtenus = count("rdv_obtenu");
  const percent = (value: number) => (total === 0 ? 0 : Math.round((value / total) * 100));

  return {
    total,
    vues,
    absents,
    etudes: count("etude", "etude_envoyee"),
    rdvProposes: count("rdv_propose", "rdv_obtenu"),
    rdvObtenus,
    tauxContact: percent(vues),
    tauxRdv: percent(rdvObtenus),
  };
}

export type Stats = ReturnType<typeof computeStats>;

export interface RueStats extends Stats {
  key: string;
  rue: string;
}

/** Clé de regroupement d'une rue : insensible à la casse, aux accents et à la ponctuation. */
export function rueKey(rue: string): string {
  return normalize(rue) || rue.trim().toLowerCase();
}

/**
 * Stats regroupées par rue (voir rueKey). Le nom affiché est la graphie la plus
 * récente. Trié par nombre de portes.
 */
export function computeStatsByRue(portes: Porte[]): RueStats[] {
  const groups = new Map<string, { rue: string; portes: Porte[] }>();
  for (const porte of portes) {
    const key = rueKey(porte.rue);
    const group = groups.get(key);
    if (group) group.portes.push(porte);
    else groups.set(key, { rue: porte.rue, portes: [porte] });
  }
  return [...groups.entries()]
    .map(([key, group]) => ({ key, rue: group.rue, ...computeStats(group.portes) }))
    .sort((a, b) => b.total - a.total || a.rue.localeCompare(b.rue, "fr"));
}

/* -------------------------------- Relances -------------------------------- */

/** Résultats qui appellent un nouveau passage, du plus prioritaire au moins prioritaire. */
export const RELANCE_TYPES: { resultat: Resultat; titre: string; aide: string }[] = [
  { resultat: "rdv_propose", titre: "RDV à confirmer", aide: "Un RDV a été proposé : rappeler ou repasser pour le fixer." },
  { resultat: "etude_envoyee", titre: "Étude envoyée, à rappeler", aide: "L'étude a été envoyée : rappeler pour en parler et proposer un RDV." },
  { resultat: "etude", titre: "Étude à finaliser", aide: "Étude de consommation commencée : repasser ou rappeler pour l'envoyer." },
  { resultat: "absent", titre: "À repasser", aide: "Personne n'a ouvert : repasser à un autre moment de la journée." },
];

export interface Relance {
  porte: Porte; // dernier passage à cette adresse
  passages: number;
}

/** Une adresse = rue + numéro ; sans numéro, chaque porte est traitée à part. */
function adresseKey(porte: Porte): string {
  const numero = normalize(porte.numero);
  return numero ? `${rueKey(porte.rue)}|${numero}` : `porte|${porte.id}`;
}

/**
 * Porte déjà enregistrée à cette adresse (rue comparée comme dans l'onglet Rues, numéro exact),
 * la plus récente s'il y en a plusieurs. Sans numéro, chaque porte est distincte : renvoie null.
 */
export function findPorteAdresse(portes: Porte[], rue: string, numero: string): Porte | null {
  if (!normalize(numero) || !rue.trim()) return null;
  const key = adresseKey({ id: "", createdAt: "", rue, numero, resultat: "absent", commentaire: "" });
  let found: Porte | null = null;
  for (const porte of portes) {
    if (adresseKey(porte) === key && (!found || porte.createdAt > found.createdAt)) found = porte;
  }
  return found;
}

/**
 * Portes à relancer : pour chaque adresse, le dernier passage s'il s'agit d'un RDV proposé,
 * d'une étude ou d'un absent. Une adresse sort de la liste dès qu'un nouveau passage
 * donne un autre résultat (RDV obtenu, échange rapide…).
 */
export function computeRelances(portes: Porte[]): Map<Resultat, Relance[]> {
  const byAdresse = new Map<string, Relance>();
  for (const porte of portes) {
    const key = adresseKey(porte);
    const current = byAdresse.get(key);
    if (!current) byAdresse.set(key, { porte, passages: 1 });
    else {
      current.passages++;
      if (porte.createdAt > current.porte.createdAt) current.porte = porte;
    }
  }
  const groups = new Map<Resultat, Relance[]>(RELANCE_TYPES.map((type) => [type.resultat, []]));
  for (const relance of byAdresse.values()) groups.get(relance.porte.resultat)?.push(relance);
  for (const list of groups.values()) list.sort((a, b) => b.porte.createdAt.localeCompare(a.porte.createdAt));
  return groups;
}

/** Portes regroupées par jour (plus récent d'abord), avec un libellé lisible. */
export function groupByDay(portes: Porte[]): { label: string; portes: Porte[] }[] {
  const today = new Date();
  const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const groups: { key: string; label: string; portes: Porte[] }[] = [];
  for (const porte of [...portes].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const date = new Date(porte.createdAt);
    const key = dayKey(date);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      const label =
        key === dayKey(today)
          ? "Aujourd'hui"
          : key === dayKey(yesterday)
            ? "Hier"
            : date.toLocaleDateString("fr-FR", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
              });
      group = { key, label, portes: [] };
      groups.push(group);
    }
    group.portes.push(porte);
  }
  return groups.map(({ label, portes: list }) => ({ label, portes: list }));
}

/** Recherche sans accents ni casse dans la rue, le numéro et le commentaire. */
export function matchesSearch(porte: Porte, search: string): boolean {
  const needle = normalize(search);
  if (!needle) return true;
  return normalize(`${porte.numero} ${porte.rue} ${porte.commentaire}`).includes(needle);
}

/** « il y a 3 jours », « aujourd'hui »… */
export function formatAge(iso: string): string {
  const start = new Date(iso);
  const today = new Date();
  start.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - start.getTime()) / 86_400_000);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return "hier";
  return `il y a ${days} jours`;
}

/* --------------------- Ancien stockage sur l'appareil --------------------- */

const STORAGE_KEY = "prospection:v1";

function isPorte(value: unknown): value is Porte {
  if (typeof value !== "object" || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    typeof p.createdAt === "string" &&
    typeof p.rue === "string" &&
    typeof p.numero === "string" &&
    typeof p.commentaire === "string" &&
    isResultat(p.resultat)
  );
}

/** Portes saisies sur cet appareil avant la mise en ligne (vide s'il n'y en a pas). */
export function loadLocalData(): ProspectionData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return emptyData();
    const data = parsed as Record<string, unknown>;
    return {
      objectif:
        typeof data.objectif === "number" && Number.isInteger(data.objectif) && data.objectif > 0
          ? data.objectif
          : DEFAULT_OBJECTIF,
      portes: Array.isArray(data.portes) ? data.portes.filter(isPorte) : [],
      lastExport: typeof data.lastExport === "string" ? data.lastExport : null,
    };
  } catch {
    return emptyData();
  }
}

/** Efface les portes de l'appareil, une fois importées dans le compte. */
export function clearLocalData(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Stockage inaccessible : rien à effacer.
  }
}

/* -------------------------------- CSV ----------------------------------- */

const DELIMITER = ";"; // séparateur attendu par Excel en configuration française
const CSV_HEADERS = ["ID", "Date", "Rue / secteur", "Numéro", "Résultat", "Commentaire"];

/** Neutralise l'injection de formule Excel (=, +, -, @ en début de cellule). */
function protectCell(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function unprotectCell(value: string): string {
  return /^'[=+\-@\t\r]/.test(value) ? value.slice(1) : value;
}

function escapeCell(value: string): string {
  return /[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** CSV UTF-8 avec BOM (accents corrects à l'ouverture dans Excel). */
export function portesToCsv(portes: Porte[]): string {
  const rows = portes.map((p) =>
    [
      p.id,
      p.createdAt,
      protectCell(p.rue),
      protectCell(p.numero),
      resultatLabel(p.resultat),
      protectCell(p.commentaire),
    ]
      .map(escapeCell)
      .join(DELIMITER),
  );
  return `﻿${[CSV_HEADERS.map(escapeCell).join(DELIMITER), ...rows].join("\r\n")}\r\n`;
}

function parseCsv(text: string): string[][] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [";", ",", "\t"].reduce((best, d) =>
    firstLine.split(d).length > firstLine.split(best).length ? d : best,
  );

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
    } else {
      cell += char;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Accepte l'ISO (notre export) et le format français d'Excel (jj/mm/aaaa [hh:mm[:ss]]). */
function parseDate(value: string): string {
  const raw = value.trim();
  const french = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (french) {
    const [, day, month, year, hour = "0", minute = "0", second = "0"] = french;
    const date = new Date(+year, +month - 1, +day, +hour, +minute, +second);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  const iso = new Date(raw);
  return Number.isNaN(iso.getTime()) ? new Date().toISOString() : iso.toISOString();
}

export interface CsvImportResult {
  portes: Porte[];
  skipped: number;
}

/** Lève une Error (message lisible) si le fichier n'a pas les colonnes attendues. */
export function csvToPortes(text: string): CsvImportResult {
  const rows = parseCsv(text.replace(/^﻿/, ""));
  if (rows.length === 0) throw new Error("Le fichier est vide.");

  const headers = rows[0].map(normalize);
  const column = (...names: string[]) => headers.findIndex((h) => names.some((n) => h.startsWith(n)));
  const idCol = column("id");
  const dateCol = column("date");
  const rueCol = column("rue");
  const numeroCol = column("numero");
  const resultCol = column("resultat");
  const commentCol = column("commentaire");
  if (rueCol < 0 || resultCol < 0) {
    throw new Error("Colonnes « Rue / secteur » et « Résultat » introuvables : fichier non reconnu.");
  }

  const cell = (row: string[], index: number) => (index >= 0 ? (row[index] ?? "").trim() : "");
  const portes: Porte[] = [];
  let skipped = 0;

  for (const row of rows.slice(1)) {
    const resultRaw = normalize(cell(row, resultCol));
    const resultat =
      RESULTATS.find((r) => normalize(r.label) === resultRaw || normalize(r.value) === resultRaw)?.value ??
      RESULTATS_ANCIENS[resultRaw];
    const rue = unprotectCell(cell(row, rueCol));
    if (!resultat || !rue) {
      skipped++;
      continue;
    }
    const createdAt = parseDate(cell(row, dateCol));
    const numero = unprotectCell(cell(row, numeroCol));
    portes.push({
      // Sans ID dans le fichier, un ID déterministe évite les doublons à chaque ré-import.
      id: cell(row, idCol) || `import|${createdAt}|${rue}|${numero}|${resultat}`,
      createdAt,
      rue,
      numero,
      resultat,
      commentaire: unprotectCell(cell(row, commentCol)),
    });
  }
  return { portes, skipped };
}
