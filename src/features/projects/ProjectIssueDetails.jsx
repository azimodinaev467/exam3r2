"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { GetIssues, GetStates } from "@/app/(dashboard)/w/[slug]/tasks/api";

export default function ProjectIssueDetails({ slug, projectId, issueId }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["project-issue", slug, projectId, issueId],
    queryFn: async () => {
      const [issues, states] = await Promise.all([GetIssues(slug, projectId), GetStates(slug, projectId)]);
      const issue = issues.find((item) => String(item.id) === String(issueId));
      if (!issue) throw new Error("This issue was not found in the project.");
      return { issue, states };
    },
  });

  const backHref = `/w/${encodeURIComponent(slug)}/p/${encodeURIComponent(projectId)}/issues`;
  if (isLoading) return <p className="py-12 text-center text-sm text-zinc-400">Loading issue...</p>;
  if (error) return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
      <p>{error.message}</p>
      <Link href={backHref} className="mt-3 inline-block font-medium underline">Back to project issues</Link>
    </div>
  );

  const { issue, states } = data;
  const issueState = typeof issue.state === "string" ? issue.state : issue.state?.name;
  const status = states.find((state) => state.id === issue.state_id)?.name || issueState || "No status";
  const owner = issue.assignees?.map((assignee) => assignee.display_name || assignee.name || assignee.email).filter(Boolean).join(", ") || "Unassigned";
  const priority = issue.priority || "none";

  return (
    <article className="mx-auto w-full max-w-4xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href={backHref} className="text-sm font-medium text-indigo-700 hover:text-indigo-900">← Back to issues</Link>
        <Link href={`/w/${encodeURIComponent(slug)}/p/${encodeURIComponent(projectId)}/board`} className="text-sm text-zinc-500 hover:text-zinc-900">Open project board</Link>
      </div>
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{issue.identifier || (issue.sequence_id ? `#${issue.sequence_id}` : "Issue")}</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950">{issue.title}</h2>
        <div className="mt-6 grid gap-4 border-y border-zinc-100 py-5 sm:grid-cols-3">
          <div><p className="text-xs uppercase tracking-wide text-zinc-400">Status</p><p className="mt-1 text-sm font-medium text-zinc-800">{status}</p></div>
          <div><p className="text-xs uppercase tracking-wide text-zinc-400">Priority</p><p className="mt-1 text-sm font-medium capitalize text-zinc-800">{priority}</p></div>
          <div><p className="text-xs uppercase tracking-wide text-zinc-400">Assignee</p><p className="mt-1 text-sm font-medium text-zinc-800">{owner}</p></div>
        </div>
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-zinc-800">Description</h3>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-600">{issue.description || "No description added."}</p>
        </div>
        <div className="mt-8 grid gap-3 border-t border-zinc-100 pt-5 text-xs text-zinc-500 sm:grid-cols-2">
          <p>Created {issue.created_at ? new Date(issue.created_at).toLocaleString() : "—"}</p>
          <p>Due {issue.due_date ? new Date(issue.due_date).toLocaleDateString() : "—"}</p>
        </div>
      </section>
    </article>
  );
}
