import React, { useMemo } from 'react';
import { useI18n } from '@/lib/i18n';
import { detectInAppBrowser, buildExternalOpenLink } from '@/lib/micAccess';

/**
 * InAppBrowserBanner — 카카오톡·인스타그램·페이스북·라인·네이버 앱 안 브라우저에서
 * 상단에 크게 보여 주는 "🌐 크롬/사파리로 열기" 안내 배너 (2026-12-24 테스터 제보 #1)
 *
 *  · 인앱 웹뷰는 마이크 권한을 기억하지 않아, 음성 인식을 켤 때마다 권한 창이 다시 뜬다.
 *  · 안드로이드 카카오톡은 `kakaotalk://web/openExternal?url=…` 로 크롬을 한 번에 연다.
 *  · 인앱 브라우저가 아니면 아무것도 그리지 않는다(일반 브라우저 화면은 그대로).
 *
 * @param {object} props
 *   variant: 'page' (페이지 맨 위, 밝은 배경) | 'stage' (화상통화 무대 안, 어두운 배경)
 */
export default function InAppBrowserBanner({ variant = 'page', className = '' }) {
  const { t } = useI18n();
  const info = useMemo(() => detectInAppBrowser(), []);
  if (!info.inApp) return null;

  const here = typeof window !== 'undefined' ? window.location.href : '';
  const href = buildExternalOpenLink(here, typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const kakaoScheme = /^kakaotalk:/i.test(href);
  const stage = variant === 'stage';
  const title = info.app === 'kakaotalk' ? t('inapp.title') : t('inapp.titleOther');

  return (
    <div
      className={[
        stage
          ? 'rounded-2xl border border-amber-200/80 bg-amber-300 px-3 py-2.5 text-amber-950 shadow-lg'
          : 'mx-auto mb-3 w-full max-w-6xl rounded-2xl border-2 border-amber-300 bg-amber-50 px-3 py-3 text-amber-900 shadow-sm',
        className,
      ].join(' ')}
      role="region"
      aria-label={title}
      data-testid={stage ? 'inapp-browser-banner-stage' : 'inapp-browser-banner'}
      data-inapp-app={info.app}
      data-open-link={href}
    >
      <div className="flex items-start gap-2">
        <span aria-hidden="true" className={stage ? 'text-[18px] leading-none' : 'text-[22px] leading-none'}>📱</span>
        <div className="min-w-0">
          <p className={stage ? 'text-[12.5px] font-black leading-snug' : 'text-[14px] font-black leading-snug'}>
            {title}
          </p>
          <p className={stage ? 'mt-0.5 text-[10.5px] font-semibold leading-snug opacity-85' : 'mt-0.5 text-[11.5px] font-semibold leading-snug opacity-85'}>
            {t('inapp.desc')}
          </p>
        </div>
      </div>
      <a
        href={href}
        {...(kakaoScheme ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
        className={[
          'mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0b1220] font-black text-white shadow-sm transition active:scale-[0.99]',
          stage ? 'px-3 py-2.5 text-[14px]' : 'px-3 py-3 text-[16px]',
        ].join(' ')}
        data-testid={stage ? 'inapp-open-external-stage' : 'inapp-open-external'}
      >
        {t('inapp.open')}
      </a>
    </div>
  );
}
