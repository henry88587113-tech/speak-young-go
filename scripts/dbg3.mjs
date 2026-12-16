import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 1100, height: 950 } });
await p.goto("http://127.0.0.1:8161/#/escape", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(6000);
const info = await p.evaluate(() => {
  const t = document.body.innerText;
  const idx = t.indexOf("LEGACY") >= 0 ? t.indexOf("LEGACY") : t.indexOf("초대");
  const rt = t.match(/서버[^\n]{0,60}/);
  return { hasRealtimeErr: /실시간|서버 연결|realtime/i.test(t), rt: rt?.[0] || "", tail: t.slice(-700) };
});
console.log(JSON.stringify(info, null, 2).slice(0, 1500));
await b.close();
