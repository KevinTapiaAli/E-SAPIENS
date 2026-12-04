import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AttendanceState,
  SessionUser,
  StudentAttendance,
  StudentAttendanceCourse,
  TeacherAttendanceSession,
  TeacherAttendanceSessionDetail,
} from '@esapiens/contracts';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { IdentityService } from '../identity/identity.service';
import { attendancePercent } from './attendance-rule';
import type { SaveAttendanceDto } from './attendance.dto';
import {
  attendanceCourseScopeSql,
  saveAttendanceSql,
  sessionRosterSql,
  studentAttendanceSql,
  teacherSessionsSql,
} from './attendance.queries';

type StaffRole = 'administrador' | 'docente';
type SessionRow = Omit<
  TeacherAttendanceSession,
  'absent' | 'percent' | 'pendingRegistration'
>;
type CourseRow = Omit<StudentAttendanceCourse, 'percent'>;

const courseNotFound = () =>
  new NotFoundException({
    code: 'TEACHING_COURSE_NOT_FOUND',
    message: 'La materia no está disponible para tu perfil.',
  });
const sessionNotFound = () =>
  new NotFoundException({
    code: 'ATTENDANCE_SESSION_NOT_FOUND',
    message: 'La clase no pertenece a esta materia.',
  });

/** Missing records count as absent; percent follows the single rule. */
export function summarizeSession(row: SessionRow): TeacherAttendanceSession {
  const absent = Math.max(
    row.enrolled - row.present - row.late - row.justified,
    0,
  );
  return {
    ...row,
    absent,
    percent: row.recorded
      ? attendancePercent({
          attended: row.present + row.late,
          finished: row.enrolled,
          justified: row.justified,
        })
      : null,
    pendingRegistration: row.status === 'finalizada' && row.recorded === 0,
  };
}

export function summarizeStudent(rows: CourseRow[]): StudentAttendance {
  const courses = rows.map((row) => ({
    ...row,
    percent: attendancePercent({
      attended: row.present + row.late,
      finished: row.finished,
      justified: row.justified,
    }),
  }));
  const total = (
    key: 'present' | 'late' | 'absent' | 'justified' | 'finished',
  ) => courses.reduce((sum, course) => sum + course[key], 0);
  const overall = {
    present: total('present'),
    late: total('late'),
    absent: total('absent'),
    justified: total('justified'),
    finished: total('finished'),
  };
  return {
    overall: {
      ...overall,
      percent: attendancePercent({
        attended: overall.present + overall.late,
        finished: overall.finished,
        justified: overall.justified,
      }),
    },
    courses,
  };
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly db: DatabaseService,
    private readonly identity: IdentityService,
  ) {}

  private readonly read = (text: string, params: unknown[]) =>
    this.db.query(text, params);

  private authorizeStaff(user: SessionUser, role: StaffRole, write: boolean) {
    this.identity.authorize(
      user,
      role,
      role === 'docente'
        ? 'teaching.manage'
        : write
          ? 'academic.edit'
          : 'academic.read',
    );
  }

  private async assertCourse(
    run: (
      text: string,
      params: unknown[],
    ) => Promise<{ rowCount: number | null }>,
    user: SessionUser,
    courseId: string,
    role: StaffRole,
    lock = false,
  ) {
    const result = await run(
      `${attendanceCourseScopeSql}${lock ? ' FOR SHARE' : ''}`,
      [courseId, user.id, role],
    );
    if (!result.rowCount) throw courseNotFound();
  }

  async sessions(
    user: SessionUser,
    courseId: string,
    role: StaffRole,
  ): Promise<TeacherAttendanceSession[]> {
    this.authorizeStaff(user, role, false);
    await this.assertCourse(this.read, user, courseId, role);
    const result = await this.db.query<SessionRow>(teacherSessionsSql, [
      courseId,
      null,
    ]);
    return result.rows.map(summarizeSession);
  }

  async session(
    user: SessionUser,
    courseId: string,
    sessionId: string,
    role: StaffRole,
  ): Promise<TeacherAttendanceSessionDetail> {
    this.authorizeStaff(user, role, false);
    await this.assertCourse(this.read, user, courseId, role);
    return this.detail(courseId, sessionId);
  }

  private async detail(
    courseId: string,
    sessionId: string,
  ): Promise<TeacherAttendanceSessionDetail> {
    const session = await this.db.query<SessionRow>(teacherSessionsSql, [
      courseId,
      sessionId,
    ]);
    if (!session.rows[0]) throw sessionNotFound();
    const students = await this.db.query<
      TeacherAttendanceSessionDetail['students'][number]
    >(sessionRosterSql, [sessionId, courseId]);
    return {
      session: summarizeSession(session.rows[0]),
      students: students.rows,
    };
  }

  async save(
    user: SessionUser,
    courseId: string,
    sessionId: string,
    role: StaffRole,
    dto: SaveAttendanceDto,
  ): Promise<TeacherAttendanceSessionDetail> {
    this.authorizeStaff(user, role, true);
    await this.db.transaction(async (client) => {
      await this.assertCourse(
        (text, params) => client.query(text, params),
        user,
        courseId,
        role,
        true,
      );
      const session = await client.query<{
        status: string;
        future: boolean;
      }>(
        `SELECT estado AS status,inicia_en>now() AS future FROM lms.sesiones_clase
        WHERE id=$1 AND curso_id=$2 FOR UPDATE`,
        [sessionId, courseId],
      );
      const current = session.rows[0];
      if (!current) throw sessionNotFound();
      if (current.status === 'cancelada')
        throw new ConflictException({
          code: 'ATTENDANCE_SESSION_CANCELLED',
          message: 'No se registra asistencia en una clase cancelada.',
        });
      if (current.status === 'programada' && current.future)
        throw new ConflictException({
          code: 'ATTENDANCE_SESSION_NOT_STARTED',
          message: 'La clase todavía no comenzó.',
        });
      const ids = dto.records.map((r) => r.studentId);
      const enrolled = await client.query<{ id: string }>(
        `SELECT estudiante_id AS id FROM lms.inscripciones
        WHERE curso_id=$1 AND estado='activa' AND estudiante_id=ANY($2::uuid[])`,
        [courseId, ids],
      );
      if (enrolled.rowCount !== new Set(ids).size)
        throw new BadRequestException({
          code: 'ATTENDANCE_STUDENT_NOT_ENROLLED',
          message:
            'Solo se registra la asistencia de estudiantes con matrícula activa en la materia.',
        });
      await client.query("SELECT set_config('app.actor_id',$1,true)", [
        user.id,
      ]);
      await client.query(saveAttendanceSql, [
        sessionId,
        user.id,
        JSON.stringify(
          dto.records.map((r) => ({
            student: r.studentId,
            state: r.state satisfies AttendanceState,
            justification:
              r.state === 'justificado' ? (r.justification ?? null) : null,
          })),
        ),
      ]);
    });
    return this.detail(courseId, sessionId);
  }

  async mine(user: SessionUser): Promise<StudentAttendance> {
    this.identity.authorize(user, 'estudiante', 'classroom.study');
    const result = await this.db.query<CourseRow>(studentAttendanceSql, [
      user.id,
    ]);
    return summarizeStudent(result.rows);
  }
}
