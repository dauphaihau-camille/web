import { Controller } from 'react-hook-form';

import { LoadingIcon } from '@shared/components/loading-icon';
import { Button } from '@shared/components/ui/button';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/shared/ui/field';
import { Input } from '@shared/components/ui/input';
import { authInputClassName } from '../../../_components/auth-form-styles';

import type { UseLoginFormResult } from '../../_hooks/use-login-form';

export function LoginEmailForm({ auth }: { auth: UseLoginFormResult }) {
  const isEmailStep = auth.step === 'email';
  const isRequestingCode =
    auth.startEmailAuthMutation.isPending || auth.emailForm.formState.isSubmitting;
  const isEmailFieldLocked = isEmailStep && isRequestingCode;

  const emailField = (
    <Controller
      name="email"
      control={auth.emailForm.control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor="login-email">Email</FieldLabel>
          <Input
            {...field}
            onChange={(event) => {
              field.onChange(event);

              if (!isEmailStep) {
                auth.handleEditEmail();
              }
            }}
            id="login-email"
            type="email"
            disabled={isEmailFieldLocked}
            readOnly={isEmailFieldLocked}
            autoComplete="email"
            aria-invalid={fieldState.invalid}
            className={`h-11 px-3 ${authInputClassName}`}
            placeholder="Enter your email address..."
          />
          {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
        </Field>
      )}
    />
  );

  if (!isEmailStep) {
    return (
      <FieldGroup className="gap-4">
        {emailField}
      </FieldGroup>
    );
  }

  return (
    <form key="email-login" onSubmit={auth.emailForm.handleSubmit(auth.handleRequestCode)} noValidate>
      <FieldGroup className="gap-4">
        {emailField}
        {auth.emailForm.formState.errors.root?.message
          ? (
            <Field data-invalid>
              <FieldError>{auth.emailForm.formState.errors.root.message}</FieldError>
            </Field>
          )
          : null}

        <Button type="submit" disabled={isRequestingCode} className="h-11 w-full">
          {auth.startEmailAuthMutation.isPending ? <LoadingIcon className="size-4" /> : 'Continue'}
        </Button>
      </FieldGroup>
    </form>
  );
}
