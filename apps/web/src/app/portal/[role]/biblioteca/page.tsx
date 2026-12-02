import Link from "next/link";
import { notFound } from "next/navigation";
import type { PublicLibraryItem, PublicPage } from "@esapiens/contracts";
import { portalSession } from "@/features/portal/server";
import { isWorkspaceRole } from "@/features/portal/navigation";
import { readPrivateApi } from "@/features/auth/server";
import { isRecord, isPublicPage } from "@/shared/api/public-api";
import { PortalHeading, PortalUnavailable } from "@/features/portal/portal-ui";
import { isResourceId } from "@/features/classroom/server";
import { AcademicAction } from "@/features/classroom/academic-action";
import { isLibraryCourseTitles, isLibraryType } from "@/features/library/api";
import { LibraryResourceCard } from "@/features/library/library-resource-card";
import { StatePanel } from "@/shared/ui/state-panel";

type Saved = Pick<
  PublicLibraryItem,
  "id" | "title" | "description" | "courseTitles"
> &
  Partial<Pick<PublicLibraryItem, "type">>;
const isSaved = (v: unknown): v is PublicPage<Saved> =>
  isPublicPage(
    v,
    (i: unknown): i is Saved =>
      isRecord(i) &&
      typeof i.id === "string" &&
      typeof i.title === "string" &&
      typeof i.description === "string" &&
      (i.type === undefined || isLibraryType(i.type)) &&
      isLibraryCourseTitles(i.courseTitles),
  );
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ role: string }>;
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { role } = await params;
  if (!isWorkspaceRole(role)) notFound();
  await portalSession();
  const { cursor } = await searchParams;
  const r = await readPrivateApi(
    `academic/saved-library${isResourceId(cursor ?? "") ? `?cursor=${cursor}` : ""}`,
    isSaved,
  );
  if (!r.data) return <PortalUnavailable />;
  return (
    <>
      <PortalHeading
        title="Mi biblioteca"
        description="Consulta las fichas bibliográficas que guardaste."
      />
      <Link className="button button-primary mb-4" href="/biblioteca">
        Explorar biblioteca
      </Link>
      {!r.data.items.length && (
        <StatePanel
          title="Todavía no guardaste referencias"
          description="Abre una ficha de la biblioteca y selecciona Guardar referencia."
          compact
        />
      )}
      <section
        className="grid gap-4 sm:grid-cols-2"
        aria-label="Referencias guardadas"
      >
        {r.data.items.map((i) => (
          <LibraryResourceCard key={i.id} resource={i}>
            <AcademicAction
              path={`saved-library/${i.id}`}
              label="Retirar de mi lista"
              payload={{ saved: false }}
              variant="secondary"
            />
          </LibraryResourceCard>
        ))}
      </section>
      {r.data.nextCursor && (
        <Link
          className="button button-secondary mt-4"
          href={`?cursor=${r.data.nextCursor}`}
        >
          Más referencias
        </Link>
      )}
      {cursor && (
        <Link className="text-link" href="?">
          Volver al inicio
        </Link>
      )}
    </>
  );
}
