import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { pendingHomeworkForLearner } from '@/lib/homeworkStatus';

/**
 * useHomeworkAlerts — 학생 화면 알림 벨에 뜨는 '미완료 숙제' 알림
 *
 * 숙제(Homework) + 완료 기록(HomeworkCompletion) + 게임 이력(LearningResult)을 읽어
 * 아직 하지 않은 숙제를 계산한다. 60초마다 새로 계산한다.
 */
export function useHomeworkAlerts(user) {
  const query = useQuery({
    queryKey: ['homework-alerts', user?.id],
    queryFn: async () => {
      const [homeworks, completions, results] = await Promise.all([
        base44.entities.Homework.list('-created_date', 300).catch(() => []),
        base44.entities.HomeworkCompletion.filter({ learner_id: user.id }, '-completed_at', 200).catch(() => []),
        base44.entities.LearningResult.filter({ user_id: user.id }, '-played_at', 500).catch(() => []),
      ]);
      return pendingHomeworkForLearner({
        learnerId: user.id,
        homeworks,
        results,
        completions,
      });
    },
    enabled: !!user?.id,
    staleTime: 5000,
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
  });

  const alerts = query.data || [];
  return { alerts, count: alerts.length, isLoading: query.isLoading };
}

export default useHomeworkAlerts;
