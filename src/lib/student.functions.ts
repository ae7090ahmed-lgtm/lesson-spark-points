import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { joinSchema, newPasswordSchema, signInSchema } from "./account-rules";
import { clearStudentSession, readStudentSession } from "./student-auth.server";
import {
  changeStudentPassword,
  joinStudent,
  loadStudentHome,
  loginStudent,
  markStudentMessagesSeen,
} from "./student.server";

export const joinClass = createServerFn({ method: "POST" })
  .inputValidator((d) => joinSchema.parse(d))
  .handler(async ({ data }) => joinStudent(data));

export const signInStudent = createServerFn({ method: "POST" })
  .inputValidator((d) => signInSchema.parse(d))
  .handler(async ({ data }) => loginStudent(data));

export const signOutStudent = createServerFn({ method: "POST" }).handler(async () => {
  await clearStudentSession();
  return { ok: true };
});

export const hasStudentSession = createServerFn({ method: "GET" }).handler(
  async () => (await readStudentSession()) !== null,
);

export const openStudentHome = createServerFn({ method: "POST" }).handler(async () =>
  loadStudentHome(),
);

export const markMessagesSeen = createServerFn({ method: "POST" }).handler(async () => {
  await markStudentMessagesSeen();
  return { ok: true };
});

export const chooseNewPassword = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ password: newPasswordSchema }).parse(d))
  .handler(async ({ data }) => changeStudentPassword(data.password));
