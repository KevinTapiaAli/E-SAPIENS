import { notFound } from "next/navigation";
import { portalSession } from "@/features/portal/server";
import { isWorkspaceRole } from "@/features/portal/navigation";
import { PortalHeading } from "@/features/portal/portal-ui";
import { SpaceChoices } from "@/features/portal/space-home";
import { AdminDashboard } from "@/features/analytics/admin-dashboard";
import {
  TeacherDashboard,
  type TeacherDashboardFilters,
} from "@/features/teaching/teacher-dashboard";
import { StudentDashboard } from "@/features/portal/student-dashboard";

export default async function PortalHome({
  params,
  searchParams,
}: {
  params: Promise<{ role: string }>;
  searchParams: Promise<TeacherDashboardFilters & { days?: string }>;
}) {
  const { role } = await params;
  if (!isWorkspaceRole(role)) notFound();
  const user = await portalSession();
  if (
    role === "docente" &&
    user.roles.includes("docente") &&
    user.permissions.includes("teaching.manage")
  )
    return <TeacherDashboard user={user} filters={await searchParams} />;
  if (
    role === "estudiante" &&
    user.roles.includes("estudiante") &&
    user.permissions.includes("classroom.study") &&
    user.permissions.includes("dashboard.student")
  )
    return <StudentDashboard user={user} />;
  if (
    role === "administrador" &&
    user.permissions.includes("dashboard.admin") &&
    user.permissions.includes("academic.read")
  )
    return <AdminDashboard user={user} filters={await searchParams} />;
  return (
    <div className="mx-auto max-w-5xl py-6 sm:py-12">
      <PortalHeading
        eyebrow="Tu espacio E-Sapiens"
        title={`Hola, ${user.firstName}`}
        description="¿Qué necesitas hacer hoy? Elige un espacio. Puedes cambiar de uno a otro sin cerrar sesión."
      />
      <SpaceChoices role={role} />
    </div>
  );
}
