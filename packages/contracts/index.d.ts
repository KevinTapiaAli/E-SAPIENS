/** Contratos públicos de transporte. Importar siempre con `import type`. */
export interface ProblemFieldError {
  field: string;
  message: string;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  code: string;
  requestId: string;
  errors?: ProblemFieldError[];
  dependencies?: Record<string, { status: "up" | "down" }>;
}

export type WorkspaceRole = "estudiante" | "docente" | "administrador";
export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  timeZone: string;
  roles: string[];
  permissions: string[];
  /** true tras un restablecimiento administrativo; la API lo envía siempre. */
  mustChangePassword?: boolean;
}
export interface TemporaryPasswordResult {
  temporaryPassword: string;
}
export interface DashboardCourse {
  id: string;
  title: string;
  status: string;
}
export interface WorkspaceDashboard {
  user: SessionUser;
  role: WorkspaceRole;
  courses: DashboardCourse[];
  counts: { label: string; value: number }[];
}
export interface PendingAccount {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  requestedAt: string;
}

export interface AcademicCourse {
  id: string;
  title: string;
  category: string;
  status: string;
  enrollmentStatus: string | null;
  teachers: string[];
  enrollmentCount: number | null;
  totalLessons: number;
  completedLessons: number | null;
}
export interface AcademicPerson {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
  roles: string[];
  specialty: string | null;
  curriculumUrl: string | null;
  qualificationReview: string | null;
  qualificationReviewedAt: string | null;
  profileRevision: number | null;
}

export interface TeachingCourse {
  id: string;
  title: string;
  modules: { id: string; title: string; published: boolean }[];
}
export interface TeachingMaterial {
  id: string;
  moduleId: string;
  module: string;
  title: string;
  kind: "apoyo" | "contenido" | "referencia";
  content: string;
  url: string | null;
  published: boolean;
  revision: number;
}

export type ResourceKind = "material" | "tarea";
export interface ResourceAccessState {
  id: string;
  title: string;
  student: string;
  published: boolean;
  moduleAvailable: boolean;
  individual: boolean;
  dueAt: string | null;
  allowLate: boolean;
}
export interface TeachingResourceAccess {
  course: string;
  resources: { id: string; title: string; kind: ResourceKind }[];
  enrollments: { id: string; student: string }[];
  selected: ResourceAccessState | null;
}
export interface TeachingTask {
  id: string;
  moduleId: string;
  module: string;
  title: string;
  instructions: string;
  dueAt: string;
  allowLate: boolean;
  maxSubmissions: number;
  published: boolean;
  revision: number;
  submissionCount: number;
  pendingReviews: number;
}
export interface TaskSubmission {
  grade: number | null;
  id: string;
  student: string;
  attempt: number;
  text: string | null;
  comment: string;
  url: string | null;
  submittedAt: string;
  feedback: {
    id: string;
    teacher: string;
    comment: string;
    createdAt: string;
  }[];
}
export interface TeacherDelivery {
  id: string;
  taskId: string;
  task: string;
  courseId: string;
  course: string;
  student: string;
  submittedAt: string;
  attempt: number;
  grade: number | null;
}
export interface TeacherDeliveryReport {
  courses: { courseId: string; course: string }[];
  counts: {
    courseId: string;
    course: string;
    pending: number;
    graded: number;
  }[];
  rows: TeacherDelivery[];
  page: number;
  pageSize: number;
  total: number;
}
export interface AcademicEnrollment {
  id: string;
  student: string;
  course: string;
  status: string;
  enrolledAt: string;
  reason: string | null;
}
export interface AcademicOverview {
  teachingAttention?: {
    pendingGrading: { courseId: string; course: string; count: number }[];
    pendingRequests: number;
    upcomingClasses: {
      id: string;
      title: string;
      courseId: string;
      course: string;
      startsAt: string;
    }[];
  };
  metrics: { label: string; value: number }[];
  courses: AcademicCourse[];
  distribution: { label: string; value: number }[];
  courseDistribution?: { label: string; value: number }[];
  progressSummary?: AcademicProgressSummary;
}

