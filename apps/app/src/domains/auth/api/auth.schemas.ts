import { z } from 'zod';

const passwordSchema = z.string().min(8, 'Password must be at least 8 characters.');

export const currentUserSchema = z.object({
  id: z.string(),
  email: z.email(),
  displayName: z.string().optional(),
  avatar: z.string().optional(),
  status: z.string(),
  sessionId: z.string(),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
});

export const currentUserApiSchema = z.object({
  id: z.coerce.string(),
  email: z.email(),
  display_name: z.string().nullable().optional(),
  avatar: z.string().nullable().optional(),
  status: z.coerce.string(),
  session_id: z.coerce.string(),
  roles: z.array(z.coerce.string()).catch([]),
  permissions: z.array(z.coerce.string()).catch([]),
}).transform((user) => ({
  id: user.id,
  email: user.email,
  displayName: user.display_name ?? undefined,
  avatar: user.avatar ?? undefined,
  status: user.status,
  sessionId: user.session_id,
  roles: user.roles,
  permissions: user.permissions,
}));

export const loginInputSchema = z.object({
  email: z.email(),
  password: passwordSchema,
});

export const registerInputSchema = z.object({
  email: z.email(),
  password: passwordSchema,
  displayName: z.string().trim().min(1, 'Name is required.').max(120),
});

export const forgotPasswordInputSchema = z.object({
  email: z.email(),
  redirectTo: z.string().optional(),
});

export const verifyResetPasswordTokenInputSchema = z.object({
  token: z.string().min(1),
});

export const resetPasswordInputSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
});

export const emailAuthIntentSchema = z.enum(['login', 'signup']);

export const emailAuthStartInputSchema = z.object({
  email: z.email(),
  intent: emailAuthIntentSchema.optional(),
  displayName: z.string().trim().max(120).optional(),
});

export const emailAuthVerifyInputSchema = z.object({
  challengeId: z.string().min(1),
  code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits.'),
  intent: emailAuthIntentSchema.optional(),
  displayName: z.string().trim().max(120).optional(),
});

export const emailAuthStartResponseSchema = z.discriminatedUnion('method', [
  z.object({
    method: z.literal('password'),
  }),
  z.object({
    method: z.literal('email_code'),
    challengeId: z.string(),
    expiresInSeconds: z.number().int().positive(),
  }),
]);

type EmailAuthStartResponseParsed = z.infer<typeof emailAuthStartResponseSchema>;

export const emailAuthStartResponseApiSchema = z.discriminatedUnion('method', [
  z.object({
    method: z.literal('password'),
  }),
  z.object({
    method: z.literal('email_code'),
    challenge_id: z.coerce.string(),
    expires_in_seconds: z.coerce.number().int().positive(),
  }),
]).transform((response): EmailAuthStartResponseParsed => {
  if (response.method === 'password') {
    return { method: 'password' };
  }

  return {
    method: 'email_code',
    challengeId: response.challenge_id,
    expiresInSeconds: response.expires_in_seconds,
  };
});

export const loginResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: currentUserSchema,
});

export const loginResponseApiSchema = z.object({
  access_token: z.coerce.string(),
  refresh_token: z.coerce.string(),
  user: currentUserApiSchema,
}).transform((response) => ({
  accessToken: response.access_token,
  refreshToken: response.refresh_token,
  user: response.user,
}));

export const passkeySchema = z.object({
  id: z.coerce.string(),
  deviceLabel: z.string().optional(),
  createdAt: z.string(),
  lastUsedAt: z.string().optional(),
});

export const passkeyApiSchema = z.object({
  id: z.coerce.string(),
  device_label: z.string().nullable().optional(),
  created_at: z.string(),
  last_used_at: z.string().nullable().optional(),
}).transform((passkey) => ({
  id: passkey.id,
  deviceLabel: passkey.device_label ?? undefined,
  createdAt: passkey.created_at,
  lastUsedAt: passkey.last_used_at ?? undefined,
}));

export const passkeyListApiSchema = z.object({
  passkeys: z.array(passkeyApiSchema),
});

export const passkeyLoginOptionsApiSchema = z.object({
  challenge_id: z.coerce.string(),
  options: z.record(z.string(), z.unknown()),
}).transform((response) => ({
  challengeId: response.challenge_id,
  options: response.options,
}));

export const passkeyRegisterOptionsApiSchema = z.object({
  challenge_id: z.coerce.string(),
  options: z.record(z.string(), z.unknown()),
}).transform((response) => ({
  challengeId: response.challenge_id,
  options: response.options,
}));

export const passkeyLoginVerifyInputSchema = z.object({
  challengeId: z.string().min(1),
  credential: z.record(z.string(), z.unknown()),
});

export const passkeyRegisterVerifyInputSchema = z.object({
  challengeId: z.string().min(1),
  credential: z.record(z.string(), z.unknown()),
  deviceLabel: z.string().trim().max(100).optional(),
});

export const passkeyDeleteInputSchema = z.object({
  id: z.string().min(1),
});

export const passkeyRenameInputSchema = z.object({
  id: z.string().min(1),
  deviceLabel: z.string().trim().min(1).max(100),
});
