import { requireCurrentUserServer } from '@/domains/auth/api/auth.server.requests';
import { workspaceRoutes } from '@/domains/workspace';

import { SettingsPage } from '../_components/settings-page';
import { SecurityPanel } from './_components/security-panel';

export default async function WorkspaceSecuritySettingsPage({
  params,
}: {
  params: Promise<unknown>;
}) {
  const { workspaceSlug } = (await params) as { workspaceSlug: string };
  await requireCurrentUserServer(workspaceRoutes.settingsSecurity(workspaceSlug));

  return (
    <SettingsPage
      title="Security"
      description="Manage your account security and sign-in methods"
    >
      <SecurityPanel />
    </SettingsPage>
  );
}
