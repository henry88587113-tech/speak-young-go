import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { HashRouter as Router, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { I18nProvider } from '@/lib/i18n';
import { GameUiThemeProvider } from '@/lib/gameUiTheme';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import { useEffect, useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import RoleGuard from './components/RoleGuard';
import ScrollToTop from './components/ScrollToTop';
import StandaloneDock from './components/system/StandaloneDock';
import ScheduledCallWatcher from './components/tutor/ScheduledCallWatcher';
import { BgmController } from './components/common/BackgroundMusic';
import FabVisibilityGate from './components/common/FabVisibilityGate';

import AppLayout from './components/layout/AppLayout';
import Landing from './pages/Landing';
import GameHub from './pages/GameHub';
import LevelTest from './pages/LevelTest';
import ImageClickGame from './pages/games/ImageClickGame';
import CardFlipGame from './pages/games/CardFlipGame';
import TypingGame from './pages/games/TypingGame';
import SpellingGame from './pages/games/SpellingGame';
import FillBlankGame from './pages/games/FillBlankGame';
import SentenceOrderGame from './pages/games/SentenceOrderGame';
import PatternGame from './pages/games/PatternGame';
import TimedQuizGame from './pages/games/TimedQuizGame';
import PatternTrainingGame from './pages/games/PatternTrainingGame';
import ShadowingGame from './pages/games/ShadowingGame';
import SchoolGames from './pages/SchoolGames';
import ParentDashboard from './pages/ParentDashboard';
import DiaryPage from './pages/DiaryPage';
import LearnerDashboard from './pages/LearnerDashboard';
import InstructorDashboard from './pages/InstructorDashboard';
import LearningReport from './pages/LearningReport';
import AdminDashboard from './pages/AdminDashboard';
import ContentAdmin from './pages/admin/ContentAdmin';
import AboutPage from './pages/AboutPage';
import AuthPage from './pages/AuthPage';
import LoginPage from './pages/LoginPage';
import KoreanClickStory from './pages/KoreanClickStory';
import NewsPage from './pages/NewsPage';
import NewsAdmin from './pages/admin/NewsAdmin';
import RoleSelect from './pages/RoleSelect';
import InstructorProfileSetup from './pages/InstructorProfileSetup';
import AdminInstructorApproval from './pages/AdminInstructorApproval';
import LearnerReport from './pages/LearnerReport';
import StudentReport from './pages/StudentReport';
import SettingsPage from './pages/SettingsPage';
import Ranking from './pages/Ranking';
import RewardsPage from './pages/RewardsPage';
import GameContentManager from './pages/GameContentManager';
import AIContentGenerator from './pages/admin/AIContentGenerator';
import PatternExpansionGame from './pages/games/PatternExpansionGame';
import VocabMatchGame from './pages/games/VocabMatchGame';
import SynonymHuntGame from './pages/games/SynonymHuntGame';
import ContextVocabGame from './pages/games/ContextVocabGame';
import MockExamGame from './pages/games/MockExamGame';
import WordDefenseGame from './pages/games/WordDefenseGame';
import SpellingBeeGame from './pages/games/SpellingBeeGame';
import LingoGamePage from './pages/games/LingoGamePage';
import RouletteGamePage from './pages/games/RouletteGamePage';
import TeamBattle from './pages/TeamBattle';
import BattleLobby from './pages/battle/BattleLobby';
import BattleStage from './pages/battle/BattleStage';
import BattleJoin from './pages/battle/BattleJoin';
import AiTutorPage from './pages/AiTutorPage';
import EscapePage from './pages/EscapePage';
import CurriculumPage from './pages/CurriculumPage';
import ZoomGuidePage from './pages/ZoomGuidePage';
import StudyPage from './pages/StudyPage';
import CompanyIntroPage from './pages/CompanyIntroPage';
import WebzineLibraryPage from './pages/WebzineLibraryPage';
import AdminWebzinePage from './pages/AdminWebzinePage';
import YoungGoTVPage from './pages/YoungGoTVPage';
import TextbookLearn from './pages/TextbookLearn';
import ListenAndRepeat from './pages/ListenAndRepeat';
import ListeningTextbooks from './pages/ListeningTextbooks';
import ListeningTextbookDetail from './pages/ListeningTextbookDetail';
import ListeningTextbookAdmin from './pages/admin/ListeningTextbookAdmin';
import WebzineListeningStudy from './pages/WebzineListeningStudy';
import WebzineListeningPlayer from './pages/WebzineListeningPlayer';
import TermsPage from './pages/TermsPage';
import PrivacyPage from './pages/PrivacyPage';
import WrongNotebookPage from './pages/WrongNotebookPage';
import SentenceGuidePage from './pages/SentenceGuidePage';

const ROLE_SELECT_EXEMPT = ['/role-select', '/login', '/auth', '/about', '/news', '/koreanclick', '/curriculum', '/zoom-guide', '/company', '/terms', '/privacy', '/study', '/sentence-guide'];

const RoleSelectGuard = ({ user }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const checkedRef = useRef(false);

  useEffect(() => {
    if (!user) return;
    if (checkedRef.current) return;
    if (ROLE_SELECT_EXEMPT.some(p => location.pathname.startsWith(p))) return;

    checkedRef.current = true;
    base44.entities.UserProfile.filter({ user_id: user.id })
      .then(profiles => {
        if (profiles.length === 0) {
          navigate('/role-select', { replace: true });
        }
      });
  }, [user, location.pathname]);

  return null;
};

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin, user } = useAuth();

  // PWA 서비스 워커 등록 (GitHub Pages 하위 경로에서도 동작하도록 상대 경로 사용)
  useEffect(() => {
    // 일부 인앱·웹뷰는 'serviceWorker' 키만 있고 값이 undefined 다 — 그때 register 를 부르면
    // TypeError 로 화면이 통째로 죽고 관제탑에 빨간불이 뜬다. 실제 객체가 있을 때만 등록한다.
    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : null;
    if (sw && typeof sw.register === 'function' && window.isSecureContext) {
      const swUrl = new URL('sw.js', document.baseURI).toString();
      try {
        sw.register(swUrl).catch(() => {
          /* 서비스 워커를 등록하지 못해도 앱은 그대로 동작한다 */
        });
      } catch {
        /* 동기 예외도 무시 */
      }
    }
  }, []);

  // 알림(FCM)은 서버 푸시 발송이 필요하므로 정적 배포판에서는 자동 권한 요청을 하지 않는다.

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-primary flex items-center justify-center mb-3">
            <span className="text-white font-black text-lg">YG</span>
          </div>
          <div className="w-8 h-8 mx-auto border-4 border-muted border-t-secondary rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return (
    <Routes>
      <Route element={<><RoleSelectGuard user={user} /><AppLayout /></>}>
        <Route path="/" element={<Landing />} />
        <Route path="/games" element={<GameHub />} />
        <Route path="/wrong-notebook" element={<WrongNotebookPage />} />
        <Route path="/level-test" element={<LevelTest />} />
        <Route path="/game/image-click" element={<ImageClickGame />} />
        <Route path="/game/card-flip" element={<CardFlipGame />} />
        <Route path="/game/typing" element={<TypingGame />} />
        <Route path="/game/spelling" element={<SpellingGame />} />
        <Route path="/game/fill-blank" element={<FillBlankGame />} />
        <Route path="/game/sentence-order" element={<SentenceOrderGame />} />
        <Route path="/game/pattern" element={<PatternGame />} />
        <Route path="/game/timed-quiz" element={<TimedQuizGame />} />
        <Route path="/game/pattern-training" element={<PatternTrainingGame />} />
        <Route path="/game/shadowing" element={<ShadowingGame />} />
        <Route path="/school-games" element={<SchoolGames />} />
        <Route path="/parent" element={<RoleGuard allowedRoles={["parent", "admin"]}><ParentDashboard /></RoleGuard>} />
        <Route path="/diary" element={<DiaryPage />} />
        <Route path="/dashboard" element={<RoleGuard allowedRoles={["learner", "admin"]}><LearnerDashboard /></RoleGuard>} />
        <Route path="/instructor" element={<RoleGuard allowedRoles={["instructor", "admin"]}><InstructorDashboard /></RoleGuard>} />
        <Route path="/report" element={<StudentReport />} />
        <Route path="/admin" element={<RoleGuard allowedRoles={["admin"]}><AdminDashboard /></RoleGuard>} />
        <Route path="/admin/news" element={<RoleGuard allowedRoles={["admin"]}><NewsAdmin /></RoleGuard>} />
        <Route path="/admin/content" element={<RoleGuard allowedRoles={["admin"]}><ContentAdmin /></RoleGuard>} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/koreanclick" element={<KoreanClickStory />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/role-select" element={<RoleSelect />} />
        <Route path="/instructor/profile-setup" element={<InstructorProfileSetup />} />
        <Route path="/admin/instructor-approval" element={<RoleGuard allowedRoles={["admin"]}><AdminInstructorApproval /></RoleGuard>} />
        <Route path="/my-report" element={<LearnerReport />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/ranking" element={<Ranking />} />
        <Route path="/rewards" element={<RewardsPage />} />
        <Route path="/admin/game-content" element={<RoleGuard allowedRoles={["admin"]}><GameContentManager /></RoleGuard>} />
        <Route path="/admin/ai-content" element={<RoleGuard allowedRoles={["admin"]}><AIContentGenerator /></RoleGuard>} />
        <Route path="/admin/listening-textbooks" element={<RoleGuard allowedRoles={["admin"]}><ListeningTextbookAdmin /></RoleGuard>} />
        <Route path="/admin/webzines" element={<RoleGuard allowedRoles={["admin"]}><AdminWebzinePage /></RoleGuard>} />
        <Route path="/game/pattern-expansion" element={<PatternExpansionGame />} />
        <Route path="/game/vocab-match" element={<VocabMatchGame />} />
        <Route path="/game/synonym-hunt" element={<SynonymHuntGame />} />
        <Route path="/game/context-vocab" element={<ContextVocabGame />} />
        <Route path="/game/mock-exam" element={<MockExamGame />} />
        {/* 👾 몬스터 단어 막기 (Word Defense) — 2026-12-28 정식 탑재 (시제 45 + 뜻 66 · 3단계 안내 · 7개 언어) */}
        <Route path="/game/word-defense" element={<WordDefenseGame />} />
        {/* 🐝 한·영 스펠링 비 (Spelling Bee) — 2026-12-29 정식 탑재 (English 60 + 한국어 60 · 3하트 · 정적 MP3 240) */}
        <Route path="/game/spelling-bee" element={<SpellingBeeGame />} />
        <Route path="/team-battle" element={<TeamBattle />} />
        <Route path="/battle" element={<BattleLobby />} />
        <Route path="/ai-tutor" element={<AiTutorPage />} />
        <Route path="/escape" element={<EscapePage />} />
        <Route path="/curriculum" element={<CurriculumPage />} />
        <Route path="/zoom-guide" element={<ZoomGuidePage />} />
        <Route path="/study" element={<StudyPage />} />
        <Route path="/sentence-guide" element={<SentenceGuidePage />} />
        <Route path="/company" element={<CompanyIntroPage />} />
        <Route path="/webzine" element={<WebzineLibraryPage />} />
        <Route path="/younggo-tv" element={<YoungGoTVPage />} />
        <Route path="/textbook-learn" element={<TextbookLearn />} />
        <Route path="/listen-and-repeat" element={<ListenAndRepeat />} />
        <Route path="/listening-textbooks" element={<ListeningTextbooks />} />
        <Route path="/listening-textbook/:id" element={<ListeningTextbookDetail />} />
        <Route path="/webzine-listening/:id" element={<WebzineListeningStudy />} />
        <Route path="/webzine-listening/:id/study" element={<WebzineListeningPlayer />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
      </Route>
      {/* 실시간 대결 — 중계화면·학생 화면은 네비게이션 없이 전체 화면(줌 화면 공유·폰 입장) */}
      <Route path="/battle/s/:code" element={<BattleStage />} />
      <Route path="/battle/j/:code" element={<BattleJoin />} />
      {/* 🧩🌧️ 링고 매치 · 링고 클릭: 워드 레인 — 2026-12-28 정식 탑재 (전체 화면 · 자체 상단바 · 모바일 키보드 컴팩트) */}
      <Route path="/game/lingo-match" element={<LingoGamePage game="lingo-match" />} />
      <Route path="/game/word-rain" element={<LingoGamePage game="word-rain" />} />
      {/* 🎰 일상 짝꿍 동사 룰렛 · 🗣️ 4단계 자동 입트임 드릴 · 🔤 영어 파닉스 룰렛 · 🔄 영어 동사 활용 룰렛 — 2026-12-31 정식 탑재 */}
      <Route path="/game/collocation-roulette" element={<RouletteGamePage game="collocation-roulette" />} />
      <Route path="/game/pattern-drill" element={<RouletteGamePage game="pattern-drill" />} />
      <Route path="/game/phonics-roulette" element={<RouletteGamePage game="phonics-roulette" />} />
      <Route path="/game/verb-roulette" element={<RouletteGamePage game="verb-roulette" />} />
      {/* 🎬 영화·미드 말투 변신 — 2026-12-31 정식 탑재 (10상황 × 4말투 = 40문장 · 말투 퀴즈 · 🎤 따라 말하기 en-US) */}
      <Route path="/game/drama-tone" element={<RouletteGamePage game="drama-tone" />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <GameUiThemeProvider>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <ScrollToTop />
            <BgmController />
            <FabVisibilityGate />
            <AuthenticatedApp />
            {/* 예약 전화 — 앱 어느 화면을 보고 있어도 예약 시각에 전화 수신 화면을 띄운다 */}
            <ScheduledCallWatcher />
            <StandaloneDock />
          </Router>
          <Toaster />
        </QueryClientProvider>
        </GameUiThemeProvider>
      </AuthProvider>
    </I18nProvider>
  )
}

export default App