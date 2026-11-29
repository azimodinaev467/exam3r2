import type { Metadata } from "next";
import ProjectBoard from "@/features/projects/ProjectBoard";

export const metadata: Metadata = { title: "Project board" };

export default async function ProjectBoardPage({ params }: { params: Promise<{ slug: string; projectId: string }> }) {
  const { slug, projectId } = await params;
  return <ProjectBoard slug={slug} projectId={projectId} />;
}
