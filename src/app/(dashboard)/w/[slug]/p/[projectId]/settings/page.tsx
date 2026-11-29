import type { Metadata } from "next";
import ProjectSettingsForm from "@/features/projects/ProjectSettingsForm";

export const metadata: Metadata = { title: "Project settings" };

export default async function ProjectSettingsPage({
  params,
}: {
  params: Promise<{ slug: string; projectId: string }>;
}) {
  const { slug, projectId } = await params;
  return <ProjectSettingsForm slug={slug} projectId={projectId} />;
}
