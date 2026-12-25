import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { hashPin, newSalt, verifyPin } from "./pin-hash";
import { cairoToday, nextStreak } from "./streak";
import { clearStudentSession, readStudentSession, writeStudentSession } from "./student-auth.server";

export type AuthResult = { ok: true } | { ok: false; error: string };

export interface StudentCredentials {
  code: string;
  nickname: string;
  password: string;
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
  messages: TeacherMessage[];
  /** The teacher gave a temporary password: the student picks a new one before playing. */
  mustChangePassword: boolean;
}

const TOO_MANY: AuthResult = { ok: false, error: "محاولات كتير. استنى ربع ساعة وجرّب تاني." };
const WRONG: AuthResult = { ok: false, error: "كود الفصل أو الاسم أو كلمة السر مش صح." };
const FAILED: AuthResult = { ok: false, error: "حصلت مشكلة. جرّب تاني." };

function record<T>(value: unknown, keep: (v: unknown) => v is T): Record<string, T> {
  const out: Record<string, T> = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) if (keep(v)) out[k] = v;
  }
  return out;
}
const isNumber = (v: unknown): v is number => typeof v === "number";
const isString = (v: unknown): v is string => typeof v === "string";

// ---- attempt limits (counted in the database in one step) ----

function address(): string {
  return getRequestHeader("cf-connecting-ip") ?? "none";
}

async function takeAttempt(key: string, limit: number, window: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin.rpc("take_sign_in_attempt", {
    _key: key,
    _limit: limit,
    _window: window,
  });
  return !error && data === true;
}

async function forgetAttempts(keys: string[]): Promise<void> {
  await supabaseAdmin.from("sign_in_attempts").delete().in("key", keys);
}

/** The class for a code, or "blocked" when this address guessed too many codes. */
async function classForCode(code: string): Promise<string | null | "blocked"> {
  const mine = `shared:class-code:${address()}`;
  const everyone = "shared:class-code";
  if (!(await takeAttempt(mine, 30, "15 minutes"))) return "blocked";
  if (!(await takeAttempt(everyone, 3000, "1 hour"))) return "blocked";
  const { data } = await supabaseAdmin.from("classes").select("id").eq("code", code).maybeSingle();
  if (!data) return null;
  await forgetAttempts([mine]);
  await supabaseAdmin.rpc("return_sign_in_attempt", { _key: everyone });
  return data.id;
}

// ---- passwords ----

/** Stores a new password and returns its version, which ends every older session. */
export async function setStudentPassword(
  studentId: string,
  password: string,
  mustChange: boolean,
): Promise<number | null> {
  const { data: old } = await supabaseAdmin
    .from("student_credentials")
    .select("session_version")
    .eq("student_id", studentId)
    .maybeSingle();
  const version = (old?.session_version ?? 0) + 1;
  const salt = newSalt();
  const { error } = await supabaseAdmin.from("student_credentials").upsert({
    student_id: studentId,
    pin_salt: salt,
    pin_hash: await hashPin(password, salt),
    session_version: version,
    must_change: mustChange,
  });
  if (error) {
    console.error("Could not save student password", error.message);
    return null;
  }
  return version;
}

const TEMP_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

function temporaryPassword(length = 8): string {
  let out = "";
  const limit = 256 - (256 % TEMP_ALPHABET.length);
  while (out.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < limit && out.length < length) out += TEMP_ALPHABET[byte % TEMP_ALPHABET.length];
    }
  }
  return out;
}

/**
 * A temporary password for a student. The caller must already have checked that the
 * signed-in teacher owns the student's class.
 */
export async function resetStudentPassword(studentId: string): Promise<string | null> {
  const password = temporaryPassword();
  if ((await setStudentPassword(studentId, password, true)) === null) return null;
  await supabaseAdmin.from("sign_in_attempts").delete().like("key", `person:${studentId}%`);
  return password;
}

// ---- joining and signing in ----

export async function joinStudent({ code, nickname, password }: StudentCredentials): Promise<AuthResult> {
  const classId = await classForCode(code);
  if (classId === "blocked") return TOO_MANY;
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
    return FAILED;
  }
  const version = await setStudentPassword(student.id, password, false);
  if (version === null) {
    await supabaseAdmin.from("students").delete().eq("id", student.id);
    return FAILED;
  }
  await writeStudentSession(student.id, version);
  return { ok: true };
}

