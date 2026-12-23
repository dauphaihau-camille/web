export type DocumentToolbarPermissions = {
  canEdit: boolean;
  canManageAccess: boolean;
};

export type DocumentArchiveState = 'archived' | 'idle' | 'pending';

export type DocumentPendingState = 'idle' | 'pending';

export type PublishState =
  | { status: 'archived'; isRestoring: boolean }
  | { status: 'draft'; isPublishing: boolean }
  | { status: 'live'; isUnpublishing: boolean; publicUrl: string };
