"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { projectApi } from "@/features/projects/project-api";
import { BellIcon, PlusIcon } from "@/shared/ui/icons";

const pageNames: Record<string, string> = {
  board: "Workspace board",
  cycles: "Cycles",
  issues: "Issues",
  labels: "Labels",
  members: "Team members",
  modules: "Modules",
  notifications: "Notifications",
  projects: "Projects",
  settings: "Settings",
  states: "States",
  tasks: "My tasks",
};

type SearchResult = { id: string; title: string; href: string; subtitle: string };

export function WorkspaceTopbar({
  slug,
  workspaceName,
  unreadCount,
}: {
  slug: string;
  workspaceName: string;
  unreadCount: number;
}) {
  const [search, setSearch] = useState("");
  const [focused, setFocused] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);
  const pathname = usePathname() ?? "";
  const segments = pathname.split("/").filter(Boolean);
  const currentSegment = segments[segments.length - 1] ?? "";
  const projectIndex = segments.indexOf("p");
  const projectSection = projectIndex >= 0 ? segments[projectIndex + 2] : undefined;
  const isIssueDetail = projectSection === "issues" && segments.length > projectIndex + 3;
  const currentPage = projectIndex >= 0
    ? !projectSection
      ? "Project overview"
      : isIssueDetail
        ? "Issue details"
        : projectSection === "board"
          ? "Project board"
          : pageNames[projectSection] ?? "Project"
    : pageNames[currentSegment] ?? "Workspace";

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => {
    const term = search.trim();
    if (term.length < 2) {
      setResults([]);
      setSearchError("");
      setSearching(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const workspacePath = `/workspaces/${encodeURIComponent(slug)}`;
        const projectResponse = await projectApi(`${workspacePath}/projects/`);
        const projectPayload = projectResponse?.data ?? projectResponse?.items ?? projectResponse;
        const projects = Array.isArray(projectPayload) ? projectPayload : projectPayload?.items ?? [];

        const projectResults: SearchResult[] = projects
          .filter((project: { name?: string; identifier?: string }) =>
            `${project.name || ""} ${project.identifier || ""}`.toLowerCase().includes(term.toLowerCase()),
          )
          .slice(0, 4)
          .map((project: { id: string; name?: string; identifier?: string }) => ({
            id: `project-${project.id}`,
            title: project.name || "Project",
            subtitle: `${project.identifier || "Project"} · Project`,
            href: `/w/${encodeURIComponent(slug)}/p/${encodeURIComponent(project.id)}/issues`,
          }));

        const issueGroups = await Promise.all(projects.map(async (project: { id: string; name?: string; identifier?: string }) => {
          const params = new URLSearchParams({ search: term, limit: "5" });
          const response = await projectApi(`${workspacePath}/projects/${encodeURIComponent(project.id)}/issues/?${params.toString()}`);
          const payload = response?.data ?? response?.items ?? response;
          const found = Array.isArray(payload) ? payload : payload?.items ?? [];
          return found.map((issue: { id: string; title?: string; identifier?: string; sequence_id?: number }) => ({
            id: issue.id,
            title: issue.title || "Untitled task",
            subtitle: `${issue.identifier || `${project.identifier || "ISSUE"}-${issue.sequence_id || "?"}`} · ${project.name || "Project"}`,
            href: `/w/${encodeURIComponent(slug)}/p/${encodeURIComponent(project.id)}/issues/${encodeURIComponent(issue.id)}`,
          }));
        }));

        if (!cancelled) setResults([...projectResults, ...issueGroups.flat()].slice(0, 8));
      } catch (error) {
        if (!cancelled) {
          setResults([]);
          setSearchError(error instanceof Error ? error.message : "Search failed.");
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search, slug]);

  return (
    <header className="flex h-20 shrink-0 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-6 lg:px-10">
      <div className="flex min-w-0 items-center gap-3 text-sm">
        <span className="truncate text-zinc-400">{workspaceName}</span>
        <span aria-hidden="true" className="text-zinc-300">/</span>
        <span className="truncate font-medium text-zinc-700">{currentPage}</span>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <label className="relative hidden h-10 w-[280px] items-center gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-zinc-400 md:flex">
          <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="11" cy="11" r="7" />
            <path d="m16 16 4 4" strokeLinecap="round" />
          </svg>
          <input
            ref={searchRef}
            aria-label="Search workspace"
            placeholder="Search workspace..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 150)}
            className="min-w-0 flex-1 bg-transparent text-xs text-zinc-700 outline-none placeholder:text-zinc-400"
          />
          <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] text-zinc-400">⌘K</kbd>
          {focused && search.trim().length >= 2 ? (
            <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-xl border border-zinc-200 bg-white text-zinc-700 shadow-xl">
              {searching ? <p className="px-4 py-3 text-xs text-zinc-500">Searching workspace...</p> : null}
              {searchError ? <p role="alert" className="px-4 py-3 text-xs text-rose-600">{searchError}</p> : null}
              {!searching && !searchError && results.length ? (
                <ul className="max-h-80 overflow-y-auto py-1">
                  {results.map((result) => (
                    <li key={`${result.id}-${result.href}`}>
                      <Link href={result.href} onClick={() => { setSearch(""); setFocused(false); }} className="block px-4 py-3 hover:bg-zinc-50">
                        <span className="block truncate text-xs font-semibold text-zinc-900">{result.title}</span>
                        <span className="mt-1 block truncate text-[11px] text-zinc-500">{result.subtitle}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              {!searching && !searchError && !results.length ? <p className="px-4 py-3 text-xs text-zinc-500">No projects or tasks found.</p> : null}
            </div>
          ) : null}
        </label>

        <Link
          href={`/w/${slug}/notifications`}
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
          className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 transition hover:bg-zinc-50"
        >
          <BellIcon className="h-[18px] w-[18px]" />
          {unreadCount > 0 ? <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-violet-500 ring-2 ring-white" /> : null}
        </Link>

        <Link
          href={`/w/${slug}/tasks`}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-900 px-3.5 text-xs font-semibold text-white transition hover:bg-zinc-800 sm:px-4"
        >
          <PlusIcon className="h-4 w-4" />
          <span className="hidden sm:inline">New task</span>
        </Link>
      </div>
    </header>
  );
}
