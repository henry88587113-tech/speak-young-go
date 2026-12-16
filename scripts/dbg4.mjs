import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 1100, height: 950 } });
p.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE:", m.text().slice(0, 200)); });
await p.goto("http://127.0.0.1:8161/#/escape", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(6000);
await p.evaluate(() => { const d = document.querySelector("details"); if (d) d.open = true; });
await p.waitForTimeout(400);
await p.evaluate(() => document.querySelector("[data-testid='escape-create-room']")?.click());
await p.waitForTimeout(9000);
const info = await p.evaluate(() => ({
  notice: [...document.querySelectorAll("p")].map((e) => e.textContent).filter((t) => /실시간|서버|로그인|방을|오류|연결/.test(t)).slice(0, 6),
  lobby: Boolean(document.querySelector("[data-testid='escape-lobby']")),
  url: location.hash,
}));
console.log(JSON.stringify(info, null, 2));
await b.close();
