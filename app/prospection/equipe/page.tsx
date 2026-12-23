import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ConfirmSubmit from "@/components/prospection/ConfirmSubmit";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import { displayName, requireProfile } from "@/lib/espace-pro";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Équipe | Espace pro",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  email: "Adresse email invalide.",
  existe: "Cette personne a déjà un compte actif.",
  envoi: "L'invitation a été créée, mais l'email n'est pas parti. Réessayez plus tard.",
  serveur: "Action impossible pour le moment (configuration du serveur).",
  acces: "La modification de l'accès a échoué. Réessayez.",
  soi: "Vous ne pouvez pas désactiver votre propre accès.",
};

const ACCES: Record<string, string> = {
  desactive: "Accès désactivé : la personne ne peut plus se connecter. Ses portes et études sont conservées.",
  reactive: "Accès réactivé.",
};

type Statut = "actif" | "attente" | "desactive";

interface AuthInfo {
  lastSignIn: string | null;
  banned: boolean;
}

/** Infos de connexion par compte (null si la clé serveur manque). */
async function authInfos(): Promise<Map<string, AuthInfo> | null> {
  try {
    const { data, error } = await createAdminClient().auth.admin.listUsers({ perPage: 1000 });
    if (error) return null;
    const now = Date.now();
    return new Map(
      data.users.map((user) => [
        user.id,
        {
          lastSignIn: user.last_sign_in_at ?? null,
          banned: Boolean(user.banned_until && new Date(user.banned_until).getTime() > now),
        },
      ]),
    );
  } catch {
    return null;
  }
}

function formatRelative(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return "hier";
  if (days < 30) return `il y a ${days} jours`;
  return `le ${new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`;
}

