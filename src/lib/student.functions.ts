import { createServerFn } from "@tanstack/react-start";
import { studentCredentialsSchema } from "./account-rules";
import { clearStudentSession, readStudentId } from "./student-auth.server";
import {
  joinStudent,
  loadStudentHome,
  loginStudent,
  markStudentMessagesSeen,
} from "./student.server";

export const joinClass = createServerFn({ method: "POST" })
  .inputValidator((d) => studentCredentialsSchema.parse(d))
  .handler(async ({ data }) => joinStudent(data));

export const signInStudent = createServerFn({ method: "POST" })
  .inputValidator((d) => studentCredentialsSchema.parse(d))
  .handler(async ({ data }) => loginStudent(data));

export const signOutStudent = createServerFn({ method: "POST" }).handler(async () => {
  await clearStudentSession();
  return { ok: true };
});

export const hasStudentSession = createServerFn({ method: "GET" }).handler(
  async () => (await readStudentId()) !== null,
);

export const openStudentHome = createServerFn({ method: "POST" }).handler(async () =>
  loadStudentHome(),
);

export const markMessagesSeen = createServerFn({ method: "POST" }).handler(async () => {
  await markStudentMessagesSeen();
  return { ok: true };
});
