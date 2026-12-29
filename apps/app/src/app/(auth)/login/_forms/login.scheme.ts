import type { z } from 'zod';

import {
  emailAuthStartInputSchema,
  emailAuthVerifyInputSchema,
  loginInputSchema,
} from '@/domains/auth';

export const emailLoginFormSchema = emailAuthStartInputSchema.pick({
  email: true,
}).extend({
  email: emailAuthStartInputSchema.shape.email.meta({
    title: 'Email',
  }),
});

export const verifyEmailCodeFormSchema = emailAuthVerifyInputSchema.extend({
  code: emailAuthVerifyInputSchema.shape.code.meta({
    title: 'Verification code',
  }),
});

export const passwordLoginFormSchema = loginInputSchema.pick({
  password: true,
}).extend({
  password: loginInputSchema.shape.password.meta({
    title: 'Password',
  }),
});

export type EmailLoginFormValues = z.output<typeof emailLoginFormSchema>;
export type VerifyEmailCodeFormValues = z.output<typeof verifyEmailCodeFormSchema>;
export type PasswordLoginFormValues = z.output<typeof passwordLoginFormSchema>;
