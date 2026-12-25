import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** A teacher gets a temporary password for a student of one of their own classes. */
export const resetStudentPin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ password: string | null }> => {
    // Row-level security returns the student only when the caller owns the class.
    const { data: student } = await context.supabase
      .from("students")
      .select("id")
      .eq("id", data.studentId)
      .maybeSingle();
    if (!student) return { password: null };
    const { resetStudentPassword } = await import("./student.server");
    return { password: await resetStudentPassword(student.id) };
  });
