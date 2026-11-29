import type { Metadata } from "next";
import ProjectIssueDetails from "@/features/projects/ProjectIssueDetails";

export const metadata: Metadata = { title: "Issue" };

export default async function IssuePage({ params }: { params: Promise<{ slug: string; projectId: string; issueId: string }> }) {
  const { slug, projectId, issueId } = await params;
  return <ProjectIssueDetails slug={slug} projectId={projectId} issueId={issueId} />;
}
