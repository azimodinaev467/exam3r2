"use client";

import { useEffect, useState } from "react";
import { projectApi } from "@/features/projects/project-api";

export default function WorkspaceSettingsForm({ slug }) {
  const [workspace, setWorkspace] = useState(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;
    projectApi(`/workspaces/${encodeURIComponent(slug)}`)
      .then((result) => {
        if (cancelled) return;
        setWorkspace(result);
        setName(result.name || "");
      })
      .catch((loadError) => { if (!cancelled) setError(loadError.message || "Could not load workspace settings."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [slug]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const updated = await projectApi(`/workspaces/${encodeURIComponent(slug)}`, { method: "PATCH", body: { name: name.trim() } });
      setWorkspace(updated);
      setName(updated.name || name.trim());
      window.dispatchEvent(new CustomEvent("thread:workspace-updated", { detail: { slug, name: updated.name || name.trim() } }));
      setSuccess("Workspace settings saved.");
    } catch (saveError) {
      setError(saveError.message || "Could not save workspace settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="py-12 text-center text-sm text-zinc-500">Loading workspace settings...</p>;

  return (
    <main className="mx-auto w-full max-w-3xl">
      <div className="mb-6"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950">Settings</h1><p className="mt-2 text-sm text-zinc-500">Manage the name and workspace address.</p></div>
      <form onSubmit={save} className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        {error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
        {success ? <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</p> : null}
        <label className="block text-sm font-medium text-zinc-700">Workspace name<input required minLength={1} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" /></label>
        <label className="block text-sm font-medium text-zinc-700">Workspace address<input disabled value={`/${workspace?.slug || slug}`} className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-500" /><span className="mt-1 block text-xs font-normal text-zinc-400">Changing the address would change your workspace links.</span></label>
        <div className="flex justify-end border-t border-zinc-100 pt-4"><button type="submit" disabled={saving || name.trim() === workspace?.name} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Saving..." : "Save changes"}</button></div>
      </form>
    </main>
  );
}
