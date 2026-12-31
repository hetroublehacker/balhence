(function () {
  "use strict";

  const config = window.BALHENCE_CONFIG || {};
  // Cache key for the on-demand search script and its generated index.
  const SEARCH_ASSET_VERSION = "20261230c";
  let analyticsEnabled = false;
  let closeNavigation = () => {};

  normalizeLegacyAddress();
  // Fixed editorial labels, not arbitrary query text or visitor identifiers.
  const enquirySources = new Set([
    "home-nav", "home-hero", "home-faq", "home-closing", "pricing",
    "web-pentest", "api-pentest", "saas-pentest", "services",
    "cloud-pentest", "network-pentest", "mobile-pentest", "code-review", "iso27001-pentest",
    "pentest-guides", "field-notes", "scope-planner", "sample-report",
    "draft-write-authorization", "session-authority-boundary",
    "private-response-cache-boundary", "server-owned-validation-rules",
    "evidence-gated-workflows", "how-to-scope-web-api-pentest",
    "what-good-pentest-report-includes", "saas-vapt-readiness-checklist",
    "web-api-pentest-cost-scope-guide", "ai-native-penetration-testing-human-validated",
    "soc2-pentest", "pci-pentest", "hipaa-pentest", "compliance-pentest",
    "ai-pentest", "ptaas-pentest",
    "does-soc-2-require-penetration-testing", "how-to-plan-llm-security-testing",
    "pci-segmentation-guide", "ptaas-vs-annual-penetration-test",
    "how-to-choose-a-penetration-testing-company", "mcp-server-security-testing",
    "startup-pentest", "vibe-coding-security-checklist",
    "prompt-injection-testing", "saas-tenant-isolation-testing",
    "ai-red-teaming-vs-penetration-testing", "black-box-vs-white-box-penetration-testing",
    "how-often-penetration-testing", "penetration-testing-attestation-letter",
    "api-penetration-testing-checklist", "penetration-testing-process-timeline",
    "penetration-testing-rfp-template", "bug-bounty-vs-penetration-testing",
    "about-hero", "about-bottom", "attack-path-pilot", "trust-standards", "contact-page", "nav-call",
    "async-export-authorization", "server-side-url-import",
    "ai-agent-mcp-root-rce", "mixed-batch-authorization", "research-archive",
    "current-password-null-bypass",
  ]);

  document.documentElement.classList.add("js");

  document.addEventListener("DOMContentLoaded", () => {
    setCurrentYear();
    setActiveNavigation();
    initSolutionsNavigation();
    initNavigation();
    initSiteSearch();
    initThemeSwitch();
    initSearchTargets();
    initHeader();
    initReveals();
    initLeadForms();
    initQueryPrefill();
    initAnalyticsConsent();
    initArticleSharing();
    initCodeCopy();
    initTrackedLinks();
  });

  function normalizeLegacyAddress() {
    const path = window.location.pathname;
    if (!path.endsWith(".html")) return;
    const cleanPath = path === "/index.html" ? "/" : path.slice(0, -5);
    window.history.replaceState(window.history.state, "", `${cleanPath}${window.location.search}${window.location.hash}`);
  }

  function setCurrentYear() {
    document.querySelectorAll("[data-current-year]").forEach((node) => {
      node.textContent = String(new Date().getFullYear());
    });
  }

  function setActiveNavigation() {
    const navigation = document.querySelector(".nav-shell");
    if (!navigation) return;
    const links = [...navigation.querySelectorAll("a[href]")];
    const current = links.find((link) => link.pathname === window.location.pathname);
    if (current) {
      current.setAttribute("aria-current", "page");
      current.closest("[data-solutions-menu]")?.classList.add("is-current-section");
      return;
    }
    const section = links.find((link) => link.dataset.nav && link.dataset.nav === document.body.dataset.page);
    section?.classList.add("is-current-section");
  }

  function initSolutionsNavigation() {
    const menus = [...document.querySelectorAll("[data-solutions-menu]")];
    document.addEventListener("click", (event) => {
      menus.forEach((menu) => {
        if (!menu.contains(event.target) || event.target.closest("a")) menu.open = false;
      });
    });
    document.addEventListener("focusin", (event) => {
      menus.forEach((menu) => {
        if (!menu.contains(event.target)) menu.open = false;
      });
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      const open = menus.find((menu) => menu.open);
      if (!open) return;
      event.preventDefault();
      open.open = false;
      open.querySelector("summary").focus();
    });
  }

  function initNavigation() {
    const toggle = document.querySelector("[data-menu-toggle]");
    const menu = document.querySelector("[data-menu]");
    if (!toggle || !menu) return;

    const mobileQuery = window.matchMedia("(max-width: 960px)");
    const isMobile = () => mobileQuery.matches;
    const backgroundState = new Map();

    const setOpen = (open, restoreFocus) => {
      const mobileOpen = Boolean(open && isMobile());
      menu.classList.toggle("is-open", mobileOpen);
      toggle.classList.toggle("is-open", mobileOpen);
      toggle.setAttribute("aria-expanded", String(mobileOpen));
      toggle.setAttribute("aria-label", mobileOpen ? "Close menu" : "Open menu");
      menu.inert = isMobile() && !mobileOpen;
      document.body.classList.toggle("menu-open", mobileOpen);
      if (mobileOpen) {
        document.querySelectorAll("main, .site-footer, .consent-banner").forEach((node) => {
          if (!backgroundState.has(node)) backgroundState.set(node, node.inert);
          node.inert = true;
        });
        const firstLink = menu.querySelector("a");
        window.requestAnimationFrame(() => {
          if (firstLink && toggle.getAttribute("aria-expanded") === "true") firstLink.focus();
        });
      } else {
        menu.querySelectorAll("[data-solutions-menu]").forEach((details) => { details.open = false; });
        backgroundState.forEach((inert, node) => { node.inert = inert; });
        backgroundState.clear();
        if (restoreFocus) toggle.focus();
      }
    };

    toggle.addEventListener("click", () => {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    menu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("keydown", (event) => {
      if (event.defaultPrevented) return;
      if (toggle.getAttribute("aria-expanded") !== "true") return;
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false, true);
      } else if (event.key === "Tab") {
        const controls = [...menu.querySelectorAll("a[href], summary, button:not([disabled])"), toggle]
          .filter((node) => node.getClientRects().length > 0);
        const first = controls[0];
        const last = controls[controls.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !controls.includes(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !controls.includes(active))) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    mobileQuery.addEventListener("change", () => setOpen(false));

    closeNavigation = () => {
      if (toggle.getAttribute("aria-expanded") === "true") setOpen(false);
    };
    setOpen(false);
  }

  // Search is an enhancement: the control exists only when this script runs,
  // and the dialog code and index load the first time it is opened.
  function initSiteSearch() {
    const menu = document.querySelector("[data-menu]");
    const toggle = document.querySelector("[data-menu-toggle]");
    const triggers = [...document.querySelectorAll("[data-search-open]")];
    const apple = /Mac|iPhone|iPad|iPod/.test(navigator.platform || "");

    if (menu) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "nav-search";
      button.dataset.searchOpen = "";
      button.setAttribute("aria-label", "Search the site");
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-keyshortcuts", apple ? "Meta+K" : "Control+K");
      const glyph = document.createElement("i");
      glyph.className = "search-glyph";
      glyph.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.className = "nav-search-label";
      label.textContent = "Search";
      const hint = document.createElement("kbd");
      hint.className = "nav-search-key";
      hint.setAttribute("aria-hidden", "true");
      hint.textContent = apple ? "Cmd K" : "Ctrl K";
      button.append(glyph, label, hint);
      menu.insertBefore(button, menu.querySelector(":scope > .btn"));
      triggers.push(button);
    }
    if (!triggers.length) return;

    let pending = null;
    const load = () => {
      if (window.BalhenceSearch) return Promise.resolve(window.BalhenceSearch);
      if (!pending) {
        pending = new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = `/search.js?v=${SEARCH_ASSET_VERSION}`;
          script.addEventListener("load", () => {
            if (window.BalhenceSearch) resolve(window.BalhenceSearch);
            else reject(new Error("Search did not initialize"));
          });
          script.addEventListener("error", () => {
            script.remove();
            reject(new Error("Search did not load"));
          });
          document.head.appendChild(script);
        }).catch((error) => {
          pending = null;
          throw error;
        });
      }
      return pending;
    };

    const open = (opener) => {
      // A control inside the open mobile menu cannot take focus back once the
      // menu closes, so return focus to the menu button instead.
      const fromOpenMenu = Boolean(opener && menu && menu.contains(opener)
        && toggle && toggle.getAttribute("aria-expanded") === "true");
      if (fromOpenMenu) closeNavigation();
      load()
        .then((search) => search.open(fromOpenMenu ? toggle : opener))
        .catch(() => {
          triggers.forEach((trigger) => {
            trigger.classList.add("is-unavailable");
            if (trigger.classList.contains("nav-search")) trigger.setAttribute("aria-label", "Search is unavailable. Select to retry.");
          });
        });
    };

    triggers.forEach((trigger) => {
      trigger.hidden = false;
      trigger.addEventListener("click", () => open(trigger));
      // Warm the script while the pointer approaches; the index waits for a real open.
      trigger.addEventListener("pointerenter", () => { load().catch(() => {}); }, { once: true });
    });

    document.addEventListener("keydown", (event) => {
      if (event.defaultPrevented || event.altKey || event.repeat) return;
      const key = (event.key || "").toLowerCase();
      const editable = event.target instanceof Element
        && event.target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])");
      const palette = key === "k" && !event.shiftKey && (apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey);
      const slash = key === "/" && !event.ctrlKey && !event.metaKey && !editable;
      if (!palette && !slash) return;
      const search = window.BalhenceSearch;
      const ownDialog = document.querySelector("dialog.site-search[open]");
      // Never stack search on another open modal dialog.
      if (!ownDialog && document.querySelector("dialog[open]")) return;
      event.preventDefault();
      if (ownDialog && search) {
        if (palette) search.close();
        return;
      }
      const active = document.activeElement;
      open(active instanceof HTMLElement && active !== document.body ? active : null);
    });
  }

  // Dark is the default theme. theme.js applies a stored light choice before
  // the first paint; this adds the switch, keeps the choice on this device and
  // follows a change made in another open tab. Only the light choice is stored.
  function initThemeSwitch() {
    const menu = document.querySelector("[data-menu]");
    if (!menu) return;
    const storageKey = "balhence_theme";
    const root = document.documentElement;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "theme-switch";
    button.dataset.themeSwitch = "";
    const glyph = document.createElement("i");
    glyph.className = "theme-glyph";
    glyph.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.className = "theme-switch-label";
    label.textContent = "Light theme";
    const state = document.createElement("span");
    state.className = "theme-switch-state";
    state.setAttribute("aria-hidden", "true");
    button.append(glyph, label, state);

    const apply = (light) => {
      if (light) root.setAttribute("data-theme", "light");
      else root.removeAttribute("data-theme");
      button.setAttribute("aria-pressed", String(light));
      state.textContent = light ? "On" : "Off";
      const scheme = document.querySelector('meta[name="color-scheme"]');
      if (scheme) scheme.setAttribute("content", light ? "light" : "dark");
      const color = document.querySelector('meta[name="theme-color"]');
      if (color) color.setAttribute("content", light ? "#ffffff" : "#0b0b0c");
    };
    const stored = () => {
      try { return localStorage.getItem(storageKey) === "light"; } catch (error) { return false; }
    };

    apply(root.getAttribute("data-theme") === "light");
    button.addEventListener("click", () => {
      const light = root.getAttribute("data-theme") !== "light";
      apply(light);
      try {
        if (light) localStorage.setItem(storageKey, "light");
        else localStorage.removeItem(storageKey);
      } catch (error) { /* The choice still holds for this page. */ }
    });
    window.addEventListener("storage", (event) => {
      if (event.key === storageKey || event.key === null) apply(stored());
    });
    menu.insertBefore(button, menu.querySelector(":scope > .btn"));
  }

  // Complete a search for a frequently asked question: open the matching
  // disclosure and bring it into view. The handoff is one fixed question
  // chosen from the published index, stored only until it is used.
  function initSearchTargets() {
    const storageKey = "balhence_search_target";
    const reveal = () => {
      let target = null;
      try {
        target = JSON.parse(sessionStorage.getItem(storageKey) || "null");
        // Keep a fresh handoff until its own page has loaded; drop anything else.
        const fresh = target && typeof target.question === "string" && Date.now() - Number(target.time) < 15000;
        if (fresh && target.path !== window.location.pathname) return;
        sessionStorage.removeItem(storageKey);
        if (!fresh) return;
      } catch (error) {
        return;
      }
      const item = [...document.querySelectorAll("details.faq-item")].find((details) => {
        const summary = details.querySelector("summary");
        return summary && summary.textContent.replace(/\s+/g, " ").trim() === target.question;
      });
      if (!item) return;
      item.open = true;
      const summary = item.querySelector("summary");
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Wait a frame so layout reflects the opened answer and any anchor jump.
      window.requestAnimationFrame(() => {
        item.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
        summary.focus({ preventScroll: true });
      });
    };
    reveal();
    document.addEventListener("balhence:search-target", reveal);
  }

  function initHeader() {
    const header = document.querySelector("[data-site-header]");
    if (!header) return;
    const update = () => header.classList.toggle("is-scrolled", window.scrollY > 12);
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  function initReveals() {
    const items = document.querySelectorAll("[data-reveal]");
    if (!items.length) return;

    const root = document.documentElement;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const slowUpdate = window.matchMedia("(update: slow)");
    const pending = new Set([...items].filter((item) => !item.classList.contains("is-visible")));
    let observer = null;

    const revealAll = () => {
      if (observer) observer.disconnect();
      observer = null;
      pending.clear();
      root.classList.remove("reveal-ready");
      items.forEach((item) => item.classList.add("is-visible"));
    };

    const reveal = (item) => {
      item.classList.add("is-visible");
      pending.delete(item);
      if (!observer) return;
      observer.unobserve(item);
      if (!pending.size) {
        observer.disconnect();
        observer = null;
      }
    };

    const revealFocusedAncestors = (target) => {
      if (!(target instanceof Element)) return;
      let item = target.closest("[data-reveal]");
      while (item) {
        reveal(item);
        item = item.parentElement && item.parentElement.closest("[data-reveal]");
      }
    };

    const motionIsLimited = () => reducedMotion.matches || slowUpdate.matches;

    if (!pending.size || motionIsLimited() || !("IntersectionObserver" in window)) {
      revealAll();
      return;
    }

    try {
      observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          reveal(entry.target);
        });
      }, { threshold: 0, rootMargin: "0px 0px 48px 0px" });

      root.classList.add("reveal-ready");
      pending.forEach((item) => observer.observe(item));
      revealFocusedAncestors(document.activeElement);
      document.addEventListener("focusin", (event) => revealFocusedAncestors(event.target));

      const onMotionChange = () => {
        if (motionIsLimited()) revealAll();
      };
      [reducedMotion, slowUpdate].forEach((query) => {
        if (typeof query.addEventListener === "function") {
          query.addEventListener("change", onMotionChange);
        } else if (typeof query.addListener === "function") {
          query.addListener(onMotionChange);
        }
      });
    } catch (error) {
      revealAll();
    }
  }

  function initQueryPrefill() {
    const service = new URLSearchParams(window.location.search).get("service");
    const select = document.querySelector("select[name='service']");
    if (!service || !select) return;
    const matchingOption = Array.from(select.options).find((option) => option.value === service);
    if (matchingOption) select.value = service;
  }

  function addAttribution(form) {
    const params = new URLSearchParams(window.location.search);
    const source = params.get("source");
    const values = {
      source_page: boundedText(window.location.pathname, 512),
      enquiry_source: enquirySources.has(source) ? source
        : params.get("utm_source") === "scope-builder" ? "scope-planner" : "unlabelled",
      referrer: boundedText(safeReferrer(), 512),
      utm_source: boundedText(params.get("utm_source") || "", 200),
      utm_medium: boundedText(params.get("utm_medium") || "", 200),
      utm_campaign: boundedText(params.get("utm_campaign") || "", 200),
    };

    Object.entries(values).forEach(([name, value]) => {
      let input = form.querySelector(`input[name="${name}"]`);
      if (!input) {
        input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        form.appendChild(input);
      }
      input.value = value;
    });
  }

  function boundedText(value, limit) {
    return String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, limit);
  }

  function safeReferrer() {
    if (!document.referrer) return "direct";
    try {
      const referrer = new URL(document.referrer);
      return referrer.origin === window.location.origin
        ? referrer.pathname
        : referrer.origin;
    } catch (error) {
      return "direct";
    }
  }

  function supportEmail() {
    const configured = config.company && config.company.email;
    return typeof configured === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configured)
      ? configured
      : "contact@balhence.com";
  }

  function showSendFailure(status, timedOut) {
    if (!status) return;
    const email = supportEmail();
    const link = document.createElement("a");
    link.href = `mailto:${email}`;
    link.textContent = email;
    const message = timedOut
      ? "Delivery could not be confirmed in time. Your details are still here. Retry, or email "
      : "The form could not send. Your details are still here. Retry, or email ";
    status.replaceChildren(document.createTextNode(message), link, document.createTextNode("."));
    status.classList.add("is-error");
    status.focus();
  }

  function initLeadForms() {
    document.querySelectorAll("form[data-lead-form]").forEach((form) => {
      addAttribution(form);
      const configuredEndpoint = config.forms && config.forms.endpoint;
      if (!form.getAttribute("action") && configuredEndpoint) {
        form.setAttribute("action", configuredEndpoint);
      }
      let submitting = false;

      form.addEventListener("submit", async (event) => {
        const endpoint = form.getAttribute("action");
        if (!endpoint || !window.fetch) return;

        event.preventDefault();
        if (submitting) return;
        submitting = true;
        form.setAttribute("aria-busy", "true");
        const button = form.querySelector("button[type='submit']");
        const status = form.parentElement.querySelector("[data-form-status]");
        const defaultContents = button
          ? Array.from(button.childNodes, (node) => node.cloneNode(true))
          : [];

        if (button) {
          button.disabled = true;
          button.textContent = "Sending...";
        }
        if (status) {
          status.className = "form-status";
          status.textContent = "Sending your request...";
        }

        const controller = new AbortController();
        let timedOut = false;
        const timeout = window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, 20000);
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: { Accept: "application/json" },
            body: new FormData(form),
            signal: controller.signal,
          });

          if (!response.ok) throw new Error("Submission failed");
          form.reset();
          if (status) {
            status.classList.add("is-success");
            const defaultMessage = "Thank you. Your request has been sent. We'll get back to you by email to talk through the project.";
            status.textContent = boundedText(form.dataset.successMessage || defaultMessage, 360).trim() || defaultMessage;
            status.focus();
          }
          trackEvent("generate_lead", { form_name: form.dataset.leadForm });
          document.dispatchEvent(new CustomEvent("balhence:form-success", {
            detail: { formName: form.dataset.leadForm || "" },
          }));
        } catch (error) {
          showSendFailure(status, timedOut);
        } finally {
          window.clearTimeout(timeout);
          submitting = false;
          form.removeAttribute("aria-busy");
          if (button) {
            button.disabled = false;
            button.replaceChildren(...defaultContents.map((node) => node.cloneNode(true)));
          }
        }
      });
    });
  }

  function initAnalyticsConsent() {
    const gaId = config.analytics && config.analytics.googleAnalyticsId;
    if (!gaId) return;
    const eligible = document.body.dataset.analytics !== "off";
    const storageKey = "balhence_analytics_consent";
    let choice = null;
    try {
      choice = localStorage.getItem(storageKey);
    } catch (error) {
      /* Consent can still be honored for this page when storage is unavailable. */
    }
    if (choice !== "accepted" && choice !== "declined") choice = null;

    const footer = document.querySelector(".footer-bottom");
    if (footer) {
      const preferences = document.createElement("button");
      preferences.type = "button";
      preferences.className = "analytics-preferences";
      preferences.dataset.analyticsPreferences = "";
      preferences.textContent = "Analytics preferences";
      footer.appendChild(preferences);
    }

    let banner = null;
    let opener = null;
    const closeBanner = () => {
      if (banner) banner.remove();
      banner = null;
      if (opener && opener.isConnected) opener.focus();
      opener = null;
    };
    const applyChoice = () => {
      if (choice === "accepted" && eligible) loadAnalytics(gaId);
      else disableAnalytics(gaId, choice !== "accepted");
    };
    const choose = (value) => {
      choice = value;
      try { localStorage.setItem(storageKey, value); } catch (error) { /* Honor the choice for this page. */ }
      applyChoice();
      closeBanner();
    };

    const showBanner = (source) => {
      if (banner) {
        banner.querySelector("button").focus();
        return;
      }
      opener = source || null;
      banner = document.createElement("aside");
      banner.className = "consent-banner";
      banner.setAttribute("aria-label", "Analytics preferences");

      const message = document.createElement("p");
      const current = choice === "accepted" ? "Currently accepted. " : choice === "declined" ? "Currently declined. " : "";
      message.append(document.createTextNode(`${current}Optional analytics helps us improve the site. Accept or decline at any time. `));
      const privacyLink = document.createElement("a");
      privacyLink.href = "/privacy";
      privacyLink.textContent = "Privacy details";
      message.append(privacyLink, document.createTextNode("."));

      const actions = document.createElement("div");
      actions.className = "consent-actions";
      const accept = document.createElement("button");
      accept.className = "btn btn-small btn-primary";
      accept.type = "button";
      accept.dataset.consentAccept = "";
      accept.textContent = "Accept";
      const decline = document.createElement("button");
      decline.className = "btn btn-small btn-quiet";
      decline.type = "button";
      decline.dataset.consentDecline = "";
      decline.textContent = "Decline";
      actions.append(accept, decline);
      if (source) {
        const close = document.createElement("button");
        close.className = "btn btn-small btn-quiet";
        close.type = "button";
        close.textContent = "Close";
        close.addEventListener("click", closeBanner);
        actions.appendChild(close);
      }
      banner.append(message, actions);
      document.body.appendChild(banner);
      accept.addEventListener("click", () => choose("accepted"));
      decline.addEventListener("click", () => choose("declined"));
      if (source) accept.focus();
    };

    document.querySelectorAll("[data-analytics-preferences]").forEach((control) => {
      control.addEventListener("click", () => showBanner(control));
    });
    window.addEventListener("storage", (event) => {
      if (event.key !== storageKey && event.key !== null) return;
      choice = event.newValue === "accepted" || event.newValue === "declined" ? event.newValue : null;
      applyChoice();
      closeBanner();
      if (!choice && eligible) showBanner();
    });
    applyChoice();
    if (!choice && eligible) showBanner();
  }

  function initArticleSharing() {
    const articleMeta = document.querySelector('meta[property="og:type"][content="article"]');
    const articleContent = document.querySelector(".article-content");
    if (!articleMeta || !articleContent || articleContent.querySelector("[data-article-share]")) return;

    const canonical = document.querySelector('link[rel="canonical"]');
    let articleUrl;
    try {
      articleUrl = new URL(canonical ? canonical.href : window.location.href);
    } catch (error) {
      return;
    }
    if (!/^https?:$/.test(articleUrl.protocol)) return;

    const title = document.querySelector('meta[property="og:title"]')?.content.trim()
      || document.querySelector("h1")?.textContent.trim()
      || document.title;
    const description = document.querySelector('meta[property="og:description"]')?.content.trim() || "";
    const canonicalUrl = articleUrl.href;
    const encodedUrl = encodeURIComponent(canonicalUrl);
    const encodedTitle = encodeURIComponent(title);
    const shareText = description ? `${title} - ${description}` : title;
    const networks = [
      ["linkedin", "LinkedIn", "in", `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`],
      ["x", "X", "X", `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`],
      ["facebook", "Facebook", "f", `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`],
      ["whatsapp", "WhatsApp", "WA", `https://wa.me/?text=${encodeURIComponent(`${title} ${canonicalUrl}`)}`],
      ["bluesky", "Bluesky", "BS", `https://bsky.app/intent/compose?text=${encodeURIComponent(`${title} ${canonicalUrl}`)}`],
    ];

    const section = document.createElement("section");
    section.className = "article-share";
    section.dataset.articleShare = "";
    section.setAttribute("aria-labelledby", "article-share-title");

    const intro = document.createElement("div");
    intro.className = "article-share-intro";
    const eyebrow = document.createElement("span");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = "Worth passing on?";
    const heading = document.createElement("h2");
    heading.id = "article-share-title";
    heading.textContent = "Share this article";
    const copy = document.createElement("p");
    copy.textContent = "Send the canonical link with its title, summary, and preview image.";
    intro.append(eyebrow, heading, copy);

    const menu = document.createElement("details");
    menu.className = "article-share-menu";
    const trigger = document.createElement("summary");
    trigger.className = "btn btn-primary article-share-trigger";
    const triggerLabel = document.createElement("span");
    triggerLabel.textContent = "Share article";
    const triggerMark = document.createElement("span");
    triggerMark.className = "article-share-trigger-mark";
    triggerMark.setAttribute("aria-hidden", "true");
    triggerMark.textContent = "+";
    trigger.append(triggerLabel, triggerMark);

    const panel = document.createElement("div");
    panel.className = "article-share-panel";
    const options = document.createElement("div");
    options.className = "article-share-options";
    options.setAttribute("role", "group");
    options.setAttribute("aria-label", "Ways to share this article");

    networks.forEach(([key, name, mark, href]) => {
      const link = document.createElement("a");
      link.className = "article-share-option";
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.referrerPolicy = "no-referrer";
      link.dataset.network = key;
      link.dataset.track = `share_${key}`;
      link.setAttribute("aria-label", `Share on ${name}`);
      const badge = document.createElement("span");
      badge.className = "article-share-badge";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = mark;
      const label = document.createElement("span");
      label.textContent = name;
      link.append(badge, label);
      options.appendChild(link);
    });

    if (typeof navigator.share === "function") {
      const nativeShare = document.createElement("button");
      nativeShare.className = "article-share-option";
      nativeShare.type = "button";
      nativeShare.setAttribute("aria-label", "Share with another app");
      const badge = document.createElement("span");
      badge.className = "article-share-badge";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = "...";
      const label = document.createElement("span");
      label.textContent = "More apps";
      nativeShare.append(badge, label);
      nativeShare.addEventListener("click", async () => {
        try {
          await navigator.share({ title, text: shareText, url: canonicalUrl });
          trackEvent("share", { method: "native", content_type: "article" });
        } catch (error) {
          if (error && error.name !== "AbortError") setShareStatus("Sharing is unavailable here. Choose a network instead.");
        }
      });
      options.appendChild(nativeShare);
    }

    const copyButton = document.createElement("button");
    copyButton.className = "article-share-option";
    copyButton.type = "button";
    copyButton.setAttribute("aria-label", "Copy article link");
    const copyBadge = document.createElement("span");
    copyBadge.className = "article-share-badge";
    copyBadge.setAttribute("aria-hidden", "true");
    copyBadge.textContent = "<>";
    const copyLabel = document.createElement("span");
    copyLabel.textContent = "Copy link";
    copyButton.append(copyBadge, copyLabel);
    options.appendChild(copyButton);

    const status = document.createElement("p");
    status.className = "article-share-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    let statusTimer = null;
    const setShareStatus = (message) => {
      window.clearTimeout(statusTimer);
      status.textContent = message;
      statusTimer = window.setTimeout(() => { status.textContent = ""; }, 5000);
    };
    const fallbackCopy = () => {
      const field = document.createElement("textarea");
      field.value = canonicalUrl;
      field.readOnly = true;
      field.className = "article-share-copy-field";
      document.body.appendChild(field);
      field.select();
      field.setSelectionRange(0, field.value.length);
      let copied = false;
      try { copied = document.execCommand("copy"); } catch (error) { copied = false; }
      field.remove();
      return copied;
    };
    copyButton.addEventListener("click", async () => {
      let copied = false;
      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(canonicalUrl);
          copied = true;
        } catch (error) {
          copied = false;
        }
      }
      if (!copied) copied = fallbackCopy();
      if (copied) {
        copyLabel.textContent = "Copied";
        setShareStatus("Article link copied.");
        trackEvent("share", { method: "copy", content_type: "article" });
        window.setTimeout(() => { copyLabel.textContent = "Copy link"; }, 3000);
      } else {
        setShareStatus("Copy is unavailable. Use your browser address bar instead.");
      }
    });

    panel.append(options, status);
    menu.append(trigger, panel);
    section.append(intro, menu);

    const insertionPoint = Array.from(articleContent.children).find((child) => (
      child.classList.contains("research-author-note")
      || child.classList.contains("article-cta")
      || child.classList.contains("research-topic-line")
    ));
    articleContent.insertBefore(section, insertionPoint || null);
  }

  // Code samples in articles get a copy control. The code itself stays plain
  // markup, so it reads, selects and prints the same without this script.
  function initCodeCopy() {
    const samples = document.querySelectorAll(".article-content pre");
    if (!samples.length) return;

    const status = document.createElement("p");
    status.className = "visually-hidden";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    document.body.appendChild(status);

    const legacyCopy = (text) => {
      const field = document.createElement("textarea");
      field.value = text;
      field.readOnly = true;
      field.className = "article-share-copy-field";
      document.body.appendChild(field);
      field.select();
      field.setSelectionRange(0, field.value.length);
      let copied = false;
      try { copied = document.execCommand("copy"); } catch (error) { copied = false; }
      field.remove();
      return copied;
    };

    samples.forEach((sample) => {
      const text = sample.textContent.replace(/\s+$/, "");
      const label = sample.dataset.copyLabel || "code sample";
      if (!text.trim() || sample.closest("[data-code-block]")) return;

      const block = document.createElement("div");
      block.className = "code-block";
      block.dataset.codeBlock = "";
      sample.parentNode.insertBefore(block, sample);
      block.appendChild(sample);

      const button = document.createElement("button");
      button.className = "code-copy";
      button.type = "button";
      button.textContent = "Copy";
      button.setAttribute("aria-label", `Copy ${label}`);
      block.appendChild(button);

      let resetTimer = null;
      button.addEventListener("click", async () => {
        let copied = false;
        if (navigator.clipboard && window.isSecureContext) {
          try {
            await navigator.clipboard.writeText(text);
            copied = true;
          } catch (error) {
            copied = false;
          }
        }
        if (!copied) copied = legacyCopy(text);
        window.clearTimeout(resetTimer);
        button.textContent = copied ? "Copied" : "Select and copy";
        button.classList.toggle("is-copied", copied);
        status.textContent = copied
          ? `${label.charAt(0).toUpperCase()}${label.slice(1)} copied.`
          : "Copy is unavailable. Select the text and copy it manually.";
        resetTimer = window.setTimeout(() => {
          button.textContent = "Copy";
          button.classList.remove("is-copied");
          status.textContent = "";
        }, 2400);
      });
    });
  }

  function disableAnalytics(gaId, clearCookies) {
    analyticsEnabled = false;
    window[`ga-disable-${gaId}`] = true;
    document.querySelectorAll("script[data-balhence-analytics]").forEach((script) => script.remove());
    if (!clearCookies) return;
    document.cookie.split(";").forEach((cookie) => {
      const name = cookie.split("=")[0].trim();
      if (!/^(_ga(?:_|$)|_gid$|_gat(?:_|$))/.test(name)) return;
      const expired = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
      document.cookie = expired;
      const labels = window.location.hostname.split(".");
      while (labels.length > 1) {
        document.cookie = `${expired}; domain=${labels.join(".")}`;
        labels.shift();
      }
    });
  }

  function loadAnalytics(gaId) {
    analyticsEnabled = true;
    window[`ga-disable-${gaId}`] = false;
    if (document.querySelector("script[data-balhence-analytics]")) return;
    window.dataLayer = window.dataLayer || [];
    if (!window.gtag) window.gtag = function () { if (analyticsEnabled) window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    const referrer = safeReferrer();
    window.gtag("config", gaId, {
      anonymize_ip: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: window.location.origin + window.location.pathname,
      page_referrer: referrer === "direct" ? ""
        : referrer.startsWith("/") ? window.location.origin + referrer : referrer,
    });

    const script = document.createElement("script");
    script.dataset.balhenceAnalytics = "";
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
    document.head.appendChild(script);
  }

  function initTrackedLinks() {
    document.querySelectorAll("[data-track]").forEach((element) => {
      element.addEventListener("click", () => {
        const destination = element.href ? new URL(element.href, window.location.href) : null;
        const requestsContact = destination && destination.origin === window.location.origin
          && (destination.pathname === "/contact" || destination.pathname === "/book-a-call");
        trackEvent(requestsContact ? "contact_intent" : "select_content", {
          content_type: "cta",
          content_id: element.dataset.track,
        });
      });
    });
  }

  function trackEvent(name, params) {
    if (analyticsEnabled && document.body.dataset.analytics !== "off" && typeof window.gtag === "function") {
      window.gtag("event", name, params || {});
    }
  }
})();
