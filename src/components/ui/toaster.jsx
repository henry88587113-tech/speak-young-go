import { useEffect, useRef } from "react";
import { useToast } from "@/components/ui/use-toast";
import { useI18n } from "@/lib/i18n";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast";

export function Toaster() {
  const { toasts, clear } = useToast();
  const { lang } = useI18n();
  const prevLang = useRef(lang);

  // 언어를 바꾸면 떠 있던 토스트는 이전 언어 문구 그대로 두지 않고 닫는다
  // (한국어로 띄운 "공유" 안내가 영어 화면에 남는 문제 방지).
  useEffect(() => {
    if (prevLang.current !== lang) {
      prevLang.current = lang;
      clear();
    }
  }, [lang, clear]);

  return (
    <ToastProvider>
      <ToastViewport>
        {toasts.map(function ({ id, title, description, action, ...props }) {
          return (
            <Toast key={id} {...props}>
              <div className="grid gap-1">
                {title && <ToastTitle>{title}</ToastTitle>}
                {description && (
                  <ToastDescription>{description}</ToastDescription>
                )}
              </div>
              {action}
              <ToastClose />
            </Toast>
          );
        })}
      </ToastViewport>
    </ToastProvider>
  );
}
