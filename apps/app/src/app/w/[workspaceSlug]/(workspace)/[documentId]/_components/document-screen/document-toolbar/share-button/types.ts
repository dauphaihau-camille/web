import type { Document } from '@/domains/document';

import type { DocumentToolbarPermissions, PublishState } from '../types';

export type ShareButtonProps = {
  document: Document;
  permissions: DocumentToolbarPermissions;
  publishState: PublishState;
  triggerClassName?: string;
  workspaceSlug: string;
  onCopyLink: () => void | Promise<void>;
  onCopyPublishedLink: () => void | Promise<void>;
  onOpenChange?: (open: boolean) => void;
  onPublish: () => void;
  onRestore: () => void;
  onUnpublish: () => void;
};

export type PublishTabContentProps = {
  copyPublishedLinkShortcut: string;
  permissions: DocumentToolbarPermissions;
  publishState: PublishState;
  onCopyPublishedLink: () => void | Promise<void>;
  onPublish: () => void;
  onRestore: () => void;
  onUnpublish: () => void;
};
