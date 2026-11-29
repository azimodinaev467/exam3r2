"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GetIssues, GetStates, UpdateIssue } from "@/app/(dashboard)/w/[slug]/tasks/api";

const EMPTY_LIST = [];

function stateName(issue, states) {
  const issueState = typeof issue.state === "string" ? issue.state : issue.state?.name;
  return states.find((state) => state.id === issue.state_id)?.name || issueState || "No status";
}

export default function ProjectBoard({ slug, projectId }) {
  const queryClient = useQueryClient();
  const [draggedIssue, setDraggedIssue] = useState(null);
  const [dragOver, setDragOver] = useState(null);
  const [moveError, setMoveError] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["project-issues", slug, projectId],
    queryFn: async () => {
      const [issues, states] = await Promise.all([GetIssues(slug, projectId), GetStates(slug, projectId)]);
      return { issues: Array.isArray(issues) ? issues : [], states: Array.isArray(states) ? states : [] };
    },
  });

  const issues = data?.issues ?? EMPTY_LIST;
  const states = data?.states ?? EMPTY_LIST;
  const columns = useMemo(() => {
    if (states.length) return states;
    return [...new Set(issues.map((issue) => stateName(issue, states)).filter((name) => name !== "No status"))]
      .map((name) => ({ id: "", name }));
  }, [issues, states]);

  const moveMutation = useMutation({
    mutationFn: async ({ issueId, stateId }) => {
      const result = await UpdateIssue(slug, projectId, issueId, { state_id: stateId });
      if (result?.error) throw new Error(result.error);
      return result;
    },
    onSuccess: async () => {
      setMoveError("");
      await queryClient.invalidateQueries({ queryKey: ["project-issues", slug, projectId] });
    },
    onError: (mutationError) => setMoveError(mutationError.message || "Could not update issue status."),
  });

  function moveTo(state) {
    setDragOver(null);
    if (draggedIssue && state.id && draggedIssue.state_id !== state.id) {
      moveMutation.mutate({ issueId: draggedIssue.id, stateId: state.id });
    }
    setDraggedIssue(null);
  }

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">Project board</h2>
        <p className="mt-1 text-sm text-zinc-500">Only this project’s issues. Drag a card to change its status.</p>
      </div>
      {moveError ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{moveError}</p> : null}
      {isLoading ? (
        <div className="py-16 text-center text-sm text-zinc-400">Loading board...</div>
      ) : error ? (
        <div role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error.message}</div>
      ) : columns.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
          <p className="font-medium text-zinc-800">No statuses configured</p>
          <p className="mt-1 text-sm text-zinc-500">Add project states in Settings to use the board.</p>
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-3">
          {columns.map((column) => {
            const columnIssues = issues.filter((issue) => stateName(issue, states).toLowerCase() === column.name.toLowerCase());
            const isOver = dragOver === column.id;
            return (
              <section
                key={column.id || column.name}
                onDragOver={(event) => { if (column.id) { event.preventDefault(); setDragOver(column.id); } }}
                onDragLeave={() => { if (isOver) setDragOver(null); }}
                onDrop={(event) => { event.preventDefault(); moveTo(column); }}
                className={`w-[280px] min-w-[280px] rounded-xl p-2 transition-colors ${isOver ? "bg-indigo-50 ring-2 ring-indigo-300" : "bg-zinc-100/70"}`}
              >
                <div className="mb-3 flex items-center justify-between px-2 py-1">
                  <h3 className="text-sm font-semibold text-zinc-800">{column.name}</h3>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs text-zinc-500">{columnIssues.length}</span>
                </div>
                <div className="flex min-h-32 flex-col gap-2">
                  {columnIssues.map((issue) => (
                    <article
                      key={issue.id}
                      draggable={Boolean(column.id)}
                      onDragStart={() => setDraggedIssue(issue)}
                      onDragEnd={() => { setDraggedIssue(null); setDragOver(null); }}
                      className={`rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-indigo-200 ${draggedIssue?.id === issue.id ? "opacity-50" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                        <span>{issue.identifier || (issue.sequence_id ? `#${issue.sequence_id}` : "Issue")}</span>
                        <span className="capitalize">{issue.priority && issue.priority !== "none" ? issue.priority : ""}</span>
                      </div>
                      <Link href={`/w/${encodeURIComponent(slug)}/p/${encodeURIComponent(projectId)}/issues/${encodeURIComponent(issue.id)}`} className="mt-2 block text-sm font-semibold text-zinc-900 hover:text-indigo-700">
                        {issue.title}
                      </Link>
                      {issue.assignees?.[0] ? <p className="mt-3 truncate text-xs text-zinc-500">{issue.assignees[0].display_name || issue.assignees[0].name || issue.assignees[0].email}</p> : null}
                    </article>
                  ))}
                  {columnIssues.length === 0 ? <p className="px-3 py-5 text-center text-xs text-zinc-400">No issues</p> : null}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
