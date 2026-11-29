import type { Metadata } from "next";
import WorkspaceSettingsForm from "@/features/workspaces/WorkspaceSettingsForm";

export const metadata: Metadata = { title: "Workspace settings" };

export default async function WorkspaceSettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <WorkspaceSettingsForm slug={slug} />;
}
