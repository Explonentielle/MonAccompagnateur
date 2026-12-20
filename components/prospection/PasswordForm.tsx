"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

const MIN_LENGTH = 8;

const inputClass =
  "mt-2 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/30";

/**
 * « setup » : premier mot de passe (invitation, lien oublié), puis accès à l'espace pro.
 * « change » : depuis Mon compte, on reste sur la page avec un message de confirmation.
 */
export default function PasswordForm({ mode = "setup" }: { mode?: "setup" | "change" }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    if (password.length < MIN_LENGTH) return setError(`Au moins ${MIN_LENGTH} caractères.`);
    if (password !== confirmation) return setError("Les deux mots de passe sont différents.");

    setSaving(true);
    setError(null);
    const { error: updateError } = await createClient().auth.updateUser({ password });
    setSaving(false);
    if (updateError) {
      setError(
        updateError.code === "same_password"
          ? "Choisissez un mot de passe différent de l'ancien."
          : mode === "change"
            ? "Enregistrement impossible. Déconnectez-vous puis utilisez « Mot de passe oublié »."
            : "Enregistrement impossible. Réessayez, ou demandez un nouveau lien.",
      );
      return;
    }
    if (mode === "change") {
      setPassword("");
      setConfirmation("");
      setSaved(true);
      return;
    }
    router.push("/prospection");
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className={`${mode === "setup" ? "mt-6" : "mt-4"} space-y-4`}>
      <label className="block text-sm font-semibold">
        Nouveau mot de passe
        <input
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={inputClass}
        />
      </label>
      <label className="block text-sm font-semibold">
        Confirmation
        <input
          type="password"
          autoComplete="new-password"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          className={inputClass}
        />
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="rounded-xl bg-primary/10 px-4 py-3 text-sm font-medium text-primary-dark">
          Mot de passe modifié.
        </p>
      )}
      <button
        type="submit"
        disabled={saving}
        className={`${mode === "setup" ? "w-full py-3.5" : "py-3"} rounded-xl bg-primary-dark px-5 text-base font-bold text-white transition-colors hover:bg-primary disabled:opacity-60`}
      >
        {saving ? "Enregistrement…" : mode === "setup" ? "Enregistrer et continuer" : "Changer le mot de passe"}
      </button>
    </form>
  );
}