function initials(name: string): string {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

const STATUT_BADGE: Record<Statut, { label: string; className: string }> = {
  actif: { label: "Actif", className: "bg-primary/10 text-primary-dark" },
  attente: { label: "Invitation en attente", className: "bg-accent/10 text-[#b34a06]" },
  desactive: { label: "Accès désactivé", className: "bg-black/5 text-black/55" },
};

const inputClass =
  "mt-2 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/30";
const linkButtonClass =
  "rounded-xl border border-black/10 px-3 py-2 text-sm font-semibold text-secondary/80 transition-colors hover:border-primary/40 hover:text-primary-dark";

export default async function EquipePage({ searchParams }: PageProps<"/prospection/equipe">) {
  const profile = await requireProfile();
  if (profile.role !== "admin") redirect("/prospection");

  const { invite, erreur, acces } = await searchParams;
  const supabase = await createClient();
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [{ data: members, error }, infos, { data: portes }, { data: etudes }] = await Promise.all([
    supabase.from("profiles").select("id, email, nom, role, created_at").order("created_at"),
    authInfos(),
    // Comptes de l'équipe : éléments actifs seulement (les supprimés restent dans la corbeille).
    supabase.from("portes").select("user_id, resultat").gte("created_at", since).is("supprime_le", null),
    supabase.from("etudes").select("user_id").is("supprime_le", null),
  ]);

  const statsOf = (userId: string) => {
    const own = (portes ?? []).filter((p) => p.user_id === userId);
    return {
      portes: own.length,
      rdv: own.filter((p) => p.resultat === "rdv_obtenu").length,
      etudes: (etudes ?? []).filter((e) => e.user_id === userId).length,
    };
  };
  const statutOf = (userId: string): Statut | null => {
    const info = infos?.get(userId);
    if (!info) return null;
    if (info.banned) return "desactive";
    return info.lastSignIn ? "actif" : "attente";
  };

  const list = (members ?? []).map((member) => ({ ...member, statut: statutOf(member.id), stats: statsOf(member.id) }));
  const enAttente = list.filter((m) => m.statut === "attente").length;
  const totalPortes = list.reduce((sum, m) => sum + m.stats.portes, 0);
  const totalRdv = list.reduce((sum, m) => sum + m.stats.rdv, 0);
  const hasMessage = typeof invite === "string" || (typeof erreur === "string" && ERRORS[erreur]) || (typeof acces === "string" && ACCES[acces]);

  return (
    <>
      <EspaceProNav profile={profile} current="equipe" />
      <section className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">Équipe</h1>
            <p className="mt-1 max-w-2xl text-black/60">
              Chaque accompagnateur ne voit que ses portes et ses études. En tant qu&apos;administrateur, vous consultez
              celles de toute l&apos;équipe.
            </p>
          </div>
        </div>

        {/* Résumé */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Membres", value: list.length },
            { label: "Invitations en attente", value: enAttente },
            { label: "Portes (7 derniers jours)", value: totalPortes },
            { label: "RDV obtenus (7 j)", value: totalRdv },
          ].map((tile) => (
            <div key={tile.label} className="rounded-2xl border border-black/10 bg-white px-4 py-3">
              <p className="text-2xl font-extrabold tabular-nums">{tile.value}</p>
              <p className="text-xs text-black/55 sm:text-sm">{tile.label}</p>
            </div>
          ))}
        </div>

        {hasMessage && (
          <div className="space-y-2">
            {typeof invite === "string" && (
              <p role="status" className="rounded-xl bg-primary/10 px-4 py-3 text-sm font-medium text-primary-dark">
                Invitation envoyée à {invite}.
              </p>
            )}
            {typeof acces === "string" && ACCES[acces] && (
              <p role="status" className="rounded-xl bg-primary/10 px-4 py-3 text-sm font-medium text-primary-dark">
                {ACCES[acces]}
              </p>
            )}
            {typeof erreur === "string" && ERRORS[erreur] && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {ERRORS[erreur]}
              </p>
            )}
          </div>
        )}

        {/* Invitation (repliée par défaut, ouverte après une erreur de saisie) */}
        <details
          open={erreur === "email" || list.length <= 1}
          className="group rounded-3xl border border-black/10 bg-white [&_summary::-webkit-details-marker]:hidden"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4">
            <span className="text-lg font-semibold">+ Inviter un accompagnateur</span>
            <span aria-hidden="true" className="text-black/40 transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <form method="post" action="/api/prospection/equipe" className="space-y-4 border-t border-black/5 px-6 pb-6 pt-4">
            <p className="text-sm text-black/60">
              La personne reçoit un email pour choisir son mot de passe, puis accède à l&apos;espace pro.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Nom
                <input name="nom" autoComplete="off" maxLength={120} className={inputClass} />
              </label>
              <label className="block text-sm font-semibold">
                Email
                <input type="email" name="email" required autoComplete="off" className={inputClass} />
              </label>
            </div>
            <button
              type="submit"
              className="rounded-xl bg-primary-dark px-5 py-3 text-base font-bold text-white transition-colors hover:bg-primary"
            >
              Envoyer l&apos;invitation
            </button>
          </form>
        </details>

        {/* Membres */}
        <div>
          <h2 className="text-xl font-semibold">Membres ({list.length})</h2>
          {error ? (
            <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              Impossible de charger l&apos;équipe.
            </p>
          ) : (
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {list.map((member) => {
                const name = displayName(member);
                const isSelf = member.id === profile.id;
                const info = infos?.get(member.id);
                const badge = member.statut ? STATUT_BADGE[member.statut] : null;
                return (
                  <li key={member.id} className="flex flex-col gap-4 rounded-2xl border border-black/10 bg-white p-5">
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-dark text-sm font-bold text-white"
                      >
                        {initials(name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-bold">
                          {name}
                          {isSelf && <span className="font-normal text-black/50"> (vous)</span>}
                        </p>
                        <p className="break-all text-sm text-black/55">{member.email}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-bold">
                          {member.role === "admin" && (
                            <span className="rounded-full bg-secondary px-2.5 py-1 text-white">Administrateur</span>
                          )}
                          {badge && <span className={`rounded-full px-2.5 py-1 ${badge.className}`}>{badge.label}</span>}
                        </div>
                      </div>
                    </div>

                    <dl className="grid grid-cols-3 gap-2 rounded-xl bg-black/[0.03] px-3 py-2.5 text-center">
                      {[
                        ["Portes 7 j", member.stats.portes],
                        ["RDV 7 j", member.stats.rdv],
                        ["Études", member.stats.etudes],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-xs text-black/55">{label}</dt>
                          <dd className="text-lg font-extrabold tabular-nums">{value}</dd>
                        </div>
                      ))}
                    </dl>

                    {info && (
                      <p className="-mt-1 text-xs text-black/50">
                        {info.lastSignIn ? `Dernière connexion ${formatRelative(info.lastSignIn)}` : "Jamais connecté"}
                      </p>
                    )}

                    <div className="mt-auto flex flex-wrap gap-2">
                      <Link href={isSelf ? "/prospection" : `/prospection?membre=${member.id}`} className={linkButtonClass}>
                        Prospection
                      </Link>
                      <Link
                        href={isSelf ? "/prospection/etudes" : `/prospection/etudes?auteur=${member.id}`}
                        className={linkButtonClass}
                      >
                        Études
                      </Link>
                      {member.statut === "attente" && (
                        <form method="post" action="/api/prospection/equipe">
                          <input type="hidden" name="email" value={member.email} />
                          <input type="hidden" name="nom" value={member.nom ?? ""} />
                          <button type="submit" className={linkButtonClass}>
                            Renvoyer l&apos;invitation
                          </button>
                        </form>
                      )}
                      {!isSelf && member.statut && (
                        <form method="post" action="/api/prospection/equipe/acces" className="ml-auto">
                          <input type="hidden" name="id" value={member.id} />
                          <input
                            type="hidden"
                            name="action"
                            value={member.statut === "desactive" ? "reactiver" : "desactiver"}
                          />
                          {member.statut === "desactive" ? (
                            <button type="submit" className={linkButtonClass}>
                              Réactiver
                            </button>
                          ) : (
                            <ConfirmSubmit
                              message={`Désactiver l'accès de ${name} ? Ses portes et études sont conservées, vous pourrez le réactiver.`}
                              className="rounded-xl px-3 py-2 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50"
                            >
                              Désactiver
                            </ConfirmSubmit>
                          )}
                        </form>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {infos === null && (
            <p className="mt-3 text-sm text-black/55">
              Statuts de connexion indisponibles : la clé serveur Supabase n&apos;est pas configurée.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
