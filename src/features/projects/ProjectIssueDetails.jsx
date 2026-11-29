"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  GetIssues,
  GetStates,
  GetLabels,
  GetMembers,
  UpdateIssue,
} from "@/app/(dashboard)/w/[slug]/tasks/api";

const priorities = ["none", "low", "medium", "high", "urgent"];
const EMPTY_LIST = [];

function formatDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function getIssueForm(issue, states, status, priority) {
  const firstAssignee = issue.assignees?.[0];
  const firstLabel = issue.labels?.[0];
  return {
    title: issue.title || "",
    description: issue.description || "",
    stateId: String(issue.state_id || states.find((state) => state.name === status)?.id || ""),
    priority,
    assigneeId: String(firstAssignee?.user_id || firstAssignee?.user?.id || firstAssignee?.id || ""),
    labelId: String(firstLabel?.id || ""),
    dueDate: formatDateInput(issue.due_date),
  };
}

export default function ProjectIssueDetails({ slug, projectId, issueId, initialEdit = false }) {
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(initialEdit);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["project-issue", slug, projectId, issueId],
    queryFn: async () => {
      const [issues, states, labels, members] = await Promise.all([
        GetIssues(slug, projectId),
        GetStates(slug, projectId),
        GetLabels(slug, projectId),
        GetMembers(slug),
      ]);
      const issue = issues.find((item) => String(item.id) === String(issueId));
      if (!issue) throw new Error("This issue was not found in the project.");
      return {
        issue,
        states: Array.isArray(states) ? states : [],
        labels: Array.isArray(labels) ? labels : [],
        members: Array.isArray(members) ? members : [],
      };
    },
  });

  const issue = data?.issue;
  const states = data?.states ?? EMPTY_LIST;
  const labels = data?.labels ?? EMPTY_LIST;
  const members = data?.members ?? EMPTY_LIST;
  const issueState = typeof issue?.state === "string" ? issue.state : issue?.state?.name;
  const status = states.find((state) => state.id === issue?.state_id)?.name || issueState || "No status";
  const priority = issue?.priority || "none";
  const formValues = form || (issue ? getIssueForm(issue, states, status, priority) : null);

  const updateMutation = useMutation({
    mutationFn: async (values) => {
      const result = await UpdateIssue(slug, projectId, issueId, {
        title: values.title.trim(),
        description: values.description.trim(),
        state_id: values.stateId,
        priority: values.priority,
        assignee_ids: values.assigneeId ? [values.assigneeId] : [],
        label_ids: values.labelId ? [values.labelId] : [],
        due_date: values.dueDate || null,
      });
      if (result?.error) throw new Error(result.error);
      return result;
    },
    onSuccess: async () => {
      setFormError("");
      setIsEditing(false);
      setForm(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["project-issue", slug, projectId, issueId] }),
        queryClient.invalidateQueries({ queryKey: ["project-issues", slug, projectId] }),
        queryClient.invalidateQueries({ queryKey: ["my-tasks", slug] }),
      ]);
    },
    onError: (mutationError) => setFormError(mutationError.message || "Could not save issue changes."),
  });

  const backHref = "/w/" + encodeURIComponent(slug) + "/p/" + encodeURIComponent(projectId) + "/issues";
  if (isLoading) return <p className="py-12 text-center text-sm text-zinc-400">Loading issue...</p>;
  if (error) return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
      <p>{error.message}</p>
      <Link href={backHref} className="mt-3 inline-block font-medium underline">Back to project issues</Link>
    </div>
  );

  const owner = issue.assignees?.map((assignee) => assignee.display_name || assignee.name || assignee.email).filter(Boolean).join(", ") || "Unassigned";

  function submitChanges(event) {
    event.preventDefault();
    setFormError("");
    if (formValues) updateMutation.mutate(formValues);
  }

  function openEditor() {
    if (!issue) return;
    setForm(getIssueForm(issue, states, status, priority));
    setFormError("");
    setIsEditing(true);
  }

  return (
    <article className="mx-auto w-full max-w-4xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href={backHref} className="text-sm font-medium text-indigo-700 hover:text-indigo-900">← Back to issues</Link>
        <div className="flex items-center gap-4">
          <Link href={"/w/" + encodeURIComponent(slug) + "/p/" + encodeURIComponent(projectId) + "/board"} className="text-sm text-zinc-500 hover:text-zinc-900">Open project board</Link>
          <button type="button" onClick={openEditor} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Edit issue</button>
        </div>
      </div>
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{issue.identifier || (issue.sequence_id ? "#" + issue.sequence_id : "Issue")}</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950">{issue.title}</h2>
        <div className="mt-6 grid gap-4 border-y border-zinc-100 py-5 sm:grid-cols-4">
          <div><p className="text-xs uppercase tracking-wide text-zinc-400">Status</p><p className="mt-1 text-sm font-medium text-zinc-800">{status}</p></div>
          <div><p className="text-xs uppercase tracking-wide text-zinc-400">Priority</p><p className="mt-1 text-sm font-medium capitalize text-zinc-800">{priority}</p></div>
          <div><p className="text-xs uppercase tracking-wide text-zinc-400">Assignee</p><p className="mt-1 text-sm font-medium text-zinc-800">{owner}</p></div>
          <div><p className="text-xs uppercase tracking-wide text-zinc-400">Due</p><p className="mt-1 text-sm font-medium text-zinc-800">{issue.due_date ? new Date(issue.due_date).toLocaleDateString() : "—"}</p></div>
        </div>
        {issue.labels?.length ? <div className="mt-5 flex flex-wrap gap-2">{issue.labels.map((label) => <span key={label.id || label.name} className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">{label.name}</span>)}</div> : null}
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-zinc-800">Description</h3>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-600">{issue.description || "No description added."}</p>
        </div>
        <div className="mt-8 grid gap-3 border-t border-zinc-100 pt-5 text-xs text-zinc-500 sm:grid-cols-2">
          <p>Created {issue.created_at ? new Date(issue.created_at).toLocaleString() : "—"}</p>
          <p>Updated {issue.updated_at ? new Date(issue.updated_at).toLocaleString() : "—"}</p>
        </div>
      </section>

      {isEditing && data ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsEditing(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="edit-issue-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div><h3 id="edit-issue-title" className="text-lg font-semibold text-zinc-900">Edit issue</h3><p className="mt-1 text-sm text-zinc-500">Update this issue in the current project.</p></div>
              <button type="button" aria-label="Close" onClick={() => setIsEditing(false)} className="text-xl leading-none text-zinc-400 hover:text-zinc-700">×</button>
            </div>
            <form onSubmit={submitChanges} className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-zinc-700">Title
                <input required maxLength={200} value={formValues.title} onChange={(event) => setForm({ ...formValues, title: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
              </label>
              <label className="block text-sm font-medium text-zinc-700">Description
                <textarea rows={4} value={formValues.description} onChange={(event) => setForm({ ...formValues, description: event.target.value })} className="mt-1 w-full resize-y rounded-lg border border-zinc-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium text-zinc-700">Status
                  <select required value={formValues.stateId} onChange={(event) => setForm({ ...formValues, stateId: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm">
                    {states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-zinc-700">Priority
                  <select value={formValues.priority} onChange={(event) => setForm({ ...formValues, priority: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm">
                    {priorities.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-zinc-700">Assignee
                  <select value={formValues.assigneeId} onChange={(event) => setForm({ ...formValues, assigneeId: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm">
                    <option value="">Unassigned</option>
                    {members.map((member) => {
                      const memberId = member.user_id || member.user?.id || member.id;
                      const memberName = member.user?.display_name || member.display_name || member.name || member.user?.email || member.email || "Workspace member";
                      return <option key={memberId} value={memberId}>{memberName}</option>;
                    })}
                  </select>
                </label>
                <label className="block text-sm font-medium text-zinc-700">Label
                  <select value={formValues.labelId} onChange={(event) => setForm({ ...formValues, labelId: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm">
                    <option value="">No label</option>
                    {labels.map((label) => <option key={label.id} value={label.id}>{label.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-zinc-700 sm:col-span-2">Due date
                  <input type="date" value={formValues.dueDate} onChange={(event) => setForm({ ...formValues, dueDate: event.target.value })} className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm" />
                </label>
              </div>
              {formError ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p> : null}
              <div className="flex justify-end gap-3 border-t border-zinc-100 pt-4">
                <button type="button" onClick={() => setIsEditing(false)} className="rounded-lg border border-zinc-200 px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50">Cancel</button>
                <button type="submit" disabled={updateMutation.isPending || !states.length} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{updateMutation.isPending ? "Saving..." : "Save changes"}</button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </article>
  );
}
