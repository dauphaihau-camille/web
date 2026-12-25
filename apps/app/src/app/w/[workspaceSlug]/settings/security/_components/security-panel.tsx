'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { HTTPError } from 'ky';
import { EllipsisIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import { getApiError } from '@shared/lib/api-error';
import { Button, buttonVariants } from '@shared/components/ui/button';
import { Input } from '@shared/components/ui/input';
import { Skeleton } from '@shared/components/ui/skeleton';
import {
  authKeys,
  beginPasskeyRegistration,
  deletePasskey,
  getPasskeyRegistrationCredential,
  isPasskeyCancellation,
  isPasskeyInvalidState,
  isPasskeySupported,
  renamePasskey,
  usePasskeysQuery,
  verifyPasskeyRegistration,
} from '@/domains/auth';
import type { Passkey, PasskeyRenameInput } from '@/domains/auth';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { SettingsRow, SettingsSection } from '../../_components/settings-section';
import { RemovePasskeyConfirmDialog } from './remove-passkey-confirm-dialog';

export function SecurityPanel() {
  const queryClient = useQueryClient();
  const passkeysQuery = usePasskeysQuery();
  const [actionError, setActionError] = useState<string | null>(null);
  const [passkeyToRemove, setPasskeyToRemove] = useState<Passkey | null>(null);
  const [editingPasskeyId, setEditingPasskeyId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);

  const passkeys = passkeysQuery.data ?? [];
  const hasPasskeys = passkeys.length > 0;

  const addPasskeyMutation = useMutation({
    mutationFn: async (label?: string) => {
      const { challengeId, options } = await beginPasskeyRegistration();
      const credential = await getPasskeyRegistrationCredential(options);

      return verifyPasskeyRegistration({
        challengeId,
        credential,
        deviceLabel: label,
      });
    },
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({
        queryKey: authKeys.passkeys(),
      });
      toast.success('Passkey added', {
        position: 'bottom-right',
      });
    },
    onError: (error) => {
      if (isPasskeyCancellation(error)) {
        return;
      }

      setActionError(buildRegisterPasskeyErrorMessage(error));
    },
  });

  const removePasskeyMutation = useMutation({
    mutationFn: (id: string) => deletePasskey({ id }),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({
        queryKey: authKeys.passkeys(),
      });
      toast.success('Passkey removed', {
        position: 'bottom-right',
      });
    },
    onError: (error) => {
      setActionError(buildRemovePasskeyErrorMessage(error));
    },
  });

  const renamePasskeyMutation = useMutation({
    mutationFn: (body: PasskeyRenameInput) => renamePasskey(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: authKeys.passkeys(),
      });
      toast.success('Passkey renamed', {
        position: 'bottom-right',
      });
    },
  });

  function handleAddPasskey() {
    setActionError(null);

    if (!isPasskeySupported()) {
      setActionError('Passkeys are not supported in this browser.');
      return;
    }

    addPasskeyMutation.mutate(getNextPasskeyLabel(passkeys));
  }

  function handleRemovePasskey(passkey: Passkey) {
    setActionError(null);
    setPasskeyToRemove(passkey);
  }

  function handleStartRename(passkey: Passkey) {
    setActionError(null);
    setEditingPasskeyId(passkey.id);
    setRenameValue(passkey.deviceLabel ?? 'Passkey');
    setRenameError(null);
  }

  function handleCancelRename() {
    if (renamePasskeyMutation.isPending) {
      return;
    }

    setEditingPasskeyId(null);
    setRenameValue('');
    setRenameError(null);
  }

  async function handleRenamePasskey(
    event: FormEvent<HTMLFormElement>,
    passkey: Passkey,
  ) {
    event.preventDefault();

    const nextLabel = renameValue.trim();

    if (!nextLabel || renamePasskeyMutation.isPending) {
      return;
    }

    if (nextLabel === (passkey.deviceLabel ?? 'Passkey')) {
      handleCancelRename();
      return;
    }

    setActionError(null);
    setRenameError(null);

    try {
      await renamePasskeyMutation.mutateAsync({
        id: passkey.id,
        deviceLabel: nextLabel,
      });
      setEditingPasskeyId(null);
      setRenameValue('');
      setRenameError(null);
    }
    catch (error) {
      setRenameError(buildRenamePasskeyErrorMessage(error));
    }
  }

  async function handleConfirmRemovePasskey() {
    if (!passkeyToRemove) {
      return;
    }

    setActionError(null);

    try {
      await removePasskeyMutation.mutateAsync(passkeyToRemove.id);
    }
    catch {
      // The mutation's onError surfaces the failure in the panel.
    }
    finally {
      setPasskeyToRemove(null);
    }
  }

  function handleRemoveDialogOpenChange(open: boolean) {
    if (!open && !removePasskeyMutation.isPending) {
      setPasskeyToRemove(null);
    }
  }

  return (
    <SettingsSection title="Passkeys">
      <div className="relative p-4.5">
        <div className="flex items-center justify-between gap-4">
          {passkeysQuery.isLoading
            ? <Skeleton className="h-4 w-28" />
            : (
              <span className="text-sm font-medium">
                {hasPasskeys
                  ? formatPasskeyCount(passkeys.length)
                  : 'No passkeys registered'}
              </span>
            )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={addPasskeyMutation.isPending}
            onClick={handleAddPasskey}
          >
            {addPasskeyMutation.isPending ? 'Adding...' : 'New passkey'}
          </Button>
        </div>

        {actionError
          ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {actionError}
            </p>
          )
          : null}

        {hasPasskeys
          ? <div className="absolute inset-x-5 bottom-0 border-b" />
          : null}
      </div>

      {passkeysQuery.isLoading
        ? (
          <div
            aria-label="Loading passkeys"
            className="space-y-4 border-t border-border p-4.5"
            role="status"
          >
            {[0, 1].map((item) => (
              <div className="flex items-center justify-between gap-4" key={item}>
                <div className="space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-48" />
                </div>
                <Skeleton className="h-7 w-20" />
              </div>
            ))}
          </div>
        )
        : passkeysQuery.isError
          ? (
            <SettingsRow
              title="Could not load passkeys"
              description="Try refreshing the page."
              showDivider={false}
            >
              <span />
            </SettingsRow>
          )
          : passkeys.map((passkey, index) => {
            if (editingPasskeyId === passkey.id) {
              return (
                <form
                  key={passkey.id}
                  className="border-t border-border p-4.5"
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      handleCancelRename();
                    }
                  }}
                  onSubmit={event => void handleRenamePasskey(event, passkey)}
                >
                  <div className="space-y-4">
                    <label
                      className="text-sm font-medium"
                      htmlFor={`passkey-name-${passkey.id}`}
                    >
                      Passkey name
                    </label>
                    <div className="flex flex-col gap-2 md:flex-row md:items-center">
                      <Input
                        id={`passkey-name-${passkey.id}`}
                        aria-label="Passkey name"
                        autoComplete="off"
                        autoFocus
                        disabled={renamePasskeyMutation.isPending}
                        maxLength={100}
                        onChange={(event) => {
                          setRenameValue(event.target.value);
                          setRenameError(null);
                        }}
                        value={renameValue}
                      />
                      <div className="flex shrink-0 gap-2 md:justify-end">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={renamePasskeyMutation.isPending}
                          onClick={handleCancelRename}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          disabled={
                            renamePasskeyMutation.isPending
                            || !renameValue.trim()
                          }
                        >
                          {renamePasskeyMutation.isPending
                            ? 'Saving...'
                            : 'Save'}
                        </Button>
                      </div>
                    </div>
                    {renameError
                      ? (
                        <p
                          role="alert"
                          className="text-sm text-destructive"
                        >
                          {renameError}
                        </p>
                      )
                      : null}
                  </div>
                </form>
              );
            }

            const label = passkey.deviceLabel ?? 'Passkey';
            const actionsDisabled =
              addPasskeyMutation.isPending
              || removePasskeyMutation.isPending
              || renamePasskeyMutation.isPending;

            return (
              <SettingsRow
                key={passkey.id}
                title={label}
                description={describePasskey(passkey)}
                showDivider={index < passkeys.length - 1}
              >
                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label={`Actions for ${label}`}
                    className={buttonVariants({
                      variant: 'ghost',
                      size: 'icon-sm',
                    })}
                    disabled={actionsDisabled}
                  >
                    <EllipsisIcon className="size-4" />
                    <span className="sr-only">Passkey actions</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-auto min-w-40">
                    <DropdownMenuItem
                      onClick={() => handleStartRename(passkey)}
                    >
                      <PencilIcon className="size-4" />
                      <span>Rename</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => handleRemovePasskey(passkey)}
                    >
                      <Trash2Icon className="size-4" />
                      <span>Remove</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </SettingsRow>
            );
          })}

      <RemovePasskeyConfirmDialog
        isPending={removePasskeyMutation.isPending}
        onConfirm={handleConfirmRemovePasskey}
        onOpenChange={handleRemoveDialogOpenChange}
        open={passkeyToRemove !== null}
        passkeyLabel={passkeyToRemove?.deviceLabel}
      />
    </SettingsSection>
  );
}

