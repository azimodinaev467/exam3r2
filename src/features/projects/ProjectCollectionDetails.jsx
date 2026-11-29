"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { projectApi, projectPath } from "./project-api";

const moduleStatuses = ["backlog", "in_progress", "paused", "completed", "cancelled"];

function asList(result) {
  const value = result?.data ?? result?.items ?? result;
  return Array.isArray(value) ? value : Array.isArray(value?.items) ? value.items : [];
}

function asIssueList(result) {
  return asList(result?.data ?? result);
}

function dateValue(value) {
  return value ? String(value).slice(0, 10) : "";
}

export default function ProjectCollectionDetails({ slug, projectId, itemId, type }) {
  const router = useRouter();
  const isCycle = type === "cycles";
  const label = isCycle ? "Cycle" : "Module";
  const collectionUrl = `/w/${encodeURIComponent(slug)}/p/${encodeURIComponent(projectId)}/${type}`;
  const base = useMemo(() => `${projectPath(slug, projectId)}/${type}`, [slug, projectId, type]);
  const [item, setItem] = useState(null);
  const [members, setMembers] = useState([]);
  const [issues, setIssues] = useState([]);
  const [availableIssues, setAvailableIssues] = useState([]);
  const [selectedIssue, setSelectedIssue] = useState("");
  const [form, setForm] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const query = new URLSearchParams({ [isCycle ? "cycle" : "module"]: itemId, limit: "100" });
      const [entity, attachedResult, allResult, membersResult] = await Promise.all([
        projectApi(`${base}/${encodeURIComponent(itemId)}`),
        projectApi(`${projectPath(slug, projectId)}/issues/?${query.toString()}`),
        projectApi(`${projectPath(slug, projectId)}/issues/?limit=100`),
        projectApi(`/workspaces/${encodeURIComponent(slug)}/members`).catch(() => []),
      ]);
      const attached = asIssueList(attachedResult);
      const allIssues = asIssueList(allResult);
      setItem(entity);
      setIssues(attached);
      setAvailableIssues(allIssues.filter((issue) => !attached.some((attachedIssue) => attachedIssue.id === issue.id)));
      setMembers(asList(membersResult));
      setForm({
        name: entity.name || "",
        description: entity.description || "",
        ...(isCycle
          ? { start_date: dateValue(entity.start_date), end_date: dateValue(entity.end_date) }
          : { status: entity.status || "backlog", lead_id: entity.lead_id || "", start_date: dateValue(entity.start_date), target_date: dateValue(entity.target_date) }),
      });
    } catch (loadError) {
      setError(loadError.message || `Could not load this ${label.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [base, isCycle, itemId, label, projectId, slug]);

  useEffect(() => { load(); }, [load]);

  async function save(event) {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setError("");
    const body = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      start_date: form.start_date || null,
      ...(isCycle
        ? { end_date: form.end_date || null }
        : { target_date: form.target_date || null, status: form.status, lead_id: form.lead_id || null }),
    };
    try {
      await projectApi(`${base}/${encodeURIComponent(itemId)}`, { method: "PATCH", body });
      setIsEditing(false);
      await load();
    } catch (saveError) {
      setError(saveError.message || `Could not update this ${label.toLowerCase()}.`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteItem() {
    if (!window.confirm(`Delete “${item?.name || label}”?`)) return;
    setError("");
    try {
      await projectApi(`${base}/${encodeURIComponent(itemId)}`, { method: "DELETE" });
      router.push(collectionUrl);
    } catch (deleteError) {
      setError(deleteError.message || `Could not delete this ${label.toLowerCase()}.`);
    }
  }

  async function addIssue(event) {
    event.preventDefault();
    if (!selectedIssue) return;
    setError("");
    try {
      await projectApi(`${base}/${encodeURIComponent(itemId)}/issues`, { method: "POST", body: { issue_ids: [selectedIssue] } });
      setSelectedIssue("");
      await load();
    } catch (addError) {
      setError(addError.message || `Could not add the task to this ${label.toLowerCase()}.`);
    }
  }

  async function removeIssue(issue) {
    setError("");
    try {
      await projectApi(`${base}/${encodeURIComponent(itemId)}/issues/${encodeURIComponent(issue.id)}`, { method: "DELETE" });
      setIssues((current) => current.filter((entry) => entry.id !== issue.id));
      setAvailableIssues((current) => [issue, ...current]);
    } catch (removeError) {
      setError(removeError.message || "Could not remove the task.");
    }
  }

  if (loading) return <div className="py-12 text-center text-sm text-zinc-500">Loading {label.toLowerCase()}...</div>;
  if (error && !item) return <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700"><p>{error}</p><Link href={collectionUrl} className="mt-3 inline-block font-medium underline">Back to {label.toLowerCase()}s</Link></div>;

  return (
    <article className="mx-auto w-full max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={collectionUrl} className="text-sm font-medium text-indigo-700 hover:text-indigo-900">← Back to {label.toLowerCase()}s</Link>
        <div className="flex gap-2"><button type="button" onClick={() => setIsEditing(true)} className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50">Edit {label.toLowerCase()}</button><button type="button" onClick={deleteItem} className="rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50">Delete</button></div>
      </div>
      {error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{label}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950">{item?.name}</h1>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-600">{item?.description || `No description for this ${label.toLowerCase()}.`}</p>
        <div className="mt-6 grid gap-4 border-t border-zinc-100 pt-5 sm:grid-cols-3">
          <div><p className="text-xs uppercase tracking-wide text-zinc-400">Status</p><p className="mt-1 text-sm font-medium capitalize text-zinc-800">{(item?.status || (isCycle ? "upcoming" : "backlog")).replaceAll("_", " ")}</p></div>
          <div><p className="text-xs uppercase tracking-wide text-zinc-400">Start date</p><p className="mt-1 text-sm font-medium text-zinc-800">{item?.start_date ? new Date(item.start_date).toLocaleDateString() : "Not set"}</p></div>
          <div><p className="text-xs uppercase tracking-wide text-zinc-400">{isCycle ? "End date" : "Target date"}</p><p className="mt-1 text-sm font-medium text-zinc-800">{(isCycle ? item?.end_date : item?.target_date) ? new Date(isCycle ? item.end_date : item.target_date).toLocaleDateString() : "Not set"}</p></div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4"><div><h2 className="font-semibold text-zinc-900">Tasks</h2><p className="mt-1 text-xs text-zinc-500">Tasks included in this {label.toLowerCase()}.</p></div><span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-600">{issues.length}</span></div>
        <form onSubmit={addIssue} className="flex flex-wrap gap-2 border-b border-zinc-100 p-4"><select aria-label="Choose a task to add" value={selectedIssue} onChange={(event) => setSelectedIssue(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm"><option value="">Add a task...</option>{availableIssues.map((issue) => <option key={issue.id} value={issue.id}>{issue.identifier || `#${issue.sequence_id || "?"}`} · {issue.title}</option>)}</select><button type="submit" disabled={!selectedIssue} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Add task</button></form>
        {issues.length ? <div className="divide-y divide-zinc-100">{issues.map((issue) => <div key={issue.id} className="flex items-center justify-between gap-3 px-5 py-3"><Link href={`/w/${encodeURIComponent(slug)}/p/${encodeURIComponent(projectId)}/issues/${encodeURIComponent(issue.id)}`} className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-zinc-900 hover:text-indigo-700">{issue.title}</span><span className="mt-1 block text-xs text-zinc-400">{issue.identifier || `#${issue.sequence_id || "?"}`}</span></Link><button type="button" onClick={() => removeIssue(issue)} className="rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50">Remove</button></div>)}</div> : <p className="px-5 py-10 text-center text-sm text-zinc-500">No tasks are linked to this {label.toLowerCase()} yet.</p>}
      </section>

      {isEditing && form ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsEditing(false); }}><section role="dialog" aria-modal="true" aria-labelledby="edit-collection-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between"><div><h2 id="edit-collection-title" className="text-lg font-semibold text-zinc-900">Edit {label.toLowerCase()}</h2><p className="mt-1 text-sm text-zinc-500">Update planning details and dates.</p></div><button type="button" aria-label="Close" onClick={() => setIsEditing(false)} className="text-xl text-zinc-400">×</button></div><form onSubmit={save} className="mt-5 space-y-4"><label className="block text-sm font-medium text-zinc-700">Name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm" /></label><label className="block text-sm font-medium text-zinc-700">Description<textarea rows={3} value={form.description || ""} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm" /></label>{!isCycle ? <><label className="block text-sm font-medium text-zinc-700">Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm">{moduleStatuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label><label className="block text-sm font-medium text-zinc-700">Lead<select value={form.lead_id} onChange={(event) => setForm({ ...form, lead_id: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm"><option value="">No lead</option>{members.map((member) => { const id = member.user_id || member.user?.id || member.id; return <option key={id} value={id}>{member.user?.display_name || member.display_name || member.user?.email || member.email || "Workspace member"}</option>; })}</select></label></> : null}<div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium text-zinc-700">Start date<input type="date" value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm" /></label><label className="block text-sm font-medium text-zinc-700">{isCycle ? "End date" : "Target date"}<input type="date" value={isCycle ? form.end_date : form.target_date} onChange={(event) => setForm({ ...form, [isCycle ? "end_date" : "target_date"]: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm" /></label></div><div className="flex justify-end gap-3 border-t border-zinc-100 pt-4"><button type="button" onClick={() => setIsEditing(false)} className="rounded-lg border border-zinc-200 px-4 py-2.5 text-sm">Cancel</button><button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Saving..." : "Save changes"}</button></div></form></section></div> : null}
    </article>
  );
}
