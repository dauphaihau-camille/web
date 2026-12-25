import { queryOptions } from '@tanstack/react-query';

import { authKeys } from './auth.keys';
import { getCurrentUser, listPasskeys } from './auth.requests';

export function currentUserQueryOptions() {
  return queryOptions({
    queryKey: authKeys.currentUser(),
    queryFn: getCurrentUser,
  });
}

export function passkeysQueryOptions() {
  return queryOptions({
    queryKey: authKeys.passkeys(),
    queryFn: listPasskeys,
  });
}
