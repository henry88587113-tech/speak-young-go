import { chromium } from "playwright";
const [base, code] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
await p.goto(`${base}/#/escape?room=${code}`, { waitUntil: "domcontentloaded" });
await p.waitForTimeout(8000);
const info = await p.evaluate(() => ({
  lobby: Boolean(document.querySelector("[data-testid='escape-lobby']")),
  count: document.querySelector("[data-testid='escape-lobby-count']")?.textContent?.trim() || "",
  text: document.body.innerText.replace(/\n+/g, " ").slice(0, 260),
}));
console.log(JSON.stringify(info, null, 1).slice(0, 700));
await b.close();
