(function () {
  "use strict";

  const ready = (callback) => {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", callback, { once: true });
    else callback();
  };

  function validBookingUrl(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
    } catch (error) {
      return null;
    }
  }

  function currentMinuteInZone(zone) {
    if (!zone) return "";
    try {
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      });
      const parts = Object.fromEntries(formatter.formatToParts(new Date()).map(({ type, value }) => [type, value]));
      return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
    } catch {
      // Visitors can also describe their time zone in their own words.
      return "";
    }
  }

  ready(() => {
    const timezone = document.querySelector("[data-timezone]");
    if (timezone) {
      try {
        const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (detected) timezone.defaultValue = detected;
      } catch (error) {
        /* The field stays editable if the browser cannot detect a zone. */
      }
      const preferences = timezone.form.querySelectorAll("[data-preferred-time]");
      const refreshMinimum = () => {
        const minimum = currentMinuteInZone(timezone.value.trim());
        for (const input of preferences) input.min = minimum;
      };
      refreshMinimum();
      timezone.addEventListener("input", refreshMinimum);
      timezone.form.addEventListener("focusin", refreshMinimum);
      timezone.form.addEventListener("reset", () => queueMicrotask(refreshMinimum));
    }

    const calendarLink = document.querySelector("[data-live-calendar]");
    const configured = window.BALHENCE_CONFIG && window.BALHENCE_CONFIG.calendar;
    const bookingUrl = validBookingUrl(configured && configured.bookingUrl);
    if (!calendarLink || !bookingUrl) return;
    calendarLink.href = bookingUrl;
    calendarLink.hidden = false;
  });
})();
