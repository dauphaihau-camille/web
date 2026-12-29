import { KeyRoundIcon } from 'lucide-react';

import { LoadingIcon } from '@shared/components/loading-icon';
import { Button } from '@shared/components/ui/button';
import { Separator } from '@shared/components/ui/separator';
import {
  Field,
  FieldError,
} from '@/shared/ui/field';

import { GitHubIcon, GoogleIcon } from './social-icons';
import type { UseLoginFormResult } from '../../_hooks/use-login-form';

type AuthProviderButtonsProps = {
  auth: UseLoginFormResult;
};

export function AuthProviderButtons({ auth }: AuthProviderButtonsProps) {
  return (
    <>
      <div className="flex items-center gap-3 py-1 text-xs tracking-[0.18em] text-muted-foreground">
        <Separator aria-hidden="true" className="flex-1" />
        <span className="shrink-0">or continue with</span>
        <Separator aria-hidden="true" className="flex-1" />
      </div>
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full gap-2 font-medium"
        onClick={() => auth.handleOAuthSignIn('google')}
      >
        <GoogleIcon className="size-4 shrink-0" />
        Google
      </Button>
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full gap-2 font-medium"
        onClick={() => auth.handleOAuthSignIn('github')}
      >
        <GitHubIcon className="size-4 shrink-0 text-foreground" />
        GitHub
      </Button>
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full gap-2 font-medium"
        aria-label="Sign in with a passkey"
        title="Use Face ID, Touch ID, Windows Hello, or a security key"
        disabled={auth.passkeyLoginMutation.isPending}
        onClick={auth.handlePasskeyLogin}
      >
        {auth.passkeyLoginMutation.isPending
          ? <LoadingIcon className="size-4" />
          : <KeyRoundIcon className="size-4 shrink-0" />}
        Passkey
      </Button>
      {auth.passkeyError
        ? (
          <Field data-invalid>
            <FieldError>{auth.passkeyError}</FieldError>
          </Field>
        )
        : null}
    </>
  );
}
