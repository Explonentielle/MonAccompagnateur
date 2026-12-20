import type { Metadata } from "next";
import { redirect } from "next/navigation";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import { displayName, requireProfile } from "@/lib/espace-pro";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Équipe — Espace pro",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  email: "Adresse email invalide.",
  existe: "Cette personne a déjà un compte.",
  envoi: "L'invitation a été créée, mais l'email n'est pas parti. Réessayez plus tard.",
  serveur: "Invitation impossible pour le moment (configuration du serveur).",
};

/** Date de dernière connexion par compte (null : invitation pas encore acceptée). */
async function lastSignIns(): Promise<Map<string, string | null> | null> {
  try {
    const { data, error } = await createAdminClient().auth.admin.listUsers({ perPage: 1000 });
    if (error) return null;
    return new Map(data.users.map((user) => [user.id, user.last_sign_in_at ?? null]));
  } catch {
    return null;
  }
}

export default async function EquipePage({ searchParams }: PageProps<"/prospection/equipe">) {
  const profile = await requireProfile();
  if (profile.role !== "admin") redirect("/prospection");

  const { invite, erreur } = await searchParams;
  const supabase = await createClient();
  const [{ data: members, error }, signIns] = await Promise.all([
    supabase.from("profiles").select("id, email, nom, role, created_at").order("created_at"),
    lastSignIns(),
  ]);

  return (
    <>
      <EspaceProNav profile={profile} current="equipe" />
      <section className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-3xl font-extrabold">Équipe</h1>
          <p className="mt-1 text-black/60">
            Invitez vos accompagnateurs : ils reçoivent un email pour choisir leur mot de passe. Chacun ne voit que ses
            propres portes et études ; en tant qu&apos;administrateur, vous accédez à celles de toute l&apos;équipe.
          </p>
        </div>

        <form method="post" action="/api/prospection/equipe" className="space-y-4 rounded-3xl border border-black/10 bg-white p-6">
          <h2 className="text-xl font-semibold">Inviter une personne</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Nom
              <input
                name="nom"
                autoComplete="off"
                className="mt-2 w-full rounded-xl border border-black/15 px-4 py-3 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
            </label>
            <label className="block text-sm font-semibold">
              Email
              <input
                type="email"
                name="email"
                required
                autoComplete="off"
                className="mt-2 w-full rounded-xl border border-black/15 px-4 py-3 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
            </label>
          </div>
          {typeof invite === "string" && (
            <p role="status" className="rounded-xl bg-primary/10 px-4 py-3 text-sm font-medium text-primary-dark">
              Invitation envoyée à {invite}.
            </p>
          )}
          {typeof erreur === "string" && ERRORS[erreur] && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {ERRORS[erreur]}
            </p>
          )}
          <button
            type="submit"
            className="rounded-xl bg-primary-dark px-5 py-3 text-base font-bold text-white transition-colors hover:bg-primary"
          >
            Envoyer l&apos;invitation
          </button>
        </form>

        <div>
          <h2 className="text-xl font-semibold">Membres ({members?.length ?? 0})</h2>
          {error ? (
            <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              Impossible de charger l&apos;équipe.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {members?.map((member) => {
                const lastSignIn = signIns?.get(member.id);
                return (
                  <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/10 bg-white px-4 py-3">
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{displayName(member)}</p>
                      <p className="break-all text-sm text-black/55">{member.email}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-bold">
                      {member.role === "admin" && (
                        <span className="rounded-full bg-secondary px-3 py-1 text-white">Administrateur</span>
                      )}
                      {signIns && (
                        <span
                          className={`rounded-full px-3 py-1 ${lastSignIn ? "bg-primary/10 text-primary-dark" : "bg-black/5 text-black/60"}`}
                        >
                          {lastSignIn ? "Actif" : "Invitation en attente"}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
