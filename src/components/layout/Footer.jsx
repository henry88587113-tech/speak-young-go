import React from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-primary text-white py-14 px-4 border-t border-primary/20">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 mb-10">

          {/* 브랜드 정보 */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center">
                <span className="text-white font-black text-sm">YG</span>
              </div>
              <span className="font-extrabold text-xl">영고클릭</span>
            </div>
            <p className="text-sm text-white/60 leading-relaxed">
              코리언클릭 국제교육원 24 년 노하우가 담긴<br />
              디지털 영어 학습 플랫폼
            </p>
          </div>

          {/* 링크 */}
          <div>
            <h3 className="font-bold text-sm mb-4 text-white/90">서비스</h3>
            <ul className="space-y-2.5 text-sm text-white/70">
              <li>
                <Link to="/games" className="hover:text-white transition-colors">
                  영어교재게임
                </Link>
              </li>
              <li>
                <Link to="/diary" className="hover:text-white transition-colors">
                  일기
                </Link>
              </li>
              <li>
                <Link to="/koreanclick" className="hover:text-white transition-colors">
                  KoreanClick 이야기
                </Link>
              </li>
            </ul>
          </div>

          {/* 정보 */}
          <div>
            <h3 className="font-bold text-sm mb-4 text-white/90">회사 정보</h3>
            <ul className="space-y-2.5 text-sm text-white/70">
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  영고클릭이란?
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-white transition-colors">
                  이용약관
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-white transition-colors">
                  개인정보처리방침
                </Link>
              </li>
              <li>
                <a
                  href="https://malmoonclick.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors inline-flex items-center gap-1"
                >
                  말문클릭 바로가기
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-primary/20 pt-6 text-center text-xs text-white/50">
          <p>© 2026 English Go Platform. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}