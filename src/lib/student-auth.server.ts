import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isCurrentSession } from "./account-rules";
import { clearSession, updateSession, useSession } from "@tanstack/react-start/server";

interface StudentSession {
  studentId?: string;
  version?: number;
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

/** The signed-in student, or null when signed out, removed, or the PIN changed since sign-in. */
export async function readStudentId(): Promise<string | null> {
  const session = await useSession<StudentSession>(sessionConfig());
  const { studentId, version } = session.data;
  if (!studentId) return null;
  const { data, error } = await supabaseAdmin
    .from("student_credentials")
    .select("session_version")
    .eq("student_id", studentId)
    .maybeSingle();
  if (error) throw new Error(`Could not check the student session: ${error.message}`);
  return data && isCurrentSession(version, data.session_version) ? studentId : null;
}

/** Only call with an id the server has just verified (PIN check or fresh sign-up). */
export async function writeStudentId(studentId: string, version: number): Promise<void> {
  await updateSession<StudentSession>(sessionConfig(), { studentId, version });
}

export async function clearStudentSession(): Promise<void> {
  await clearSession(sessionConfig());
}
