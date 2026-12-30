(function () {
  "use strict";

  /*
   * Progressive motion for Balhence: a reading-progress line and a short entrance
   * for content as it scrolls into view. No content or interaction depends on
   * this file. See motion.css for the data hooks and opt-out behavior.
   */

  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const slowUpdate = window.matchMedia("(update: slow)");
  const cleanups = [];
  const shownItems = new WeakSet();
  let deviceReduced = reducedMotion.matches;
  let deviceSlow = slowUpdate.matches;
  let progressNode = null;
  let revealObserver = null;
  let scrollFrame = 0;

  const onReady = (callback) => {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", callback, { once: true });
      return;
    }
    callback();
  };

  const listen = (target, type, handler, options, group = cleanups) => {
    target.addEventListener(type, handler, options);
    group.push(() => target.removeEventListener(type, handler, options));
  };

  const isMotionAllowed = () => !deviceReduced && !deviceSlow;

  const isOptedOut = (element) => Boolean(element.closest('[data-motion="none"]'));

  const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

  function markShown(item, immediate = false) {
    shownItems.add(item);
    if (item.hasAttribute("data-reveal")) item.classList.add("is-visible");
    if (item.hasAttribute("data-motion-reveal")) item.classList.add("is-motion-visible");
    if (immediate) item.classList.remove("motion-entrance");
    if (revealObserver) revealObserver.unobserve(item);
  }

  function prepareEntrance(item) {
    if (shownItems.has(item) || item.matches(".is-visible, .is-motion-visible")) {
      markShown(item, true);
      return;
    }
    if (isMotionAllowed() && !isOptedOut(item)) item.classList.add("motion-entrance");
  }

  function revealFocusedAncestors(target) {
    if (!(target instanceof Element)) return;
    let item = target.closest("[data-reveal], [data-motion-reveal]");
    while (item) {
      item.classList.add("motion-focus-visible");
      markShown(item, true);
      item = item.parentElement && item.parentElement.closest("[data-reveal], [data-motion-reveal]");
    }
  }

  function addAutomaticHooks() {
    const staggerGroups = document.querySelectorAll([
      "[data-motion-stagger]",
      ".hero-grid",
      ".trigger-grid",
      ".service-grid",
      ".package-grid",
      ".coverage-grid",
      ".principle-grid",
      ".process-grid",
      ".insight-grid",
      ".proof-grid",
      ".offer-lists",
      ".transparency-box",
    ].join(","));

    staggerGroups.forEach((group) => {
      if (isOptedOut(group)) return;
      Array.from(group.children).forEach((item, index) => {
        if (!item.matches("[data-reveal], [data-motion-reveal]")) return;
        item.classList.add("motion-stagger-item");
        item.style.setProperty("--motion-delay", `${Math.min(index * 45, 180)}ms`);
        prepareEntrance(item);
      });
    });

    const manualRevealSelectors = [
      ".proof-grid > .proof-item",
      ".deliverable-list > li",
      ".offer-facts > div",
      ".contact-expectations > li",
      ".article-content > .article-callout",
      ".article-content > .article-checklist",
      ".article-content > .article-cta",
    ].join(",");

    document.querySelectorAll(manualRevealSelectors).forEach((item, index) => {
      if (isOptedOut(item) || item.hasAttribute("data-reveal")) return;
      item.setAttribute("data-motion-reveal", "");
      item.style.setProperty("--motion-delay", `${(index % 5) * 45}ms`);
    });
  }

  function initReveals() {
    const items = document.querySelectorAll("[data-motion-reveal]");
    if (!items.length) return;

    if (!("IntersectionObserver" in window)) {
      items.forEach((item) => markShown(item, true));
      return;
    }

    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        markShown(entry.target);
      });
    }, {
      threshold: 0,
      rootMargin: "0px 0px 48px 0px",
    });

    items.forEach((item) => {
      if (isOptedOut(item)) {
        markShown(item, true);
        return;
      }
      prepareEntrance(item);
      if (!shownItems.has(item)) revealObserver.observe(item);
    });
    cleanups.push(() => revealObserver && revealObserver.disconnect());
  }

  function initScrollProgress() {
    const main = document.querySelector("main");
    if (!main) return;

    progressNode = document.createElement("div");
    progressNode.className = "motion-progress";
    progressNode.setAttribute("aria-hidden", "true");
    document.body.appendChild(progressNode);

    const update = () => {
      scrollFrame = 0;
      if (document.hidden || !progressNode) return;

      const scrollRange = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const progress = scrollRange > 0 ? clamp(window.scrollY / scrollRange, 0, 1) : 0;
      progressNode.hidden = scrollRange < 48;
      progressNode.style.transform = `scaleX(${progress.toFixed(4)})`;
    };

    const requestUpdate = () => {
      if (!scrollFrame) scrollFrame = window.requestAnimationFrame(update);
    };

    update();
    listen(window, "scroll", requestUpdate, { passive: true });
    listen(window, "resize", requestUpdate, { passive: true });
    cleanups.push(() => {
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
      progressNode && progressNode.remove();
      progressNode = null;
    });
  }

  function initVisibilityHandling() {
    const onVisibilityChange = () => {
      root.classList.toggle("motion-paused", document.hidden);
      root.classList.toggle("is-motion-paused", document.hidden || !isMotionAllowed());
      if (document.hidden) {
        if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
        scrollFrame = 0;
        return;
      }
      window.dispatchEvent(new Event("resize"));
    };
    onVisibilityChange();
    listen(document, "visibilitychange", onVisibilityChange);
  }

  function destroy() {
    while (cleanups.length) {
      const cleanup = cleanups.pop();
      try { cleanup(); } catch (error) { /* Motion cleanup must never block the page. */ }
    }
    if (revealObserver) revealObserver.disconnect();
    revealObserver = null;
    if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
    root.classList.remove("motion-capable", "motion-paused");
    document.querySelectorAll(".motion-entrance.is-visible, .motion-entrance.is-motion-visible").forEach((item) => markShown(item, true));
  }

  function start() {
    destroy();
    addAutomaticHooks();
    root.classList.toggle("is-motion-paused", !isMotionAllowed() || document.hidden);
    if (!isMotionAllowed()) {
      root.classList.add("motion-reduced");
      document.querySelectorAll("[data-reveal], [data-motion-reveal]").forEach((item) => markShown(item, true));
      return;
    }

    root.classList.remove("motion-reduced");
    root.classList.add("motion-capable");
    initReveals();
    initScrollProgress();
    initVisibilityHandling();
    revealFocusedAncestors(document.activeElement);
  }

  onReady(() => {
    document.addEventListener("focusin", (event) => revealFocusedAncestors(event.target));
    document.addEventListener("animationend", (event) => {
      if (event.animationName !== "motion-item-in" || !(event.target instanceof Element)) return;
      if (event.target.classList.contains("motion-entrance")) markShown(event.target, true);
    });
    start();
    const restart = () => {
      deviceReduced = reducedMotion.matches;
      deviceSlow = slowUpdate.matches;
      start();
    };
    if (typeof reducedMotion.addEventListener === "function") {
      reducedMotion.addEventListener("change", restart);
      slowUpdate.addEventListener("change", restart);
    } else {
      reducedMotion.addListener(restart);
      slowUpdate.addListener(restart);
    }
    window.addEventListener("pagehide", (event) => {
      if (!event.persisted) destroy();
    });
  });
})();
