import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOperation,
  ApiOkResponse,
  ApiPropertyOptional,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { IsOptional, IsUUID } from 'class-validator';
import { IdentityService } from './identity.service';
import { IdentitySecurityService } from './identity-security.service';
import {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  ReviewAccountDto,
} from './identity.dto';
import { visitorDigest } from '../analytics/visitor';
import {
  retryAfterHeader,
  sessionUserSchema,
  temporaryPasswordSchema,
} from './identity.openapi';
import { UserManagementService } from './user-management.service';
import { PasswordResetDto } from './user-management.dto';

class PendingQuery {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'nextCursor de la página anterior.',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
enum Role {
  Student = 'estudiante',
  Teacher = 'docente',
  Admin = 'administrador',
}

@ApiTags('Identity')
@Controller('identity')
export class IdentityController {
  constructor(
    private readonly identity: IdentityService,
    private readonly security: IdentitySecurityService,
    private readonly people: UserManagementService,
  ) {}

  /** Sesión de cualquier ruta protegida: aplica el cambio obligatorio. */
  private session(request: Request) {
    return this.identity.authenticate(this.security.token(request));
  }

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Iniciar una sesión web de ocho horas en una cuenta aprobada',
  })
  @ApiResponse({ status: 401, description: 'Credenciales incorrectas' })
  @ApiOkResponse({
    description:
      'Sesión creada. Set-Cookie transporta el JWT en una cookie HttpOnly. El navegador la enviará automáticamente.',
    schema: sessionUserSchema,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiados intentos. Esperar 15 minutos.',
    headers: retryAfterHeader,
  })
  @ApiResponse({
    status: 403,
    description: 'Cuenta sin aprobación u origen no permitido',
  })
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.security.checkOrigin(request);
    await this.security.limit(request, 'login', dto.email);
    const { user, token } = await this.identity.login(
      dto,
      this.security.token(request),
    );
    this.security.setCookie(response, token);
    return user;
  }

  @Post('register')
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Solicitar una cuenta de estudiante, pendiente de aprobación',
  })
  async register(@Body() dto: RegisterDto, @Req() request: Request) {
    this.security.checkOrigin(request);
    await this.security.limit(request, 'register', dto.email);
    return this.identity.register(
      dto,
      visitorDigest(request.headers['x-esapiens-visitor']),
    );
  }

  @Post('logout')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Revocar la sesión actual y eliminar su cookie' })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.security.checkOrigin(request);
    await this.identity.logout(this.security.token(request));
    this.security.clearCookie(response);
    return { message: 'Sesión cerrada.' };
  }

  @Get('me')
  @ApiCookieAuth()
  @ApiOkResponse({ schema: sessionUserSchema })
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Consultar identidad, roles y permisos de la sesión',
    description:
      'Responde también si mustChangePassword es true. Mientras lo sea, las demás rutas protegidas responden 403 PASSWORD_CHANGE_REQUIRED, salvo POST /identity/password y POST /identity/logout.',
  })
  me(@Req() request: Request) {
    return this.identity.authenticate(this.security.token(request), {
      allowPasswordChange: true,
    });
  }

  @Post('password')
  @ApiCookieAuth()
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Cambiar la contraseña propia y cerrar las demás sesiones',
    description:
      'Verifica la contraseña actual, guarda la nueva con Argon2id, desactiva el cambio obligatorio y revoca todas las demás sesiones; la sesión actual sigue activa. Máximo 10 intentos cada 15 minutos por cuenta.',
  })
  @ApiNoContentResponse({
    description:
      'Contraseña cambiada. Las demás sesiones quedaron cerradas; la actual sigue activa.',
  })
  @ApiResponse({
    status: 400,
    description:
      'VALIDATION_ERROR (15 a 128 caracteres), PASSWORD_UNCHANGED (la nueva es igual a la actual) o CURRENT_PASSWORD_INVALID (la contraseña actual no es correcta).',
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o revocada.',
  })
  @ApiResponse({ status: 403, description: 'ORIGIN_NOT_ALLOWED.' })
  @ApiResponse({
    status: 409,
    description:
      'PASSWORD_CHANGED: la contraseña cambió mientras se procesaba la solicitud.',
  })
  @ApiResponse({
    status: 429,
    description:
      'AUTH_RATE_LIMITED: más de 10 intentos en 15 minutos. Esperar los segundos de Retry-After.',
    headers: retryAfterHeader,
  })
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @Req() request: Request,
  ): Promise<void> {
    this.security.checkOrigin(request);
    const token = this.security.token(request);
    const user = await this.identity.authenticate(token, {
      allowPasswordChange: true,
    });
    await this.security.limit(request, 'password', user.id);
    await this.identity.changePassword(user, token!, dto);
  }

  @Get('dashboard/:role')
  @ApiParam({ name: 'role', enum: Role })
  @ApiCookieAuth()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Consultar el panel autorizado, limitado a datos propios o asignados',
  })
  async dashboard(
    @Param('role', new ParseEnumPipe(Role)) role: Role,
    @Req() request: Request,
  ) {
    return this.identity.dashboard(await this.session(request), role);
  }

  @Get('pending')
  @ApiCookieAuth()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Administración: listar hasta 20 solicitudes por página',
  })
  async pending(@Query() query: PendingQuery, @Req() request: Request) {
    return this.identity.pending(await this.session(request), query.cursor);
  }

  @Post('accounts/:id/review')
  @ApiCookieAuth()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Administración: aprobar o rechazar una solicitud de estudiante con auditoría',
  })
  async review(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReviewAccountDto,
    @Req() request: Request,
  ) {
    this.security.checkOrigin(request);
    return this.identity.review(await this.session(request), id, dto);
  }

  @Post('accounts/:id/password-reset')
  @ApiCookieAuth()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'Cuenta a restablecer.',
  })
  @ApiOperation({
    summary: 'Administración: restablecer la contraseña de una cuenta aprobada',
    description:
      'Requiere identity.manage y la misma jerarquía que el cambio de estado: nadie restablece al administrador general y solo él restablece a un director académico. Genera una contraseña temporal en el servidor, la devuelve una sola vez, obliga a cambiarla al entrar, revoca todas las sesiones de la cuenta y registra quién la restableció y el motivo (nunca la contraseña ni su hash).',
  })
  @ApiOkResponse({
    description:
      'Contraseña temporal, visible una sola vez. Cache-Control: no-store.',
    schema: temporaryPasswordSchema,
  })
  @ApiResponse({
    status: 400,
    description: 'VALIDATION_ERROR: motivo de 3 a 300 caracteres.',
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o revocada.',
  })
  @ApiResponse({
    status: 403,
    description:
      'INSUFFICIENT_PERMISSION, ACCOUNT_PROTECTED (jerarquía), OWN_PASSWORD_RESET_FORBIDDEN (la propia cuenta), ORIGIN_NOT_ALLOWED o PASSWORD_CHANGE_REQUIRED.',
  })
  @ApiResponse({
    status: 404,
    description: 'ACCOUNT_NOT_FOUND: la cuenta no existe.',
  })
  @ApiResponse({
    status: 409,
    description: 'ACCOUNT_NOT_APPROVED: la cuenta no está aprobada.',
  })
  async resetPassword(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PasswordResetDto,
    @Req() request: Request,
  ) {
    this.security.checkOrigin(request);
    return this.people.resetPassword(await this.session(request), id, dto);
  }
}
