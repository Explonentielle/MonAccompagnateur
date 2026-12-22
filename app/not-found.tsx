import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page introuvable",
};

/** Page 404 du site (adresses inconnues et contenus supprimés). */
export default function NotFound() {
  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center px-6 py-24 text-center sm:py-32">
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">Erreur 404</p>
      <h1 className="mt-3 text-3xl font-extrabold text-secondary sm:text-4xl">Cette page est introuvable</h1>
      <p className="mt-4 text-secondary/70">
        L&apos;adresse est peut-être mal saisie, ou la page a été déplacée. Vous pouvez revenir à l&apos;accueil, estimer
        vos dépenses d&apos;énergie ou demander votre étude gratuite.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href="/"
          className="rounded-full bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary/30 transition-colors hover:bg-primary-dark"
        >
          Retour à l&apos;accueil
        </Link>
        <Link
          href="/etude-consommation"
          className="rounded-full border border-black/10 bg-white px-6 py-3.5 text-sm font-bold text-secondary transition-colors hover:border-primary/40"
        >
          Simuler mes dépenses
        </Link>
        <Link
          href="/contact"
          className="rounded-full border border-black/10 bg-white px-6 py-3.5 text-sm font-bold text-secondary transition-colors hover:border-primary/40"
        >
          Étude gratuite
        </Link>
      </div>
    </section>
  );
}
