import { apiPost, apiRequest } from '@shared/lib/api-client';
import type { ApiRequestBody, ApiSuccess } from '@shared/api/contracts';

import {
  currentUserApiSchema,
  emailAuthStartInputSchema,
  emailAuthStartResponseApiSchema,
  emailAuthVerifyInputSchema,
  forgotPasswordInputSchema,
  loginInputSchema,
  loginResponseApiSchema,
  passkeyApiSchema,
  passkeyDeleteInputSchema,
  passkeyListApiSchema,
  passkeyLoginOptionsApiSchema,
  passkeyLoginVerifyInputSchema,
  passkeyRegisterOptionsApiSchema,
  passkeyRegisterVerifyInputSchema,
  passkeyRenameInputSchema,
  registerInputSchema,
  resetPasswordInputSchema,
  verifyResetPasswordTokenInputSchema,
} from './auth.schemas';
import type {
  CurrentUser,
  EmailAuthStartInput,
  EmailAuthStartResponse,
  EmailAuthVerifyInput,
  ForgotPasswordInput,
  LoginInput,
  LoginResponse,
  Passkey,
  PasskeyDeleteInput,
  PasskeyLoginOptions,
  PasskeyLoginVerifyInput,
  PasskeyRegisterOptions,
  PasskeyRegisterVerifyInput,
  PasskeyRenameInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyResetPasswordTokenInput,
} from './auth.types';

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const response = await apiRequest('auth/me', {
    throwHttpErrors: false,
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error('Failed to load the current user.');
  }

  const user = await response.json<unknown>();

  return currentUserApiSchema.parse(user);
}

export async function login(body: LoginInput): Promise<LoginResponse> {
  const payload = loginInputSchema.parse(body);
  const response = await apiPost<
    ApiSuccess<'/v1/auth/login', 'post'>,
    ApiRequestBody<'/v1/auth/login', 'post'>
  >('auth/login', payload);

  return loginResponseApiSchema.parse(response);
}

export async function register(body: RegisterInput): Promise<LoginResponse> {
  const payload = registerInputSchema.parse(body);
  const response = await apiPost<
    ApiSuccess<'/v1/auth/register', 'post', 201>,
    ApiRequestBody<'/v1/auth/register', 'post'>
  >('auth/register', {
    email: payload.email,
    password: payload.password,
    display_name: payload.displayName,
  });

  return loginResponseApiSchema.parse(response);
}

export async function forgotPassword(body: ForgotPasswordInput): Promise<void> {
  const payload = forgotPasswordInputSchema.parse(body);

  await apiRequest('auth/forgot-password', {
    json: {
      email: payload.email,
      redirect_to: payload.redirectTo,
    },
    method: 'post',
  });
}

export async function verifyResetPasswordToken(
  body: VerifyResetPasswordTokenInput,
): Promise<void> {
  const payload = verifyResetPasswordTokenInputSchema.parse(body);
  const searchParams = new URLSearchParams({
    token: payload.token,
    type: 'reset_password',
  });

  await apiRequest(`auth/verify-token?${searchParams.toString()}`);
}

export async function resetPassword(body: ResetPasswordInput): Promise<LoginResponse> {
  const payload = resetPasswordInputSchema.parse(body);
  const searchParams = new URLSearchParams({
    token: payload.token,
  });
  const response = await apiPost<
    ApiSuccess<'/v1/auth/reset-password', 'post'>,
    ApiRequestBody<'/v1/auth/reset-password', 'post'>
  >(`auth/reset-password?${searchParams.toString()}`, {
    password: payload.password,
  });

  return loginResponseApiSchema.parse(response);
}

export async function startEmailAuth(
  body: EmailAuthStartInput,
): Promise<EmailAuthStartResponse> {
  const payload = emailAuthStartInputSchema.parse(body);
  const response = await apiPost<
    ApiSuccess<'/v1/auth/email/start', 'post'>,
    ApiRequestBody<'/v1/auth/email/start', 'post'>
  >('auth/email/start', {
    email: payload.email,
    intent: payload.intent,
    display_name: payload.displayName,
  });

  return emailAuthStartResponseApiSchema.parse(response);
}

export async function verifyEmailAuth(
  body: EmailAuthVerifyInput,
): Promise<LoginResponse> {
  const payload = emailAuthVerifyInputSchema.parse(body);
  const response = await apiPost<
    ApiSuccess<'/v1/auth/email/verify', 'post'>,
    ApiRequestBody<'/v1/auth/email/verify', 'post'>
  >('auth/email/verify', {
    challenge_id: payload.challengeId,
    code: payload.code,
    intent: payload.intent,
    display_name: payload.displayName,
  });

  return loginResponseApiSchema.parse(response);
}

export async function logout(): Promise<void> {
  await apiRequest('auth/logout', {
    keepalive: true,
    method: 'post',
  });
}

export async function beginPasskeyLogin(): Promise<PasskeyLoginOptions> {
  const response = await apiPost<unknown, Record<string, never>>(
    'auth/passkey/login/options',
    {},
  );

  return passkeyLoginOptionsApiSchema.parse(response);
}

export async function verifyPasskeyLogin(
  body: PasskeyLoginVerifyInput,
): Promise<LoginResponse> {
  const payload = passkeyLoginVerifyInputSchema.parse(body);
  const response = await apiPost<unknown, unknown>('auth/passkey/login/verify', {
    challenge_id: payload.challengeId,
    credential: payload.credential,
  });

  return loginResponseApiSchema.parse(response);
}

export async function beginPasskeyRegistration(): Promise<PasskeyRegisterOptions> {
  const response = await apiPost<unknown, Record<string, never>>(
    'auth/passkeys/register/options',
    {},
  );

  return passkeyRegisterOptionsApiSchema.parse(response);
}

export async function verifyPasskeyRegistration(
  body: PasskeyRegisterVerifyInput,
): Promise<Passkey> {
  const payload = passkeyRegisterVerifyInputSchema.parse(body);
  const response = await apiPost<unknown, unknown>('auth/passkeys/register/verify', {
    challenge_id: payload.challengeId,
    credential: payload.credential,
    ...(payload.deviceLabel ? { device_label: payload.deviceLabel } : {}),
  });

  return passkeyApiSchema.parse(response);
}

export async function listPasskeys(): Promise<Passkey[]> {
  const response = await apiRequest('auth/passkeys').json<unknown>();
  const parsed = passkeyListApiSchema.parse(response);

  return parsed.passkeys;
}

export async function deletePasskey(body: PasskeyDeleteInput): Promise<void> {
  const payload = passkeyDeleteInputSchema.parse(body);

  await apiRequest(`auth/passkeys/${encodeURIComponent(payload.id)}`, {
    method: 'delete',
  });
}

export async function renamePasskey(body: PasskeyRenameInput): Promise<Passkey> {
  const payload = passkeyRenameInputSchema.parse(body);
  const response = await apiRequest(
    `auth/passkeys/${encodeURIComponent(payload.id)}`,
    {
      json: {
        device_label: payload.deviceLabel,
      },
      method: 'patch',
    },
  ).json<unknown>();

  return passkeyApiSchema.parse(response);
}
