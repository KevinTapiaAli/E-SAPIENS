import type { ReactNode } from "react";
import type { PublicLibraryItem } from "@esapiens/contracts";
import Link from "next/link";
import { Badge } from "@/shared/ui/badge";

const typeLabels: Record<PublicLibraryItem["type"], string> = {
  libro: "Libro",
  articulo: "Artículo",
  guia: "Guía",
  video: "Video",
};

type ResourceMetadata = {
  type?: PublicLibraryItem["type"];
  courseTitles?: readonly string[];
};

export function LibraryResourceMetadata({
  type,
  courseTitles,
}: ResourceMetadata) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted">
      {type && <Badge variant="brand">{typeLabels[type]}</Badge>}
      {!!courseTitles?.length && (
        <p className="min-w-0 break-words">
          <span className="font-semibold">
            {courseTitles.length === 1 ? "Materia" : "Materias"}
          </span>{" "}
          · {courseTitles.join(" · ")}
        </p>
      )}
    </div>
  );
}

export function LibraryResourceCard({
  resource,
  children,
}: {
  resource: ResourceMetadata & {
    id: string;
    title: string;
    description: string;
    authors?: readonly string[];
  };
  children?: ReactNode;
}) {
  return (
    <article className="ui-card flex min-w-0 flex-col p-4 sm:p-5">
      <LibraryResourceMetadata
        type={resource.type}
        courseTitles={resource.courseTitles}
      />
      <h2 className="mt-2 break-words text-lg font-semibold">
        {resource.title}
      </h2>
      {!!resource.authors?.length && (
        <p className="mt-1 text-sm text-muted">{resource.authors.join(", ")}</p>
      )}
      <p className="mt-2 line-clamp-3 break-words text-sm leading-6 text-muted">
        {resource.description}
      </p>
      <div className="mt-auto pt-4">
        <Link
          href={`/biblioteca/${resource.id}`}
          className="button button-primary"
          aria-label={`Consultar ficha de ${resource.title}`}
        >
          Ver ficha
        </Link>
        {children}
      </div>
    </article>
  );
}
