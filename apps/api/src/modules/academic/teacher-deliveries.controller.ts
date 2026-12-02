import { Controller, Get, Header, Query, Req, Res } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { IdentityService } from '../identity/identity.service';
import { IdentitySecurityService } from '../identity/identity-security.service';
import {
  DeliveryFilters,
  DeliveryReportQuery,
  TeacherDeliveriesService,
} from './teacher-deliveries.service';
import { sendWorkbook, spreadsheetType } from './excel';

@ApiTags('Entregas docentes')
@ApiCookieAuth()
@Controller('academic/teaching/report/deliveries')
export class TeacherDeliveriesController {
  constructor(
    private readonly deliveries: TeacherDeliveriesService,
    private readonly identity: IdentityService,
    private readonly security: IdentitySecurityService,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary:
      'Conteos por materia y últimos intentos de tareas publicadas, limitados a las asignaciones del docente',
  })
  async report(@Req() req: Request, @Query() query: DeliveryReportQuery) {
    const user = await this.identity.authenticate(this.security.token(req));
    return this.deliveries.report(user, query);
  }

  @Get('export.xlsx')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces(spreadsheetType)
  @ApiOperation({
    summary:
      'Excel con todas las filas del mismo periodo y materia que el informe docente',
  })
  async export(
    @Req() req: Request,
    @Query() query: DeliveryFilters,
    @Res() res: Response,
  ) {
    const user = await this.identity.authenticate(this.security.token(req));
    const rows = await this.deliveries.export(user, query);
    await sendWorkbook(
      res,
      `esapiens-mis-entregas-${new Date().toISOString().slice(0, 10)}.xlsx`,
      'Entregas',
      [
        'Materia',
        'Tarea',
        'Estudiante',
        'Fecha de entrega (UTC)',
        'Intento',
        'Estado',
        'Nota / 100',
      ],
      rows.map((row) => [
        row.course,
        row.task,
        row.student,
        new Date(row.submittedAt).toISOString(),
        row.attempt,
        row.grade === null ? 'Por revisar' : 'Calificada',
        row.grade,
      ]),
    );
  }
}