export async function loginStudent({ code, nickname, password }: StudentCredentials): Promise<AuthResult> {
  const classId = await classForCode(code);
  if (classId === "blocked") return TOO_MANY;
  if (!classId) return WRONG;

  const pattern = nickname.replace(/[\\%_]/g, "\\$&");
  const { data: student } = await supabaseAdmin
    .from("students")
    .select("id")
    .eq("class_id", classId)
    .ilike("nickname", pattern)
    .maybeSingle();

  // Count the attempt before looking at the password; unknown names are counted by name.
  const who = student?.id ?? `${classId}:${nickname.toLowerCase()}`;
  const mine = `person:${who}:${address()}`;
  const everyone = `person:${who}`;
  if (!(await takeAttempt(mine, 5, "15 minutes"))) return TOO_MANY;
  if (!(await takeAttempt(everyone, 50, "1 hour"))) return TOO_MANY;
  if (!student) return WRONG;

  const { data: cred } = await supabaseAdmin
    .from("student_credentials")
    .select("pin_salt,pin_hash,session_version")
    .eq("student_id", student.id)
    .maybeSingle();
  if (!cred || !(await verifyPin(password, cred.pin_salt, cred.pin_hash))) return WRONG;

  await forgetAttempts([mine, everyone]);
  await writeStudentSession(student.id, cred.session_version);
  return { ok: true };
}

/** The signed-in student, or null when the session is missing, outdated or the student was removed. */
async function currentStudent(): Promise<{ id: string; mustChange: boolean } | null> {
  const session = await readStudentSession();
  if (!session) return null;
  const { data: cred } = await supabaseAdmin
    .from("student_credentials")
    .select("session_version,must_change")
    .eq("student_id", session.studentId)
    .maybeSingle();
  if (!cred || cred.session_version !== session.version) {
    await clearStudentSession();
    return null;
  }
  return { id: session.studentId, mustChange: cred.must_change };
}

/** Replaces the temporary password a teacher gave. */
export async function changeStudentPassword(next: string): Promise<AuthResult> {
  const student = await currentStudent();
  if (!student) return { ok: false, error: "ادخل تاني الأول." };
  if (!student.mustChange) return { ok: false, error: "كلمة السر اتغيرت قبل كده." };
  if (!(await takeAttempt(`person:${student.id}:change`, 5, "15 minutes"))) return TOO_MANY;

  const { data: cred } = await supabaseAdmin
    .from("student_credentials")
    .select("pin_salt,pin_hash")
    .eq("student_id", student.id)
    .maybeSingle();
  if (!cred) return FAILED;
  if (await verifyPin(next, cred.pin_salt, cred.pin_hash)) {
    return { ok: false, error: "اختار كلمة سر جديدة غير اللي معلمك ادهالك." };
  }
  const version = await setStudentPassword(student.id, next, false);
  if (version === null) return FAILED;
  await writeStudentSession(student.id, version);
  return { ok: true };
}

/** The signed-in student's own data. Also records today's visit for the streak. */
export async function loadStudentHome(): Promise<StudentHome | null> {
  const student = await currentStudent();
  if (!student) return null;

  const { data: s } = await supabaseAdmin
    .from("students")
    .select("id,class_id,nickname,points,streak_days,hints,lesson_progress,badges,last_active_date")
    .eq("id", student.id)
    .maybeSingle();
  if (!s) {
    await clearStudentSession();
    return null;
  }

  const today = cairoToday();
  const streakDays = nextStreak(s.last_active_date, today, s.streak_days);
  await supabaseAdmin
    .from("students")
    .update({ streak_days: streakDays, last_active_date: today, last_seen_at: new Date().toISOString() })
    .eq("id", s.id);

  const [{ data: cls }, { data: awards }] = await Promise.all([
    supabaseAdmin.from("classes").select("name,lesson_overrides").eq("id", s.class_id).maybeSingle(),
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
    messages: (awards ?? []).map((a) => ({
      id: a.id,
      kind: a.kind,
      points: a.points,
      badgeName: a.badge_name,
      message: a.message,
    })),
    mustChangePassword: student.mustChange,
  };
}

export async function markStudentMessagesSeen(): Promise<void> {
  const student = await currentStudent();
  if (!student) return;
  await supabaseAdmin
    .from("student_awards")
    .update({ seen_at: new Date().toISOString() })
    .eq("student_id", student.id)
    .is("seen_at", null);
}
