const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3000/api/v1";

export async function projectApi(path, options = {}) {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error?.message || data?.message || `Request failed (${response.status})`);
  }
  return data;
}

export async function getWorkspacePath(workspaceName) {
  const result = await projectApi("/workspaces");
  const workspaces = Array.isArray(result) ? result : result?.items || [];
  let workspace = workspaces[0];

  if (!workspace) {
    const name = workspaceName?.trim() || "My";
    const slugBase = name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 38) || "workspace";
    const suffix = Math.random().toString(36).slice(2, 8).padEnd(6, "0");

    workspace = await projectApi("/workspaces", {
      method: "POST",
      body: {
        name: `${name}'s workspace`,
        slug: `${slugBase}-${suffix}`,
      },
    });
  }

  if (!workspace?.slug) {
    throw new Error("Could not find or create a workspace.");
  }

  localStorage.setItem("activeWorkspaceSlug", workspace.slug);
  return `/w/${encodeURIComponent(workspace.slug)}/tasks`;
}

export function workspaceProjectsPath(slug) {
  return `/workspaces/${encodeURIComponent(slug)}/projects`;
}

export function projectPath(slug, projectId) {
  return `${workspaceProjectsPath(slug)}/${encodeURIComponent(projectId)}`;
}

