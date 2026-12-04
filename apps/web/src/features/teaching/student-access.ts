type ModuleAccess = { title: string; available: boolean; accessReason: string };

export type StudentAccessNotice =
  | { kind: "none" }
  | { kind: "blocked"; reason: string }
  | { kind: "partial"; modules: { title: string; reason: string }[] };

// El motivo lo decide el servidor (classroom.service). Sin ningún módulo
// habilitado basta un aviso; con acceso parcial se explica cada módulo
// bloqueado, por ejemplo por la regla secuencial.
export function studentAccessNotice(
  modules: readonly ModuleAccess[] | undefined,
): StudentAccessNotice {
  const blocked = (modules ?? []).filter((module) => !module.available);
  if (!blocked.length) return { kind: "none" };
  if (blocked.length === modules!.length)
    return { kind: "blocked", reason: blocked[0].accessReason };
  return {
    kind: "partial",
    modules: blocked.map((module) => ({
      title: module.title,
      reason: module.accessReason,
    })),
  };
}
