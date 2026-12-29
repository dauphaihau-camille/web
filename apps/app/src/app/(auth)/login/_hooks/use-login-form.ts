'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';
import { HTTPError } from 'ky';
import { useEffect, useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';

import { getApiError } from '@shared/lib/api-error';

import {
  authRoutes,
  beginPasskeyLogin,
  getPasskeyAuthenticationCredential,
  isPasskeyCancellation,
  isPasskeySupported,
  login,
  startEmailAuth,
  verifyEmailAuth,
  verifyPasskeyLogin,
} from '@/domains/auth';
import type {
  EmailAuthStartInput,
  EmailAuthStartResponse,
  EmailAuthVerifyInput,
  LoginInput,
  LoginResponse,
} from '@/domains/auth';

import { usePostAuthRedirect } from '../../_hooks/use-post-auth-redirect';
import {
  emailLoginFormSchema,
  type EmailLoginFormValues,
  passwordLoginFormSchema,
  type PasswordLoginFormValues,
  verifyEmailCodeFormSchema,
  type VerifyEmailCodeFormValues,
} from '../_forms/login.scheme';

const RESEND_COOLDOWN_SECONDS = 30;
const OAUTH_POPUP_MESSAGE_TYPE = 'camille:oauth-complete';
const OAUTH_POPUP_WINDOW_NAME = 'camille-oauth';
const OAUTH_POPUP_WIDTH = 520;
const OAUTH_POPUP_HEIGHT = 720;

export type LoginStep = 'email' | 'password' | 'code';

interface EmailChallenge {
  challengeId: string;
  email: string;
}

export interface UseLoginFormResult {
  codeForm: UseFormReturn<VerifyEmailCodeFormValues>;
  emailChallenge: EmailChallenge | null;
  emailForm: UseFormReturn<EmailLoginFormValues>;
  handleEditEmail(): void;
  handleOAuthSignIn(provider: 'google' | 'github'): void;
  handlePasswordLogin(values: PasswordLoginFormValues): void;
  handlePasskeyLogin(): void;
  handleRequestCode(values: EmailLoginFormValues): void;
  handleResendCode(): void;
  handleVerifyCode(values: VerifyEmailCodeFormValues): void;
  isOAuthRedirecting: boolean;
  isVerifyRedirecting: boolean;
  passkeyError: string | null;
  passkeyLoginMutation: UseMutationResult<LoginResponse, Error, void>;
  passwordLoginForm: UseFormReturn<PasswordLoginFormValues>;
  passwordLoginMutation: UseMutationResult<LoginResponse, Error, LoginInput>;
  redirectTarget: string;
  resendCooldownSeconds: number;
  startEmailAuthMutation: UseMutationResult<EmailAuthStartResponse, Error, EmailAuthStartInput>;
  step: LoginStep;
  verifyEmailAuthMutation: UseMutationResult<LoginResponse, Error, EmailAuthVerifyInput>;
}

export function useLoginForm(): UseLoginFormResult {
  const [step, setStep] = useState<LoginStep>('email');
  const [emailChallenge, setEmailChallenge] = useState<EmailChallenge | null>(null);
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);
  const [isVerifyRedirecting, setIsVerifyRedirecting] = useState(false);
  const [isOAuthRedirecting, setIsOAuthRedirecting] = useState(false);
  const [passkeyError, setPasskeyError] = useState<string | null>(null);
  const { redirectAfterAuth, redirectTarget } = usePostAuthRedirect({
    fallbackAuthPath: 'login',
  });

  const emailForm = useForm<EmailLoginFormValues>({
    resolver: zodResolver(emailLoginFormSchema),
    defaultValues: {
      email: '',
    },
  });

  const codeForm = useForm<VerifyEmailCodeFormValues>({
    resolver: zodResolver(verifyEmailCodeFormSchema),
    defaultValues: {
      challengeId: '',
      code: '',
    },
  });

  const passwordLoginForm = useForm<PasswordLoginFormValues>({
    resolver: zodResolver(passwordLoginFormSchema),
    defaultValues: {
      password: '',
    },
  });

  async function handleAuthSuccess() {
    setIsVerifyRedirecting(true);
    await redirectAfterAuth();
  }

  const startEmailAuthMutation = useMutation({
    mutationFn: startEmailAuth,
    onSuccess: (result, variables) => {
      emailForm.clearErrors('root');
      codeForm.clearErrors('root');
      passwordLoginForm.clearErrors('root');

      if (result.method === 'password') {
        setEmailChallenge(null);
        setResendCooldownSeconds(0);
        codeForm.reset({
          challengeId: '',
          code: '',
        });
        passwordLoginForm.reset({
          password: '',
        });
        setStep('password');
        return;
      }

      setEmailChallenge({
        challengeId: result.challengeId,
        email: variables.email,
      });
      codeForm.reset({
        challengeId: result.challengeId,
        code: '',
      });
      passwordLoginForm.reset({
        password: '',
      });
      setResendCooldownSeconds(RESEND_COOLDOWN_SECONDS);
      setStep('code');
    },
    onError: (error) => {
      const message = buildEmailAuthErrorMessage(error, 'start');

      if (step === 'code') {
        codeForm.setError('root', { message });
        return;
      }

      emailForm.setError('root', { message });
    },
  });

  const verifyEmailAuthMutation = useMutation({
    mutationFn: verifyEmailAuth,
    onSuccess: handleAuthSuccess,
    onError: (error) => {
      setIsVerifyRedirecting(false);
      codeForm.setError('root', {
        message: buildEmailAuthErrorMessage(error, 'verify'),
      });
    },
  });

  const passwordLoginMutation = useMutation({
    mutationFn: login,
    onSuccess: handleAuthSuccess,
    onError: (error) => {
      setIsVerifyRedirecting(false);
      passwordLoginForm.setError('root', {
        message: buildPasswordLoginErrorMessage(error),
      });
    },
  });

  const passkeyLoginMutation = useMutation({
    mutationFn: async () => {
      const { challengeId, options } = await beginPasskeyLogin();
      const credential = await getPasskeyAuthenticationCredential(options);

      return verifyPasskeyLogin({
        challengeId,
        credential,
      });
    },
    onSuccess: handleAuthSuccess,
    onError: (error) => {
      setIsVerifyRedirecting(false);

      if (isPasskeyCancellation(error)) {
        return;
      }

      setPasskeyError(buildPasskeyLoginErrorMessage(error));
    },
  });

  function handleRequestCode(values: EmailLoginFormValues) {
    emailForm.clearErrors('root');
    codeForm.clearErrors('root');
    passwordLoginForm.clearErrors('root');
    startEmailAuthMutation.mutate({
      email: values.email,
      intent: 'login',
    });
  }

  function handleVerifyCode(values: VerifyEmailCodeFormValues) {
    codeForm.clearErrors('root');
    verifyEmailAuthMutation.mutate({
      challengeId: values.challengeId,
      code: values.code,
      intent: 'login',
    });
  }

  function handlePasswordLogin(values: PasswordLoginFormValues) {
    passwordLoginForm.clearErrors('root');
    passwordLoginMutation.mutate({
      email: emailForm.getValues('email'),
      password: values.password,
    });
  }

  function handlePasskeyLogin() {
    setPasskeyError(null);

    if (!isPasskeySupported()) {
      setPasskeyError('Passkeys are not supported in this browser.');
      return;
    }

    passkeyLoginMutation.mutate();
  }

  function handleEditEmail() {
    setStep('email');
    setEmailChallenge(null);
    setResendCooldownSeconds(0);
    emailForm.clearErrors();
    codeForm.clearErrors();
    codeForm.reset({
      challengeId: '',
      code: '',
    });
    passwordLoginForm.clearErrors();
    passwordLoginForm.reset({
      password: '',
    });
  }

  function handleResendCode() {
    if (step !== 'code' || !emailChallenge) {
      return;
    }

    codeForm.clearErrors('root');
    startEmailAuthMutation.mutate({
      email: emailChallenge.email,
      intent: 'login',
    });
  }

  function handleOAuthSignIn(provider: 'google' | 'github') {
    const popupRedirectTarget = authRoutes.oauthPopup(redirectTarget);
    const oauthUrl = authRoutes.oauthStart(provider, popupRedirectTarget);
    const left = window.screenX + Math.max(0, Math.round((window.outerWidth - OAUTH_POPUP_WIDTH) / 2));
    const top = window.screenY + Math.max(0, Math.round((window.outerHeight - OAUTH_POPUP_HEIGHT) / 2));
    const popupFeatures = [
      'popup=yes',
      `width=${OAUTH_POPUP_WIDTH}`,
      `height=${OAUTH_POPUP_HEIGHT}`,
      `left=${left}`,
      `top=${top}`,
      'resizable=yes',
      'scrollbars=yes',
    ].join(',');
    const popup = window.open(oauthUrl, OAUTH_POPUP_WINDOW_NAME, popupFeatures);

    if (!popup) {
      window.location.assign(oauthUrl);
      return;
    }

    popup.focus();
  }

  useEffect(() => {
    if (resendCooldownSeconds <= 0) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setResendCooldownSeconds((currentSeconds) => Math.max(0, currentSeconds - 1));
    }, 1000);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [resendCooldownSeconds]);

  useEffect(() => {
    async function handleOAuthMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) {
        return;
      }

      if (event.data?.type !== OAUTH_POPUP_MESSAGE_TYPE) {
        return;
      }

      setIsOAuthRedirecting(true);
      await redirectAfterAuth();
    }

    window.addEventListener('message', handleOAuthMessage);

    return () => {
      window.removeEventListener('message', handleOAuthMessage);
    };
  }, [redirectAfterAuth]);

  return {
    codeForm,
    emailChallenge,
    emailForm,
    handleEditEmail,
    handleOAuthSignIn,
    handlePasswordLogin,
    handlePasskeyLogin,
    handleRequestCode,
    handleResendCode,
    handleVerifyCode,
    isVerifyRedirecting,
    isOAuthRedirecting,
    passkeyError,
    passkeyLoginMutation,
    passwordLoginForm,
    passwordLoginMutation,
    redirectTarget,
    resendCooldownSeconds,
    startEmailAuthMutation,
    step,
    verifyEmailAuthMutation,
  };
}

