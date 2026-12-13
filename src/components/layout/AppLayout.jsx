import React from "react";
import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { useAuth } from "@/lib/AuthContext";

export default function AppLayout() {
  const { user, setUser } = useAuth();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar user={user} />
      {/* 모바일에서는 오른쪽 아래 데모·설치 버튼이 마지막 내용을 가리지 않게 아래 여백을 둔다 */}
      <main className="pt-16 flex-1 pb-12 sm:pb-0">
        <Outlet context={{ user, setUser }} />
      </main>
      <Footer />
    </div>
  );
}