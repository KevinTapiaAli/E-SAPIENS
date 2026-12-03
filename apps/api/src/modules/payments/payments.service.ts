import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { SessionUser } from '@esapiens/contracts';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { IdentityService } from '../identity/identity.service';
import {
  CreatePaymentOrderDto,
  ReviewTransferDto,
  SubmitTransferReceiptDto,
} from './payments.dto';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly identity: IdentityService,
    private readonly config: ConfigService,
  ) {}

  private student(user: SessionUser) {
    this.identity.authorize(user, 'estudiante', 'classroom.study');
  }

  private admin(user: SessionUser) {
    this.identity.authorize(user, 'administrador', 'commerce.manage');
  }

  private ensurePaymentsEnabled(): string {
    const instructions = this.config
      .get<string>('PAYMENT_INSTRUCTIONS')
      ?.trim();
    if (!instructions) {
      throw new ServiceUnavailableException(
        'Los pagos aún no están habilitados. La institución debe configurar PAYMENT_INSTRUCTIONS.',
      );
    }
    return instructions;
  }

  async createOrder(user: SessionUser, dto: CreatePaymentOrderDto) {
    this.student(user);
    this.ensurePaymentsEnabled();

    return this.db.transaction(async (c) => {
      await c.query('SELECT id FROM lms.usuarios WHERE id=$1 FOR UPDATE', [
        user.id,
      ]);

      const existing = await c.query(
        'SELECT usuario_id FROM lms.ordenes WHERE id=$1',
        [dto.operationId],
      );
      if (existing.rowCount) {
        const match = await c.query(
          'SELECT 1 FROM lms.orden_detalles WHERE orden_id=$1 AND plan_id=$2',
          [dto.operationId, dto.planId],
        );
        if (existing.rows[0].usuario_id !== user.id || !match.rowCount) {
          throw new ConflictException('La clave de compra ya fue utilizada.');
        }
        return {
          message: 'Orden registrada. Consulta tus compras.',
          id: dto.operationId,
        };
      }

      const plan = await c.query(
        `SELECT p.id FROM lms.planes_acceso p
         WHERE p.id=$1 AND p.activo AND p.precio>0
         AND EXISTS(SELECT 1 FROM lms.plan_modulos WHERE plan_id=p.id)
         AND NOT EXISTS(
           SELECT 1 FROM lms.plan_modulos pm
           JOIN lms.modulos m ON m.id=pm.modulo_id
           JOIN lms.cursos curso ON curso.id=m.curso_id
           WHERE pm.plan_id=p.id AND (NOT m.publicado OR curso.estado<>'publicado')
         )
         FOR SHARE`,
        [dto.planId],
      );
      if (!plan.rowCount) {
        throw new NotFoundException('El plan ya no está disponible.');
      }

      const pending = await c.query(
        `SELECT o.id FROM lms.ordenes o
         JOIN lms.orden_detalles d ON d.orden_id=o.id
         WHERE o.usuario_id=$1 AND d.plan_id=$2 AND o.estado='pendiente' AND o.vence_en>now()
         LIMIT 1`,
        [user.id, dto.planId],
      );
      if (pending.rowCount) {
        return {
          message: 'Ya tienes una orden pendiente para este plan.',
          id: pending.rows[0].id,
        };
      }

      await c.query("SELECT set_config('app.actor_id',$1,true)", [user.id]);
      await c.query('SELECT lms.crear_orden($1,ARRAY[$2]::uuid[],$3)', [
        user.id,
        dto.planId,
        dto.operationId,
      ]);

      return {
        message:
          'Orden creada con precio oficial. Sube tu comprobante antes de 24 horas.',
        id: dto.operationId,
      };
    });
  }

  async submitReceipt(
    user: SessionUser,
    orderId: string,
    dto: SubmitTransferReceiptDto,
  ) {
    this.student(user);
    this.ensurePaymentsEnabled();

    const buffer = Buffer.from(dto.receiptBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 1024 * 1024) {
      throw new BadRequestException(
        'El comprobante es inválido o excede el límite permitido (1 MB).',
      );
    }

    const signatures = {
      'application/pdf': Buffer.from('%PDF-'),
      'image/png': Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      'image/jpeg': Buffer.from([255, 216, 255]),
    };
    const signature = signatures[dto.receiptMimeType];
    if (!signature || !buffer.subarray(0, signature.length).equals(signature)) {
      throw new BadRequestException(
        'El archivo no coincide con el formato declarado.',
      );
    }

    try {
      return await this.db.transaction(async (c) => {
        const order = await c.query(
          'SELECT * FROM lms.ordenes WHERE id=$1 AND usuario_id=$2 FOR UPDATE',
          [orderId, user.id],
        );
        if (!order.rowCount) {
          throw new NotFoundException('Orden no disponible.');
        }
        if (
          order.rows[0].estado !== 'pendiente' ||
          new Date(order.rows[0].vence_en).getTime() <= Date.now()
        ) {
          throw new ConflictException('La orden está cerrada o vencida.');
        }

        const existingPending = await c.query(
          "SELECT id, referencia_externa FROM lms.pagos WHERE orden_id=$1 AND estado='pendiente' FOR UPDATE",
          [orderId],
        );

        await c.query("SELECT set_config('app.actor_id',$1,true)", [user.id]);

        if (existingPending.rowCount) {
          if (existingPending.rows[0].referencia_externa !== dto.reference) {
            throw new ConflictException(
              'Ya existe un pago en revisión para esta orden.',
            );
          }
          await c.query(
            `UPDATE lms.pagos
             SET comprobante_nombre=$2, comprobante_mime=$3, comprobante_datos=$4, comprobante_subido_en=now()
             WHERE id=$1`,
            [
              existingPending.rows[0].id,
              dto.receiptFilename,
              dto.receiptMimeType,
              buffer,
            ],
          );
          return {
            message: 'Comprobante adjuntado al pago en revisión.',
            paymentId: existingPending.rows[0].id,
          };
        }

        const inserted = await c.query(
          `INSERT INTO lms.pagos(
             orden_id, proveedor_id, referencia_externa, metodo, monto, moneda,
             comprobante_nombre, comprobante_mime, comprobante_datos, comprobante_subido_en
           )
           SELECT o.id, p.id, $2, $3, v.total, o.moneda, $4, $5, $6, now()
           FROM lms.ordenes o
           JOIN lms.v_totales_orden v ON v.orden_id=o.id
           CROSS JOIN lms.proveedores_pago p
           WHERE o.id=$1 AND p.codigo='manual_institucional' AND p.activo
           RETURNING id`,
          [
            orderId,
            dto.reference,
            dto.method,
            dto.receiptFilename,
            dto.receiptMimeType,
            buffer,
          ],
        );

        if (!inserted.rowCount) {
          throw new ServiceUnavailableException(
            'El proveedor de pago manual no está habilitado.',
          );
        }

        return {
          message:
            'Referencia y comprobante recibidos. Un administrador verificará el ingreso bancario.',
          paymentId: inserted.rows[0].id,
        };
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException(
          'La referencia bancaria ya fue registrada anteriormente.',
        );
      }
      throw error;
    }
  }

  async downloadReceipt(user: SessionUser, paymentId: string) {
    const result = await this.db.query(
      `SELECT p.comprobante_nombre, p.comprobante_mime, p.comprobante_datos, o.usuario_id
       FROM lms.pagos p
       JOIN lms.ordenes o ON o.id = p.orden_id
       WHERE p.id = $1`,
      [paymentId],
    );

    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException('Pago no encontrado.');
    }

    const isOwner = row.usuario_id === user.id;
    const isAdmin =
      user.roles.includes('administrador_general') &&
      user.permissions.includes('commerce.manage');

    if (!isOwner && !isAdmin) {
      throw new ForbiddenException(
        'No tienes autorización para descargar este comprobante.',
      );
    }

    if (!row.comprobante_datos) {
      throw new NotFoundException(
        'No existe un comprobante adjunto para este pago.',
      );
    }

    return {
      filename: row.comprobante_nombre as string,
      mimeType: row.comprobante_mime as string,
      data: row.comprobante_datos as Buffer,
    };
  }

  async reviewTransfer(
    user: SessionUser,
    paymentId: string,
    dto: ReviewTransferDto,
  ) {
    this.admin(user);

    return this.db.transaction(async (c) => {
      const found = await c.query(
        'SELECT orden_id FROM lms.pagos WHERE id=$1',
        [paymentId],
      );
      if (!found.rowCount) {
        throw new NotFoundException('Pago no encontrado.');
      }

      const order = await c.query(
        'SELECT * FROM lms.ordenes WHERE id=$1 FOR UPDATE',
        [found.rows[0].orden_id],
      );
      if (order.rows[0].usuario_id === user.id) {
        throw new ForbiddenException(
          'Otro administrador debe revisar tus propios pagos.',
        );
      }

      const p = await c.query(
        'SELECT estado FROM lms.pagos WHERE id=$1 FOR UPDATE',
        [paymentId],
      );
      const target = dto.decision === 'confirmar' ? 'confirmado' : 'fallido';

      if (p.rows[0].estado === target) {
        return { message: 'La decisión ya fue registrada.' };
      }
      if (p.rows[0].estado !== 'pendiente') {
        throw new ConflictException('El pago ya fue revisado.');
      }
      if (
        target === 'confirmado' &&
        (order.rows[0].estado !== 'pendiente' ||
          new Date(order.rows[0].vence_en).getTime() <= Date.now())
      ) {
        throw new ConflictException(
          'La orden venció o está cerrada. No confirmes el pago.',
        );
      }

      await c.query("SELECT set_config('app.actor_id',$1,true)", [user.id]);
      await c.query(
        `UPDATE lms.pagos
         SET estado=$2, revisado_por=$3, revisado_en=now(), motivo_revision=$4,
             confirmado_por=CASE WHEN $2='confirmado' THEN $3::uuid END,
             confirmado_en=CASE WHEN $2='confirmado' THEN now() END
         WHERE id=$1`,
        [paymentId, target, user.id, dto.reason ?? null],
      );

      return {
        message:
          target === 'confirmado'
            ? 'Pago confirmado y matrícula activada mediante esquema lms.'
            : 'Pago rechazado. El estudiante puede consultar el motivo.',
      };
    });
  }

  async listByUser(user: SessionUser) {
    this.student(user);
    const r = await this.db.query(
      `SELECT o.id AS "orderId", o.numero::text AS number, o.estado AS "orderStatus",
              o.vence_en AS "expiresAt", o.moneda AS currency,
              coalesce((SELECT sum(d.precio-d.descuento)::text FROM lms.orden_detalles d WHERE d.orden_id=o.id),'0.00') AS total,
              p.id AS "paymentId", p.referencia_externa AS reference, p.metodo AS method,
              p.estado AS "paymentStatus", p.motivo_revision AS "reviewReason",
              p.comprobante_nombre AS "receiptFilename", p.created_at AS "reportedAt"
       FROM lms.ordenes o
       LEFT JOIN lms.pagos p ON p.orden_id = o.id
       WHERE o.usuario_id = $1
       ORDER BY o.id DESC`,
      [user.id],
    );
    return r.rows;
  }

  async listPendingReviews(user: SessionUser) {
    this.admin(user);
    const r = await this.db.query(
      `SELECT p.id, p.orden_id AS "orderId", o.numero::text AS number, u.email,
              p.referencia_externa AS reference, p.metodo AS method,
              p.monto::text AS amount, p.moneda AS currency,
              p.comprobante_nombre AS "receiptFilename", p.created_at AS "reportedAt",
              o.vence_en AS "expiresAt"
       FROM lms.pagos p
       JOIN lms.ordenes o ON o.id = p.orden_id
       JOIN lms.usuarios u ON u.id = o.usuario_id
       WHERE p.estado = 'pendiente'
       ORDER BY p.id ASC`,
    );
    return r.rows;
  }
}
