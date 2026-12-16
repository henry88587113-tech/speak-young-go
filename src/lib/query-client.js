import { QueryClient } from '@tanstack/react-query';

export const queryClientInstance = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      // 캐시가 무효화(stale)됐으면 화면을 다시 열 때 재조회한다.
      // (false면 게임 결과 저장 후 invalidateQueries를 해도 마이페이지·대시보드·랭킹이
      //  이전 5분 캐시 값을 그대로 보여 주었다. fresh한 5분 캐시는 그대로 재사용된다.)
      refetchOnMount: true,
      retry: 0,
      staleTime: 5 * 60 * 1000,   // 5분간 fresh 유지 → 재요청 없음
      gcTime: 10 * 60 * 1000,     // 10분간 캐시 유지
    },
  },
});