import type { z } from 'zod';

import type {
  currentUserSchema,
  emailAuthIntentSchema,
  emailAuthStartInputSchema,
  emailAuthStartResponseSchema,
  emailAuthVerifyInputSchema,
  forgotPasswordInputSchema,
  loginInputSchema,
  loginResponseSchema,
  passkeyDeleteInputSchema,
  passkeyLoginOptionsApiSchema,
  passkeyLoginVerifyInputSchema,
  passkeyRegisterOptionsApiSchema,
  passkeyRegisterVerifyInputSchema,
  passkeyRenameInputSchema,
  passkeySchema,
  registerInputSchema,
  resetPasswordInputSchema,
  verifyResetPasswordTokenInputSchema,
} from './auth.schemas';

export type CurrentUser = z.infer<typeof currentUserSchema>; // snake_case wire fields and nullables are transformed to camelCase
export type EmailAuthIntent = z.infer<typeof emailAuthIntentSchema>;
export type EmailAuthStartInput = z.infer<typeof emailAuthStartInputSchema>;
export type EmailAuthStartResponse = z.infer<typeof emailAuthStartResponseSchema>; // wire snake_case fields are transformed
export type EmailAuthVerifyInput = z.infer<typeof emailAuthVerifyInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>; // wire snake_case tokens/user are transformed
export type RegisterInput = z.infer<typeof registerInputSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordInputSchema>;
export type VerifyResetPasswordTokenInput = z.infer<typeof verifyResetPasswordTokenInputSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordInputSchema>;
export type Passkey = z.infer<typeof passkeySchema>;
export type PasskeyLoginOptions = z.infer<typeof passkeyLoginOptionsApiSchema>;
export type PasskeyRegisterOptions = z.infer<typeof passkeyRegisterOptionsApiSchema>;
export type PasskeyLoginVerifyInput = z.infer<typeof passkeyLoginVerifyInputSchema>;
export type PasskeyRegisterVerifyInput = z.infer<typeof passkeyRegisterVerifyInputSchema>;
export type PasskeyDeleteInput = z.infer<typeof passkeyDeleteInputSchema>;
export type PasskeyRenameInput = z.infer<typeof passkeyRenameInputSchema>;
