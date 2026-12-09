import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISBN,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateBy,
  ValidateNested,
  type ValidationOptions,
} from 'class-validator';
import { AcademicListQuery } from '../academic/academic.dto';

export const LIBRARY_ITEM_TYPES = ['libro', 'articulo', 'guia', 'video'];
export const LIBRARY_STATES = ['todas', 'publicadas', 'ocultas'];

const trimText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
/** Recorta, une espacios y convierte el texto vacío en null. */
const optionalText = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const text = value.trim().replace(/\s+/g, ' ');
  return text ? text : null;
};
const isbnText = ({ value }: { value: unknown }) => {
  const text = optionalText({ value });
  return typeof text === 'string' ? text.toUpperCase() : text;
};
/** Nombre de autor normalizado: sin espacios sobrantes. */
export const normalizeAuthor = (value: string) =>
  value.trim().replace(/\s+/g, ' ');

function PageEndAfterStart(options?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'pageEndAfterStart',
      validator: {
        validate: (value: unknown, args) => {
          if (value === undefined || value === null) return true;
          const start = (args?.object as { pageStart?: unknown } | undefined)
            ?.pageStart;
          return (
            typeof value === 'number' &&
            typeof start === 'number' &&
            value >= start
          );
        },
      },
    },
    options,
  );
}

function UniqueBy<T>(
  key: (item: T) => unknown,
  name: string,
  options?: ValidationOptions,
) {
  return ValidateBy(
    {
      name,
      validator: {
        validate: (value: unknown) => {
          if (!Array.isArray(value)) return true;
          const keys = (value as T[]).map(key);
          return new Set(keys).size === keys.length;
        },
      },
    },
    options,
  );
}

export class LibraryChapterDto {
  @ApiProperty({ minLength: 1, maxLength: 200, example: 'Capítulo 1' })
  @Transform(trimText)
  @IsString({ message: 'El título del capítulo es obligatorio.' })
  @Length(1, 200, {
    message: 'El título del capítulo debe tener entre 1 y 200 caracteres.',
  })
  title: string;

  @ApiPropertyOptional({ minimum: 1, nullable: true, example: 1 })
  @IsOptional()
  @IsInt({ message: 'La página inicial debe ser un número entero.' })
  @Min(1, { message: 'La página inicial debe ser 1 o mayor.' })
  @Max(100000, { message: 'La página inicial es demasiado alta.' })
  pageStart?: number | null;

  @ApiPropertyOptional({
    minimum: 1,
    nullable: true,
    example: 24,
    description: 'Mayor o igual que pageStart; exige pageStart.',
  })
  @IsOptional()
  @IsInt({ message: 'La página final debe ser un número entero.' })
  @Max(100000, { message: 'La página final es demasiado alta.' })
  @PageEndAfterStart({
    message:
      'La página final debe ser mayor o igual que la inicial, y requiere la página inicial.',
  })
  pageEnd?: number | null;
}

