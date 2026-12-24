import React from "react";
import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { useAuth } from "@/lib/AuthContext";
import InAppBrowserBanner from "@/components/system/InAppBrowserBanner";

export default function AppLayout() {
  const { user, setUser } = useAuth();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar user={user} />
      {/* 모바일에서는 오른쪽 아래 데모·설치 버튼이 마지막 내용을 가리지 않게 아래 여백을 둔다 */}
      <main className="pt-16 flex-1 pb-12 sm:pb-0">
        {/* 카카오톡·인스타 등 인앱 브라우저에서만 보이는 「🌐 크롬/사파리로 열기」 안내 (테스터 제보 #1) */}
        <div className="px-3 pt-3 sm:px-6">
          <InAppBrowserBanner />
        </div>
        <Outlet context={{ user, setUser }} />
      </main>
      <Footer />
    </div>
  );
}