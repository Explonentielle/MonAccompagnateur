import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Connexion | Espace pro",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  "1": "Email ou mot de passe incorrect.",
  lien: "Ce lien n'est plus valable. Demandez-en un nouveau.",
};

export default async function ProspectionLoginPage({ searchParams }: PageProps<"/prospection/login">) {
  const { erreur } = await searchParams;
  const errorMessage = typeof erreur === "string" ? ERRORS[erreur] : undefined;

  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <div className="rounded-3xl bg-[color-mix(in_srgb,var(--color-primary-dark)_55%,black)] p-6 text-white">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/70">Votre accompagnateur</p>
        <h1 className="mt-2 text-2xl font-extrabold">Espace pro</h1>
        <p className="mt-1 text-sm text-white/70">Espace réservé. Connectez-vous pour continuer.</p>
      </div>

      <form method="post" action="/api/prospection/login" className="mt-6 space-y-4">
        <label className="block text-sm font-semibold">
          Email
          <input
            type="email"
            name="email"
            required
            autoComplete="username"
            className="mt-2 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
          />
        </label>
        <label className="block text-sm font-semibold">
          Mot de passe
          <input
            type="password"
            name="password"
            required
            autoComplete="current-password"
            className="mt-2 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
          />
        </label>

        {errorMessage && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          className="w-full rounded-xl bg-primary-dark px-4 py-3.5 text-base font-bold text-white transition-colors hover:bg-primary"
        >
          Se connecter
        </button>
      </form>

      <p className="mt-4 text-center text-sm">
        <Link href="/prospection/mot-de-passe-oublie" className="font-semibold text-primary-dark hover:underline">
          Mot de passe oublié ?
        </Link>
      </p>
    </section>
  );
}
