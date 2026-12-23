import { z } from "zod";

export const PIN_MIN = 4;
export const PIN_MAX = 20;

export const pinSchema = z.string().min(PIN_MIN).max(PIN_MAX);

export const studentCredentialsSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .pipe(z.string().length(6)),
  nickname: z.string().trim().min(2).max(20),
  pin: pinSchema,
});

/** Friendly message for the form, or null when the fields are fine. */
export function credentialsProblem(code: string, nickname: string, pin: string): string | null {
  if (code.trim().length !== 6) return "كود الفصل 6 حروف وأرقام.";
  const name = nickname.trim();
  if (name.length < 2 || name.length > 20) return "الاسم المستعار من 2 لـ 20 حرف.";
  if (pin.length < PIN_MIN) return `الرمز السري ${PIN_MIN} خانات على الأقل.`;
  if (pin.length > PIN_MAX) return "الرمز السري طويل أوي.";
  return null;
}
