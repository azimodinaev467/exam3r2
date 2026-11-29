"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { projectApi, projectPath } from "./project-api";

const moduleStatuses = ["backlog", "in_progress", "paused", "completed", "cancelled"];

function asList(result) {
  const value = result?.data ?? result?.items ?? result;
  return Array.isArray(value) ? value : Array.isArray(value?.items) ? value.items : [];
}

function emptyForm(isCycles) {
  return isCycles
    ? { name: "", description: "", start_date: "", end_date: "" }
    : { name: "", description: "", status: "backlog", lead_id: "", start_date: "", target_date: "" };
}

function toForm(item, isCycles) {
  return {
    ...emptyForm(isCycles),
    ...item,
    start_date: item?.start_date?.slice(0, 10) || "",
    ...(isCycles
      ? { end_date: item?.end_date?.slice(0, 10) || "" }
      : { target_date: item?.target_date?.slice(0, 10) || "" }),
  };
}

export default function ProjectCollections({ slug, projectId, type }) {
  const isCycles = type === "cycles";
  const title = isCycles ? "Cycles" : "Modules";
  const base = `${projectPath(slug, projectId)}/${type}`;
  const [items, setItems] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(() => emptyForm(isCycles));
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [collectionResult, memberResult] = await Promise.all([
        projectApi(`${base}/`),
        isCycles ? Promise.resolve([]) : projectApi(`/workspaces/${encodeURIComponent(slug)}/members`).catch(() => []),
      ]);
      setItems(asList(collectionResult));
      setMembers(asList(memberResult));
    } catch (loadError) {
      setError(loadError.message || `Could not load ${title.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [base, isCycles, slug, title]);

  useEffect(() => { load(); }, [load]);

  function openCreate() {
    setError("");
    setEditing(null);
    setForm(emptyForm(isCycles));
    setFormOpen(true);
  }

  function openEdit(event, item) {
    event.preventDefault();
    event.stopPropagation();
    setError("");
    setEditing(item);
    setForm(toForm(item, isCycles));
    setFormOpen(true);
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const body = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      start_date: form.start_date || null,
      ...(isCycles
        ? { end_date: form.end_date || null }
        : { target_date: form.target_date || null, status: form.status, lead_id: form.lead_id || null }),
    };
    try {
      if (editing) {
        await projectApi(`${base}/${encodeURIComponent(editing.id)}`, { method: "PATCH", body });
      } else {
        await projectApi(`${base}/`, { method: "POST", body });
      }
      setEditing(null);
      setFormOpen(false);
      await load();
    } catch (saveError) {
      setError(saveError.message || `Could not save ${title.toLowerCase().slice(0, -1)}.`);
    } finally {
      setSaving(false);
    }
  }

  async function remove(event, item) {
    event.preventDefault();
    event.stopPropagation();
    if (!window.confirm(`Delete “${item.name}”?`)) return;
    setError("");
    try {
      await projectApi(`${base}/${encodeURIComponent(item.id)}`, { method: "DELETE" });
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch (deleteError) {
      setError(deleteError.message || `Could not delete ${title.toLowerCase().slice(0, -1)}.`);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
        <div>
          <h2 className="font-semibold text-zinc-900">{title}</h2>
          <p className="mt-1 text-xs text-zinc-500">{isCycles ? "Plan and track work in iterations." : "Group related work into milestones."}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">{items.length} total</span>
          <button type="button" onClick={openCreate} className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700">+ New {isCycles ? "cycle" : "module"}</button>
        </div>
      </div>

      {error ? <p role="alert" className="m-5 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
      {loading ? <div className="space-y-3 p-5"><div className="h-12 animate-pulse rounded-lg bg-zinc-100" /><div className="h-12 animate-pulse rounded-lg bg-zinc-100" /></div> : items.length ? (
        <div className="divide-y divide-zinc-100">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-4 transition hover:bg-zinc-50">
              <Link href={`/w/${encodeURIComponent(slug)}/p/${encodeURIComponent(projectId)}/${type}/${encodeURIComponent(item.id)}`} className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">{isCycles ? "◷" : "▦"}</span>
                <span className="min-w-0"><span className="block truncate text-sm font-semibold text-zinc-900">{item.name}</span><span className="mt-1 block truncate text-xs text-zinc-500">{item.description || (isCycles ? "No cycle description" : "No module description")}</span></span>
              </Link>
              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs capitalize text-zinc-600">{item.status?.replaceAll("_", " ") || (isCycles ? "upcoming" : "backlog")}</span>
                <button type="button" onClick={(event) => openEdit(event, item)} className="rounded-md px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50">Edit</button>
                <button type="button" onClick={(event) => remove(event, item)} className="rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50">Delete</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="px-5 py-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-100 text-lg text-zinc-500">{isCycles ? "◷" : "▦"}</div>
          <p className="mt-3 text-sm font-medium text-zinc-800">No {title.toLowerCase()} yet</p>
          <p className="mt-1 text-xs text-zinc-500">Create one to start organizing this project.</p>
          <button type="button" onClick={openCreate} className="mt-4 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700">Create {isCycles ? "cycle" : "module"}</button>
        </div>
      )}

      {formOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="collection-form-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3"><div><h3 id="collection-form-title" className="text-lg font-semibold text-zinc-900">{editing ? "Edit" : "Create"} {isCycles ? "cycle" : "module"}</h3><p className="mt-1 text-sm text-zinc-500">Keep project planning details up to date.</p></div><button type="button" aria-label="Close" onClick={() => setFormOpen(false)} className="text-xl leading-none text-zinc-400 hover:text-zinc-700">×</button></div>
            <form onSubmit={save} className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-zinc-700">Name<input required maxLength={120} autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500" /></label>
              <label className="block text-sm font-medium text-zinc-700">Description<textarea rows={3} value={form.description || ""} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1 w-full resize-y rounded-lg border border-zinc-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500" /></label>
              {!isCycles ? <>
                <label className="block text-sm font-medium text-zinc-700">Status<select value={form.status || "backlog"} onChange={(event) => setForm({ ...form, status: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm">{moduleStatuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label>
                <label className="block text-sm font-medium text-zinc-700">Lead<select value={form.lead_id || ""} onChange={(event) => setForm({ ...form, lead_id: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm"><option value="">No lead</option>{members.map((member) => { const id = member.user_id || member.user?.id || member.id; return <option key={id} value={id}>{member.user?.display_name || member.display_name || member.user?.email || member.email || "Workspace member"}</option>; })}</select></label>
              </> : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium text-zinc-700">Start date<input type="date" value={form.start_date || ""} onChange={(event) => setForm({ ...form, start_date: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm" /></label>
                <label className="block text-sm font-medium text-zinc-700">{isCycles ? "End date" : "Target date"}<input type="date" value={(isCycles ? form.end_date : form.target_date) || ""} onChange={(event) => setForm({ ...form, [isCycles ? "end_date" : "target_date"]: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm" /></label>
              </div>
              {error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
              <div className="flex justify-end gap-3 border-t border-zinc-100 pt-4"><button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-zinc-200 px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50">Cancel</button><button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Saving..." : "Save"}</button></div>
            </form>
          </section>
        </div>
      ) : null}
    </section>
  );
}
