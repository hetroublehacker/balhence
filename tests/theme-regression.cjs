#!/usr/bin/env node
"use strict";
// Dark default, light switch and logo checks. Requires Playwright + Chromium; no external traffic.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const net = require("node:net");
const { chromium } = require("playwright");

const INK = "rgb(11, 11, 12)";
const WHITE = "rgb(255, 255, 255)";
const SWITCH = "[data-theme-switch]";
const PAGES = ["/", "/web-application-penetration-testing", "/insights/mcp-server-security-testing", "/research/crlf-injection-playbook", "/contact", "/404"];

const look = page => page.evaluate(() => ({
  ground: getComputedStyle(document.body).backgroundColor,
  text: getComputedStyle(document.querySelector("h1")).color,
  scheme: getComputedStyle(document.documentElement).colorScheme,
  bar: document.querySelector('meta[name="theme-color"]').content,
  stored: localStorage.getItem("balhence_theme"),
}));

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
    const errors = [];
    async function createContext(options = {}) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", ...options });
      await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      await context.addInitScript(() => {
        try { localStorage.setItem("balhence_analytics_consent", "declined"); } catch { /* No storage on the initial blank page. */ }
      });
      context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
      return context;
    }

    for (const colorScheme of ["light", "dark"]) {
      const context = await createContext({ colorScheme });
      const page = await context.newPage();
      for (const route of PAGES) {
        await page.goto(`${origin}${route}`);
        assert.deepEqual(await look(page), { ground: INK, text: "rgb(244, 244, 242)", scheme: "dark", bar: "#0b0b0c", stored: null }, `${route} on a device set to ${colorScheme}`);
      }
      await context.close();
    }
    pass("Every kind of page opens dark on a first visit, whatever the device prefers");

    const context = await createContext();
    const page = await context.newPage();
    await page.goto(origin);
    const control = page.locator(SWITCH);
    assert.equal(await control.count(), 1);
    assert.equal(await control.getAttribute("aria-pressed"), "false");
    assert.match(await control.innerText(), /Light theme/);
    await control.focus();
    await page.keyboard.press("Enter");
    assert.deepEqual(await look(page), { ground: WHITE, text: INK, scheme: "light", bar: "#ffffff", stored: "light" });
    assert.equal(await control.getAttribute("aria-pressed"), "true");
    pass("The header switch turns on the light theme from the keyboard");

    // theme.js runs before the stylesheet, so the choice is in place before anything is painted.
    await context.addInitScript(() => {
      const seen = window.__themeAtHead = [];
      new MutationObserver(() => {
        if (document.querySelector('link[rel="stylesheet"]') && !seen.length) seen.push(document.documentElement.dataset.theme || "dark");
      }).observe(document, { childList: true, subtree: true });
    });
    for (const route of PAGES.slice(1)) {
      await page.goto(`${origin}${route}`);
      assert.equal((await look(page)).ground, WHITE, route);
      assert.deepEqual(await page.evaluate(() => window.__themeAtHead), ["light"], `${route} should not flash dark first`);
    }
    pass("The light choice holds on other pages and is applied before they are painted");

    const other = await context.newPage();
    await other.goto(`${origin}/pricing`);
    assert.equal((await look(other)).ground, WHITE);
    await other.locator(SWITCH).click();
    assert.deepEqual(await look(other), { ground: INK, text: "rgb(244, 244, 242)", scheme: "dark", bar: "#0b0b0c", stored: null });
    await page.waitForFunction(() => document.documentElement.dataset.theme !== "light");
    assert.equal(await page.locator(SWITCH).getAttribute("aria-pressed"), "false");
    await context.close();
    pass("Going back to dark removes the stored choice, and other open tabs follow");

    const phone = await createContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const phonePage = await phone.newPage();
    await phonePage.goto(`${origin}/services`);
    await phonePage.locator("[data-menu-toggle]").click();
    const row = phonePage.locator(SWITCH);
    await row.scrollIntoViewIfNeeded();
    const box = await row.boundingBox();
    assert.ok(box.height >= 44 && box.width > 300, "The switch is a full-width row in the phone menu");
    assert.match(await row.innerText(), /Light theme\s*Off/);
    await row.tap();
    assert.match(await row.innerText(), /Light theme\s*On/);
    assert.equal((await look(phonePage)).ground, WHITE);
    await phone.close();
    pass("The phone menu shows the switch as a labelled row with its state");

    const blocked = await createContext();
    await blocked.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Blocked", "SecurityError"); } });
    });
    const blockedPage = await blocked.newPage();
    await blockedPage.goto(`${origin}/about`);
    const ground = () => blockedPage.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.equal(await ground(), INK);
    await blockedPage.locator(SWITCH).click();
    assert.equal(await ground(), WHITE);
    await blocked.close();
    const plain = await createContext({ javaScriptEnabled: false });
    const plainPage = await plain.newPage();
    await plainPage.goto(origin);
    assert.equal(await plainPage.locator(SWITCH).count(), 0, "Without JavaScript there is no dead control");
    assert.match(await plainPage.locator("h1").innerText(), /Penetration testing\s+for the age of\s+AI-driven attacks\./i);
    await plain.close();
    pass("The switch works with storage blocked, and the page needs no JavaScript to be dark");

    for (const theme of ["dark", "light"]) {
      const themed = await createContext();
      if (theme === "light") await themed.addInitScript(() => { try { localStorage.setItem("balhence_theme", "light"); } catch { /* Blank page. */ } });
      const themedPage = await themed.newPage();
      await themedPage.goto(origin);
      for (const selector of [".record-list a", ".record-foot a", ".home-audit-link", ".audit-guide-links a", ".note-row"]) {
        const target = themedPage.locator(selector).first();
        await target.scrollIntoViewIfNeeded();
        await target.hover();
        await themedPage.waitForTimeout(220);
        // Whatever sits directly on the highlighter must be ink.
        const wrong = await target.evaluate(node => [node, ...node.querySelectorAll("*")].filter(part => {
          if (![...part.childNodes].some(child => child.nodeType === 3 && child.textContent.trim())) return false;
          let ground = part;
          while (ground && getComputedStyle(ground).backgroundColor === "rgba(0, 0, 0, 0)") ground = ground.parentElement;
          return ground && getComputedStyle(ground).backgroundColor === "rgb(246, 239, 58)" && getComputedStyle(part).color !== "rgb(11, 11, 12)";
        }).map(part => part.textContent.trim()));
        assert.deepEqual(wrong, [], `${selector} in the ${theme} theme`);
      }
      const marks = [];
      for (const route of PAGES) {
        await themedPage.goto(`${origin}${route}`);
        marks.push(...await themedPage.locator(".brand").evaluateAll(brands => brands.map(brand => {
          const mark = brand.querySelector(".brand-mark"), tile = getComputedStyle(mark), word = getComputedStyle(brand);
          return JSON.stringify([brand.textContent, tile.backgroundImage.replace(/^.*\//, ""), tile.backgroundColor, tile.boxShadow, mark.getBoundingClientRect().width, word.fontFamily, word.fontSize, word.fontWeight, word.letterSpacing, word.columnGap]);
        })));
      }
      assert.ok(marks.length > PAGES.length, "Both the header and the footer logo were compared");
      assert.equal(new Set(marks).size, 1, `The logo differs between places in the ${theme} theme`);
      await themedPage.emulateMedia({ media: "print" });
      assert.equal(await themedPage.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--paper").trim()), "#ffffff", `Printing from the ${theme} theme uses paper`);
      await themed.close();
    }
    pass("Highlighted rows stay readable, the header and footer logos match, and printing uses paper in both themes");

    const ctf = await createContext();
    const ctfPage = await ctf.newPage();
    const failed = [];
    ctfPage.on("console", message => { if (message.type() === "error") failed.push(message.text()); });
    await ctfPage.goto(`${origin}/ctf`);
    await ctfPage.waitForLoadState("networkidle");
    const drawn = await ctfPage.locator(".term-logo svg use").evaluateAll(parts => parts.map(part => part.getBoundingClientRect()).filter(part => part.width > 5 && part.height > 5).length);
    assert.equal(drawn, 3, "The letter, slash and wordmark are all drawn");
    assert.deepEqual(failed, []);
    await ctf.close();
    pass("The CTF page shows the same logo");

    assert.deepEqual(errors, []);
    console.log(`${passed} theme and logo checks passed.`);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.kill();
  }
})();
