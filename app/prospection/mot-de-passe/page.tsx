import type { Metadata } from "next";
import PasswordForm from "@/components/prospection/PasswordForm";
import { requireProfile } from "@/lib/espace-pro";

export const metadata: Metadata = {
  title: "Choisir un mot de passe | Espace pro",
  robots: { index: false, follow: false },
};

export default async function MotDePassePage() {
  const profile = await requireProfile();

  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <h1 className="text-2xl font-extrabold">Choisir votre mot de passe</h1>
      <p className="mt-2 text-sm text-black/60">
        Compte : <strong>{profile.email}</strong>
      </p>
      <PasswordForm />
    </section>
  );
}
