import type { Metadata } from "next";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import NomForm from "@/components/prospection/NomForm";
import PasswordForm from "@/components/prospection/PasswordForm";
import { requireProfile } from "@/lib/espace-pro";

export const metadata: Metadata = {
  title: "Mon compte | Espace pro",
  robots: { index: false, follow: false },
};

export default async function ComptePage() {
  const profile = await requireProfile();

  return (
    <>
      <EspaceProNav profile={profile} current="compte" />
      <section className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-3xl font-extrabold">Mon compte</h1>
          <p className="mt-1 break-all text-black/60">
            {profile.email} · {profile.role === "admin" ? "Administrateur" : "Accompagnateur"}
          </p>
        </div>

        <div className="rounded-3xl border border-black/10 bg-white p-6">
          <h2 className="text-xl font-semibold">Informations</h2>
          <p className="mt-1 text-sm text-black/55">
            Ce nom apparaît dans l&apos;espace pro et sur les études. Sans nom, c&apos;est votre email qui s&apos;affiche.
          </p>
          <NomForm userId={profile.id} initialNom={profile.nom ?? ""} />
        </div>

        <div className="rounded-3xl border border-black/10 bg-white p-6">
          <h2 className="text-xl font-semibold">Mot de passe</h2>
          <p className="mt-1 text-sm text-black/55">Au moins 8 caractères.</p>
          <PasswordForm mode="change" />
        </div>

        <p className="text-sm text-black/55">
          Pour changer d&apos;adresse email ou supprimer votre compte, contactez l&apos;administrateur de l&apos;espace pro.
        </p>
      </section>
    </>
  );
}
