import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { studentCredentialsSchema } from "./account-rules";
import { clearStudentSession, readStudentId } from "./student-auth.server";
import {
  joinStudent,
  loadStudentHome,
  loginStudent,
  markStudentMessagesSeen,
  submitLessonResult,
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

const lessonSubmitSchema = z.object({
  lessonId: z.string().min(1).max(20),
  attempts: z
    .array(
      z.object({
        first: z.number().int().min(0).max(3),
        second: z.number().int().min(0).max(3).nullable(),
      }),
    )
    .max(50),
});

export const submitLesson = createServerFn({ method: "POST" })
  .inputValidator((d) => lessonSubmitSchema.parse(d))
  .handler(async ({ data }) => submitLessonResult(data.lessonId, data.attempts));
