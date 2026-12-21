import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Mot de passe oublié | Espace pro",
  robots: { index: false, follow: false },
};

export default async function MotDePasseOubliePage({ searchParams }: PageProps<"/prospection/mot-de-passe-oublie">) {
  const { envoye } = await searchParams;

  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <h1 className="text-2xl font-extrabold">Mot de passe oublié</h1>

      {envoye ? (
        <p role="status" className="mt-4 rounded-xl bg-primary/10 px-4 py-3 text-sm font-medium text-primary-dark">
          Si un compte existe pour cette adresse, un email vient d&apos;être envoyé avec un lien pour choisir un nouveau
          mot de passe. Utilisez-le rapidement : sa validité est limitée.
        </p>
      ) : (
        <form method="post" action="/api/prospection/mot-de-passe-oublie" className="mt-6 space-y-4">
          <p className="text-sm text-black/60">Indiquez votre email : vous recevrez un lien pour choisir un nouveau mot de passe.</p>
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
          <button
            type="submit"
            className="w-full rounded-xl bg-primary-dark px-4 py-3.5 text-base font-bold text-white transition-colors hover:bg-primary"
          >
            Recevoir le lien
          </button>
        </form>
      )}

      <p className="mt-4 text-center text-sm">
        <Link href="/prospection/login" className="font-semibold text-primary-dark hover:underline">
          Retour à la connexion
        </Link>
      </p>
    </section>
  );
}
