'use client';

import { KeyRound } from 'lucide-react';

import {
  AlertDialog,
  AlertDialogContent,
} from '@shared/components/ui/alert-dialog';
import { Button } from '@shared/components/ui/button';

import { ConfirmDialogMessage } from '../../../_components/confirm-dialog-message';

type RemovePasskeyConfirmDialogProps = {
  isPending: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  passkeyLabel?: string;
};

export function RemovePasskeyConfirmDialog({
  isPending,
  onConfirm,
  onOpenChange,
  open,
  passkeyLabel,
}: RemovePasskeyConfirmDialogProps) {
  const description = passkeyLabel
    ? `"${passkeyLabel}" will be removed. You won't be able to sign in with this passkey anymore. You can still sign in with your password or email code.`
    : 'You won\'t be able to sign in with this passkey anymore. You can still sign in with your password or email code.';

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogContent className="max-w-[calc(100vw-2rem)] gap-6 rounded-[24px] px-8 py-8 shadow-[0_30px_80px_rgba(0,0,0,0.18)] sm:!max-w-[24rem]">
        <ConfirmDialogMessage
          description={description}
          icon={<KeyRound className="size-9" strokeWidth={1.8} />}
          title="Remove passkey?"
        />

        <div className="grid gap-3">
          <Button
            disabled={isPending}
            onClick={onConfirm}
            size="lg"
            variant="destructive-solid"
          >
            {isPending ? 'Removing...' : 'Remove passkey'}
          </Button>
          <Button
            disabled={isPending}
            onClick={() => onOpenChange(false)}
            size="lg"
            variant="secondary"
          >
            Cancel
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
