import { clearSession, updateSession, useSession } from "@tanstack/react-start/server";

interface StudentSession {
  studentId?: string;
  /** Password version at sign-in: a changed or reset password ends older sessions. */
  v?: number;
}

// Built per call: env is injected per request on the edge runtime.
function sessionConfig() {
  const password = process.env["STUDENT_SESSION_SECRET"];
  if (!password) throw new Error("STUDENT_SESSION_SECRET is not set");
  return {
    password,
    name: "ghelaf-student",
    maxAge: 60 * 60 * 24 * 90,
    // The editor preview is an iframe, which drops SameSite=Lax cookies.
    cookie: { sameSite: "none" as const, secure: true, httpOnly: true, path: "/" },
  };
}

export async function readStudentSession(): Promise<{ studentId: string; version: number } | null> {
  const session = await useSession<StudentSession>(sessionConfig());
  const { studentId, v } = session.data;
  return studentId ? { studentId, version: v ?? 0 } : null;
}

/** Only call with an id the server has just verified (password check or fresh sign-up). */
export async function writeStudentSession(studentId: string, version: number): Promise<void> {
  await updateSession<StudentSession>(sessionConfig(), { studentId, v: version });
}

export async function clearStudentSession(): Promise<void> {
  await clearSession(sessionConfig());
}
