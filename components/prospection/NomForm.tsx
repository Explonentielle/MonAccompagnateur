"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

const MAX_LENGTH = 80;

/** Modifie le nom affiché de l'utilisateur connecté (colonne profiles.nom). */
export default function NomForm({ userId, initialNom }: { userId: string; initialNom: string }) {
  const router = useRouter();
  const [nom, setNom] = useState(initialNom);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const value = nom.trim();
    if (value.length > MAX_LENGTH) return setError(`${MAX_LENGTH} caractères au maximum.`);

    setSaving(true);
    setError(null);
    const { error: updateError } = await createClient()
      .from("profiles")
      .update({ nom: value || null })
      .eq("id", userId);
    setSaving(false);
    if (updateError) return setError("Enregistrement impossible. Réessayez dans un instant.");

    setNom(value);
    setSaved(true);
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-4">
      <label className="block text-sm font-semibold">
        Nom affiché
        <input
          value={nom}
          maxLength={MAX_LENGTH}
          autoComplete="name"
          placeholder="Ex. : Willy Duong"
          onChange={(event) => setNom(event.target.value)}
          className="mt-2 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
        />
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="rounded-xl bg-primary/10 px-4 py-3 text-sm font-medium text-primary-dark">
          Nom enregistré.
        </p>
      )}
      <button
        type="submit"
        disabled={saving}
        className="rounded-xl bg-primary-dark px-5 py-3 text-base font-bold text-white transition-colors hover:bg-primary disabled:opacity-60"
      >
        {saving ? "Enregistrement…" : "Enregistrer le nom"}
      </button>
    </form>
  );
}
