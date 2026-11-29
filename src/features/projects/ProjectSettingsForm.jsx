"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { projectApi, projectPath } from "./project-api";

function asList(result) {
  const payload = result?.data ?? result?.items ?? result;
  return Array.isArray(payload) ? payload : Array.isArray(payload?.items) ? payload.items : [];
}

export default function ProjectSettingsForm({ slug, projectId }) {
  const base = projectPath(slug, projectId);
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState({ name: "", description: "", lead_id: "", is_archived: false });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      projectApi(base),
      projectApi(`/workspaces/${encodeURIComponent(slug)}/members`).catch(() => []),
    ]).then(([projectData, memberData]) => {
      if (cancelled) return;
      setProject(projectData);
      setMembers(asList(memberData));
      setForm({
        name: projectData.name || "",
        description: projectData.description || "",
        lead_id: projectData.lead_id || projectData.lead?.id || "",
        is_archived: Boolean(projectData.is_archived),
      });
    }).catch((loadError) => {
      if (!cancelled) setError(loadError.message || "Could not load project settings.");
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [base, slug]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const updated = await projectApi(base, {
        method: "PATCH",
        body: {
          name: form.name.trim(),
          description: form.description.trim() || null,
          lead_id: form.lead_id || null,
          is_archived: form.is_archived,
        },
      });
      setProject(updated);
      setForm((current) => ({ ...current, ...updated, lead_id: updated.lead_id || updated.lead?.id || current.lead_id }));
      window.dispatchEvent(new CustomEvent("thread:project-updated", { detail: { projectId, project: updated } }));
      setSuccess("Project settings saved.");
    } catch (saveError) {
      setError(saveError.message || "Could not save project settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="py-12 text-center text-sm text-zinc-500">Loading project settings...</p>;

  return (
    <main className="mx-auto w-full max-w-3xl">
      <div className="mb-6"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Project</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950">Settings</h1><p className="mt-2 text-sm text-zinc-500">Update project details, lead, and archive status.</p></div>
      <form onSubmit={save} className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        {error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
        {success ? <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</p> : null}
        <label className="block text-sm font-medium text-zinc-700">Project name<input required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500" /></label>
        <label className="block text-sm font-medium text-zinc-700">Description<textarea maxLength={500} rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1.5 w-full resize-y rounded-lg border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500" /></label>
        <label className="block text-sm font-medium text-zinc-700">Project lead<select value={form.lead_id} onChange={(event) => setForm({ ...form, lead_id: event.target.value })} className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm"><option value="">No lead</option>{members.map((member) => { const id = member.user_id || member.user?.id || member.id; return <option key={id} value={id}>{member.user?.display_name || member.display_name || member.user?.email || member.email || "Workspace member"}</option>; })}</select></label>
        <label className="flex items-start gap-3 rounded-xl border border-zinc-200 p-4"><input type="checkbox" checked={form.is_archived} onChange={(event) => setForm({ ...form, is_archived: event.target.checked })} className="mt-0.5 h-4 w-4 accent-indigo-600" /><span><span className="block text-sm font-medium text-zinc-800">Archive project</span><span className="mt-1 block text-xs leading-5 text-zinc-500">Archived projects are kept for reference and can be unarchived later.</span></span></label>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4"><div className="flex gap-4 text-sm"><Link className="font-medium text-indigo-700 hover:underline" href={`/w/${encodeURIComponent(slug)}/p/${encodeURIComponent(projectId)}/settings/states`}>Manage states</Link><Link className="font-medium text-indigo-700 hover:underline" href={`/w/${encodeURIComponent(slug)}/p/${encodeURIComponent(projectId)}/settings/labels`}>Manage labels</Link></div><button type="submit" disabled={saving || !project} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{saving ? "Saving..." : "Save changes"}</button></div>
      </form>
    </main>
  );
}
