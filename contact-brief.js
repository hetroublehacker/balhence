(function () {
  "use strict";

  const SESSION_KEY = "balhence_scope_brief_v1";
  const SCHEMA_VERSION = 1;
  const MAX_BRIEF_LENGTH = 16000;

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    const form = document.querySelector("form[data-lead-form='scope_request']");
    const shell = form && form.closest(".lead-form-shell");
    const handoff = document.querySelector("[data-scope-brief-handoff]");
    if (!form || !shell || !handoff) return;

    // An explicit service choice must not inherit an unrelated web/API brief.
    // Leave it saved so returning to the planner handoff still works.
    const requestedService = new URLSearchParams(window.location.search).get("service");
    const serviceControl = form.elements.namedItem("service");
    const knownService = serviceControl && Array.from(serviceControl.options).some((option) => option.value === requestedService);
    if (requestedService && requestedService !== "web-api" && knownService) return;

    const stored = readTransferredBrief();
    if (!stored.found) return;

    if (!stored.value) {
      showTransferNotice(shell, stored.reason);
      return;
    }

    const payload = stored.value;
    handoff.querySelector("[data-scope-recommendation]").textContent = payload.recommendation;
    handoff.querySelector("[data-scope-window]").textContent = payload.indicativeWindow;
    handoff.querySelector("[data-scope-brief-text]").textContent = payload.brief;

    const attachment = document.createElement("fieldset");
    attachment.hidden = true;
    addHiddenField(attachment, "generated_scope_brief", payload.brief);
    addHiddenField(attachment, "scope_recommendation", payload.recommendation);
    addHiddenField(attachment, "scope_indicative_window", payload.indicativeWindow);
    addHiddenField(attachment, "scope_brief_created_at", payload.createdAt);
    addHiddenField(attachment, "scope_brief_version", String(payload.version));
    form.appendChild(attachment);

    const coveredFields = ["website", "service", "deadline", "business_trigger"]
      .map((name) => form.elements.namedItem(name));

    function displayBrief(attached) {
      for (const control of coveredFields) {
        control.disabled = attached;
        control.closest(".field").hidden = attached;
      }
      handoff.hidden = !attached;
    }

    displayBrief(true);

    function detach() {
      removeStoredBrief();
      attachment.remove();
      displayBrief(false);
      handoff.querySelector("[data-scope-brief-text]").textContent = "";
    }

    const clear = handoff.querySelector("[data-clear-scope-brief]");
    if (clear) {
      clear.addEventListener("click", () => {
        if (form.hasAttribute("aria-busy")) return;
        detach();
        const status = shell.querySelector("[data-form-status]");
        status.className = "form-status";
        status.textContent = "Brief removed. Your contact details are still here.";
        form.elements.namedItem("service").focus();
      });
    }

    document.addEventListener("balhence:form-success", (event) => {
      if (!event.detail || event.detail.formName !== "scope_request") return;
      if (attachment.isConnected) detach();
    });
  }

  function readTransferredBrief() {
    let raw;
    try { raw = sessionStorage.getItem(SESSION_KEY); } catch (error) { return { found: false }; }
    if (!raw) return { found: false };

    let payload;
    try { payload = JSON.parse(raw); } catch (error) {
      removeStoredBrief();
      return { found: true, reason: "We couldn't open your saved brief. You can fill in this form or return to the planner and create it again." };
    }

    const expiresAt = Date.parse(payload && payload.expiresAt);
    const valid = payload &&
      payload.version === SCHEMA_VERSION &&
      payload.source === "scope-builder" &&
      typeof payload.createdAt === "string" &&
      typeof payload.recommendation === "string" && payload.recommendation.length <= 120 &&
      typeof payload.indicativeWindow === "string" && payload.indicativeWindow.length <= 120 &&
      typeof payload.brief === "string" && payload.brief.length > 0 && payload.brief.length <= MAX_BRIEF_LENGTH &&
      Number.isFinite(expiresAt);

    if (!valid) {
      removeStoredBrief();
      return { found: true, reason: "Your saved brief is missing some details. You can fill in this form or create a new brief in the planner." };
    }

    if (expiresAt <= Date.now()) {
      removeStoredBrief();
      return { found: true, reason: "Your brief expired after two hours. You can create it again in the planner or fill in this form." };
    }

    return { found: true, value: payload };
  }

  function addHiddenField(parent, name, value) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    parent.appendChild(input);
  }

  function removeStoredBrief() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (error) { /* Storage may be unavailable. */ }
  }

  function showTransferNotice(shell, message) {
    const notice = document.createElement("p");
    notice.className = "scope-transfer-notice";
    notice.setAttribute("role", "status");
    notice.textContent = message;
    shell.prepend(notice);
  }
})();