export class LibraryModuleLinkDto {
  @ApiProperty({ format: 'uuid', description: 'Módulo existente' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsUUID('all', { message: 'Elige un módulo válido.' })
  moduleId: string;

  @ApiProperty({
    minLength: 3,
    maxLength: 500,
    example: 'Lectura del capítulo 2 antes de la clase.',
  })
  @Transform(trimText)
  @IsString({ message: 'Escribe la cita bibliográfica.' })
  @Length(3, 500, { message: 'La cita debe tener entre 3 y 500 caracteres.' })
  citation: string;

  @ApiProperty({ description: 'Lectura obligatoria del módulo' })
  @IsBoolean({ message: 'Indica si la lectura es obligatoria.' })
  required: boolean;
}

/** Ficha completa: POST la crea y PATCH la reemplaza entera. */
export class LibraryItemEditorDto {
  @ApiProperty({ minLength: 3, maxLength: 200, example: 'Contabilidad básica' })
  @Transform(trimText)
  @IsString({ message: 'El título es obligatorio.' })
  @Length(3, 200, { message: 'El título debe tener entre 3 y 200 caracteres.' })
  title: string;

  @ApiProperty({ enum: LIBRARY_ITEM_TYPES })
  @IsIn(LIBRARY_ITEM_TYPES, {
    message: 'Elige un tipo: libro, artículo, guía o video.',
  })
  type: string;

  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @Transform(trimText)
  @IsString({ message: 'La descripción es obligatoria.' })
  @Length(10, 2000, {
    message: 'La descripción debe tener entre 10 y 2000 caracteres.',
  })
  description: string;

  @ApiPropertyOptional({ maxLength: 200, nullable: true })
  @Transform(optionalText)
  @IsOptional()
  @IsString({ message: 'La editorial debe ser texto.' })
  @MaxLength(200, {
    message: 'La editorial debe tener como máximo 200 caracteres.',
  })
  publisher?: string | null;

  @ApiPropertyOptional({ minimum: 1000, maximum: 3000, nullable: true })
  @IsOptional()
  @IsInt({ message: 'El año debe ser un número entero.' })
  @Min(1000, { message: 'El año debe estar entre 1000 y 3000.' })
  @Max(3000, { message: 'El año debe estar entre 1000 y 3000.' })
  year?: number | null;

  @ApiPropertyOptional({
    nullable: true,
    example: '978-84-376-0494-7',
    description: 'ISBN-10 o ISBN-13 válido; se aceptan guiones.',
  })
  @Transform(isbnText)
  @IsOptional()
  @Matches(/^[0-9X-]+$/, {
    message: 'El ISBN solo admite dígitos, X y guiones.',
  })
  @IsISBN(undefined, {
    message: 'Escribe un ISBN-10 o ISBN-13 válido.',
  })
  isbn?: string | null;

  @ApiProperty({
    type: [String],
    maxItems: 10,
    example: ['Ana Pérez'],
    description:
      'En orden. Se reutiliza el autor existente con el mismo nombre (sin distinguir mayúsculas ni espacios sobrantes).',
  })
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value)
      ? value.map((name) =>
          typeof name === 'string' ? normalizeAuthor(name) : name,
        )
      : value,
  )
  @IsArray({ message: 'Los autores deben enviarse como lista.' })
  @ArrayMaxSize(10, { message: 'Agrega como máximo 10 autores.' })
  @IsString({ each: true, message: 'Cada autor debe ser texto.' })
  @Length(2, 200, {
    each: true,
    message: 'Cada autor debe tener entre 2 y 200 caracteres.',
  })
  @UniqueBy<string>((name) => name.toLowerCase(), 'uniqueAuthors', {
    message: 'No repitas autores.',
  })
  authors: string[];

  @ApiProperty({ type: [LibraryChapterDto], maxItems: 100 })
  @IsArray({ message: 'Los capítulos deben enviarse como lista.' })
  @ArrayMaxSize(100, { message: 'Agrega como máximo 100 capítulos.' })
  @ValidateNested({ each: true })
  @Type(() => LibraryChapterDto)
  chapters: LibraryChapterDto[];

  @ApiProperty({ type: [LibraryModuleLinkDto], maxItems: 20 })
  @IsArray({ message: 'Los módulos deben enviarse como lista.' })
  @ArrayMaxSize(20, { message: 'Asocia como máximo 20 módulos.' })
  @UniqueBy<LibraryModuleLinkDto>(
    (link) => (typeof link?.moduleId === 'string' ? link.moduleId : link),
    'uniqueModules',
    { message: 'No repitas un módulo en la bibliografía.' },
  )
  @ValidateNested({ each: true })
  @Type(() => LibraryModuleLinkDto)
  modules: LibraryModuleLinkDto[];

  @ApiProperty({ description: 'Visible en la biblioteca pública' })
  @IsBoolean({ message: 'Indica si la ficha se publica.' })
  published: boolean;
}

export class LibraryVisibilityDto {
  @ApiPropertyOptional({ minLength: 5, maxLength: 500 })
  @Transform(optionalText)
  @IsOptional()
  @IsString({ message: 'El motivo debe ser texto.' })
  @Length(5, 500, { message: 'El motivo debe tener entre 5 y 500 caracteres.' })
  reason?: string | null;
}

export class LibraryManagementQuery extends AcademicListQuery {
  @ApiPropertyOptional({ enum: LIBRARY_STATES, default: 'todas' })
  @IsOptional()
  @IsIn(LIBRARY_STATES, { message: 'Filtro no válido.' })
  state: string = 'todas';
}
