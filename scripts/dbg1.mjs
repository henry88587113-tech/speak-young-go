import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 1100, height: 950 } });
await p.goto("http://127.0.0.1:8161/#/escape", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(6000);
console.log((await p.evaluate(() => document.body.innerText)).slice(0, 1500));
await p.screenshot({ path: "/workspace/speak-young-go/captures-muse1216/dbg-escape.png", fullPage: false });
await b.close();
