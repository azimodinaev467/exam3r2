import type { Metadata } from "next";
import ProjectCollectionDetails from "@/features/projects/ProjectCollectionDetails";

export const metadata: Metadata = { title: "Cycle" };

export default async function CyclePage({
  params,
}: {
  params: Promise<{ slug: string; projectId: string; cycleId: string }>;
}) {
  const { slug, projectId, cycleId } = await params;
  return <ProjectCollectionDetails slug={slug} projectId={projectId} itemId={cycleId} type="cycles" />;
}
