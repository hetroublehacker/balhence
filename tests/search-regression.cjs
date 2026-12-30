#!/usr/bin/env node
"use strict";

// Run with: node tests/search-regression.cjs
// Optional local browser checks for the site search, the glossary filter, the
// article code-copy control and the 404 page. Requires Playwright + Chromium.
// Only the local preview receives requests.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const net = require("node:net");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const DIALOG = "dialog.site-search";
const INPUT = "#site-search-input";
const OPTION = ".site-search-option";
const ARTICLE = "/insights/async-export-authorization";

async function availablePort() {
  const probe = net.createServer();
  await new Promise(resolve => probe.listen(0, "127.0.0.1", resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  return port;
}

async function main() {
  const port = await availablePort();
  const origin = `http://127.0.0.1:${port}`;
  const server = spawn(process.platform === "win32" ? "python" : "python3", ["serve.py", "--port", String(port)], { cwd: ROOT, stdio: "ignore" });
  let browser;
  let passed = 0;
  const pass = name => { console.log(`PASS ${name}`); passed++; };
  const errors = [];
  const missing = [];
  const external = [];

  try {
    for (let attempt = 0; attempt < 40; attempt++) {
      try {
        await new Promise((resolve, reject) => {
          const socket = net.connect(port, "127.0.0.1", () => { socket.end(); resolve(); });
          socket.once("error", reject);
        });
        break;
      } catch { /* Preview is starting. */ }
      if (attempt === 39) throw new Error("Preview did not start");
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    browser = await chromium.launch({ headless: true });

    async function createContext(options = {}) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", ...options });
      await context.route("**/*", route => {
        if (new URL(route.request().url()).origin === origin) return route.continue();
        external.push(route.request().url());
        return route.abort();
      });
      context.on("page", page => {
        page.on("pageerror", error => errors.push(`${new URL(page.url()).pathname}: ${error.message}`));
        page.on("response", response => {
          if (response.status() >= 400 && new URL(response.url()).origin === origin && !new URL(response.url()).pathname.startsWith("/missing-")) {
            missing.push(response.url());
          }
        });
      });
      await context.addInitScript(() => {
        try { localStorage.setItem("balhence_analytics_consent", "declined"); } catch { /* No storage in about:blank. */ }
      });
      return context;
    }
    const search = async (page, query) => {
      await page.locator(INPUT).fill(query);
      await page.waitForFunction(() => {
        const note = document.querySelector(".site-search-note");
        return document.querySelector(".site-search-option") || (note && !note.hidden && /No matches/.test(note.textContent));
      });
    };
    const titles = page => page.locator(`${OPTION} .site-search-option-title`).allInnerTexts();
    const focused = (page, selector) => page.evaluate(value => Boolean(document.activeElement && document.activeElement.matches(value)), selector);

    const context = await createContext();
    const page = await context.newPage();
    page.setDefaultTimeout(6000);

    // The dialog code and its index are requested on demand, not with every page.
    const requested = [];
    page.on("request", request => requested.push(new URL(request.url()).pathname));
    await page.goto(`${origin}/services`);
    await page.evaluate(() => document.fonts.ready);
    const trigger = page.locator(".nav-menu > [data-search-open]");
    assert.equal(await trigger.count(), 1);
    assert.equal(await trigger.evaluate(node => node.tagName), "BUTTON");
    assert.equal(await trigger.getAttribute("aria-label"), "Search the site");
    assert.equal(await trigger.getAttribute("aria-haspopup"), "dialog");
    assert.deepEqual(await page.locator(".nav-menu").evaluate(menu => ["ul", "[data-search-open]", "[data-theme-switch]", ".btn-primary"].map(part => [...menu.children].findIndex(node => node.matches(part)))), [0, 1, 2, 3],
      "The links come first, then search, the theme switch and the call button");
    assert.equal(requested.includes("/search.js"), false);
    assert.equal(requested.includes("/search-index.json"), false);
    assert.equal(await page.locator(DIALOG).count(), 0);
    pass("One labelled search button joins the header and nothing is downloaded until it is used");

    await trigger.click();
    await page.locator(`${DIALOG}[open]`).waitFor();
    await page.locator(OPTION).first().waitFor();
    assert.equal(await focused(page, INPUT), true);
    assert.equal(await page.locator(INPUT).getAttribute("role"), "combobox");
    assert.equal(await page.locator("#site-search-results").getAttribute("role"), "listbox");
    assert.equal((await page.locator(".site-search-note").innerText()).trim(), "Suggested");
    assert.ok((await titles(page)).includes("Penetration testing pricing"));
    assert.equal(requested.filter(pathname => pathname === "/search.js").length, 1);
    assert.equal(requested.filter(pathname => pathname === "/search-index.json").length, 1);
    await page.keyboard.press("Escape");
    await page.locator(`${DIALOG}[open]`).waitFor({ state: "detached" }).catch(() => {});
    assert.equal(await page.locator(DIALOG).evaluate(node => node.open), false);
    assert.equal(await focused(page, ".nav-menu > [data-search-open]"), true, "Closing returns focus to the control that opened search");
    pass("The dialog opens with suggestions, focuses its field and returns focus on Escape");

    await page.keyboard.press("Control+k");
    await page.locator(`${DIALOG}[open]`).waitFor();
    assert.equal(await focused(page, INPUT), true);
    await page.keyboard.press("Control+k");
    assert.equal(await page.locator(DIALOG).evaluate(node => node.open), false, "The shortcut also closes the dialog");
    await page.locator("h1").click();
    await page.keyboard.press("/");
    await page.locator(`${DIALOG}[open]`).waitFor();
    assert.equal(await page.locator(INPUT).inputValue(), "", "The slash that opens search is not typed into it");
    await page.keyboard.press("Escape");
    assert.equal(requested.filter(pathname => pathname === "/search-index.json").length, 1, "The index is fetched once per page");
    pass("Ctrl+K and slash open search from the page without stacking or refetching");

    await page.keyboard.press("Control+k");
    await search(page, "are taxes included");
    assert.equal((await titles(page))[0], "Are taxes included?");
    assert.equal(await page.locator(`${OPTION}[aria-selected="true"]`).count(), 1);
    assert.equal(await page.locator(INPUT).getAttribute("aria-activedescendant"), await page.locator(OPTION).first().getAttribute("id"));
    await search(page, "how much does a pentest cost");
    const costResults = await titles(page);
    assert.equal(costResults[0], "Penetration testing pricing", "The pricing page answers a cost question before any single FAQ");
    assert.ok(costResults.length > 1 && costResults.length <= 8);
    await search(page, "soc 2 pentest cost");
    assert.equal((await titles(page))[0], "How much does a SOC 2 penetration test cost?", "A specific cost question finds its own answer first");
    await search(page, "how much does a pentest cost");
    await page.keyboard.press("ArrowDown");
    assert.equal(await page.locator(INPUT).getAttribute("aria-activedescendant"), await page.locator(OPTION).nth(1).getAttribute("id"));
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    assert.equal(await page.locator(INPUT).getAttribute("aria-activedescendant"), await page.locator(OPTION).last().getAttribute("id"), "Arrow keys wrap");
    assert.equal(await focused(page, INPUT), true, "Arrow keys move the active option, not keyboard focus");
    await search(page, "idor");
    assert.ok((await titles(page)).some(title => /^IDOR \(insecure direct object reference\)$/.test(title)));
    await search(page, "zzzzqq");
    assert.equal(await page.locator(OPTION).count(), 0);
    assert.match(await page.locator(".site-search-note").innerText(), /No matches for "zzzzqq"/);
    await page.locator(".site-search-example", { hasText: "SOC 2" }).click();
    await page.locator(OPTION).first().waitFor();
    assert.match((await titles(page)).join(" | "), /SOC 2/);
    assert.equal(await page.evaluate(() => /[?&](q|query|search)=/.test(location.search)), false, "Queries never enter the address");
    pass("Results rank pages, questions and glossary terms; arrows wrap; empty searches suggest examples");

    await search(page, "are taxes included");
    await page.keyboard.press("Enter");
    await page.waitForURL(`${origin}/pricing#pricing-faq`);
    await page.waitForFunction(() => document.activeElement && document.activeElement.tagName === "SUMMARY");
    assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), "Are taxes included?");
    assert.deepEqual(
      await page.locator("#pricing-faq details.faq-item").evaluateAll(nodes => nodes.filter(node => node.open).map(node => node.querySelector("summary").textContent.trim())),
      ["Are taxes included?"],
    );
    assert.equal(await page.evaluate(() => sessionStorage.getItem("balhence_search_target")), null, "The hand-off is used once");
    // A result on the page already open reveals its answer without a reload.
    await page.keyboard.press("Control+k");
    await search(page, "automated scan for less");
    assert.equal((await titles(page))[0], "Can I buy an automated scan for less?");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement && document.activeElement.textContent.trim() === "Can I buy an automated scan for less?");
    assert.equal(await page.locator(DIALOG).evaluate(node => node.open), false);
    pass("Choosing a question opens and focuses that answer, across pages and on the same page");

    await page.keyboard.press("Control+k");
    await search(page, "tenant isolation");
    const glossaryResult = page.locator(`${OPTION}[href="/glossary#term-tenant-isolation"]`);
    assert.equal(await glossaryResult.count(), 1);
    await glossaryResult.click();
    await page.waitForURL(`${origin}/glossary#term-tenant-isolation`);
    const term = page.locator("#term-tenant-isolation");
    assert.equal(await term.evaluate(node => node.matches(":target")), true);
    assert.equal((await term.locator("dt").innerText()).trim(), "Tenant isolation");
    await page.waitForFunction(() => {
      const bounds = document.querySelector("#term-tenant-isolation").getBoundingClientRect();
      const header = document.querySelector(".site-header").getBoundingClientRect();
      return bounds.top >= header.bottom - 1 && bounds.top < innerHeight - 60;
    });
    pass("A glossary result lands on its definition below the fixed header");

    // Glossary filter (the page is already open).
    const terms = page.locator("[data-glossary-term]");
    const total = await terms.count();
    assert.ok(total >= 80);
    assert.equal(await page.locator("[data-glossary-tools]").isVisible(), true);
    assert.equal((await page.locator("[data-glossary-status]").innerText()).trim(), `${total} terms`);
    const filter = page.locator("[data-glossary-filter]");
    await filter.fill("  PROMPT   injection ");
    const shown = await page.locator("[data-glossary-term]:visible").count();
    assert.ok(shown >= 1 && shown < 12, `Expected a narrow match, saw ${shown}`);
    assert.equal(await page.locator("#term-prompt-injection").isVisible(), true);
    assert.equal(await page.locator("#term-scope").isVisible(), false);
    assert.equal((await page.locator("[data-glossary-status]").innerText()).trim(), `${shown} of ${total} terms`);
    assert.equal(await page.locator("#buying").isVisible(), false, "Groups without a match are hidden with their heading");
    await page.keyboard.press("/");
    await page.waitForTimeout(150);
    assert.equal(await page.locator(`${DIALOG}[open]`).count(), 0, "Typing a slash in a field must not open search");
    assert.match(await filter.inputValue(), /\/$/, "The slash is typed into the field instead");
    await filter.fill("zzzzqq");
    assert.equal(await page.locator("[data-glossary-term]:visible").count(), 0);
    assert.equal(await page.locator("[data-glossary-empty]").isVisible(), true);
    await page.locator("[data-glossary-reset]").click();
    assert.equal(await page.locator("[data-glossary-term]:visible").count(), total);
    assert.equal(await page.locator("[data-glossary-empty]").isVisible(), false);
    assert.equal(await focused(page, "[data-glossary-filter]"), true);
    await filter.fill("cvss");
    assert.equal(await page.locator("#term-scope").isVisible(), false);
    await page.evaluate(() => { location.hash = "#term-scope"; });
    await page.waitForFunction(() => document.querySelector("#term-scope").getClientRects().length > 0);
    assert.equal(await filter.inputValue(), "", "A link to a filtered-out term clears the filter");
    assert.equal(await page.locator("[data-glossary-term]:visible").count(), total);
    pass("The glossary filter narrows by every word, reports counts, recovers from no matches and never hides a linked term");

    for (const width of [320, 390, 768, 961, 1100, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ["/glossary", "/services", "/404"]) {
        await page.goto(`${origin}${route === "/404" ? "/missing-page" : route}`);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${route} overflows at ${width}px`);
        assert.equal(await page.locator("h1").count(), 1);
        if (width > 960) {
          const fits = await page.evaluate(() => {
            const shell = document.querySelector(".nav-shell").getBoundingClientRect();
            const edges = [...document.querySelectorAll(".nav-menu > *")].map(node => node.getBoundingClientRect());
            return edges.every(box => box.left >= shell.left - 1 && box.right <= shell.right + 1)
              && edges.every((box, index) => index === 0 || box.left >= edges[index - 1].right - 1);
          });
          assert.equal(fits, true, `Header controls collide on ${route} at ${width}px`);
        }
      }
    }
    pass("Glossary, services and the 404 page fit phone to desktop widths with the search control in the header");

    await page.setViewportSize({ width: 1440, height: 900 });
    const notFound = await page.goto(`${origin}/missing-page`);
    assert.equal(notFound.status(), 404);
    const recovery = page.locator("main [data-search-open]");
    assert.equal(await recovery.isVisible(), true);
    await recovery.click();
    await page.locator(`${DIALOG}[open]`).waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await focused(page, "main [data-search-open]"), true);
    assert.ok(await page.locator('.not-found-links a[href="/glossary"]').isVisible());
    pass("The 404 page offers search and popular destinations");
    await context.close();

    const mobile = await createContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const phone = await mobile.newPage();
    phone.setDefaultTimeout(6000);
    await phone.goto(`${origin}/services`);
    assert.equal(await phone.locator("[data-menu] [data-search-open]").isVisible(), false);
    await phone.locator("[data-menu-toggle]").click();
    const menuSearch = phone.locator("[data-menu] [data-search-open]");
    assert.equal(await menuSearch.isVisible(), true);
    const target = await menuSearch.boundingBox();
    assert.ok(target.height >= 44, "The mobile search control needs a comfortable touch target");
    await menuSearch.click();
    await phone.locator(`${DIALOG}[open]`).waitFor();
    assert.equal(await phone.locator("[data-menu-toggle]").getAttribute("aria-expanded"), "false", "Opening search closes the menu behind it");
    const sheet = await phone.locator(".site-search-shell").boundingBox();
    assert.ok(sheet.x >= 0 && sheet.x + sheet.width <= 391 && sheet.width >= 340, "The dialog uses the phone width without overflowing it");
    await phone.locator(INPUT).fill("re-test");
    await phone.locator(OPTION).first().waitFor();
    assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await phone.locator(".site-search-close").click();
    await phone.waitForFunction(() => document.activeElement && document.activeElement.matches("[data-menu-toggle]"));
    pass("On a phone, search opens from the menu, fits the screen and hands focus back to the menu button");
    await mobile.close();

    const reading = await createContext();
    await reading.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
    const article = await reading.newPage();
    article.setDefaultTimeout(6000);
    await article.goto(`${origin}${ARTICLE}`);
    const samples = await article.locator(".article-content pre").count();
    assert.ok(samples >= 1);
    assert.equal(await article.locator(".article-content .code-block > pre").count(), samples);
    assert.equal(await article.locator(".code-block > .code-copy").count(), samples);
    const copy = article.locator(".code-block > .code-copy").first();
    assert.equal(await copy.getAttribute("aria-label"), "Copy code sample");
    await copy.focus();
    await article.keyboard.press("Enter");
    await article.waitForFunction(() => document.querySelector(".code-copy").textContent === "Copied");
    const expected = await article.locator(".code-block > pre").first().evaluate(node => node.textContent.replace(/\s+$/, ""));
    assert.equal(await article.evaluate(() => navigator.clipboard.readText()), expected);
    assert.doesNotMatch(expected, /Copy/, "The control's own label is not part of what it copies");
    assert.ok(await article.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    pass("Every article code sample has a keyboard-usable copy control that copies the exact sample");
    await reading.close();

    const plain = await createContext({ javaScriptEnabled: false });
    const nojs = await plain.newPage();
    await nojs.goto(`${origin}/glossary`);
    assert.equal(await nojs.locator("[data-search-open]").count(), 0, "No dead search control without JavaScript");
    assert.equal(await nojs.locator("[data-glossary-tools]").isVisible(), false);
    assert.ok(await nojs.locator("[data-glossary-term]:visible").count() >= 80);
    await nojs.goto(`${origin}/glossary#term-idor`);
    assert.equal(await nojs.locator("#term-idor").evaluate(node => node.matches(":target")), true);
    await nojs.goto(`${origin}/missing-page`);
    assert.equal(await nojs.locator("main [data-search-open]").isVisible(), false);
    assert.equal(await nojs.locator('main a[href="/"]').isVisible(), true);
    await nojs.goto(`${origin}${ARTICLE}`);
    assert.equal(await nojs.locator(".code-copy").count(), 0);
    assert.ok(await nojs.locator(".article-content pre").count() >= 1);
    pass("Without JavaScript the glossary, deep links, 404 recovery links and code samples still work, with no dead controls");
    await plain.close();

    assert.deepEqual(errors, []);
    assert.deepEqual(missing, []);
    assert.deepEqual(external, []);
    console.log(`${passed} search and reference checks passed; no page errors, missing assets, or external requests.`);
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