function buildEmailAuthErrorMessage(error: unknown, step: 'start' | 'verify') {
  const apiError = getApiError(error);

  if (apiError?.code === 'RATE_LIMIT_EXCEEDED') {
    return step === 'start'
      ? 'Too many attempts. Please wait a moment before requesting another code.'
      : 'Too many attempts. Please wait a moment and try again.';
  }

  if (apiError?.code === 'EMAIL_AUTH_ACCOUNT_NOT_FOUND') {
    return 'No account found for this email. Sign up instead.';
  }

  if (
    step === 'verify'
    && (apiError?.code === 'INVALID_EMAIL_LOGIN_CODE'
      || apiError?.code === 'EMAIL_LOGIN_CODE_EXPIRED')
  ) {
    return 'That code is invalid or expired. Request a new code and try again.';
  }

  if (error instanceof HTTPError) {
    if (error.response.status === 429) {
      return step === 'start'
        ? 'Too many attempts. Please wait a moment before requesting another code.'
        : 'Too many attempts. Please wait a moment and try again.';
    }

    if (error.response.status === 404) {
      return 'No account found for this email. Sign up instead.';
    }

    if (step === 'verify' && (error.response.status === 400 || error.response.status === 401)) {
      return 'That code is invalid or expired. Request a new code and try again.';
    }
  }

  return step === 'start' ? 'Failed to send code.' : 'Code verification failed.';
}

