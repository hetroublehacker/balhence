#!/usr/bin/env node
"use strict";
// Optional local browser checks. Requires Playwright + Chromium; no external traffic.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const net = require("node:net");
const { chromium } = require("playwright");

const RECORD = ".research-record";
const RECORD_LINKS = ".research-record .record-list a[href]";
const MOTION_CONTROLS = "[data-motion-toggle], [data-motion-preference], [data-type-field-toggle]";

async function headerStyleTokens(page) {
  return page.evaluate(() => {
    const properties = ["fontFamily", "fontSize", "fontWeight", "letterSpacing", "color", "backgroundColor", "backgroundImage", "borderColor", "borderStyle", "borderWidth", "borderRadius"];
    const tokens = selector => {
      const style = getComputedStyle(document.querySelector(selector));
      return Object.fromEntries(properties.map(property => [property, style[property]]));
    };
    return {
      brand: tokens("header .brand"),
      mark: tokens("header .brand-mark"),
      primary: tokens("header .nav-menu > .btn-primary"),
    };
  });
}

// The hero lists published work. Every entry must lead to a real article whose
// title matches, and the stated total must equal the archive's own count.
async function assertResearchRecord(page, origin) {
  const record = page.locator(RECORD);
  assert.equal(await record.isVisible(), true);
  assert.equal((await record.locator("#record-title").textContent()).trim(), "Research record");
  const entries = await page.locator(RECORD_LINKS).evaluateAll(links => links.map(link => ({
    href: link.getAttribute("href"),
    title: link.querySelector(".record-title").textContent.replace(/\s+/g, " ").trim(),
  })));
  assert.equal(entries.length, 5);
  assert.equal(new Set(entries.map(entry => entry.href)).size, 5, "Each entry links to a different article");
  for (const entry of entries) {
    const response = await page.request.get(`${origin}${entry.href}`);
    assert.equal(response.status(), 200, `${entry.href} should exist`);
    const heading = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(await response.text())[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    assert.equal(heading.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&"), entry.title, `${entry.href} title`);
  }
  const archive = await (await page.request.get(`${origin}/blogs`)).text();
  const published = (archive.match(/<article\b[^>]*class="[^"]*\bcase-card\b/g) || []).length;
  assert.ok(published >= 5);
  assert.match(await record.locator(".record-head > span").last().textContent(), new RegExp(`^${published} published\\b`));
  assert.match(await record.locator(".record-foot a").textContent(), new RegExp(`\\b${published}\\b`));
}

async function runningAnimations(page) {
  return page.evaluate(() => document.getAnimations().filter(animation => animation.playState === "running").length);
}

(async () => {
  const probe = net.createServer();
  await new Promise(resolve => probe.listen(0, "127.0.0.1", resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const origin = `http://127.0.0.1:${port}`;
  const server = spawn(process.platform === "win32" ? "python" : "python3", ["serve.py", "--port", String(port)], { cwd: path.resolve(__dirname, ".."), stdio: "ignore" });
  let browser;
  let passed = 0;
  const pass = name => { console.log(`PASS ${name}`); passed++; };
  try {
    for (let i = 0; i < 40; i++) {
      try {
        await new Promise((resolve, reject) => {
          const socket = net.connect(port, "127.0.0.1", () => { socket.end(); resolve(); });
          socket.once("error", reject);
        });
        break;
      } catch { /* Preview is starting. */ }
      if (i === 39) throw new Error("Preview did not start");
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    browser = await chromium.launch({ headless: true });
    const external = [];
    const errors = [];
    async function createContext(options = {}) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1050 }, ...options });
      await context.route("**/*", route => {
        if (new URL(route.request().url()).origin === origin) return route.continue();
        external.push(route.request().url());
        return route.abort();
      });
      context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
      return context;
    }
    const context = await createContext();
    const page = await context.newPage();
    await page.goto(origin);
    await page.evaluate(() => document.fonts.ready);
    await page.locator("[data-consent-decline]").click();
    await page.waitForTimeout(1300);
    assert.equal(await page.locator("h1").count(), 1);
    assert.equal(await page.locator("main > section").count(), 10);
    const fonts = await page.evaluate(() => ({
      body: getComputedStyle(document.body).fontFamily,
      accent: getComputedStyle(document.querySelector(".hero-display")).fontFamily,
      label: getComputedStyle(document.querySelector("h1")).fontFamily,
      loaded: [...document.fonts].filter(font => font.status === "loaded").map(font => font.family.replace(/["']/g, "")),
    }));
    assert.match(fonts.body, /BH Sans/);
    assert.match(fonts.accent, /Newsreader/);
    assert.match(fonts.label, /BH Mono/, "The h1 is the small label above the display line");
    for (const family of ["BH Sans", "BH Mono", "Newsreader"]) assert.ok(fonts.loaded.includes(family), `${family} should load`);
    pass("The homepage loads its local text, label and headline fonts");

    await assertResearchRecord(page, origin);
    const homeHeader = await headerStyleTokens(page);
    const styleContext = await createContext({ reducedMotion: "reduce" });
    const stylePage = await styleContext.newPage();
    await stylePage.goto(`${origin}/services`);
    await stylePage.evaluate(() => document.fonts.ready);
    assert.deepEqual(homeHeader, await headerStyleTokens(stylePage), "Homepage branding and primary header CTA must match the service-page design");
    await styleContext.close();
    pass("The research record links five real articles and the homepage header matches the rest of the site");

    assert.equal(await page.locator("html").evaluate(el => el.classList.contains("home-motion")), true);
    assert.equal(await page.locator("canvas").count(), 0, "The homepage draws no canvas");
    assert.equal(await page.locator(MOTION_CONTROLS).count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("balhence_motion_paused")), null);
    assert.deepEqual(external, []);
    pass("The homepage has no canvas, motion buttons, saved playback state or third-party requests");

    // Sections rise into place once as they scroll into view, and always end fully visible.
    const revealContext = await createContext({ reducedMotion: "no-preference" });
    await revealContext.addInitScript(() => {
      if (location.protocol !== "http:") return; // Initial about:blank has no storage origin.
      localStorage.setItem("balhence_analytics_consent", "declined");
    });
    const revealPage = await revealContext.newPage();
    await revealPage.goto(origin);
    await revealPage.evaluate(() => document.fonts.ready);
    await revealPage.waitForTimeout(700);
    const revealTargets = await revealPage.locator("[data-home-reveal]").count();
    assert.ok(revealTargets > 10);
    const lowerTarget = revealPage.locator(".home-questions [data-home-reveal]").first();
    await lowerTarget.scrollIntoViewIfNeeded();
    await revealPage.waitForFunction(() => document.getAnimations().some(animation => animation.playState === "running"), null, { timeout: 3000 });
    await revealPage.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== "running"), null, { timeout: 3000 });
    const height = await revealPage.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 700) {
      await revealPage.evaluate(top => scrollTo({ top, behavior: "instant" }), y);
      await revealPage.waitForTimeout(60);
    }
    await revealPage.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== "running"), null, { timeout: 3000 });
    assert.deepEqual(await revealPage.locator("[data-home-reveal]").evaluateAll(nodes => nodes.filter(node => {
      const style = getComputedStyle(node);
      return style.opacity !== "1" || style.transform !== "none";
    }).length), 0, "Every revealed block ends fully visible and in place");
    await revealContext.close();
    pass("Homepage sections reveal once on scroll and end fully visible");

    // Native device preferences still control motion after removal of site controls.
    const mediaContext = await createContext({ reducedMotion: "no-preference" });
    await mediaContext.addInitScript(() => {
      if (location.protocol !== "http:") return; // Initial about:blank has no storage origin.
      localStorage.setItem("balhence_analytics_consent", "declined");
    });
    const mediaPage = await mediaContext.newPage();
    await mediaPage.goto(origin);
    await mediaPage.evaluate(() => document.fonts.ready);
    assert.equal(await mediaPage.locator("html").evaluate(el => el.classList.contains("home-motion")), true);
    await mediaPage.emulateMedia({ reducedMotion: "reduce" });
    await mediaPage.waitForFunction(() => !document.documentElement.classList.contains("home-motion"), null, { timeout: 3000 });
    assert.equal(await runningAnimations(mediaPage), 0);
    await mediaPage.locator(".home-questions").scrollIntoViewIfNeeded();
    await mediaPage.waitForTimeout(250);
    assert.equal(await runningAnimations(mediaPage), 0, "Reduced motion must not start reveal animations");
    await mediaPage.reload();
    await mediaPage.evaluate(() => document.fonts.ready);
    assert.equal(await mediaPage.locator(MOTION_CONTROLS).count(), 0);
    assert.equal(await mediaPage.locator("html").evaluate(el => el.classList.contains("home-motion")), false);
    assert.equal(await mediaPage.locator("html").evaluate(el => el.classList.contains("home-intro")), false);
    assert.equal(await mediaPage.locator(".hero-line > span").first().evaluate(el => getComputedStyle(el).transform), "none");
    assert.equal(await runningAnimations(mediaPage), 0);
    await mediaPage.emulateMedia({ reducedMotion: "no-preference" });
    await mediaPage.waitForFunction(() => document.documentElement.classList.contains("home-motion"), null, { timeout: 3000 });
    await mediaContext.close();
    pass("Reduced-motion preference keeps the homepage still on load and during a visit, and motion returns with the preference");

    for (const width of [280, 320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForTimeout(200);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Homepage overflows at ${width}px`);
      assert.equal(await page.locator("h1").isVisible(), true);
      // Each display line sits in a clipping box for its entrance and never wraps, so a line wider than the box loses letters without any sideways scroll.
      assert.equal(await page.locator(".hero-display .hero-line").count(), 2);
      const cutLines = await page.locator(".hero-display .hero-line").evaluateAll(lines => lines.filter(line => {
        const box = line.getBoundingClientRect(), text = line.firstElementChild.getBoundingClientRect();
        return text.right > box.right + 0.5 || text.left < box.left - 0.5;
      }).map(line => line.textContent.trim()));
      assert.deepEqual(cutLines, [], `A headline line is cut off at ${width}px`);
      assert.equal(await page.locator('main a.btn-primary[href*="source=home-hero"]').isVisible(), true);
      const record = await page.locator(RECORD).boundingBox();
      assert.ok(record.width > 0 && record.width <= width && record.height > 0, `Research record does not fit at ${width}px`);
      assert.equal(await page.locator(RECORD_LINKS).first().isVisible(), true);
      assert.deepEqual(await page.locator(`${RECORD} .record-title`).evaluateAll(nodes => nodes.filter(node => node.scrollWidth > node.clientWidth + 1).length), 0, `A record title is cut off at ${width}px`);
    }
    pass("The homepage headline, enquiry link, and research record fit from 280px phones to desktop widths");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${origin}/report-viewer`);
    await page.locator('[data-report-tab="executive"]').focus();
    await page.keyboard.press("End");
    assert.equal(await page.locator('[data-report-panel="retest"]').isVisible(), true);
    assert.equal(new URL(page.url()).hash, "#retest");
    const sample = await page.request.get(`${origin}/sample-vapt-report.pdf`);
    assert.equal((await sample.body()).subarray(0, 5).toString(), "%PDF-");
    pass("Report explorer supports keyboard navigation and serves a valid PDF");

    await page.goto(`${origin}/scope-builder`);
    await page.locator("[data-step]:visible [data-next]").click();
    assert.equal(await page.locator("[data-form-error]").isVisible(), true);
    await page.evaluate(() => {
      const form = document.getElementById("scope-planner-form");
      for (const radio of form.querySelectorAll("input[type=radio][required]")) radio.checked = true;
      for (const select of form.querySelectorAll("select[required]")) select.selectedIndex = 1;
      form.elements.web_app_count.value = "1";
      form.elements.api_group_count.value = "0";
      for (const group of form.querySelectorAll("[data-required-group]")) group.querySelector("input").checked = true;
      form.querySelector("input").dispatchEvent(new Event("change", { bubbles: true }));
    });
    for (let i = 0; i < 5; i++) await page.locator("[data-step]:visible [data-next]").click();
    await page.locator("[data-build-brief]").click();
    const downloadEvent = page.waitForEvent("download");
    await page.locator("[data-download]").click();
    const download = await downloadEvent;
    assert.match(download.suggestedFilename(), /\.pdf$/);
    assert.equal(await download.failure(), null);
    let bytes = Buffer.alloc(0);
    for await (const chunk of await download.createReadStream()) bytes = Buffer.concat([bytes, chunk]);
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
    assert.ok(bytes.length > 5000);
    pass("Planner validates incomplete answers and exports an actual PDF");

    const plain = await createContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const nojs = await plain.newPage();
    await nojs.goto(origin);
    assert.equal(await nojs.locator("h1").isVisible(), true);
    assert.equal(await nojs.locator(".nav-menu").isVisible(), true);
    assert.equal(await nojs.locator("main > section").count(), 10);
    assert.equal(await nojs.locator(RECORD).isVisible(), true);
    assert.equal(await nojs.locator(RECORD_LINKS).count(), 5);
    assert.equal(await nojs.locator(RECORD_LINKS).first().isVisible(), true);
    assert.equal(await nojs.locator(MOTION_CONTROLS).count(), 0);
    assert.equal(await nojs.locator('.service-row[href="/web-application-penetration-testing"]').isVisible(), true);
    assert.equal(await nojs.locator('.service-row[href="/api-penetration-testing"]').isVisible(), true);
    assert.equal(await nojs.locator('.service-row[href="/saas-penetration-testing"]').isVisible(), true);
    assert.ok(await nojs.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await nojs.locator('main a.btn-primary[href*="source=home-hero"]').click();
    await nojs.waitForURL("**/contact?**");
    assert.equal(await nojs.locator("form[data-lead-form]").isVisible(), true);
    pass("Without JavaScript the research record, mobile navigation, ten sections, and enquiry route remain usable");
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    console.log(`${passed} experience checks passed; no uncaught errors or external requests.`);
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
