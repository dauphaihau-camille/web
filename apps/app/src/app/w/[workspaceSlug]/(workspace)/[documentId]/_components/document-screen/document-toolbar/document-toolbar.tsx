'use client';

import { LinkIcon, StarIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@shared/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@shared/components/ui/tooltip';
import type { Document } from '@/domains/document';
import { cn } from '@shared/lib/utils';

import { DocOperations } from './doc-operations/doc-operations';
import { RelativeTimeText } from './doc-operations/relative-time-text';
import { ShareButton } from './share-button/share-button';
import type {
  DocumentArchiveState,
  DocumentPendingState,
  DocumentToolbarPermissions,
  PublishState,
} from './types';

type DocumentToolbarProps = {
  archiveCurrentDocument: () => void;
  archiveState: DocumentArchiveState;
  collaborators?: ReactNode;
  copyLink: () => void | Promise<void>;
  copyPublishedLink: () => Promise<void>;
  document: Document;
  duplicateDocument: () => void;
  duplicateState: DocumentPendingState;
  favoriteState: DocumentPendingState;
  favoriteStatus?: {
    is_favorite: boolean;
  };
  publishCurrentDocument: () => void;
  publishState: PublishState;
  permissions: DocumentToolbarPermissions;
  restoreCurrentDocument: () => void;
  toggleFavorite: () => void;
  unpublishCurrentDocument: () => void;
  updatedAt: Document['updated_at'];
  visibility?: 'visible' | 'hidden';
  workspaceSlug: string;
  onShareOpenChange?: (open: boolean) => void;
};

export function DocumentToolbar({
  archiveCurrentDocument,
  archiveState,
  collaborators,
  copyLink,
  copyPublishedLink,
  document,
  duplicateDocument,
  duplicateState,
  favoriteState,
  favoriteStatus,
  publishCurrentDocument,
  publishState,
  permissions,
  restoreCurrentDocument,
  toggleFavorite,
  unpublishCurrentDocument,
  updatedAt,
  visibility = 'visible',
  workspaceSlug,
  onShareOpenChange,
}: DocumentToolbarProps) {
  return (
    <div
      className={cn(
        'shrink-0 flex items-center transition-opacity duration-200',
        visibility === 'visible' ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      <div className="hidden items-center gap-1 text-sm font-medium text-muted-foreground md:flex mr-3">
        <RelativeTimeText
          fallback="recently"
          prefix="Edited"
          value={updatedAt}
        />
        {collaborators}
      </div>
      <ShareButton
        document={document}
        permissions={permissions}
        publishState={publishState}
        workspaceSlug={workspaceSlug}
        onCopyLink={copyLink}
        onCopyPublishedLink={copyPublishedLink}
        onOpenChange={onShareOpenChange}
        onPublish={publishCurrentDocument}
        onRestore={restoreCurrentDocument}
        onUnpublish={unpublishCurrentDocument}
        triggerClassName="mr-1"
      />
      <ToolbarActionButton
        ariaLabel="Copy link"
        icon={<LinkIcon className="size-4" />}
        onClick={copyLink}
        tooltip="Copy link"
      />
      <ToolbarActionButton
        ariaLabel="Favorite document"
        icon={
          <StarIcon
            className={cn(
              'size-4',
              favoriteStatus?.is_favorite ? 'fill-current text-amber-300' : '',
            )}
          />
        }
        disabled={favoriteState === 'pending'}
        onClick={toggleFavorite}
        tooltip={
          favoriteStatus?.is_favorite
            ? 'Remove from favorites'
            : 'Add to favorites'
        }
      />
      <DocOperations
        archiveState={archiveState}
        canEdit={permissions.canEdit}
        duplicateState={duplicateState}
        updatedAt={updatedAt}
        onArchive={archiveCurrentDocument}
        onCopyLink={copyLink}
        onDuplicate={duplicateDocument}
      />
    </div>
  );
}

function ToolbarActionButton({
  ariaLabel,
  disabled = false,
  icon,
  onClick,
  tooltip,
}: {
  ariaLabel: string;
  disabled?: boolean;
  icon: ReactNode;
  onClick?: () => void | Promise<void>;
  tooltip?: ReactNode;
}) {
  const button = (
    <Button
      variant="ghost"
      size="icon"
      aria-label={ariaLabel}
      className={cn(
        disabled && 'pointer-events-none opacity-50',
      )}
      onClick={() => {
        void onClick?.();
      }}
    >
      {icon}
    </Button>
  );

  if (!tooltip) {
    return button;
  }

  return (
    <Tooltip>
      <TooltipTrigger delay={0} render={button} />
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}
