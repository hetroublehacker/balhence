// Dark is the default theme. This file is the only script the pages load in
// <head>: it runs before the first paint, so a reader who chose the light theme
// never sees the dark one flash first. app.js adds the switch that sets the choice.
(function () {
  "use strict";

  let choice = null;
  try {
    choice = window.localStorage.getItem("balhence_theme");
  } catch (error) {
    // Storage can be blocked. The default theme still applies.
  }
  if (choice !== "light") return;

  document.documentElement.setAttribute("data-theme", "light");
  const scheme = document.querySelector('meta[name="color-scheme"]');
  if (scheme) scheme.setAttribute("content", "light");
  const color = document.querySelector('meta[name="theme-color"]');
  if (color) color.setAttribute("content", "#ffffff");
})();
