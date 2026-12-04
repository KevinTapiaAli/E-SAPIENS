"use client";

import Link from "next/link";
import { useId } from "react";
import type { WorkspaceRole } from "@esapiens/contracts";
import { Icon } from "@/shared/ui/icon";
import { BrandLogo } from "@/shared/ui/brand-logo";
import { LogoutButton } from "@/features/auth/logout-button";
import { currentPortalSpace } from "./spaces";
import { usePortalPreference } from "./use-portal-preference";
import {
  isPortalItemActive,
  portalSectionGroup,
  roleLabels,
  type PortalNavItem,
} from "./navigation";

export function PortalNavigation({
  role,
  roles,
  items,
  pathname,
  onNavigate,
  mobile = false,
  compact = false,
}: {
  role: WorkspaceRole;
  roles: WorkspaceRole[];
  items: PortalNavItem[];
  pathname: string;
  onNavigate: () => void;
  mobile?: boolean;
  compact?: boolean;
}) {
  const space = currentPortalSpace(pathname, role);
  const home = items.find((item) => item.section === "resumen");
  const sections = items.filter((item) => item.section !== "resumen");
  const groups = [
    ...new Set(sections.map((item) => portalSectionGroup(role, item.section))),
  ];
  return (
    <div className={`flex min-h-full flex-col ${compact ? "p-3" : "p-5"}`}>
      <div className="flex items-center justify-between gap-2">
        <BrandLogo variant={compact ? "icon" : "monochrome"} decorative />
        {mobile && (
          <button
            type="button"
            className="icon-button"
            onClick={onNavigate}
            aria-label="Cerrar navegación"
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      <nav
        aria-label={
          mobile ? "Navegación móvil del portal" : "Navegación del portal"
        }
        className={compact ? "mt-5 space-y-2" : "mt-5 space-y-3"}
      >
        {home && (
          <NavigationLink
            item={home}
            pathname={pathname}
            onNavigate={onNavigate}
            compact={compact}
          />
        )}
        {groups.map((group) => (
          <NavigationGroup
            key={group}
            group={group}
            role={role}
            space={space ?? "selector"}
            items={sections.filter(
              (item) => portalSectionGroup(role, item.section) === group,
            )}
            pathname={pathname}
            onNavigate={onNavigate}
            compact={compact}
          />
        ))}
      </nav>
      {roles.length > 1 && (
        <div className="mt-6 border-t border-line pt-4">
          <p
            className={compact ? "sr-only" : "text-xs font-semibold text-muted"}
          >
            Cambiar de perfil
          </p>
          {roles
            .filter((item) => item !== role)
            .map((item) => (
              <Link
                key={item}
                href={`/portal/${item}`}
                prefetch={false}
                onClick={onNavigate}
                className="nav-link mt-2 block"
                title={
                  compact ? `Cambiar al perfil ${roleLabels[item]}` : undefined
                }
              >
                {compact && <Icon name="user" />}
                <span className={compact ? "sr-only" : undefined}>
                  {roleLabels[item]}
                </span>
              </Link>
            ))}
        </div>
      )}
      <div className="mt-6 space-y-4 border-t border-line pt-5">
        <Link
          href="/"
          prefetch={false}
          className="text-link inline-flex min-h-11 items-center gap-2 text-sm"
          title={compact ? "Ir al sitio público" : undefined}
        >
          <Icon name="arrow" />
          <span className={compact ? "sr-only" : undefined}>
            Ir al sitio público
          </span>
        </Link>
        <LogoutButton compact={compact} />
      </div>
    </div>
  );
}

function NavigationGroup({
  group,
  role,
  space,
  items,
  pathname,
  onNavigate,
  compact,
}: {
  group: string;
  role: WorkspaceRole;
  space: string;
  items: PortalNavItem[];
  pathname: string;
  onNavigate: () => void;
  compact: boolean;
}) {
  const id = useId();
  const [closed, setClosed] = usePortalPreference(
    `esapiens:nav:${role}:${space}:${group}`,
  );
  const open = !closed;
  const active = items.some((item) => isPortalItemActive(pathname, item));
  return (
    <div
      className={
        compact ? "border-t border-line pt-2 first:border-0" : undefined
      }
    >
      {compact ? (
        <p className="sr-only">{group}</p>
      ) : (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          className={`mb-1 flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-xs font-semibold ${active ? "text-brand" : "text-muted"}`}
          onClick={() => setClosed(!closed)}
        >
          <span>
            {group}
            {active && !open && (
              <span className="sr-only"> · contiene la página actual</span>
            )}
          </span>
          <Icon
            name="arrow"
            className={`h-4 w-4 transition-transform ${open ? "rotate-90" : ""}`}
          />
        </button>
      )}
      <div id={id} hidden={!compact && !open}>
        {items.map((item) => (
          <NavigationLink
            key={item.section}
            item={item}
            pathname={pathname}
            onNavigate={onNavigate}
            compact={compact}
          />
        ))}
      </div>
    </div>
  );
}

function NavigationLink({
  item,
  pathname,
  onNavigate,
  compact,
}: {
  item: PortalNavItem;
  pathname: string;
  onNavigate: () => void;
  compact: boolean;
}) {
  const active = isPortalItemActive(pathname, item);
  return (
    <Link
      href={item.href}
      prefetch={false}
      onClick={onNavigate}
      title={compact ? item.label : undefined}
      aria-current={
        active ? (pathname === item.href ? "page" : "location") : undefined
      }
      className={`mb-1 flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium leading-5 transition-colors ${compact ? "justify-center" : ""} ${active ? "bg-brand-soft font-semibold text-brand ring-1 ring-inset ring-brand/30" : "text-muted hover:bg-surface-soft hover:text-ink"}`}
    >
      <Icon name={item.icon} className="h-5 w-5 shrink-0" />
      <span className={compact ? "sr-only" : undefined}>{item.label}</span>
    </Link>
  );
}
