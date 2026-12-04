import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { IdentityService } from '../identity/identity.service';
import { IdentitySecurityService } from '../identity/identity-security.service';
import { AcademicWriteLimiter } from './academic-write-limiter';
import { AttendanceRoleQuery, SaveAttendanceDto } from './attendance.dto';
import { AttendanceService } from './attendance.service';

const rule =
  'Porcentaje = (presente + tarde) / (sesiones finalizadas − justificado) × 100; null sin clases que contar.';

@ApiTags('Attendance')
@ApiCookieAuth()
@Controller('academic')
export class AttendanceController {
  constructor(
    private readonly attendance: AttendanceService,
    private readonly identity: IdentityService,
    private readonly security: IdentitySecurityService,
    private readonly limiter: AcademicWriteLimiter,
  ) {}

  private async user(req: Request, write = false) {
    if (write) this.security.checkOrigin(req);
    const user = await this.identity.authenticate(this.security.token(req));
    if (write) await this.limiter.check(user.id);
    return user;
  }

  @Get('teaching/:courseId/attendance/sessions')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Docente asignado o administración: clases con su resumen de asistencia',
    description: rule,
  })
  @ApiOkResponse({
    description: 'Clases de la materia, de la más reciente a la más antigua.',
  })
  async sessions(
    @Req() req: Request,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Query() query: AttendanceRoleQuery,
  ) {
    return this.attendance.sessions(await this.user(req), courseId, query.role);
  }

  @Get('teaching/:courseId/attendance/sessions/:sessionId')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Detalle de una clase: estudiantes con matrícula activa y su registro',
  })
  async session(
    @Req() req: Request,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Query() query: AttendanceRoleQuery,
  ) {
    return this.attendance.session(
      await this.user(req),
      courseId,
      sessionId,
      query.role,
    );
  }

  @Put('teaching/:courseId/attendance/sessions/:sessionId')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Registrar en lote la asistencia de una clase',
    description:
      'Guarda fuente manual y verificado_por del responsable. La justificación es obligatoria solo para justificado. No admite clases canceladas ni programadas a futuro.',
  })
  async save(
    @Req() req: Request,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Query() query: AttendanceRoleQuery,
    @Body() body: SaveAttendanceDto,
  ) {
    return this.attendance.save(
      await this.user(req, true),
      courseId,
      sessionId,
      query.role,
      body,
    );
  }

  @Get('my-attendance')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Estudiante: su asistencia por materia con historial de clases',
    description: rule,
  })
  async mine(@Req() req: Request) {
    return this.attendance.mine(await this.user(req));
  }
}
