import { QueryClient } from '@tanstack/react-query';

export const queryClientInstance = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      retry: 0,
      staleTime: 5 * 60 * 1000,   // 5분간 fresh 유지 → 재요청 없음
      gcTime: 10 * 60 * 1000,     // 10분간 캐시 유지
    },
  },
});