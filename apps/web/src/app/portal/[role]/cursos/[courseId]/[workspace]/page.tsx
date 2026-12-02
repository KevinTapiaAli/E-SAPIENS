import { notFound } from "next/navigation";
import { isWorkspaceRole } from "@/features/portal/navigation";
import { portalSession } from "@/features/portal/server";
import { isResourceId } from "@/features/classroom/server";
import { TeachingWorkspace } from "@/features/teaching/workspace";
import {
  ResourceAccessPage,
  type ResourceAccessFilters,
} from "@/features/teaching/resource-access";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ role: string; courseId: string; workspace: string }>;
  searchParams: Promise<
    ResourceAccessFilters & { cursor?: string; nuevo?: string }
  >;
}) {
  const { role, courseId, workspace } = await params;
  const filters = await searchParams;
  const { cursor, q, nuevo } = filters;
  if (
    !isWorkspaceRole(role) ||
    !isResourceId(courseId) ||
    !["materiales", "tareas", "acceso"].includes(workspace)
  )
    notFound();
  const user = await portalSession();
  if (workspace === "acceso") {
    if (role !== "docente") notFound();
    return (
      <ResourceAccessPage courseId={courseId} user={user} filters={filters} />
    );
  }
  return (
    <TeachingWorkspace
      role={role}
      courseId={courseId}
      section={workspace as "materiales" | "tareas"}
      user={user}
      q={typeof q === "string" ? q.slice(0, 100) : ""}
      cursor={isResourceId(cursor ?? "") ? cursor : undefined}
      newMaterial={workspace === "materiales" && nuevo === "1"}
    />
  );
}
