import badges from "@/data/badges.json";
import content from "@/data/content.json";
import settings from "@/data/settings.json";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { equippedOf } from "./activity.server";
import { scoreLesson, type Attempt } from "./lesson-scoring";
import { isLessonUnlocked } from "./levels";
import { hashPin, newSalt, verifyPin } from "./pin-hash";
import { cairoToday, nextStreak } from "./streak";
import { clearStudentSession, readStudentId, writeStudentId } from "./student-auth.server";

export type AuthResult = { ok: true } | { ok: false; error: string };

export interface StudentCredentials {
  code: string;
  nickname: string;
  pin: string;
}

export interface TeacherMessage {
  id: string;
  kind: string;
  points: number;
  badgeName: string | null;
  message: string | null;
}

export interface StudentHome {
  nickname: string;
  className: string;
  points: number;
  streakDays: number;
  hints: number;
  lessonProgress: Record<string, number>;
  lessonOverrides: Record<string, string>;
  badges: string[];
  /** Shop item id of the background the student wears. */
  theme: string | null;
  messages: TeacherMessage[];
}

function record<T>(value: unknown, keep: (v: unknown) => v is T): Record<string, T> {
  const out: Record<string, T> = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) if (keep(v)) out[k] = v;
  }
  return out;
}
const isNumber = (v: unknown): v is number => typeof v === "number";
const isString = (v: unknown): v is string => typeof v === "string";

async function findClassId(code: string): Promise<string | null> {
  const { data } = await supabaseAdmin.from("classes").select("id").eq("code", code).maybeSingle();
  return data?.id ?? null;
}

export async function setStudentPin(studentId: string, pin: string): Promise<boolean> {
  const { data: old, error: readError } = await supabaseAdmin
    .from("student_credentials")
    .select("session_version")
    .eq("student_id", studentId)
    .maybeSingle();
  if (readError) {
    console.error("Could not read student PIN", readError.message);
    return false;
  }
  const salt = newSalt();
  const { error } = await supabaseAdmin
    .from("student_credentials")
    .upsert({
      student_id: studentId,
      pin_salt: salt,
      pin_hash: await hashPin(pin, salt),
      // Signs out every device that used the old PIN.
      session_version: (old?.session_version ?? 0) + 1,
    });
  if (error) console.error("Could not save student PIN", error.message);
  return !error;
}

export async function joinStudent({
  code,
  nickname,
  pin,
}: StudentCredentials): Promise<AuthResult> {
  const classId = await findClassId(code);
  if (!classId) return { ok: false, error: "كود الفصل مش صح. اتأكد منه من معلمك." };

  const { data: student, error } = await supabaseAdmin
    .from("students")
    .insert({ class_id: classId, nickname })
    .select("id")
    .single();
  if (error || !student) {
    if (error?.code === "23505") {
      return { ok: false, error: "الاسم المستعار ده متاخد في الفصل. اختار اسم تاني." };
    }
    console.error("Could not create student", error?.message);
    return { ok: false, error: "حصلت مشكلة. جرّب تاني." };
  }
  if (!(await setStudentPin(student.id, pin))) {
    await supabaseAdmin.from("students").delete().eq("id", student.id);
    return { ok: false, error: "حصلت مشكلة. جرّب تاني." };
  }
  await writeStudentId(student.id, 1);
  return { ok: true };
}

export async function loginStudent({
  code,
  nickname,
  pin,
}: StudentCredentials): Promise<AuthResult> {
  const wrong: AuthResult = { ok: false, error: "كود الفصل أو الاسم أو الرمز السري مش صح." };
  const classId = await findClassId(code);
  if (!classId) return wrong;

  const pattern = nickname.replace(/[\\%_]/g, "\\$&");
  const { data: student } = await supabaseAdmin
    .from("students")
    .select("id")
    .eq("class_id", classId)
    .ilike("nickname", pattern)
    .maybeSingle();
  if (!student) return wrong;

  const { data: cred } = await supabaseAdmin
    .from("student_credentials")
    .select("pin_salt,pin_hash,session_version")
    .eq("student_id", student.id)
    .maybeSingle();
  if (!cred || !(await verifyPin(pin, cred.pin_salt, cred.pin_hash))) return wrong;

  await writeStudentId(student.id, cred.session_version);
  return { ok: true };
}

/** The signed-in student's own data. Also records today's visit for the streak. */
export async function loadStudentHome(): Promise<StudentHome | null> {
  const studentId = await readStudentId();
  if (!studentId) return null;

  const { data: s } = await supabaseAdmin
    .from("students")
    .select("id,class_id,nickname,points,streak_days,hints,lesson_progress,badges,last_active_date")
    .eq("id", studentId)
    .maybeSingle();
  if (!s) {
    // Removed from the class by the teacher.
    await clearStudentSession();
    return null;
  }

  const today = cairoToday();
  const streakDays = nextStreak(s.last_active_date, today, s.streak_days);
  await supabaseAdmin
    .from("students")
    .update({
      streak_days: streakDays,
      last_active_date: today,
      last_seen_at: new Date().toISOString(),
    })
    .eq("id", s.id);

  const [{ data: cls }, { data: awards }] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select("name,lesson_overrides")
      .eq("id", s.class_id)
      .maybeSingle(),
    supabaseAdmin
      .from("student_awards")
      .select("id,kind,points,badge_name,message")
      .eq("student_id", s.id)
      .is("seen_at", null)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return {
    nickname: s.nickname,
    className: cls?.name ?? "",
    points: s.points,
    streakDays,
    hints: s.hints,
    lessonProgress: record(s.lesson_progress, isNumber),
    lessonOverrides: record(cls?.lesson_overrides, isString),
    badges: s.badges,
    theme: equippedOf(record(s.lesson_progress, isNumber))["theme"] ?? null,
    messages: (awards ?? []).map((a) => ({
      id: a.id,
      kind: a.kind,
      points: a.points,
      badgeName: a.badge_name,
      message: a.message,
    })),
  };
}