export type LearningStage =
  "sin_contenido" | "sin_iniciar" | "en_curso" | "completado";
export interface AcademicProgressSummary {
  enrollments: number;
  students: number;
  averagePercent: number | null;
  notStarted: number;
  inProgress: number;
  completed: number;
  withoutContent: number;
  inactive: number;
  withoutCoverage: number;
}
export interface StudentProgress {
  taskAverage: number | null;
  gradedTasks: number;
  submittedTasks: number;
  attendedClasses: number;
  finishedClasses: number;
  /** Valid justified absences; they are removed from the attendance denominator. */
  justifiedClasses: number;
  id: string;
  student: string;
  courseId: string;
  course: string;
  enrollmentStatus: string;
  accountStatus: string;
  totalLessons: number;
  completedLessons: number;
  percent: number | null;
  lastActivityAt: string | null;
  enrolledAt: string;
  stage: LearningStage;
  inactive: boolean;
  hasCoverage: boolean;
}
export interface StudentProgressDetail {
  enrollment: StudentProgress;
  modules: {
    id: string;
    title: string;
    totalLessons: number;
    completedLessons: number;
    lastActivityAt: string | null;
    available: boolean;
    hasCoverage: boolean;
  }[];
}
export interface StudentHome {
  courses: Pick<
    StudentProgress,
    | "courseId"
    | "course"
    | "totalLessons"
    | "completedLessons"
    | "percent"
    | "stage"
  >[];
  nextLesson: {
    id: string;
    title: string;
    module: string;
    courseId: string;
    course: string;
    durationMinutes: number;
  } | null;
  grades: {
    id: string;
    activityId: string;
    title: string;
    courseId: string;
    course: string;
    kind: "tarea" | "evaluacion";
    score: number;
    scale: number;
    gradedAt: string;
  }[];
}
export interface AcademicReport {
  total: number;
  students: number;
  average: number | null;
  inactive: number;
  missing: number;
  bars: { label: string; value: number | null }[];
  distribution: { label: string; value: number }[];
  timeline: { label: string; value: number }[];
}
export interface AgendaEvent {
  id: string;
  title: string;
  day: string;
  kind: "recordatorio" | "tarea" | "clase" | "evaluacion" | "feriado";
  done: boolean;
  courseId: string | null;
  course: string | null;
  occursAt: string | null;
  endsAt?: string | null;
  detail?: string;
  activityId?: string;
}
export interface PersonalAgenda {
  days: { day: string; count: number; pending?: number }[];
  events: AgendaEvent[];
  upcoming: AgendaEvent[];
  total: number;
  periodEvents?: AgendaEvent[];
  period?: { from: string; to: string; total: number; limit: number };
}
export interface AgendaHolidays {
  year: number;
  country: "BO";
  status: "available" | "unavailable";
  events: AgendaEvent[];
  source: string;
}

export interface ExecutiveDashboard {
  generatedAt: string;
  period: { days: number; from: string; to: string; previousFrom: string };
  trackingSince: string;
  traffic: {
    visitors: number;
    previousVisitors: number;
    courseVisitors: number;
    accountConversions: number;
    enrollmentConversions: number;
    accountRequests: number;
    enrollmentRequests: number;
    trend: { day: string; visitors: number | null }[];
    topCourses: {
      id: string;
      title: string;
      visitors: number;
      requests: number;
    }[];
  };
  learning: {
    enrolledStudents: number;
    weeklyActive: number;
    previousWeeklyActive: number;
    inactiveStudents: number;
    neverActive: number;
    ungradedSubmissions: number;
    pendingAccounts: number;
    pendingEnrollments: number;
    publishedCourses: number;
    unassignedCourses: number;
    students: {
      id: string;
      name: string;
      lastActivityAt: string | null;
      enrolledAt: string;
      enrollmentId: string;
    }[];
  };
}

