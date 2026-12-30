/*
 * Balhence site search.
 *
 * Loaded on demand by app.js the first time a visitor opens search. The index
 * (search-index.json) is generated from the published pages by
 * scripts/build_site_data.py and fetched from this origin only. Queries stay
 * in the browser: nothing typed here is sent to a server or to analytics.
 */
(function () {
  "use strict";

  if (window.BalhenceSearch) return;

  const scriptUrl = document.currentScript && document.currentScript.src;
  let assetVersion = "";
  try {
    assetVersion = scriptUrl ? new URL(scriptUrl).searchParams.get("v") || "" : "";
  } catch (error) {
    assetVersion = "";
  }

  const RESULT_LIMIT = 8;
  const EXAMPLES = ["pricing", "SOC 2", "tenant isolation", "prompt injection", "re-test"];
  const TARGET_KEY = "balhence_search_target";
  const STOP_WORDS = new Set([
    "a", "an", "and", "any", "are", "can", "do", "does", "for", "get", "how", "i", "in", "is", "it",
    "many", "much", "my", "need", "of", "on", "or", "our", "should", "the", "there", "to", "we",
    "what", "when", "which", "will", "with", "you", "your",
  ]);
  // Buyer vocabulary mapped to the words the pages use.
  const SYNONYMS = {
    pentest: ["penetration"],
    pentests: ["penetration"],
    pentesting: ["penetration"],
    vapt: ["penetration", "vulnerability"],
    cost: ["pricing", "price"],
    costs: ["pricing", "price"],
    price: ["pricing", "cost"],
    prices: ["pricing", "cost"],
    quote: ["pricing", "proposal"],
    fee: ["pricing", "price"],
    fees: ["pricing", "price"],
    llm: ["ai"],
    genai: ["ai", "llm"],
    chatbot: ["ai", "llm"],
    retest: ["re-test"],
    retesting: ["re-test"],
    authz: ["authorization"],
    authn: ["authentication"],
    k8s: ["kubernetes"],
    multitenant: ["tenant"],
    "multi-tenant": ["tenant"],
    soc2: ["soc 2"],
    pci: ["pci dss"],
    idors: ["idor"],
    report: ["reporting"],
    reports: ["report"],
    duration: ["working days", "how long"],
    timeline: ["working days", "how long"],
  };

  // "How much does a pentest cost?" should open the price list. A narrower
  // question, such as "soc 2 cost", still finds its own answer first.
  const PRICE_WORDS = new Set(["cost", "costs", "price", "prices", "pricing", "fee", "fees", "quote", "quotes"]);
  const GENERAL_WORDS = new Set(["pentest", "pentests", "pentesting", "penetration", "test", "tests", "testing", "vapt"]);

  let dialog = null;
  let input = null;
  let notice = null;
  let list = null;
  let extras = null;
  let status = null;
  let entries = null;
  let suggested = [];
  let loadState = "idle";
  let options = [];
  let activeIndex = -1;
  let returnTarget = null;
  let statusTimer = 0;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function isWordCharacter(character) {
    return /[a-z0-9]/.test(character || "");
  }

  // Words must begin with the token: "long" should not match "belonged".
  function startsWord(text, token) {
    let index = text.indexOf(token);
    while (index >= 0) {
      if (!isWordCharacter(text[index - 1])) return 1;
      index = text.indexOf(token, index + 1);
    }
    return 0;
  }

  function tokenize(query) {
    const words = query.toLowerCase().split(/\s+/)
      .map((word) => word.replace(/^[^a-z0-9$]+|[^a-z0-9+]+$/g, ""))
      .filter(Boolean);
    const meaningful = words.filter((word) => !STOP_WORDS.has(word));
    return meaningful.length ? meaningful : words;
  }

  function prepare(entry) {
    return {
      entry,
      title: entry.t.toLowerCase(),
      keywords: (entry.k || "").toLowerCase(),
      text: `${entry.d || ""} ${entry.p || ""}`.toLowerCase(),
    };
  }

  function scoreToken(item, token) {
    return startsWord(item.title, token) * 12
      + startsWord(item.keywords, token) * 5
      + startsWord(item.text, token) * 3;
  }

  function search(query) {
    const phrase = query.toLowerCase().replace(/\s+/g, " ").trim();
    const tokens = tokenize(phrase);
    if (!tokens.length) return [];
    const asksForPrices = tokens.some((token) => PRICE_WORDS.has(token))
      && tokens.every((token) => PRICE_WORDS.has(token) || GENERAL_WORDS.has(token));
    const ranked = [];
    for (const item of entries) {
      let total = 0;
      let matchedAll = true;
      for (const token of tokens) {
        let best = scoreToken(item, token);
        for (const alternative of SYNONYMS[token] || []) {
          best = Math.max(best, scoreToken(item, alternative) * 0.8);
        }
        if (!best) {
          matchedAll = false;
          break;
        }
        total += best;
      }
      if (!matchedAll) continue;
      if (item.title.includes(phrase)) total += 14;
      if (asksForPrices && item.entry.u === "/pricing") total += 40;
      if (item.title.startsWith(phrase)) total += 8;
      total += Math.max(0, 5 - item.title.length / 14);
      if (item.entry.s === "FAQ") total *= 0.85;
      ranked.push({ entry: item.entry, score: total });
    }
    ranked.sort((a, b) => b.score - a.score || a.entry.t.length - b.entry.t.length || a.entry.t.localeCompare(b.entry.t));
    return ranked.slice(0, RESULT_LIMIT).map((result) => result.entry);
  }

  // Wrap matched words in <mark> using text nodes only.
  function highlighted(text, tokens) {
    const fragment = document.createDocumentFragment();
    const lower = text.toLowerCase();
    const ranges = [];
    for (const token of tokens) {
      for (const needle of [token].concat(SYNONYMS[token] || [])) {
        let index = lower.indexOf(needle);
        while (index >= 0) {
          if (!isWordCharacter(lower[index - 1])) ranges.push([index, index + needle.length]);
          index = lower.indexOf(needle, index + 1);
        }
      }
    }
    ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let cursor = 0;
    for (const [start, end] of ranges) {
      if (start < cursor) continue;
      if (start > cursor) fragment.append(text.slice(cursor, start));
      fragment.append(element("mark", "", text.slice(start, end)));
      cursor = end;
    }
    if (cursor < text.length) fragment.append(text.slice(cursor));
    return fragment;
  }

  // An FAQ result should land on its question, not the top of a long page.
  // The chosen question (never the typed query) is handed to app.js through
  // sessionStorage, which opens and scrolls to it after navigation.
  function rememberTarget(entry) {
    if (entry.s !== "FAQ") return;
    try {
      sessionStorage.setItem(TARGET_KEY, JSON.stringify({ path: entry.u.split("#")[0], question: entry.t, time: Date.now() }));
    } catch (error) {
      /* Without storage the visitor still lands on the right page. */
    }
  }

  function setActive(index, reveal) {
    activeIndex = options.length ? (index + options.length) % options.length : -1;
    options.forEach((option, position) => {
      const selected = position === activeIndex;
      option.classList.toggle("is-active", selected);
      option.setAttribute("aria-selected", String(selected));
    });
    if (activeIndex < 0) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    input.setAttribute("aria-activedescendant", options[activeIndex].id);
    if (reveal) options[activeIndex].scrollIntoView({ block: "nearest" });
  }

  function announce(message) {
    window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => { status.textContent = message; }, 250);
  }

  function option(entry, tokens, position) {
    const link = element("a", "site-search-option");
    link.id = `site-search-option-${position}`;
    link.href = entry.u;
    link.tabIndex = -1;
    link.setAttribute("role", "option");
    link.setAttribute("aria-selected", "false");
    const main = element("span", "site-search-option-main");
    const title = element("span", "site-search-option-title");
    title.append(highlighted(entry.t, tokens));
    main.append(title);
    if (entry.d) main.append(element("span", "site-search-option-text", entry.d));
    const tag = element("span", "site-search-tag", entry.s);
    link.append(main, tag);
    link.addEventListener("pointermove", () => {
      if (options[activeIndex] !== link) setActive(options.indexOf(link), false);
    });
    link.addEventListener("click", () => {
      rememberTarget(entry);
      close();
      // Same-page results do not reload, so ask app.js to reveal the target now.
      window.setTimeout(() => document.dispatchEvent(new CustomEvent("balhence:search-target")), 0);
    });
    return link;
  }

  function examples() {
    const row = element("div", "site-search-examples");
    row.append(element("span", "", "Try"));
    EXAMPLES.forEach((example) => {
      const chip = element("button", "site-search-example", example);
      chip.type = "button";
      chip.addEventListener("click", () => {
        input.value = example;
        render();
        input.focus();
      });
      row.append(chip);
    });
    return row;
  }

  function render() {
    const query = input.value.trim();
    notice.replaceChildren();
    list.replaceChildren();
    extras.replaceChildren();
    options = [];
    activeIndex = -1;
    input.removeAttribute("aria-activedescendant");
    list.hidden = true;
    notice.hidden = false;

    if (loadState === "loading" || loadState === "idle") {
      notice.textContent = "Loading the search index...";
      return;
    }
    if (loadState === "failed") {
      notice.append("Search could not load. Browse ");
      [["/services", "services"], ["/blog", "guides"], ["/blogs", "research"]].forEach(([href, label], index, all) => {
        const link = element("a", "", label);
        link.href = href;
        notice.append(link, index < all.length - 2 ? ", " : index === all.length - 2 ? " or " : " instead.");
      });
      announce("Search could not load.");
      return;
    }

    const tokens = tokenize(query.toLowerCase());
    const results = query ? search(query) : suggested;
    if (query && !results.length) {
      notice.textContent = `No matches for "${query.slice(0, 60)}". Try a broader term such as "pricing", "API" or "report".`;
      extras.append(examples());
      announce("No results.");
      return;
    }
    if (query) notice.hidden = true;
    else notice.textContent = "Suggested";
    list.hidden = false;
    results.forEach((entry, position) => {
      const node = option(entry, query ? tokens : [], position);
      options.push(node);
      list.append(node);
    });
    if (query) {
      setActive(0, false);
      announce(`${results.length} result${results.length === 1 ? "" : "s"}.`);
    } else {
      extras.append(examples());
      announce("");
    }
    list.parentElement.scrollTop = 0;
  }

  function loadIndex() {
    if (loadState === "loading" || loadState === "ready") return;
    loadState = "loading";
    const url = `/search-index.json${assetVersion ? `?v=${encodeURIComponent(assetVersion)}` : ""}`;
    fetch(url, { credentials: "same-origin" })
      .then((response) => {
        if (!response.ok) throw new Error("Search index unavailable");
        return response.json();
      })
      .then((data) => {
        if (!data || !Array.isArray(data.entries)) throw new Error("Search index malformed");
        const usable = data.entries.filter((entry) => entry && typeof entry.u === "string" && entry.u.startsWith("/")
          && !entry.u.startsWith("//") && typeof entry.t === "string" && typeof entry.s === "string");
        entries = usable.map(prepare);
        // Pages are listed before their questions, so the first entry for a path is the page.
        const byPath = new Map();
        usable.forEach((entry) => {
          if (!byPath.has(entry.u)) byPath.set(entry.u, entry);
        });
        suggested = (Array.isArray(data.suggested) ? data.suggested : []).map((path) => byPath.get(path)).filter(Boolean);
        loadState = "ready";
      })
      .catch(() => {
        loadState = "failed";
      })
      .finally(() => {
        if (dialog && dialog.open) render();
      });
  }

  function keyHint(label, iconClass) {
    const key = element("kbd", "", iconClass ? "" : label);
    if (iconClass) key.append(element("i", `ui-icon ui-icon-arrow ${iconClass}`));
    return key;
  }

  function build() {
    dialog = element("dialog", "site-search");
    dialog.setAttribute("aria-label", "Search Balhence");

    const shell = element("div", "site-search-shell");
    const field = element("div", "site-search-field");
    field.append(element("i", "search-glyph"));
    field.firstChild.setAttribute("aria-hidden", "true");

    input = element("input", "site-search-input");
    input.type = "text";
    input.id = "site-search-input";
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-label", "Search services, pricing, guides and research");
    input.setAttribute("aria-expanded", "true");
    input.setAttribute("aria-controls", "site-search-results");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("autocomplete", "off");
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("enterkeyhint", "go");
    input.setAttribute("inputmode", "search");
    input.spellcheck = false;
    input.maxLength = 80;
    input.placeholder = "Search services, pricing, guides and research";

    const closeButton = element("button", "site-search-close", "Esc");
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Close search");
    closeButton.addEventListener("click", () => close());
    field.append(input, closeButton);

    const body = element("div", "site-search-body");
    notice = element("p", "site-search-note");
    list = element("div", "site-search-results");
    list.id = "site-search-results";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "Search results");
    extras = element("div", "site-search-extras");
    body.append(notice, list, extras);

    status = element("p", "visually-hidden");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const foot = element("div", "site-search-foot");
    foot.setAttribute("aria-hidden", "true");
    const move = element("span");
    move.append(keyHint("Up", "ui-icon-up"), keyHint("Down", "ui-icon-down"), " to move");
    const open = element("span");
    open.append(keyHint("Enter"), " to open");
    const privacy = element("span", "site-search-private", "Searches stay in your browser.");
    foot.append(move, open, privacy);

    shell.append(field, body, status, foot);
    dialog.append(shell);
    document.body.append(dialog);

    input.addEventListener("input", render);
    input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (!options.length) return;
        event.preventDefault();
        setActive(activeIndex + (event.key === "ArrowDown" ? 1 : -1), true);
      } else if (event.key === "Enter") {
        const target = options[activeIndex];
        if (!target) return;
        event.preventDefault();
        target.click();
      }
    });
    // A click on the backdrop lands on the dialog element itself.
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) close();
    });
    dialog.addEventListener("close", () => {
      document.documentElement.classList.remove("search-open");
      const target = returnTarget;
      returnTarget = null;
      if (target && target.isConnected && target.getClientRects().length) target.focus();
    });
  }

  function open(opener) {
    if (!dialog) build();
    if (dialog.open) {
      input.focus();
      return;
    }
    returnTarget = opener instanceof HTMLElement ? opener : null;
    loadIndex();
    document.documentElement.classList.add("search-open");
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    render();
    input.focus();
    input.select();
  }

  function close() {
    if (!dialog || !dialog.open) return;
    if (typeof dialog.close === "function") dialog.close();
    else {
      dialog.removeAttribute("open");
      dialog.dispatchEvent(new Event("close"));
    }
  }

  window.BalhenceSearch = { open, close };
})();
