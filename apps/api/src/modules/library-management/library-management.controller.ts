import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AcademicWriteLimiter } from '../academic/academic-write-limiter';
import { IdentityService } from '../identity/identity.service';
import { IdentitySecurityService } from '../identity/identity-security.service';
import {
  LibraryItemEditorDto,
  LibraryManagementQuery,
  LibraryVisibilityDto,
} from './library-management.dto';
import {
  libraryMessageSchema,
  libraryModuleOptionsSchema,
  managedLibraryItemSchema,
  managedLibraryPageSchema,
} from './library-management.openapi';
import { LibraryManagementService } from './library-management.service';

const FORBIDDEN = 'Requiere el permiso academic.edit (dirección académica).';
const NOT_FOUND = 'LIBRARY_ITEM_NOT_FOUND: la ficha no existe.';
const id = { name: 'id', format: 'uuid', description: 'Ficha de biblioteca' };

@ApiTags('Administración de biblioteca')
@ApiCookieAuth()
@ApiForbiddenResponse({ description: FORBIDDEN })
@Controller('academic/management/library')
export class LibraryManagementController {
  constructor(
    private readonly identity: IdentityService,
    private readonly security: IdentitySecurityService,
    private readonly limiter: AcademicWriteLimiter,
    private readonly library: LibraryManagementService,
  ) {}

  private reader(request: Request) {
    return this.identity.authenticate(this.security.token(request));
  }
  /** Origen, sesión, permiso y límite de escrituras, en ese orden. */
  private async writer(request: Request) {
    this.security.checkOrigin(request);
    const user = await this.reader(request);
    this.library.authorize(user);
    await this.limiter.check(user.id);
    return user;
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Listar fichas, incluidas las ocultas',
    description:
      'Búsqueda literal en título o descripción, filtro publicadas / ocultas / todas y paginación por UUID.',
  })
  @ApiOkResponse({ schema: managedLibraryPageSchema })
  @ApiBadRequestResponse({ description: 'Filtro o paginación no válidos' })
  async list(@Req() req: Request, @Query() query: LibraryManagementQuery) {
    return this.library.list(await this.reader(req), query);
  }

  @Get('modules')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Materias con sus módulos para elegir la bibliografía',
  })
  @ApiOkResponse({ schema: libraryModuleOptionsSchema })
  async modules(@Req() req: Request) {
    return this.library.moduleOptions(await this.reader(req));
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Detalle completo de una ficha para editarla',
    description:
      'Autores en orden, capítulos con páginas y módulos asociados con materia, cita y obligatoriedad.',
  })
  @ApiParam(id)
  @ApiOkResponse({ schema: managedLibraryItemSchema })
  @ApiNotFoundResponse({ description: NOT_FOUND })
  async detail(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) itemId: string,
  ) {
    return this.library.detail(await this.reader(req), itemId);
  }

  @Post()
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Crear una ficha con autores, capítulos y bibliografía',
    description:
      'Reutiliza autores existentes por nombre. No sube archivos: la ficha no entrega el material.',
  })
  @ApiCreatedResponse({
    schema: libraryMessageSchema({
      itemId: { type: 'string', format: 'uuid' },
    }),
  })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({
    description: 'MODULE_NOT_FOUND: un módulo no existe.',
  })
  @ApiTooManyRequestsResponse({ description: 'Demasiadas operaciones' })
  async create(@Req() req: Request, @Body() dto: LibraryItemEditorDto) {
    return this.library.create(await this.writer(req), dto);
  }

  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Guardar la ficha completa',
    description:
      'Reemplaza datos, autores, capítulos y módulos asociados en una transacción, con la ficha bloqueada.',
  })
  @ApiParam(id)
  @ApiOkResponse({ schema: libraryMessageSchema({}) })
  @ApiBadRequestResponse({ description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({
    description: `${NOT_FOUND} MODULE_NOT_FOUND: un módulo no existe.`,
  })
  @ApiTooManyRequestsResponse({ description: 'Demasiadas operaciones' })
  async update(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) itemId: string,
    @Body() dto: LibraryItemEditorDto,
  ) {
    return this.library.update(await this.writer(req), itemId, dto);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Publicar la ficha en la biblioteca' })
  @ApiParam(id)
  @ApiOkResponse({
    schema: libraryMessageSchema({ published: { type: 'boolean' } }),
  })
  @ApiNotFoundResponse({ description: NOT_FOUND })
  @ApiTooManyRequestsResponse({ description: 'Demasiadas operaciones' })
  async publish(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) itemId: string,
    @Body() dto: LibraryVisibilityDto,
  ) {
    return this.library.setPublished(
      await this.writer(req),
      itemId,
      true,
      dto.reason,
    );
  }

  @Post(':id/hide')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Ocultar la ficha sin borrarla',
    description:
      'publicado=false: deja de verse en la biblioteca pública; se conservan la ficha y los guardados de los estudiantes.',
  })
  @ApiParam(id)
  @ApiOkResponse({
    schema: libraryMessageSchema({ published: { type: 'boolean' } }),
  })
  @ApiNotFoundResponse({ description: NOT_FOUND })
  @ApiTooManyRequestsResponse({ description: 'Demasiadas operaciones' })
  async hide(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) itemId: string,
    @Body() dto: LibraryVisibilityDto,
  ) {
    return this.library.setPublished(
      await this.writer(req),
      itemId,
      false,
      dto.reason,
    );
  }
}