function buildPasswordLoginErrorMessage(error: unknown) {
  const apiError = getApiError(error);

  if (apiError?.code === 'RATE_LIMIT_EXCEEDED') {
    return 'Too many login attempts. Please wait a moment and try again.';
  }

  if (
    apiError?.code === 'INVALID_CREDENTIALS'
    || apiError?.code === 'EMAIL_AUTH_ACCOUNT_NOT_FOUND'
  ) {
    return 'Invalid email or password.';
  }

  if (error instanceof HTTPError) {
    if (error.response.status === 429) {
      return 'Too many login attempts. Please wait a moment and try again.';
    }

    if (error.response.status === 401 || error.response.status === 404) {
      return 'Invalid email or password.';
    }
  }

  return 'Login failed.';
}

function buildPasskeyLoginErrorMessage(error: unknown) {
  const apiError = getApiError(error);

  if (apiError?.code === 'RATE_LIMIT_EXCEEDED') {
    return 'Too many login attempts. Please wait a moment and try again.';
  }

  if (apiError?.code === 'INVALID_WEBAUTHN_CHALLENGE') {
    return 'Passkey sign-in expired. Select Passkey to try again.';
  }

  if (
    apiError?.code === 'PASSKEY_VERIFICATION_FAILED'
    || apiError?.code === 'PASSKEY_NOT_FOUND'
  ) {
    return 'We couldn\'t verify that passkey. Try again, or use another sign-in method.';
  }

  if (
    apiError?.code === 'ACCOUNT_INACTIVE'
    || apiError?.code === 'USER_INACTIVE'
    || apiError?.code === 'INACTIVE_USER'
  ) {
    return 'This account is inactive.';
  }

  if (error instanceof HTTPError) {
    if (error.response.status === 429) {
      return 'Too many login attempts. Please wait a moment and try again.';
    }

    if (error.response.status === 403) {
      return 'This account is inactive.';
    }
  }

  return 'Passkey sign-in failed. Please try again.';
}