function formatPasskeyCount(count: number) {
  return `${count} ${count === 1 ? 'passkey' : 'passkeys'}`;
}

function getNextPasskeyLabel(passkeys: Passkey[]): string {
  const usedLabels = new Set(
    passkeys
      .map(passkey => passkey.deviceLabel?.trim().toLowerCase())
      .filter(Boolean),
  );
  let index = 1;

  while (usedLabels.has(`passkey ${index}`)) {
    index += 1;
  }

  return `Passkey ${index}`;
}

function describePasskey(passkey: Passkey) {
  const added = formatPasskeyDate(passkey.createdAt);

  if (!passkey.lastUsedAt) {
    return `Added ${added} · Never used`;
  }

  const lastUsed = formatPasskeyDate(passkey.lastUsedAt);

  if (lastUsed === added) {
    return `Added and last used ${added}`;
  }

  return `Added ${added} · Last used ${lastUsed}`;
}

function formatPasskeyDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const isCurrentYear = date.getFullYear() === new Date().getFullYear();

  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    ...(isCurrentYear ? {} : { year: 'numeric' }),
  }).format(date);
}

function buildRegisterPasskeyErrorMessage(error: unknown) {
  if (isPasskeyInvalidState(error)) {
    return 'This device already has a passkey for your account. Use a different device or security key, or remove the existing passkey first.';
  }

  const apiError = getApiError(error);

  if (apiError?.code === 'RATE_LIMIT_EXCEEDED') {
    return 'Too many attempts. Please wait a moment and try again.';
  }

  if (apiError?.code === 'INVALID_WEBAUTHN_CHALLENGE') {
    return 'Passkey setup expired. Select New passkey to try again.';
  }

  if (apiError?.code === 'PASSKEY_VERIFICATION_FAILED') {
    return 'We couldn\'t verify this passkey. Try again, or use a different device.';
  }

  if (
    apiError?.code === 'PASSKEY_ALREADY_REGISTERED'
    || apiError?.code === 'PASSKEY_CREDENTIAL_EXISTS'
  ) {
    return 'This passkey is already registered.';
  }

  if (error instanceof HTTPError) {
    if (error.response.status === 429) {
      return 'Too many attempts. Please wait a moment and try again.';
    }

    if (error.response.status === 409) {
      return 'This passkey is already registered.';
    }
  }

  return 'Passkey registration failed. Please try again.';
}

function buildRenamePasskeyErrorMessage(error: unknown) {
  const apiError = getApiError(error);

  if (apiError?.code === 'PASSKEY_NOT_FOUND') {
    return 'Passkey was not found.';
  }

  if (error instanceof HTTPError && error.response.status === 404) {
    return 'Passkey was not found.';
  }

  return 'Could not rename passkey. Please try again.';
}

function buildRemovePasskeyErrorMessage(error: unknown) {
  const apiError = getApiError(error);

  if (apiError?.code === 'PASSKEY_NOT_FOUND') {
    return 'Passkey was not found.';
  }

  if (error instanceof HTTPError && error.response.status === 404) {
    return 'Passkey was not found.';
  }

  return 'Could not remove passkey. Please try again.';
}
