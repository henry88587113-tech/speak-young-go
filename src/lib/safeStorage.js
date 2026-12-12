// 저장소 접근이 제한된 환경(iOS 인앱 WebView · 프라이빗 모드)에서도 앱이 초기화되도록 하는 안전 저장소.
// - localStorage 를 사용할 수 있으면 기존과 완전히 동일하게 동작합니다.
// - 접근/읽기/쓰기가 예외를 던지면 메모리 저장소로 대체합니다(해당 세션 동안만 유지).
// - 저장에 실패해도 토큰이나 로그인 상태를 새로 만들어내지 않습니다. 전달받은 값만 보관합니다.

const memory = new Map();

const memoryStorage = {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => {
    memory.set(key, String(value));
  },
  removeItem: (key) => {
    memory.delete(key);
  },
};

const resolveStorage = () => {
  if (typeof window === "undefined") return memoryStorage;

  try {
    const local = window.localStorage;
    // 실제 쓰기가 가능한지 확인 — 접근만 되고 쓰기가 막힌 브라우저도 있습니다.
    const probeKey = "__yg_storage_probe__";
    local.setItem(probeKey, "1");
    local.removeItem(probeKey);

    return {
      getItem: (key) => {
        try {
          return local.getItem(key);
        } catch {
          return memoryStorage.getItem(key);
        }
      },
      setItem: (key, value) => {
        try {
          local.setItem(key, value);
        } catch {
          memoryStorage.setItem(key, value);
        }
      },
      removeItem: (key) => {
        try {
          local.removeItem(key);
        } catch {
          memoryStorage.removeItem(key);
        }
      },
    };
  } catch {
    return memoryStorage;
  }
};

export const safeStorage = resolveStorage();