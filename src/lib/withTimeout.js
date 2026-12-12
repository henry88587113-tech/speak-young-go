// 응답이 끝나지 않는 요청을 끊기 위한 타임아웃 헬퍼.
// 타임아웃은 "실패"이며 인증 성공이나 비로그인 확정으로 해석하지 않습니다.
// (호출한 쪽이 인증 상태를 그대로 두고 사용자에게 안내만 표시합니다.)

export const TIMEOUT_MARKER = "__yg_request_timeout__";

export function isTimeoutError(error) {
  return Boolean(error && error[TIMEOUT_MARKER]);
}

export function withTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      const error = new Error(`${label || "요청"} 응답이 지연되고 있습니다.`);
      error[TIMEOUT_MARKER] = true;
      reject(error);
    }, ms);

    Promise.resolve(promise).then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}