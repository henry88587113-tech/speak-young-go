import React from "react";
import { useOutletContext } from "react-router-dom";
import HeroSection from "../components/landing/HeroSection";
import ThreeDEscapeSection from "../components/landing/ThreeDEscapeSection";
import GameGuideVideoSection from "../components/landing/GameGuideVideoSection";
import AiEscapeSection from "../components/landing/AiEscapeSection";
import WhySection from "../components/landing/WhySection";
import HowToSection from "../components/landing/HowToSection";
import GamesSection from "../components/landing/GamesSection";
import CurriculumSection from "../components/landing/CurriculumSection";
import TextbookListeningSection from "../components/landing/TextbookListeningSection";
import SentenceGuideBanner from "../components/landing/SentenceGuideBanner";
import LiveClassSection from "../components/landing/LiveClassSection";
import SuccessStorySection from "../components/landing/SuccessStorySection";
import LevelsSection from "../components/landing/LevelsSection";
import RecordRankingSection from "../components/landing/RecordRankingSection";
import PromoVideoSection from "../components/landing/PromoVideoSection";
import TrustSection from "../components/landing/TrustSection";
import CTASection from "../components/landing/CTASection";
import StudyBanner from "../components/landing/StudyBanner";

export default function Landing() {
  const { user } = useOutletContext();
  return (
    <div>
      <HeroSection user={user} />
      <ThreeDEscapeSection />
      <GameGuideVideoSection />
      <AiEscapeSection />
      <WhySection />
      <HowToSection />
      <GamesSection />
      <CurriculumSection />
      <SentenceGuideBanner />
      <TextbookListeningSection />
      <LiveClassSection />
      <StudyBanner />
      <SuccessStorySection />
      <LevelsSection />
      <RecordRankingSection />
      <PromoVideoSection />
      <TrustSection />
      <CTASection user={user} />
    </div>
  );
}