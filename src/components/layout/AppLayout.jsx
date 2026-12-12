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
      <main className="pt-16 flex-1">
        <Outlet context={{ user, setUser }} />
      </main>
      <Footer />
    </div>
  );
}