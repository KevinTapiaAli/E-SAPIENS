import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isSessionUser, readIdentity } from "@/features/auth/server";
import { passwordGate } from "@/features/auth/password-rules";
import { ChangePasswordForm } from "@/features/auth/change-password-form";
import { LogoutButton } from "@/features/auth/logout-button";
import { BrandLogo } from "@/shared/ui/brand-logo";

export const metadata: Metadata = {
  title: "Cambiar contraseña",
  robots: { index: false, follow: false },
};

/** Única pantalla disponible mientras la cuenta deba cambiar su contraseña. */
export default async function ForcedPasswordChangePage() {
  const session = await readIdentity("me", isSessionUser);
  if (session.status === 401) redirect("/login");
  if (!session.data) throw new Error("No se pudo consultar la sesión.");
  const destination = passwordGate(session.data, "change");
  if (destination) redirect(destination);
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="page-shell grid flex-1 place-items-center py-8 sm:py-16"
    >
      <section
        className="ui-card w-full max-w-xl p-6 sm:p-10"
        aria-labelledby="forced-password-title"
      >
        <BrandLogo variant="minimal" />
        <h1
          id="forced-password-title"
          className="mt-6 text-2xl font-semibold tracking-tight"
        >
          Cambia tu contraseña para continuar
        </h1>
        <p className="mt-2 text-muted">
          La administración restableció tu contraseña. Antes de usar E-SAPIENS,
          ingresa la contraseña temporal que recibiste y elige una nueva que
          solo tú conozcas.
        </p>
        <ChangePasswordForm forced />
        <div className="mt-6 border-t border-line pt-5">
          <p className="mb-3 text-sm text-muted">
            Si no puedes hacerlo ahora, cierra la sesión. Tendrás que cambiarla
            la próxima vez que entres.
          </p>
          <LogoutButton />
        </div>
      </section>
    </main>
  );
}
