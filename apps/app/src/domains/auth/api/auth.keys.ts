export const authKeys = {
  all: ['auth'] as const,
  currentUser: () => [...authKeys.all, 'current-user'] as const,
  passkeys: () => [...authKeys.all, 'passkeys'] as const,
};
