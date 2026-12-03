import { isRecord, isPublicPage } from "@/shared/api/public-api";
import type { PublicPage } from "@esapiens/contracts";
export type Plan = {
  id: string;
  name: string;
  description: string;
  price: string;
  currency: string;
  days: number;
  courses?: string[];
};
export type Plans = PublicPage<Plan> & { instructions: string | null };
export type Order = {
  id: string;
  number: string;
  status: string;
  expiresAt: string;
  currency: string;
  total: string;
  description: string;
  paymentStatus: string | null;
  reviewReason: string | null;
  courses?: string[];
  planDetails?: { name: string; days: number }[];
};
export type Payment = {
  id: string;
  orderId: string;
  number: string;
  email: string;
  reference: string;
  method: string;
  amount: string;
  currency: string;
  reportedAt: string;
  expiresAt: string;
};
export type Evaluation = {
  id: string;
  title: string;
  module: string;
  minutes: number;
  attempts: number;
  passingScore: number;
  usedAttempts: number;
  bestScore: number | null;
  activeExpiresAt: string | null;
  latestStatus: string | null;
};
export type Attempt = {
  id: string;
  expiresAt: string;
  questions: {
    id: string;
    text: string;
    options: { id: string; text: string }[];
  }[];
};
export type EvaluationResult = {
  id: string;
  student: string;
  number: number;
  status: string;
  score: number | null;
  submittedAt: string | null;
  expiresAt: string;
};
export const isEvaluationResults = (
  v: unknown,
): v is PublicPage<EvaluationResult> =>
  isPublicPage(
    v,
    (i: unknown): i is EvaluationResult =>
      isRecord(i) &&
      strings(i, ["id", "student", "status", "expiresAt"]) &&
      typeof i.number === "number" &&
      (i.score === null || typeof i.score === "number") &&
      (i.submittedAt === null || typeof i.submittedAt === "string"),
  );
const strings = (v: Record<string, unknown>, keys: string[]) =>
  keys.every((k) => typeof v[k] === "string");
const courseNames = (value: unknown) =>
  value === undefined ||
  (Array.isArray(value) && value.every((entry) => typeof entry === "string"));
export const isPublishedPlans = (v: unknown): v is PublicPage<Plan> =>
  isPublicPage(
    v,
    (p: unknown): p is Plan =>
      isRecord(p) &&
      strings(p, ["id", "name", "description", "price", "currency"]) &&
      typeof p.days === "number" &&
      courseNames(p.courses),
  );
export const isPlans = (v: unknown): v is Plans =>
  isRecord(v) &&
  (v.instructions === null || typeof v.instructions === "string") &&
  isPublishedPlans(v);
export const isOrders = (v: unknown): v is PublicPage<Order> =>
  isPublicPage(
    v,
    (p: unknown): p is Order =>
      isRecord(p) &&
      strings(p, [
        "id",
        "number",
        "status",
        "expiresAt",
        "currency",
        "total",
        "description",
      ]) &&
      courseNames(p.courses) &&
      (p.planDetails === undefined ||
        (Array.isArray(p.planDetails) &&
          p.planDetails.every(
            (plan: unknown) =>
              isRecord(plan) &&
              typeof plan.name === "string" &&
              typeof plan.days === "number" &&
              Number.isInteger(plan.days) &&
              plan.days > 0,
          ))) &&
      [p.paymentStatus, p.reviewReason].every(
        (x) => x === null || typeof x === "string",
      ),
  );
export const isPayments = (v: unknown): v is PublicPage<Payment> =>
  isPublicPage(
    v,
    (p: unknown): p is Payment =>
      isRecord(p) &&
      strings(p, [
        "id",
        "orderId",
        "number",
        "email",
        "reference",
        "method",
        "amount",
        "currency",
        "reportedAt",
        "expiresAt",
      ]),
  );
export const isEvaluations = (v: unknown): v is PublicPage<Evaluation> =>
  isPublicPage(
    v,
    (e: unknown): e is Evaluation =>
      isRecord(e) &&
      strings(e, ["id", "title", "module"]) &&
      ["minutes", "attempts", "passingScore", "usedAttempts"].every(
        (k) => typeof e[k] === "number",
      ) &&
      (e.bestScore === null || typeof e.bestScore === "number") &&
      (e.activeExpiresAt === null || typeof e.activeExpiresAt === "string") &&
      (e.latestStatus === null || typeof e.latestStatus === "string"),
  );
export const isAttempt = (v: unknown): v is Attempt =>
  isRecord(v) &&
  strings(v, ["id", "expiresAt"]) &&
  Array.isArray(v.questions) &&
  v.questions.every(
    (q: unknown) =>
      isRecord(q) &&
      strings(q, ["id", "text"]) &&
      Array.isArray(q.options) &&
      q.options.every(
        (o: unknown) => isRecord(o) && strings(o, ["id", "text"]),
      ),
  );
