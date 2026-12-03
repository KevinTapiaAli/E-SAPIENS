"use client";

import type { CourseOffering } from "@esapiens/contracts";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { StatusBadge } from "@/features/portal/portal-ui";
import { isRecord } from "@/shared/api/public-api";
import { ActionFeedback, useAcademicAction } from "./academic-action";

const pendingText = "Ya enviaste una solicitud. Está pendiente de revisión";
const paymentReason =
  /falta de pag|sin pag|pag[oó] .{0,20}(pendiente|requerido|no |rechazado)|falta pagar/iu;

export function StudentEnrollmentRequest({
  course,
}: {
  course: CourseOffering;
}) {
  const action = useAcademicAction("registration-requests", false);
  const router = useRouter();
  const [refreshing, refresh] = useTransition();
  const [submitted, setSubmitted] = useState(false);
  const status = refreshing && submitted ? "pendiente" : course.requestStatus;
  const eligible = status === null || status === "rechazada";

  async function send() {
    const result = await action.submit({ courseId: course.id });
    if (result?.ok) {
      setSubmitted(
        isRecord(result.data) && result.data.requestStatus === "pendiente",
      );
      refresh(() => router.refresh());
    }
  }

  return (
    <div className="space-y-2">
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        {status ? (
          <>
            Solicitud <StatusBadge status={status} />
          </>
        ) : (
          "Sin solicitud de inscripción"
        )}
      </p>
      {status === "pendiente" && (
        <p className="text-sm text-ink">{pendingText}</p>
      )}
      {status === "rechazada" && course.requestReason && (
        <div className="space-y-2 text-sm text-muted">
          <p className="break-words">
            <strong className="text-ink">Motivo</strong> {course.requestReason}
          </p>
          {paymentReason.test(course.requestReason) && (
            <p>
              Consulta el plan o verifica el estado de tu pago antes de
              reenviar.{" "}
              <Link
                className="text-link inline-flex min-h-11 items-center"
                href={`/portal/estudiante/pagos?courseId=${course.id}#mis-compras`}
              >
                Revisar planes y mis compras
              </Link>
            </p>
          )}
        </div>
      )}
      {eligible && (
        <button
          type="button"
          className="button button-primary"
          disabled={action.pending || refreshing}
          onClick={() => void send()}
        >
          {action.pending || refreshing
            ? "Enviando…"
            : status === "rechazada"
              ? "Volver a solicitar"
              : "Quiero inscribirme"}
        </button>
      )}
      <ActionFeedback feedback={action.feedback} />
    </div>
  );
}
