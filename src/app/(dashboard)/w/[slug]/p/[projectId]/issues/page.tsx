import type { Metadata } from "next";
import ProjectIssues from "@/features/projects/ProjectIssues";

export const metadata: Metadata = { title: "Issues" };

export default async function IssuesPage({ params }: { params: Promise<{ slug: string; projectId: string }> }) {
  const { slug, projectId } = await params;
  return <ProjectIssues slug={slug} projectId={projectId} />;
}
