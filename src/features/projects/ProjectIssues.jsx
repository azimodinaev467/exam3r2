"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreateIssue, GetIssues, GetStates } from "@/app/(dashboard)/w/[slug]/tasks/api";

const priorities = ["none", "low", "medium", "high", "urgent"];
const EMPTY_LIST = [];

function statusFor(issue, states) {
  const issueState = typeof issue.state === "string" ? issue.state : issue.state?.name;
  return states.find((state) => state.id === issue.state_id)?.name || issueState || "No status";
}

function issuePath(slug, projectId, issueId) {
  return `/w/${encodeURIComponent(slug)}/p/${encodeURIComponent(projectId)}/issues/${encodeURIComponent(issueId)}`;
}

export default function ProjectIssues({ slug, projectId }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", stateId: "", priority: "none" });
  const [formError, setFormError] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["project-issues", slug, projectId],
    queryFn: async () => {
      const [issues, states] = await Promise.all([GetIssues(slug, projectId), GetStates(slug, projectId)]);
      return { issues: Array.isArray(issues) ? issues : [], states: Array.isArray(states) ? states : [] };
    },
  });

  const issues = data?.issues ?? EMPTY_LIST;
  const states = data?.states ?? EMPTY_LIST;
  const visibleIssues = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return issues;
    return issues.filter((issue) => `${issue.title || ""} ${issue.identifier || ""} ${issue.sequence_id || ""}`.toLowerCase().includes(value));
  }, [issues, search]);

  const createMutation = useMutation({
    mutationFn: async (values) => {
      const stateId = values.stateId || states[0]?.id;
      if (!stateId) throw new Error("Add a project status before creating an issue.");
      const result = await CreateIssue(slug, projectId, {
        title: values.title.trim(),
        description: values.description.trim(),
        state_id: stateId,
        priority: values.priority,
      });
      if (result?.error) throw new Error(result.error);
      return result;
    },
    onSuccess: async () => {
      setForm({ title: "", description: "", stateId: "", priority: "none" });
      setFormError("");
      setShowCreate(false);
      await queryClient.invalidateQueries({ queryKey: ["project-issues", slug, projectId] });
    },
    onError: (mutationError) => setFormError(mutationError.message || "Could not create issue."),
  });

  function submitIssue(event) {
    event.preventDefault();
    setFormError("");
    createMutation.mutate(form);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">Issues</h2>
          <p className="mt-1 text-sm text-zinc-500">Work items that belong to this project.</p>
        </div>
        <button type="button" onClick={() => setShowCreate(true)} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700">
          + New issue
        </button>
      </div>

      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search issues by title or ID..." className="w-full rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm outline-none placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-zinc-100 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
              <th className="px-5 py-3">Issue</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Priority</th><th className="px-4 py-3">Assignee</th><th className="px-4 py-3">Due</th><th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? <tr><td colSpan={6} className="py-16 text-center text-zinc-400">Loading issues...</td></tr>
              : error ? <tr><td colSpan={6} className="py-16 text-center text-rose-600">{error.message}</td></tr>
                : visibleIssues.length === 0 ? (
                  <tr><td colSpan={6} className="py-16 text-center">
                    <p className="font-medium text-zinc-700">{search ? "No matching issues" : "No issues yet"}</p>
                    {!search ? <p className="mt-1 text-sm text-zinc-500">Create an issue to start tracking work in this project.</p> : null}
                  </td></tr>
                ) : visibleIssues.map((issue) => {
                  const assignee = issue.assignees?.[0];
                  const owner = assignee?.display_name || assignee?.name || assignee?.email || "Unassigned";
                  const priority = issue.priority || "none";
                  const identifier = issue.identifier || (issue.sequence_id ? `#${issue.sequence_id}` : "");
                  return (
                    <tr key={issue.id} className="border-b border-zinc-50 transition-colors hover:bg-zinc-50/70">
                      <td className="px-5 py-4">
                        <Link href={issuePath(slug, projectId, issue.id)} className="font-medium text-zinc-900 hover:text-indigo-700">{issue.title}</Link>
                        {identifier ? <p className="mt-1 text-xs text-zinc-400">{identifier}</p> : null}
                      </td>
                      <td className="px-4 py-4 text-zinc-600">{statusFor(issue, states)}</td>
                      <td className="px-4 py-4 capitalize text-zinc-600">{priority}</td>
                      <td className="px-4 py-4 text-zinc-600">{owner}</td>
                      <td className="px-4 py-4 text-zinc-500">{issue.due_date ? new Date(issue.due_date).toLocaleDateString() : "—"}</td>
                      <td className="px-4 py-4 text-right">
                        <Link href={issuePath(slug, projectId, issue.id) + "?edit=1"} className="text-xs font-medium text-indigo-700 hover:text-indigo-900">Edit</Link>
                      </td>
                    </tr>
                  );
                })}
          </tbody>
        </table>
      </div>

      {showCreate ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="create-issue-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div><h3 id="create-issue-title" className="text-lg font-semibold text-zinc-900">New issue</h3><p className="mt-1 text-sm text-zinc-500">This issue will be added to the current project.</p></div>
              <button type="button" aria-label="Close" onClick={() => setShowCreate(false)} className="text-xl leading-none text-zinc-400 hover:text-zinc-700">×</button>
            </div>
            <form onSubmit={submitIssue} className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-zinc-700">Title
                <input autoFocus required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" placeholder="What needs to be done?" />
              </label>
              <label className="block text-sm font-medium text-zinc-700">Description
                <textarea rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1 w-full resize-y rounded-lg border border-zinc-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" placeholder="Add context for the team..." />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-medium text-zinc-700">Status
                  <select value={form.stateId || states[0]?.id || ""} onChange={(event) => setForm({ ...form, stateId: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm">
                    {states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-zinc-700">Priority
                  <select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm">
                    {priorities.map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}
                  </select>
                </label>
              </div>
              {formError ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p> : null}
              <div className="flex justify-end gap-3 border-t border-zinc-100 pt-4">
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border border-zinc-200 px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50">Cancel</button>
                <button type="submit" disabled={createMutation.isPending} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{createMutation.isPending ? "Creating..." : "Create issue"}</button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  );
}
