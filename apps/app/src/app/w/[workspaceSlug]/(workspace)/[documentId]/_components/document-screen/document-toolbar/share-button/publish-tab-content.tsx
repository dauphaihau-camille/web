import { PublishArchivedState } from './publish-archived-state';
import { PublishDraftState } from './publish-draft-state';
import { PublishLiveState } from './publish-live-state';
import type { PublishTabContentProps } from './types';

export function PublishTabContent({
  copyPublishedLinkShortcut,
  permissions,
  publishState,
  onCopyPublishedLink,
  onPublish,
  onRestore,
  onUnpublish,
}: PublishTabContentProps) {
  if (publishState.status === 'archived') {
    return (
      <PublishArchivedState
        canEdit={permissions.canEdit}
        isRestoring={publishState.isRestoring}
        onRestore={onRestore}
      />
    );
  }

  if (publishState.status === 'live') {
    return (
      <PublishLiveState
        publicUrl={publishState.publicUrl}
        canEdit={permissions.canEdit}
        isUnpublishing={publishState.isUnpublishing}
        onCopyPublishedLink={onCopyPublishedLink}
        onUnpublish={onUnpublish}
        copyPublishedLinkShortcut={copyPublishedLinkShortcut}
      />
    );
  }

  return (
    <PublishDraftState
      isPublishing={publishState.isPublishing}
      canEdit={permissions.canEdit}
      onPublish={onPublish}
    />
  );
}
