import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readPrivateApi } from "@/features/auth/server";
import { portalSectionLabels } from "@/features/portal/navigation";
import { PortalHeading, PortalUnavailable } from "@/features/portal/portal-ui";
import { portalSession } from "@/features/portal/server";
import { LIBRARY_ADMIN_PATH } from "@/features/library-admin/library-form-rules";
import { LibraryItemForm } from "@/features/library-admin/library-item-form";
import { isLibraryModuleOptions } from "@/features/library-admin/server";

export const metadata: Metadata = { title: "Nueva ficha · Biblioteca" };

export default async function NewLibraryItemPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  if (role !== "administrador") notFound();
  const user = await portalSession();
  if (!user.permissions.includes("academic.edit")) notFound();
  const options = await readPrivateApi(
    "academic/management/library/modules",
    isLibraryModuleOptions,
  );
  return (
    <>
      <Link
        href={LIBRARY_ADMIN_PATH}
        className="text-link mb-6 inline-flex min-h-11 items-center"
      >
        ← {portalSectionLabels.libraryManagement}
      </Link>
      <PortalHeading
        title="Nueva ficha"
        description="Describe la obra, sus autores y capítulos, y dónde se usa como bibliografía. La ficha no entrega el archivo."
      />
      {options.data ? (
        <section className="ui-card max-w-4xl p-4 sm:p-8">
          <LibraryItemForm options={options.data} />
        </section>
      ) : (
        <PortalUnavailable />
      )}
    </>
  );
}
