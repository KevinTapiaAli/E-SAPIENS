import { notFound } from "next/navigation";
import { portalSession } from "@/features/portal/server";
import { AdminCommerce } from "@/features/lms/admin-commerce";
import { StudentCommerce } from "@/features/lms/student-commerce";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ role: string }>;
  searchParams: Promise<{
    cursor?: string;
    orders?: string;
    plans?: string;
    q?: string;
    courseId?: string;
  }>;
}) {
  const { role } = await params;
  if (role !== "administrador" && role !== "estudiante") notFound();
  const user = await portalSession();
  const search = await searchParams;
  if (role === "administrador") {
    if (
      !user.roles.includes("administrador_general") ||
      !user.permissions.includes("commerce.manage")
    ) {
      notFound();
    }
    return <AdminCommerce search={search} timeZone={user.timeZone} />;
  }
  return <StudentCommerce search={search} timeZone={user.timeZone} />;
}
