import { clearSession, updateSession, useSession } from "@tanstack/react-start/server";

interface StudentSession {
  studentId?: string;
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

export async function readStudentId(): Promise<string | null> {
  const session = await useSession<StudentSession>(sessionConfig());
  return session.data.studentId ?? null;
}

/** Only call with an id the server has just verified (PIN check or fresh sign-up). */
export async function writeStudentId(studentId: string): Promise<void> {
  await updateSession<StudentSession>(sessionConfig(), { studentId });
}

export async function clearStudentSession(): Promise<void> {
  await clearSession(sessionConfig());
}