export interface ManagedLesson {
  id: string;
  title: string;
  type: string;
  content: string | null;
  order: number;
  durationMinutes: number;
  published: boolean;
  required: boolean;
  revision: number;
}
export interface ManagedModule {
  id: string;
  title: string;
  description: string;
  order: number;
  published: boolean;
  revision: number;
  lessons: ManagedLesson[];
}
export interface ManagedCourse {
  id: string;
  title: string;
  category: string;
  description: string;
  objectives: string;
  level: string;
  durationHours: number;
  status: string;
  revision: number;
  requireLessons: boolean;
  exam: string;
  enrolled: boolean;
  modules: ManagedModule[];
}
export interface ManagedLessonDetail {
  courseId: string;
  courseTitle: string;
  moduleId: string;
  moduleTitle: string;
  enrolled: boolean;
  lesson: ManagedLesson;
}

export interface CoursePlanOffer {
  id: string;
  name: string;
  price: string;
  currency: "BOB" | "USD";
  days: number;
}

export interface CourseOffering {
  id: string;
  title: string;
  description: string;
  category: string;
  enrollmentStatus: string | null;
  requestStatus: string | null;
  requestReason: string | null;
  offers?: CoursePlanOffer[];
}
export interface EnrollmentRequest {
  id: string;
  student: string;
  course: string;
  status: string;
  requestedAt: string;
  reason: string | null;
  enrollmentId: string | null;
  attempt?: number;
}
export interface EnrollmentAccess {
  id: string;
  nextGrantCursor: string | null;
  student: string;
  course: string;
  status: string;
  modules: { id: string; title: string; published: boolean; order: number }[];
  grants: {
    id: string;
    module: string;
    startsAt: string;
    endsAt: string;
    revokedAt: string | null;
    reason: string | null;
    source: "institutional" | "purchase";
  }[];
}
export interface ClassroomLessonSummary {
  id: string;
  title: string;
  type: string;
  durationMinutes: number;
  completed: boolean;
}
export interface ClassroomModule {
  id: string;
  title: string;
  description: string;
  available: boolean;
  accessReason: string;
  accessUntil: string | null;
  lessons: ClassroomLessonSummary[];
}
export interface ClassroomCourse {
  id: string;
  title: string;
  enrollmentStatus: string;
  requiresExam: boolean;
  modules: ClassroomModule[];
}
export interface ClassroomLesson extends ClassroomLessonSummary {
  courseId: string;
  courseTitle: string;
  moduleTitle: string;
  content: string | null;
  canComplete: boolean;
}

export interface PublicPage<T> {
  items: T[];
  nextCursor: string | null;
}

export type DataCenterIndicator =
  "students" | "courses" | "teachers" | "requests" | "traffic";
export type DataCenterCell = string | number | boolean | null;
export interface DataCenterRow {
  id: string;
  label: string;
  courseId: string | null;
  courses: { id: string; title: string }[];
  values: Record<string, DataCenterCell>;
}
export interface DataCenterColumn {
  key: string;
  label: string;
  unit?: "percent" | "date" | "boolean";
}
export interface DataCenterSummary {
  users: number;
  approvedUsers: number;
  approvedStudents: number;
  approvedTeachers: number;
  publishedCourses: number;
  draftCourses: number;
  reviewCourses: number;
  archivedCourses: number;
  activeEnrollments: number;
  enrolledStudents: number;
  pendingRequests: number;
  averageProgress: number | null;
  progressDenominator: number;
  inactiveStudents: number;
  withoutCoverage: number;
  withCoverage: number;
  pendingSubmissions: number;
  gradedSubmissions: number;
  unassignedCourses: number;
  activeParticipants: number;
  previousParticipants: number;
}
export interface DataCenterRecommendation {
  indicator: string;
  value: number;
  title: string;
  detail: string;
  target: "students" | "courses" | "teachers" | "requests";
}
export interface DataCenterResult {
  generatedAt: string;
  period: ExecutiveDashboard["period"];
  trackingSince: string;
  traffic: ExecutiveDashboard["traffic"];
  trafficComparable: boolean;
  summary: DataCenterSummary;
  recommendations: DataCenterRecommendation[];
  indicator: DataCenterIndicator;
  columns: DataCenterColumn[];
  items: DataCenterRow[];
  page: number;
  pageSize: number;
  total: number;
  courseOptions: { id: string; title: string }[];
  courseOptionsTruncated: boolean;
  courseComparison: {
    id: string;
    title: string;
    students: number;
    averageProgress: number | null;
  }[];
  requestStates: { pending: number; approved: number; rejected: number };
}
export interface DataCenterExport {
  filename: string;
  csv: string;
  rows: number;
  total: number;
  truncated: boolean;
}

