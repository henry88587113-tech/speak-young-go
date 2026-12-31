import React from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function Footer() {
  const { t } = useI18n();

  return (
    <footer className="bg-primary text-white pt-12 pb-28 px-4 sm:py-14 sm:pb-16 border-t border-primary/20">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 mb-10">

          {/* 브랜드 정보 */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center">
                <span className="text-white font-black text-sm">YG</span>
              </div>
              <span className="font-extrabold text-xl">{t("footer.brand")}</span>
            </div>
            <p className="text-sm text-white/60 leading-relaxed">
              {t("footer.desc1")}<br />
              {t("footer.desc2")}
            </p>
          </div>

          {/* 링크 */}
          <div>
            <h3 className="font-bold text-sm mb-4 text-white/90">{t("footer.services")}</h3>
            <ul className="space-y-2.5 text-sm text-white/70">
              <li>
                <Link to="/games" className="hover:text-white transition-colors">
                  {t("footer.games")}
                </Link>
              </li>
              <li>
                <Link to="/diary" className="hover:text-white transition-colors">
                  {t("footer.diary")}
                </Link>
              </li>
              <li>
                <Link to="/koreanclick" className="hover:text-white transition-colors">
                  {t("footer.story")}
                </Link>
              </li>
            </ul>
          </div>

          {/* 정보 */}
          <div>
            <h3 className="font-bold text-sm mb-4 text-white/90">{t("footer.company")}</h3>
            <ul className="space-y-2.5 text-sm text-white/70">
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  {t("footer.about")}
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-white transition-colors">
                  {t("footer.terms")}
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-white transition-colors">
                  {t("footer.privacy")}
                </Link>
              </li>
              <li>
                <a
                  href="https://malmoonclick.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors inline-flex items-center gap-1"
                >
                  {t("footer.malmoon")}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* 📞 문의 전화·메일 + 배움누리 · 코리언클릭 국제교육원 */}
        <div className="flex flex-col items-center gap-1.5 pb-6 text-sm text-white/75 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-6">
          <p className="font-bold text-white/90">{t("footer.brandLine")}</p>
          <p>
            {t("footer.contactPhone")}{" "}
            <a
              href="tel:+821033378858"
              className="font-semibold text-white underline-offset-2 transition-colors hover:text-secondary hover:underline"
            >
              010-3337-8858
            </a>
          </p>
          <p>
            {t("footer.contactEmail")}{" "}
            <a
              href="mailto:contact@battlelingo.com"
              className="break-all font-semibold text-white underline-offset-2 transition-colors hover:text-secondary hover:underline"
            >
              contact@battlelingo.com
            </a>
          </p>
        </div>

        <div className="border-t border-primary/20 pt-6 pb-2 text-center text-xs text-white/50">
          <p className="px-3 sm:px-1 break-words leading-relaxed">{t("footer.copyright")}</p>
        </div>
      </div>
    </footer>
  );
}
