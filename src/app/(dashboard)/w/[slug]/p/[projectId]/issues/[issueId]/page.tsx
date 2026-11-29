import type { Metadata } from "next";
import ProjectIssueDetails from "@/features/projects/ProjectIssueDetails";

export const metadata: Metadata = { title: "Issue" };

export default async function IssuePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; projectId: string; issueId: string }>;
  searchParams: Promise<{ edit?: string | string[] }>;
}) {
  const [{ slug, projectId, issueId }, query] = await Promise.all([params, searchParams]);
  const editValue = Array.isArray(query.edit) ? query.edit[0] : query.edit;
  return <ProjectIssueDetails slug={slug} projectId={projectId} issueId={issueId} initialEdit={editValue === "1"} />;
}