export interface PublicCourse {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  level: string;
  language: string;
  durationHours: number;
  offers?: CoursePlanOffer[];
}

export interface PublicLesson {
  id: string;
  title: string;
  type: string;
  durationMinutes: number;
}

export interface PublicCourseModule {
  id: string;
  title: string;
  lessons: PublicLesson[];
}

export interface PublicCourseDetail extends PublicCourse {
  objectives: string;
  modules: PublicCourseModule[];
}

export interface PublicLibraryItem {
  id: string;
  title: string;
  type: "libro" | "articulo" | "guia" | "video";
  description: string;
  publisher: string | null;
  year: number | null;
  isbn: string | null;
  authors: string[];
  courseTitles?: string[];
}

export interface PublicLibrarySection {
  title: string;
  pageStart: number | null;
  pageEnd: number | null;
}

export interface PublicLibraryDetail extends PublicLibraryItem {
  sections: PublicLibrarySection[];
}

/** Fila de la administración de biblioteca; incluye las fichas ocultas. */
export interface ManagedLibrarySummary {
  id: string;
  title: string;
  type: PublicLibraryItem["type"];
  published: boolean;
  /** false: la ficha no se muestra en la biblioteca pública aunque esté publicada. */
  publicSheet: boolean;
  year: number | null;
  authors: string[];
  moduleCount: number;
  updatedAt: string;
}

export interface ManagedLibraryModuleLink {
  moduleId: string;
  moduleTitle: string;
  moduleOrder: number;
  courseId: string;
  courseTitle: string;
  citation: string;
  required: boolean;
}

export interface ManagedLibraryItem extends ManagedLibrarySummary {
  description: string;
  publisher: string | null;
  isbn: string | null;
  chapters: PublicLibrarySection[];
  modules: ManagedLibraryModuleLink[];
}

/** Materias con sus módulos para elegir la bibliografía de una ficha. */
export interface LibraryModuleOption {
  courseId: string;
  courseTitle: string;
  courseStatus: string;
  modules: { id: string; title: string; order: number }[];
}

export type AttendanceState = "presente" | "tarde" | "ausente" | "justificado";
export type ClassSessionStatus =
  "programada" | "en_curso" | "finalizada" | "cancelada";

/** Counts and percent under the single rule: (presente + tarde) / (total − justificado). */
export interface AttendanceSummary {
  present: number;
  late: number;
  absent: number;
  justified: number;
  /** Null when nothing is countable ("sin clases aún"). */
  percent: number | null;
}

export interface TeacherAttendanceSession extends AttendanceSummary {
  id: string;
  title: string;
  platform: "meet" | "zoom";
  startsAt: string;
  endsAt: string;
  status: ClassSessionStatus;
  /** Students with an active enrollment in the course. */
  enrolled: number;
  /** Students with a valid record; the rest count as absent. */
  recorded: number;
  /** Finished session without any valid record. */
  pendingRegistration: boolean;
  editable: boolean;
}

export interface TeacherAttendanceSessionDetail {
  session: TeacherAttendanceSession;
  students: {
    studentId: string;
    name: string;
    email: string;
    state: AttendanceState | null;
    justification: string | null;
    source: "manual" | "meet" | "zoom" | null;
  }[];
}

export interface StudentAttendanceCourse extends AttendanceSummary {
  courseId: string;
  course: string;
  finished: number;
  sessions: {
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    state: AttendanceState;
    /** False when the finished session has no valid record (counted as absent). */
    recorded: boolean;
    justification: string | null;
  }[];
}

export interface StudentAttendance {
  overall: AttendanceSummary & { finished: number };
  courses: StudentAttendanceCourse[];
}
