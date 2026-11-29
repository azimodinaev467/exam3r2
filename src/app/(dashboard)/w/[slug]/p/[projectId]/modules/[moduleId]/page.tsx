import type { Metadata } from "next";
import ProjectCollectionDetails from "@/features/projects/ProjectCollectionDetails";

export const metadata: Metadata = { title: "Module" };

export default async function ModulePage({
  params,
}: {
  params: Promise<{ slug: string; projectId: string; moduleId: string }>;
}) {
  const { slug, projectId, moduleId } = await params;
  return <ProjectCollectionDetails slug={slug} projectId={projectId} itemId={moduleId} type="modules" />;
}
