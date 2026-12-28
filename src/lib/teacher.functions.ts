import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { newPinProblem, pinSchema } from "./account-rules";

/** A teacher sets a new PIN for a student of one of their own classes. */
export const resetStudentPin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentId: z.string().uuid(), pin: pinSchema.refine((p) => newPinProblem(p) === null) }).parse(d))
  .handler(async ({ data, context }) => {
    // Row-level security returns the student only when the caller owns the class.
    const { data: student } = await context.supabase
      .from("students")
      .select("id")
      .eq("id", data.studentId)
      .maybeSingle();
    if (!student) return { ok: false };
    const { setStudentPin } = await import("./student.server");
    return { ok: await setStudentPin(student.id, data.pin) };
  });
