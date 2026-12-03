import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
} from 'typeorm';

@Entity({ schema: 'lms', name: 'categorias_curso' })
export class CatalogCategoryEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('text', { name: 'nombre' })
  name: string;

  @Column('text', { unique: true })
  slug: string;
}

@Entity({ schema: 'lms', name: 'cursos' })
@Check('duracion_horas > 0')
@Check("estado IN ('borrador', 'revision', 'publicado', 'archivado')")
export class CatalogCourseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('text', { unique: true })
  slug: string;

  @Column('text', { name: 'titulo' })
  title: string;

  @Column('text', { name: 'descripcion' })
  description: string;

  @Column('text', { name: 'objetivos' })
  objectives: string;

  @Column('text', { name: 'nivel' })
  level: string;

  @Column('text', { name: 'idioma', default: 'es' })
  language: string;

  @Column('numeric', { name: 'duracion_horas', precision: 7, scale: 2 })
  durationHours: string;

  @Column('text', { name: 'estado', default: 'borrador' })
  status: 'borrador' | 'revision' | 'publicado' | 'archivado';

  @ManyToOne(() => CatalogCategoryEntity, { nullable: false })
  @JoinColumn({ name: 'categoria_id' })
  category: Relation<CatalogCategoryEntity>;

  @OneToMany(() => CatalogModuleEntity, (module) => module.course)
  modules: Relation<CatalogModuleEntity[]>;
}

@Entity({ schema: 'lms', name: 'modulos' })
@Unique(['courseId', 'position'])
@Unique(['id', 'courseId'])
@Check('orden > 0')
export class CatalogModuleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid', { name: 'curso_id' })
  courseId: string;

  @ManyToOne(() => CatalogCourseEntity, (course) => course.modules, {
    nullable: false,
  })
  @JoinColumn({ name: 'curso_id' })
  course: Relation<CatalogCourseEntity>;

  @Column('text', { name: 'titulo' })
  title: string;

  @Column('integer', { name: 'orden' })
  position: number;

  @Column('boolean', { name: 'publicado', default: false })
  published: boolean;

  @OneToMany(() => CatalogLessonEntity, (lesson) => lesson.module)
  lessons: Relation<CatalogLessonEntity[]>;
}

@Entity({ schema: 'lms', name: 'lecciones' })
@Unique(['moduleId', 'position'])
@Unique(['id', 'courseId'])
@Check('orden > 0')
@Check('duracion_minutos >= 0')
@Check("tipo IN ('video', 'lectura', 'actividad', 'enlace')")
export class CatalogLessonEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid', { name: 'curso_id' })
  courseId: string;

  @ManyToOne(() => CatalogCourseEntity, { nullable: false })
  @JoinColumn({ name: 'curso_id' })
  course: Relation<CatalogCourseEntity>;

  @Column('uuid', { name: 'modulo_id' })
  moduleId: string;

  @ManyToOne(() => CatalogModuleEntity, (module) => module.lessons, {
    nullable: false,
  })
  @JoinColumn([
    { name: 'modulo_id', referencedColumnName: 'id' },
    { name: 'curso_id', referencedColumnName: 'courseId' },
  ])
  module: Relation<CatalogModuleEntity>;

  @Column('text', { name: 'titulo' })
  title: string;

  @Column('text', { name: 'tipo' })
  type: 'video' | 'lectura' | 'actividad' | 'enlace';

  @Column('integer', { name: 'orden' })
  position: number;

  @Column('integer', { name: 'duracion_minutos' })
  durationMinutes: number;

  @Column('boolean', { name: 'publicada', default: false })
  published: boolean;
}
