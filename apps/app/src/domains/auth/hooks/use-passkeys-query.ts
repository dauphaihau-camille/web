'use client';

import { useQuery } from '@tanstack/react-query';

import { passkeysQueryOptions } from '../api/auth.queries';

export function usePasskeysQuery() {
  return useQuery(passkeysQueryOptions());
}
