'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import LoadingFullPage from '@shared/components/loading-full-page';
import { Button } from '@shared/components/ui/button';
import { FieldGroup } from '@/shared/ui/field';
import { AuthFormShell } from '../../../_components/auth-form-shell';

import { AuthProviderButtons } from './auth-provider-buttons';
import { EmailCodeChallengeForm } from './email-code-challenge-form';
import { LoginEmailForm } from './login-email-form';
import { PasswordLoginForm } from './password-login-form';
import { authRoutes } from '@/domains/auth';
import { useLoginForm } from '../../_hooks/use-login-form';

const authCopy = {
  title: 'Log in',
  alternateCtaLabel: 'Sign up',
  alternateCtaText: 'New user?',
} as const;

export function AuthForm() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirectTo') ?? searchParams.get('from');
  const alternateHref = authRoutes.signup(redirectTo);

  const auth = useLoginForm();

  if (auth.isOAuthRedirecting || auth.isVerifyRedirecting) {
    return <LoadingFullPage overlay />;
  }

  return (
    <AuthFormShell title={authCopy.title}>
      <div className="grid gap-6">
        <LoginEmailForm auth={auth} />
        {auth.step === 'password'
          ? <PasswordLoginForm auth={auth} redirectTo={redirectTo} />
          : null}
        {auth.step === 'code'
          ? <EmailCodeChallengeForm auth={auth} />
          : null}

        <FieldGroup className="gap-4">
          <AuthProviderButtons auth={auth} />
        </FieldGroup>

        <p className="text-center text-sm text-muted-foreground">
          {authCopy.alternateCtaText}{' '}
          <Button
            variant="link"
            className="h-auto px-0 py-0 font-semibold"
            render={<Link href={alternateHref} />}
          >
            {authCopy.alternateCtaLabel}
          </Button>
        </p>
      </div>
    </AuthFormShell>
  );
}
