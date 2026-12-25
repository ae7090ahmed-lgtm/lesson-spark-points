import { z } from "zod";

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 40;

/** A password a student chooses (joining, or replacing a temporary one). */
export const newPasswordSchema = z.string().min(PASSWORD_MIN).max(PASSWORD_MAX);

const code = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .pipe(z.string().length(6));
const nickname = z.string().trim().min(2).max(20);

export const joinSchema = z.object({ code, nickname, password: newPasswordSchema });
/** Sign-in accepts whatever was stored, so older shorter secrets still work. */
export const signInSchema = z.object({ code, nickname, password: z.string().min(1).max(72) });

export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `كلمة السر ${PASSWORD_MIN} خانات على الأقل.`;
  if (password.length > PASSWORD_MAX) return "كلمة السر طويلة أوي.";
  return null;
}

/** Friendly message for the form, or null when the fields are fine. */
export function credentialsProblem(
  classCode: string,
  name: string,
  password: string,
  isNew: boolean,
): string | null {
  if (classCode.trim().length !== 6) return "كود الفصل 6 حروف وأرقام.";
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 20) return "الاسم المستعار من 2 لـ 20 حرف.";
  if (isNew) return passwordProblem(password);
  return password.length === 0 ? "اكتب كلمة السر." : null;
}
