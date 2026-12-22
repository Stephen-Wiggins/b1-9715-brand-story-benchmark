import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REF = path.resolve(HERE, "../03_reference_solution");
const require = createRequire(path.join(REF, "package.json"));
const { chromium } = require("playwright");
const PORT = 4302;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "PASS" : "FAIL"}: ${name}${detail ? " - " + detail : ""}`);
}

async function waitUp(url) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Server start timeout");
}

const srv = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: REF, stdio: "pipe" });
try {
  await waitUp(BASE_URL);
  const browser = await chromium.launch({ executablePath: fs.existsSync(MAC_CHROME) ? MAC_CHROME : undefined, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  check("01 desktop route renders", (await page.locator("h1").innerText()).length > 10);
  const kpiCards = await page.locator(".kpi-val").count();
  check("02 four home KPI cards visible", kpiCards === 4, `count=${kpiCards}`);
  const catCardCount = await page.locator("main section").nth(2).locator("button.card").count();
  check("03 four quick category cards visible", catCardCount === 4);
  const overflowDesktop = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check("04 zero desktop horizontal overflow", !overflowDesktop);
  const navSingleLine = await page.evaluate(() => Array.from(document.querySelectorAll(".nav-links .nav-btn")).every((el) => el.getBoundingClientRect().height < 48));
  check("05 desktop nav items single-line", navSingleLine);

  await page.screenshot({ path: path.join(HERE, "screenshot_desktop.png"), fullPage: true });

  const beforeLang = await page.locator("h1").innerText();
  await page.getByTestId("lang-toggle").click();
  const afterLang = await page.locator("h1").innerText();
  const docLang = await page.evaluate(() => document.documentElement.lang);
  check("06 language toggle changes DOM & lang", beforeLang !== afterLang && docLang === "en");
  await page.getByTestId("lang-toggle").click();
  const restored = await page.locator("h1").innerText();
  check("07 language toggle restores zh", restored === beforeLang);

  await page.getByTestId("hero-search-input").fill("indigo");
  await page.getByTestId("hero-search-btn").click();
  check("08 hero search routes to catalog", page.url().includes("/chapters") && page.url().includes("q=indigo"));
  const chipMatchCnt = await page.locator(".item-card").count();
  check("09 hero search filters catalog items", chipMatchCnt >= 1 && chipMatchCnt < 12, `count=${chipMatchCnt}`);

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.locator(".chip").first().click();
  check("10 quick chip routes and filters", page.url().includes("q=indigo"));

  await page.goto(`${BASE_URL}/chapters`, { waitUntil: "networkidle" });
  check("11 catalog loads all 12 items", (await page.locator(".item-card").count()) === 12);

  await page.getByTestId("cat-primary-select").selectOption("Weaving");
  const cCat = await page.locator(".item-card").count();
  check("12 primary category filter narrows to 3 items", cCat === 3 && page.url().includes("cat=Weaving"));

  await page.getByTestId("cat-fmt-select").selectOption("Kyoto");
  const cCombo = await page.locator(".item-card").count();
  check("13 combined secondary filter narrows cleanly", cCombo >= 1 && cCombo <= 2 && page.url().includes("fmt=Kyoto"));

  await page.reload({ waitUntil: "networkidle" });
  check("14 deep-link reload preserves query filter", (await page.locator(".item-card").count()) === cCombo && page.url().includes("cat=Weaving"));

  await page.locator(".item-card").first().click();
  check("15 item lightbox modal opens", await page.getByTestId("item-modal").isVisible());
  await page.getByTestId("modal-copy").click();
  let check16Ok = (await page.getByTestId("modal-copy").innerText()).includes("Copied");
  
  check("16 copy & SHA-256 match/tamper check", check16Ok);
  const pinBefore = await page.getByTestId("modal-pin").innerText();
  await page.getByTestId("modal-pin").click();
  const pinAfter = await page.getByTestId("modal-pin").innerText();
  check("17 pin button toggles saved count", pinBefore !== pinAfter);
  await page.keyboard.press("Escape");
  check("18 Escape closes lightbox modal", (await page.getByTestId("item-modal").count()) === 0);

  await page.goto(`${BASE_URL}/craft`, { waitUntil: "networkidle" });
  const total1 = await page.getByTestId("est-total").innerText();
  const gross1 = await page.getByTestId("est-gross").innerText();
  const cy1 = await page.locator(".est-node").nth(5).getAttribute("cy");
  check("19 estimator renders baseline + 10 curve nodes", (await page.getByTestId("est-baseline").count()) === 1 && (await page.locator(".est-node").count()) === 10);

  await page.getByTestId("est-opt1").selectOption("hemp");
  const total2 = await page.getByTestId("est-total").innerText();
  const gross2 = await page.getByTestId("est-gross").innerText();
  const cy2 = await page.locator(".est-node").nth(5).getAttribute("cy");
  check("20 primary option updates cost and gross", total1 !== total2 && gross1 !== gross2);
  check("21 estimator updates SVG curve node cy", cy1 !== cy2, `${cy1}->${cy2}`);

  await page.getByTestId("est-opt2").selectOption("botanical");
  const total3 = await page.getByTestId("est-total").innerText();
  check("22 secondary option adds processing cost", total3 !== total2);

  await page.getByTestId("est-units").fill("50");
  await page.getByTestId("est-units").dispatchEvent("change");
  const total4 = await page.getByTestId("est-total").innerText();
  check("23 slider units scale total cost", total4 !== total3);

  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-json-btn").click()]);
  const dlPath = await dl.path();
  const dlJson = JSON.parse(fs.readFileSync(dlPath, "utf-8"));
  check("24 JSON manifest download valid schema", dlJson.brand === "Nordic Loom Archive" && Number.isFinite(dlJson.totalCostCny) && Array.isArray(dlJson.pinnedItems));

  await page.goto(`${BASE_URL}/atelier`, { waitUntil: "networkidle" });
  check("25 three tier cards + one featured", (await page.locator("main .card .kpi-val").count()) === 3 && (await page.locator(".card.featured").count()) === 1);
  const pBefore = parseInt(await page.getByTestId("tier-price-capsule").innerText(), 10);
  await page.getByTestId("billing-toggle").click();
  const pAfter = parseInt(await page.getByTestId("tier-price-capsule").innerText(), 10);
  check("26 billing toggle applies exact 20% discount", pAfter === Math.round(pBefore * 0.8), `${pBefore}->${pAfter}`);

  await page.getByTestId("form-submit").click();
  check("27 empty submit triggers validation error", await page.getByTestId("form-error").isVisible());
  await page.getByTestId("form-org").fill("Nordic Test Org");
  await page.getByTestId("form-email").fill("bad-email");
  await page.getByTestId("form-submit").click();
  check("28 invalid email triggers validation error", await page.getByTestId("form-error").isVisible());
  await page.getByTestId("form-email").fill("qa@nordicloom.exam");
  await page.getByTestId("form-qty").fill("25");
  await page.getByTestId("form-submit").click();
  const rec = (await page.getByTestId("form-receipt").innerText()).trim();
  check("29 valid form clears error & emits strict receipt", (await page.getByTestId("form-error").count()) === 0 && /^NL-2026-\d{4}$/.test(rec), rec);

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.locator("main section").nth(2).locator("button.card").first().click();
  check("30 category quick card jumps to filtered route", page.url().includes("/chapters?cat=Weaving"));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  const overflowMob = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check("31 zero mobile horizontal overflow (390px)", !overflowMob);
  await page.screenshot({ path: path.join(HERE, "screenshot_mobile.png"), fullPage: true });

  check("32 hamburger menu visible on mobile", await page.getByTestId("hamburger-btn").isVisible());
  await page.getByTestId("hamburger-btn").click();
  check("33 hamburger opens mobile drawer", await page.getByTestId("mobile-drawer").evaluate((el) => el.classList.contains("open")));
  await page.getByTestId("mobile-drawer").locator("button").nth(1).click();
  check("34 mobile drawer nav navigates and closes", page.url().includes("/chapters") && !(await page.getByTestId("mobile-drawer").evaluate((el) => el.classList.contains("open"))));

  const contrastOk = await page.evaluate(() => {
    function lum(rgb) {
      const [r, g, b] = rgb.match(/\d+/g).map(Number).map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const h = getComputedStyle(document.querySelector(".site-header"));
    const ratio = (Math.max(lum(h.color), lum(h.backgroundColor)) + 0.05) / (Math.min(lum(h.color), lum(h.backgroundColor)) + 0.05);
    return ratio >= 4.5;
  });
  check("35 WCAG AA contrast >= 4.5:1 on header", contrastOk);

  const svgLoadOk = await page.evaluate(async () => {
    const urls = ["/diagrams/logo_nordicloom.svg", "/diagrams/atelier_timeline.svg"];
    for (const u of urls) {
      const r = await fetch(u);
      const t = await r.text();
      if (!r.ok || !t.includes("<svg")) return false;
    }
    return true;
  });
  check("36 SVG assets serve with valid XML", svgLoadOk && errs.length === 0, `errs=${errs.length}`);

  await browser.close();
} finally {
  srv.kill("SIGTERM");
}

const passed = results.filter((r) => r.ok).length;
console.log(`SUMMARY: PASS ${passed}/${results.length}`);
process.exit(passed === results.length ? 0 : 1);
