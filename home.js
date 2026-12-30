(() => {
  "use strict";
  // Homepage motion: a short entrance for the headline and for each section as it
  // scrolls into view. The page is complete and readable without this file.
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const slow = matchMedia("(update: slow)");
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const animations = new Set();
  // Cache event values instead of reading MediaQueryList.matches later: the
  // change events below are the single source of truth for the preference.
  let deviceReduced = reduced.matches;
  let deviceSlow = slow.matches;
  const canMove = () => !(deviceReduced || deviceSlow || saveData);

  function updateMotion() {
    const enabled = canMove();
    root.classList.toggle("home-motion", enabled);
    root.classList.toggle("is-motion-paused", !enabled || document.hidden);
    if (!enabled) {
      animations.forEach(animation => animation.cancel());
      animations.clear();
    }
  }

  if ("IntersectionObserver" in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        reveal.unobserve(entry.target);
        if (!canMove() || !entry.target.animate || entry.target.contains(document.activeElement)) continue;
        const animation = entry.target.animate(
          [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "translateY(0)" }],
          { duration: 380, easing: "cubic-bezier(.22,1,.36,1)" }
        );
        animations.add(animation);
        animation.finished.catch(() => {}).finally(() => animations.delete(animation));
      }
    }, { threshold: 0, rootMargin: "0px 0px 48px 0px" });
    document.querySelectorAll("[data-home-reveal]").forEach(node => reveal.observe(node));
  }

  reduced.addEventListener("change", event => {
    deviceReduced = event.matches;
    updateMotion();
  });
  slow.addEventListener("change", event => {
    deviceSlow = event.matches;
    updateMotion();
  });
  // Keyboard focus must never land on something that is still fading in.
  document.addEventListener("focusin", event => {
    animations.forEach(animation => {
      if (animation.effect?.target?.contains(event.target)) {
        animation.cancel();
        animations.delete(animation);
      }
    });
  });
  document.addEventListener("visibilitychange", () => {
    root.classList.toggle("is-motion-paused", !canMove() || document.hidden);
    animations.forEach(animation => document.hidden ? animation.pause() : animation.play());
  });
  addEventListener("pageshow", updateMotion);
  updateMotion();
  if (canMove() && window.scrollY < 10) {
    root.classList.add("home-intro");
    setTimeout(() => root.classList.remove("home-intro"), 500);
  }
})();
