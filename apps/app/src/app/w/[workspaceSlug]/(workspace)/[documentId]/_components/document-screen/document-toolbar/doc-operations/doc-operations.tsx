import { useEffect } from 'react';
import {
  CopyIcon, EllipsisIcon, LinkIcon, Trash2Icon, 
} from 'lucide-react';

import {
  COPY_LINK_EVENT,
  DUPLICATE_DOCUMENT_EVENT,
} from '@/app/w/[workspaceSlug]/_components/workspace-shortcuts-provider';
import { buttonVariants } from '@shared/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@shared/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@shared/lib/utils';

import type { DocumentArchiveState, DocumentPendingState } from '../types';
import { RelativeTimeText } from './relative-time-text';

type DocOperationsProps = {
  archiveState: DocumentArchiveState;
  canEdit: boolean;
  duplicateState: DocumentPendingState;
  updatedAt: string;
  onArchive: () => void;
  onCopyLink: () => void | Promise<void>;
  onDuplicate: () => void;
};

export function DocOperations({
  archiveState,
  canEdit,
  duplicateState,
  updatedAt,
  onArchive,
  onCopyLink,
  onDuplicate,
}: DocOperationsProps) {
  const isArchived = archiveState === 'archived';
  const isArchiving = archiveState === 'pending';
  const isDuplicating = duplicateState === 'pending';
  useEffect(() => {
    const handleDuplicateDocument = () => {
      if (!canEdit || isDuplicating) {
        return;
      }
      onDuplicate();
    };

    window.addEventListener(DUPLICATE_DOCUMENT_EVENT, handleDuplicateDocument);

    return () => {
      window.removeEventListener(
        DUPLICATE_DOCUMENT_EVENT,
        handleDuplicateDocument,
      );
    };
  }, [canEdit, isDuplicating, onDuplicate]);

  useEffect(() => {
    const handleCopyLink = () => {
      void onCopyLink();
    };

    window.addEventListener(COPY_LINK_EVENT, handleCopyLink);

    return () => {
      window.removeEventListener(COPY_LINK_EVENT, handleCopyLink);
    };
  }, [onCopyLink]);

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          delay={0}
          render={
            <DropdownMenuTrigger
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'icon' }),
                'text-muted-foreground',
              )}
            >
              <EllipsisIcon className="size-4" />
              <span className="sr-only">Open document actions</span>
            </DropdownMenuTrigger>
          }
        />
        <TooltipContent>Delete, duplicate, and more...</TooltipContent>
      </Tooltip>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-auto min-w-48"
      >
        <DropdownMenuItem
          disabled={!canEdit || isDuplicating}
          onClick={onDuplicate}
        >
          <CopyIcon className="size-4" />
          <span>{isDuplicating ? 'Duplicating...' : 'Duplicate'}</span>
          <DropdownMenuShortcut>{'\u2318D'}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void onCopyLink()}>
          <LinkIcon className="size-4" />
          <span>Copy link</span>
          <DropdownMenuShortcut>{'\u21e7\u2318L'}</DropdownMenuShortcut>
        </DropdownMenuItem>
        {!isArchived
          ? (
            <DropdownMenuItem
              variant="destructive"
              className="!text-foreground focus:bg-accent focus:!text-destructive dark:focus:bg-accent [&_svg]:!text-muted-foreground focus:[&_svg]:!text-destructive data-disabled:[&_svg]:!text-muted-foreground"
              disabled={!canEdit || isArchiving}
              onClick={onArchive}
            >
              <Trash2Icon className="size-4" />
              <span>{isArchiving ? 'Moving to Trash...' : 'Move to Trash'}</span>
            </DropdownMenuItem>
          )
          : null}
        <DropdownMenuSeparator />
        <div className="px-2 py-1.5">
          <p className="text-xs text-muted-foreground">
            <RelativeTimeText
              fallback="recently"
              prefix="Last edited"
              value={updatedAt}
            />
          </p>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
