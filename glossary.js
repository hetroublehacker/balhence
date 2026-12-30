/*
 * Glossary filter. The terms are ordinary markup and remain readable, linkable
 * and printable without this file; it only narrows what is shown.
 */
(() => {
  "use strict";

  const tools = document.querySelector("[data-glossary-tools]");
  const input = document.querySelector("[data-glossary-filter]");
  const status = document.querySelector("[data-glossary-status]");
  const empty = document.querySelector("[data-glossary-empty]");
  const reset = document.querySelector("[data-glossary-reset]");
  if (!tools || !input || !status || !empty || !reset) return;

  const normalize = (value) => value.toLowerCase().replace(/\s+/g, " ").trim();
  const terms = [...document.querySelectorAll("[data-glossary-term]")].map((node) => (
    { node, text: normalize(node.textContent) }
  ));
  const groups = [...document.querySelectorAll("[data-glossary-group]")];
  const total = terms.length;

  function apply() {
    const words = normalize(input.value).split(" ").filter(Boolean);
    let shown = 0;
    terms.forEach((term) => {
      const match = words.every((word) => term.text.includes(word));
      term.node.hidden = !match;
      if (match) shown += 1;
    });
    groups.forEach((group) => {
      group.hidden = !group.querySelector("[data-glossary-term]:not([hidden])");
    });
    empty.hidden = shown > 0;
    reset.hidden = !words.length;
    status.textContent = words.length ? `${shown} of ${total} terms` : `${total} terms`;
  }

  // A link to one term must always show it, whatever was typed earlier.
  function showTarget() {
    let identifier = window.location.hash.slice(1);
    try {
      identifier = decodeURIComponent(identifier);
    } catch (error) {
      /* Use the raw fragment when it is not valid percent-encoding. */
    }
    const target = identifier ? document.getElementById(identifier) : null;
    if (!target || !(target.hidden || target.closest("[hidden]"))) return;
    input.value = "";
    apply();
    target.scrollIntoView({ block: "start" });
  }

  tools.hidden = false;
  tools.addEventListener("submit", (event) => event.preventDefault());
  reset.addEventListener("click", () => {
    input.value = "";
    apply();
    input.focus();
  });
  input.addEventListener("input", apply);
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !input.value) return;
    event.preventDefault();
    input.value = "";
    apply();
  });
  window.addEventListener("hashchange", showTarget);
  apply();
})();
