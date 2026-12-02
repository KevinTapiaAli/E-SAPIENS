import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  PublicCourse,
  PublicCourseDetail,
  PublicPage,
} from '@esapiens/contracts';
import { PublicListQueryDto } from '../../common/http/dto/public-list-query.dto';
import {
  coursePlans,
  plansByCourse,
  type CoursePlanRow,
} from '../../common/course-plans';
import { CatalogDatabase } from './catalog.database';
import { CatalogCourseEntity } from './catalog.entities';

const courseFields = [
  'course.id',
  'course.slug',
  'course.title',
  'course.description',
  'course.level',
  'course.language',
  'course.durationHours',
  'category.id',
  'category.name',
];

@Injectable()
export class CatalogService {
  constructor(private readonly database: CatalogDatabase) {}

  async list(query: PublicListQueryDto): Promise<PublicPage<PublicCourse>> {
    const courses = await this.publishedCourses();
    if (query.q) {
      courses.andWhere(
        "strpos(lower(course.title || ' ' || course.description), lower(:q)) > 0",
        { q: query.q },
      );
    }
    if (query.cursor) {
      courses.andWhere('course.id > :cursor', { cursor: query.cursor });
    }
    const rows = await courses
      .orderBy('course.id', 'ASC')
      .limit(query.limit + 1)
      .getMany();
    const items = rows.slice(0, query.limit).map(publicCourse);
    const offers = await this.offers(items.map((item) => item.id));
    return {
      items: items.map((item) => ({
        ...item,
        offers: offers.get(item.id) ?? [],
      })),
      nextCursor: rows.length > query.limit ? (items.at(-1)?.id ?? null) : null,
    };
  }

  async detail(slug: string): Promise<PublicCourseDetail> {
    // La proyección excluye el contenido privado de las lecciones.
    const courses = await this.publishedCourses();
    const course = await courses
      .andWhere('course.slug = :slug', { slug })
      .leftJoin('course.modules', 'module', 'module.published')
      .leftJoin('module.lessons', 'lesson', 'lesson.published')
      .addSelect([
        'course.objectives',
        'module.id',
        'module.title',
        'lesson.id',
        'lesson.title',
        'lesson.type',
        'lesson.durationMinutes',
      ])
      .orderBy('module.position', 'ASC')
      .addOrderBy('lesson.position', 'ASC')
      .getOne();
    if (!course)
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'El curso no está disponible.',
      });
    return {
      ...publicCourse(course),
      offers: (await this.offers([course.id])).get(course.id) ?? [],
      objectives: course.objectives,
      modules: course.modules.map((module) => ({
        id: module.id,
        title: module.title,
        lessons: module.lessons.map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          type: lesson.type,
          durationMinutes: lesson.durationMinutes,
        })),
      })),
    };
  }

  private async publishedCourses() {
    const manager = await this.database.manager();
    return manager
      .getRepository(CatalogCourseEntity)
      .createQueryBuilder('course')
      .select(courseFields)
      .innerJoin('course.category', 'category')
      .where('course.status = :status', { status: 'publicado' });
  }

  private async offers(courseIds: string[]) {
    if (!courseIds.length) return plansByCourse([]);
    const manager = await this.database.manager();
    return plansByCourse(
      await manager.query<CoursePlanRow[]>(coursePlans, [courseIds]),
    );
  }
}

function publicCourse(course: CatalogCourseEntity): PublicCourse {
  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    description: course.description,
    category: course.category.name,
    level: course.level,
    language: course.language,
    durationHours: Number(course.durationHours),
  };
}