export async function markStudentMessagesSeen(): Promise<void> {
  const studentId = await readStudentId();
  if (!studentId) return;
  await supabaseAdmin
    .from("student_awards")
    .update({ seen_at: new Date().toISOString() })
    .eq("student_id", studentId)
    .is("seen_at", null);
}

/** Passing these lessons earns these badges (ids from badges.json). */
const LESSON_BADGES: Record<string, string> = { l1: "rookie-astronaut", l2: "ozone-guard" };

export type LessonResult =
  | {
      ok: true;
      correct: number;
      total: number;
      percent: number;
      best: number;
      awarded: number;
      points: number;
      passed: boolean;
      badge?: string | undefined;
    }
  | { ok: false; error: string };

/**
 * Scores a finished lesson on the server (the browser only sends which options were picked),
 * then adds only the NEW points: the gain over the best run so far, plus the lesson-complete
 * bonus once. Extra keys in lesson_progress ("pts:<lesson>", "done:<lesson>") hold that state.
 */
export async function submitLessonResult(
  lessonId: string,
  attempts: Attempt[],
): Promise<LessonResult> {
  const studentId = await readStudentId();
  if (!studentId) return { ok: false, error: "سجّل دخولك الأول." };

  const unit = content.units[0];
  const lesson = unit?.lessons.find((l) => l.id === lessonId);
  if (!unit || !lesson || lesson.questions.length === 0)
    return { ok: false, error: "الدرس ده مش موجود." };
  if (attempts.length !== lesson.questions.length)
    return { ok: false, error: "الإجابات مش مكتملة." };

  const { data: s } = await supabaseAdmin
    .from("students")
    .select("id,class_id,points,badges,lesson_progress")
    .eq("id", studentId)
    .maybeSingle();
  if (!s) return { ok: false, error: "حسابك مش موجود." };

  const { data: cls } = await supabaseAdmin
    .from("classes")
    .select("lesson_overrides")
    .eq("id", s.class_id)
    .maybeSingle();

  const progress = record(s.lesson_progress, isNumber);
  const overrides = record(cls?.lesson_overrides, isString);
  const ids = unit.lessons.map((l) => l.id);
  if (!isLessonUnlocked(ids, lessonId, progress, settings.passPercent, overrides)) {
    return { ok: false, error: "الدرس ده لسه مقفول." };
  }

  const score = scoreLesson(
    lesson.questions.map((q) => q.answer),
    attempts,
  );
  const oldBest = progress[lessonId] ?? 0;
  const oldPoints = progress[`pts:${lessonId}`] ?? 0;
  const passed = score.percent >= settings.passPercent;
  const bonus = passed && progress[`done:${lessonId}`] !== 1 ? settings.points.lessonComplete : 0;
  const awarded = Math.max(0, score.points - oldPoints) + bonus;
  const best = Math.max(oldBest, score.percent);

  const nextProgress: Record<string, number> = {
    ...progress,
    [lessonId]: best,
    [`pts:${lessonId}`]: Math.max(oldPoints, score.points),
    [`ok:${lessonId}`]: Math.max(progress[`ok:${lessonId}`] ?? 0, score.correct),
  };
  if (passed) nextProgress[`done:${lessonId}`] = 1;
  // Remember the questions missed on the first try, for the smart review.
  lesson.questions.forEach((q, i) => {
    const attempt = attempts[i];
    if (attempt && attempt.first !== q.answer) nextProgress[`wrong:${q.id}`] = 1;
  });

  const badgeId = passed ? LESSON_BADGES[lessonId] : undefined;
  const earnedBadge = badgeId && !s.badges.includes(badgeId) ? badgeId : undefined;
  const nextBadges = earnedBadge ? [...s.badges, earnedBadge] : s.badges;

  // Only write if the points did not change meanwhile (stops a double submit from paying twice).
  const { data: updated, error } = await supabaseAdmin
    .from("students")
    .update({ points: s.points + awarded, lesson_progress: nextProgress, badges: nextBadges })
    .eq("id", s.id)
    .eq("points", s.points)
    .select("id");
  if (error || !updated || updated.length === 0)
    return { ok: false, error: "حصلت مشكلة. جرّب تاني." };

  return {
    ok: true,
    correct: score.correct,
    total: score.total,
    percent: score.percent,
    best,
    awarded,
    points: s.points + awarded,
    passed,
    badge: earnedBadge ? badges.find((b) => b.id === earnedBadge)?.name : undefined,
  };
}
