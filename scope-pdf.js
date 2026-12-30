(function () {
  "use strict";

  // The PDF library is useful only once a brief exists, so it is not loaded with
  // the page. Its address and integrity hash stay in the HTML beside this script.
  const library = document.currentScript ? { ...document.currentScript.dataset } : {};
  let loading = null;

  function load() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    if (!loading) {
      loading = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = library.pdfLibrary;
        script.integrity = library.pdfIntegrity;
        script.onload = () => resolve();
        script.onerror = () => {
          loading = null; // allow another attempt after a dropped connection
          script.remove();
          reject(new Error("The local PDF library did not load."));
        };
        document.head.appendChild(script);
      });
    }
    return loading;
  }

  const PAGE = Object.freeze({ width: 210, height: 297, margin: 16, contentBottom: 276 });
  const COLORS = Object.freeze({
    night: [11, 11, 12],
    nightTwo: [22, 22, 24],
    ink: [11, 11, 12],
    inkSoft: [43, 43, 46],
    muted: [92, 92, 96],
    mutedDark: [169, 169, 173],
    line: [216, 216, 211],
    lineDark: [66, 66, 68],
    paper: [255, 255, 255],
    paperDeep: [244, 244, 241],
    white: [255, 255, 255],
    mark: [246, 239, 58],
    markEdge: [84, 84, 85],
    warningPaper: [255, 247, 231],
    warningInk: [111, 72, 18],
  });
  // The outlines of logo-lockup.svg, which scripts/build-brand-icons.py builds.
  const LOGO = Object.freeze({
    tile: 512,
    width: 2009,
    letter: "M126 136L213 136C266 136 294 160 294 199C294 223 279 244 257 251C289 259 307 280 307 310C307 354 276 378 221 378L126 378L126 136ZM177 185L177 230L212 230C233 230 244 221 244 207C244 193 233 185 212 185L177 185ZM177 273L177 329L220 329C244 329 256 319 256 302C256 285 243 273 220 273L177 273Z",
    slash: "M348 128L393 128L326 384L281 384L348 128Z",
    wordmark: "M720 364L720 148L821 148C838 148 852 153 863 163C873 173 878 187 878 203C878 214 876 223 872 230C869 236 864 241 858 244C852 247 846 249 839 250L839 252C844 252 849 253 854 254C860 256 865 259 870 263C874 267 878 272 881 279C884 285 886 293 886 302C886 314 883 324 879 334C874 343 867 350 859 356C850 361 841 364 830 364ZM761 272L761 329L818 329C823 329 828 329 832 327C835 325 838 322 840 319C842 315 843 311 843 306L843 295C843 290 842 286 840 282C838 279 835 276 832 274C828 273 823 272 818 272ZM761 183L761 238L812 238C817 238 821 237 825 235C828 233 831 231 833 227C835 224 835 220 835 215L835 205C835 201 835 196 833 193C831 190 828 187 825 185C821 183 817 183 812 183ZM1061 364L1039 364C1033 364 1028 363 1023 360C1018 357 1015 353 1012 348C1010 343 1008 336 1008 329L1008 325L1018 336L1007 336C1004 347 999 355 990 360C982 365 972 368 960 368C943 368 930 364 922 355C913 346 908 335 908 320C908 309 911 300 916 293C922 285 930 280 940 276C950 272 963 271 978 271L1005 271L1005 259C1005 250 1003 243 998 238C993 233 985 230 975 230C966 230 958 232 952 236C947 240 942 245 938 251L915 230C920 220 928 213 938 207C948 201 961 199 978 199C999 199 1016 204 1028 214C1039 224 1045 238 1045 256L1045 333L1061 333ZM1005 294L980 294C969 294 961 296 956 300C951 303 948 308 948 314L948 320C948 326 951 331 955 334C959 338 965 339 973 339C979 339 984 338 989 337C994 335 998 332 1001 329C1004 325 1005 321 1005 316ZM1150 364L1129 364C1116 364 1106 361 1099 354C1093 347 1089 338 1089 325L1089 135L1129 135L1129 333L1150 333ZM1177 364L1177 135L1216 135L1216 229L1218 229C1221 221 1226 213 1234 207C1241 201 1251 199 1263 199C1280 199 1293 204 1302 215C1311 226 1315 242 1315 262L1315 364L1275 364L1275 266C1275 254 1273 246 1269 240C1265 234 1258 231 1249 231C1243 231 1238 232 1233 234C1228 236 1224 239 1221 243C1218 247 1216 251 1216 257L1216 364ZM1421 368C1405 368 1391 364 1380 358C1369 351 1360 341 1354 328C1348 315 1345 300 1345 283C1345 266 1348 251 1354 238C1359 226 1368 216 1379 209C1390 202 1404 199 1420 199C1437 199 1450 202 1461 210C1472 217 1480 227 1485 239C1491 252 1493 265 1493 280L1493 293L1386 293L1386 297C1386 309 1389 318 1396 325C1402 333 1412 336 1425 336C1435 336 1443 334 1449 330C1456 326 1461 321 1466 314L1488 338C1481 347 1472 354 1461 360C1449 365 1436 368 1421 368ZM1420 228C1413 228 1407 230 1402 233C1397 236 1393 241 1390 247C1387 252 1386 259 1386 266L1386 269L1452 269L1452 266C1452 258 1451 252 1448 246C1446 241 1442 236 1438 233C1433 230 1427 228 1420 228ZM1564 364L1525 364L1525 202L1564 202L1564 229L1566 229C1569 221 1574 213 1582 207C1589 201 1599 199 1611 199C1628 199 1641 204 1650 215C1659 226 1663 242 1663 262L1663 364L1623 364L1623 266C1623 254 1621 246 1617 240C1613 234 1606 231 1597 231C1591 231 1586 232 1581 234C1576 236 1572 239 1569 243C1566 247 1564 251 1564 257ZM1767 368C1743 368 1725 360 1712 345C1699 330 1693 309 1693 283C1693 257 1699 237 1712 221C1725 206 1743 199 1767 199C1784 199 1797 202 1808 210C1818 217 1826 227 1831 240L1798 254C1797 247 1793 242 1788 237C1783 233 1776 231 1767 231C1756 231 1748 234 1743 241C1737 248 1734 257 1734 269L1734 298C1734 309 1737 318 1743 326C1748 333 1756 336 1767 336C1777 336 1784 334 1789 329C1794 324 1799 318 1801 311L1832 325C1827 339 1818 350 1807 357C1796 364 1783 368 1767 368ZM1924 368C1908 368 1895 364 1883 358C1872 351 1863 341 1857 328C1851 315 1848 300 1848 283C1848 266 1851 251 1857 238C1863 226 1871 216 1883 209C1894 202 1907 199 1923 199C1940 199 1954 202 1965 210C1975 217 1984 227 1989 239C1994 252 1997 265 1997 280L1997 293L1889 293L1889 297C1889 309 1892 318 1899 325C1906 333 1915 336 1928 336C1938 336 1946 334 1953 330C1959 326 1965 321 1970 314L1991 338C1984 347 1975 354 1964 360C1952 365 1939 368 1924 368ZM1924 228C1917 228 1911 230 1905 233C1900 236 1896 241 1893 247C1891 252 1889 259 1889 266L1889 269L1955 269L1955 266C1955 258 1954 252 1952 246C1949 241 1946 236 1941 233C1936 230 1931 228 1924 228Z",
  });

  function cleanText(value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/[\u201c\u201d]/g, "\"")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/\u2026/g, "...")
      .replace(/\u00b7/g, "|")
      .replace(/\u00a0/g, " ")
      .replace(/[^\x20-\x7e]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function safeList(value, fallback) {
    const items = Array.isArray(value) ? value.map(cleanText).filter(Boolean) : [];
    return items.length ? items : [fallback || "None selected"];
  }

  function validateModel(model) {
    if (!model || typeof model !== "object") throw new Error("Scope brief data is missing.");
    if (!model.recommendation || model.recommendation.key === "pending") throw new Error("The scope recommendation is incomplete.");
    if (!model.businessOutcome || !model.targetBoundary || !model.trustModel) throw new Error("The scope boundary is incomplete.");
  }

  function buildPdf(model) {
    validateModel(model);
    const JsPdf = window.jspdf && window.jspdf.jsPDF;
    if (typeof JsPdf !== "function") throw new Error("The local PDF library did not load.");

    const doc = new JsPdf({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
      putOnlyUsedFonts: true,
    });

    const left = PAGE.margin;
    const right = PAGE.width - PAGE.margin;
    const contentWidth = right - left;
    let cursorY = 0;
    let continuationTitle = "Scope brief";

    doc.setProperties({
      title: "Balhence Draft Pentest Scope Brief",
      subject: "Non-binding web and API penetration testing scope planning brief",
      author: "Balhence",
      keywords: "Balhence, penetration testing, web security, API security, scope planning",
      creator: "Balhence Scope Planner",
    });
    if (typeof doc.setCreationDate === "function") {
      const created = new Date(model.generatedAtISO);
      if (!Number.isNaN(created.getTime())) doc.setCreationDate(created);
    }
    if (typeof doc.setLanguage === "function") doc.setLanguage("en");
    if (typeof doc.viewerPreferences === "function") doc.viewerPreferences({ DisplayDocTitle: true, FitWindow: true });

    function setFill(color) {
      doc.setFillColor(color[0], color[1], color[2]);
    }

    function setStroke(color) {
      doc.setDrawColor(color[0], color[1], color[2]);
    }

    function setText(color) {
      doc.setTextColor(color[0], color[1], color[2]);
    }

    function setType(size, weight, color) {
      doc.setFont("helvetica", weight === "bold" ? "bold" : "normal");
      doc.setFontSize(size);
      setText(color || COLORS.ink);
    }

    function drawBrandRule(x, y, width, height) {
      setFill(COLORS.mark);
      doc.rect(x, y, width, height, "F");
    }

    function wrap(value, width, size, weight) {
      setType(size || 9, weight || "normal", COLORS.ink);
      return doc.splitTextToSize(cleanText(value), width);
    }

    function drawLines(lines, x, y, options) {
      const settings = options || {};
      const size = settings.size || 9;
      const lineHeight = settings.lineHeight || size * 0.42;
      setType(size, settings.weight || "normal", settings.color || COLORS.ink);
      doc.text(lines, x, y, { lineHeightFactor: lineHeight / (size * 0.3528) });
      return y + lines.length * lineHeight;
    }

    function drawWrapped(value, x, y, width, options) {
      const settings = options || {};
      const lines = wrap(value, width, settings.size || 9, settings.weight || "normal");
      return drawLines(lines, x, y, settings);
    }

    function drawOutline(path, x, y, scale, color) {
      const operations = path.match(/[MLCZ][^MLCZ]*/g).map((command) => {
        const values = command.slice(1).trim().split(/\s+/).filter(Boolean).map(Number);
        return {
          op: { M: "m", L: "l", C: "c", Z: "h" }[command[0]],
          c: values.map((value, index) => (index % 2 ? y : x) + value * scale),
        };
      });
      setFill(color);
      doc.path(operations);
      doc.fillEvenOdd();
    }

    // The site's logo: the ink tile with its hairline, then the wordmark.
    function drawLogo(x, y, size) {
      const scale = size / LOGO.tile;
      const edge = size / 28;
      setFill(COLORS.markEdge);
      doc.rect(x - edge, y - edge, size + edge * 2, size + edge * 2, "F");
      setFill(COLORS.night);
      doc.rect(x, y, size, size, "F");
      drawOutline(LOGO.letter, x, y, scale, COLORS.white);
      drawOutline(LOGO.slash, x, y, scale, COLORS.mark);
      drawOutline(LOGO.wordmark, x, y, scale, COLORS.white);
    }

    function drawContentHeader(kicker, title, description) {
      setFill(COLORS.night);
      doc.rect(0, 0, PAGE.width, 33, "F");
      drawBrandRule(0, 0, PAGE.width, 2.2);
      drawLogo(left, 12, 9);
      setType(7.2, "bold", COLORS.mark);
      doc.text(cleanText(kicker).toUpperCase(), right, 12, { align: "right" });
      setType(15, "bold", COLORS.white);
      doc.text(cleanText(title), right, 21, { align: "right" });
      setType(8, "normal", COLORS.mutedDark);
      doc.text(cleanText(description), right, 27, { align: "right" });
      cursorY = 45;
      continuationTitle = cleanText(title);
    }

    function addContentPage(kicker, title, description) {
      doc.addPage("a4", "portrait");
      drawContentHeader(kicker, title, description);
    }

    function ensureSpace(height) {
      if (cursorY + height <= PAGE.contentBottom) return;
      addContentPage("CONTINUED", continuationTitle, "Draft planning details continued");
    }

    function drawSectionTitle(number, title, description) {
      const descriptionLines = description ? wrap(description, contentWidth - 9, 8, "normal") : [];
      const height = 13 + descriptionLines.length * 3.8;
      ensureSpace(height + 8);
      setFill(COLORS.mark);
      doc.rect(left, cursorY - 3.3, 6.5, 6.5, "F");
      setType(6.4, "bold", COLORS.night);
      doc.text(cleanText(number), left + 3.25, cursorY + 1.1, { align: "center" });
      setType(12.5, "bold", COLORS.ink);
      doc.text(cleanText(title), left + 10, cursorY + 1.2);
      cursorY += 7;
      if (descriptionLines.length) {
        cursorY = drawLines(descriptionLines, left + 10, cursorY, { size: 8, lineHeight: 3.8, color: COLORS.muted });
      }
      cursorY += 3;
    }

    function drawRows(rows) {
      rows.forEach((row) => {
        const labelText = cleanText(row[0]).toUpperCase();
        const valueLines = wrap(row[1], contentWidth - 52, 8.8, "normal");
        const rowHeight = Math.max(9.4, valueLines.length * 4 + 4.5);
        ensureSpace(rowHeight);
        setStroke(COLORS.line);
        doc.setLineWidth(0.25);
        doc.line(left, cursorY, right, cursorY);
        setType(7, "bold", COLORS.muted);
        doc.text(labelText, left, cursorY + 5.3);
        drawLines(valueLines, left + 52, cursorY + 5.3, { size: 8.8, lineHeight: 4, color: COLORS.inkSoft });
        cursorY += rowHeight;
      });
      cursorY += 4;
    }

    function drawList(label, items, options) {
      const settings = options || {};
      const normalized = safeList(items, settings.empty || "None selected");
      ensureSpace(12);
      setType(7, "bold", settings.labelColor || COLORS.muted);
      doc.text(cleanText(label).toUpperCase(), left, cursorY + 2);
      cursorY += 6;

      normalized.forEach((item) => {
        const lines = wrap(item, contentWidth - 9, settings.size || 8.6, "normal");
        const lineHeight = settings.lineHeight || 4.25;
        const itemHeight = Math.max(6.2, lines.length * lineHeight + 1.2);
        ensureSpace(itemHeight);
        setFill(settings.dotColor || COLORS.ink);
        doc.circle(left + 1.8, cursorY + 1.7, 0.6, "F");
        drawLines(lines, left + 6, cursorY + 2.8, {
          size: settings.size || 8.6,
          lineHeight,
          color: settings.color || COLORS.inkSoft,
        });
        cursorY += itemHeight;
      });
      cursorY += 4;
    }

    function drawCallout(title, body, tone) {
      const warning = tone === "warning";
      const background = warning ? COLORS.warningPaper : COLORS.paperDeep;
      const headingColor = warning ? COLORS.warningInk : COLORS.ink;
      const bodyLines = wrap(body, contentWidth - 14, 8.2, "normal");
      const height = 15 + bodyLines.length * 4.1;
      ensureSpace(height);
      setFill(background);
      doc.rect(left, cursorY, contentWidth, height, "F");
      setFill(warning ? [255, 197, 110] : COLORS.mark);
      doc.rect(left + 5, cursorY + 5, 3, height - 10, "F");
      setType(8, "bold", headingColor);
      doc.text(cleanText(title), left + 12, cursorY + 8);
      drawLines(bodyLines, left + 12, cursorY + 13, { size: 8.2, lineHeight: 4.1, color: warning ? COLORS.warningInk : COLORS.muted });
      cursorY += height + 4;
    }

    function drawCover() {
      setFill(COLORS.paper);
      doc.rect(0, 0, PAGE.width, PAGE.height, "F");
      setFill(COLORS.night);
      doc.rect(0, 0, PAGE.width, 92, "F");
      drawBrandRule(0, 0, PAGE.width, 3);
      drawLogo(left, 16, 10);

      setType(7, "bold", COLORS.mark);
      doc.text("DRAFT PLANNING BRIEF", left, 44);
      setType(28, "bold", COLORS.white);
      doc.text("Pentest scope brief", left, 58);
      drawWrapped("A bounded starting point for a web and API penetration test.", left, 70, 146, {
        size: 11,
        lineHeight: 5.2,
        color: COLORS.mutedDark,
      });
      setType(6.6, "bold", COLORS.mutedDark);
      doc.text("GENERATED", right, 43, { align: "right" });
      setType(8.6, "normal", COLORS.white);
      doc.text(cleanText(model.generatedDisplay), right, 50, { align: "right" });

      setFill(COLORS.warningPaper);
      doc.rect(left, 101, contentWidth, 19, "F");
      setFill([255, 197, 110]);
      doc.rect(left + 5, 106, 22, 8, "F");
      setType(6.2, "bold", COLORS.warningInk);
      doc.text("NON-BINDING", left + 16, 111.2, { align: "center" });
      drawWrapped(model.status, left + 33, 108.3, contentWidth - 39, {
        size: 7.7,
        lineHeight: 3.7,
        color: COLORS.warningInk,
      });

      setFill(COLORS.nightTwo);
      doc.rect(left, 130, contentWidth, 74, "F");
      drawBrandRule(left + 8, 136, 44, 0.9);
      setType(6.7, "bold", COLORS.mark);
      doc.text("PLANNING RECOMMENDATION", left + 8, 142);
      setType(20, "bold", COLORS.white);
      doc.text(cleanText(model.recommendation.name), left + 8, 153);
      drawWrapped(model.recommendation.intro, left + 8, 162, contentWidth - 16, {
        size: 8.7,
        lineHeight: 4.2,
        color: COLORS.mutedDark,
      });

      setStroke(COLORS.lineDark);
      doc.setLineWidth(0.3);
      doc.line(left + 8, 175, right - 8, 175);
      setType(6.2, "bold", COLORS.mutedDark);
      doc.text("INDICATIVE TEST WINDOW", left + 8, 182);
      doc.text("COMMERCIAL NEXT STEP", left + 96, 182);
      drawWrapped(model.recommendation.indicativeWindow, left + 8, 189, 78, {
        size: 8.3,
        lineHeight: 3.8,
        weight: "bold",
        color: COLORS.white,
      });
      drawWrapped(model.recommendation.commercialRoute, left + 96, 189, 78, {
        size: 8.3,
        lineHeight: 3.8,
        weight: "bold",
        color: COLORS.white,
      });

      setType(6.5, "bold", COLORS.muted);
      doc.text("RECOMMENDATION RULE", left, 213);
      cursorY = drawWrapped(model.recommendation.rule, left, 219, contentWidth, {
        size: 7.4,
        lineHeight: 3.5,
        color: COLORS.inkSoft,
      }) + 3;
      setType(6.5, "bold", COLORS.muted);
      doc.text("WHY THIS PATH", left, cursorY);
      cursorY += 5;
      safeList(model.recommendation.factors, "No effort factors selected").forEach((factor) => {
        const lines = wrap(factor, contentWidth - 8, 7.6, "normal");
        const height = Math.max(5.5, lines.length * 3.6 + 0.8);
        setFill(COLORS.ink);
        doc.circle(left + 1.7, cursorY + 1.1, 0.55, "F");
        drawLines(lines, left + 5.5, cursorY + 2.1, { size: 7.6, lineHeight: 3.6, color: COLORS.inkSoft });
        cursorY += height;
      });
      setType(6.6, "normal", COLORS.muted);
      doc.text("Scope remains subject to asset validation and signed rules of engagement.", left, 274);
    }

    drawCover();

    addContentPage("01 / SCOPE BOUNDARY", "Business objective and target boundary", "What is being tested and which trust boundaries must hold");
    drawSectionTitle("01", "Business outcome", "The decision this assessment needs to support.");
    drawRows([
      ["Primary trigger", model.businessOutcome.trigger],
      ["Evidence audience", model.businessOutcome.evidenceAudience],
      ["Evidence deadline", model.businessOutcome.evidenceDeadline],
    ]);
    drawSectionTitle("02", "Target surfaces", "The deployable boundary, counts, and exposure model.");
    drawList("In-scope surfaces", model.targetBoundary.surfaces);
    drawRows([
      ["Web applications", model.targetBoundary.webApplicationCount],
      ["API groups", model.targetBoundary.apiGroupCount],
      ["Exposure", model.targetBoundary.exposure],
    ]);
    drawSectionTitle("03", "Trust model", "Roles, tenancy, authentication, and integration boundaries.");
    drawRows([
      ["User roles", model.trustModel.roleCount],
      ["Tenant model", model.trustModel.tenantModel],
      ["Integrations", model.trustModel.integrationCount],
    ]);
    drawList("Authentication paths", model.trustModel.authenticationPaths);

    addContentPage("02 / TEST PLAN", "Testing and evidence plan", "Priority abuse paths, operating conditions, and expected outputs");
    drawSectionTitle("04", "Critical workflows", "Where manual business-logic testing should go deepest.");
    drawList("Priority abuse paths", model.testingPriorities.workflows);
    drawRows([["Business-logic depth", model.testingPriorities.businessLogicDepth]]);
    drawSectionTitle("05", "Environment and readiness", "The safety context and inputs already available.");
    drawRows([
      ["Environment", model.environmentAndReadiness.environment],
      ["Safety window", model.environmentAndReadiness.safetyWindow],
    ]);
    drawList("Inputs marked available", model.environmentAndReadiness.availableInputs, { empty: "None marked available" });
    drawSectionTitle("06", "Evidence and timing", "The target calendar and decision-ready deliverables.");
    drawRows([
      ["Preferred start", model.evidenceAndTiming.preferredStart],
      ["Remediation window", model.evidenceAndTiming.retestWindow],
    ]);
    drawList("Required outputs", model.evidenceAndTiming.deliverables);

    addContentPage("03 / READINESS", "Readiness actions and guardrails", "What must be resolved before a signed testing window begins");
    drawCallout(
      model.readinessGaps.length ? `${model.readinessGaps.length} readiness action${model.readinessGaps.length === 1 ? "" : "s"} open` : "Readiness inputs selected",
      model.readinessGaps.length ? "Resolve these items during scope review before relying on the indicative test window." : "Validate that every selected input is current before the statement of work is issued.",
      model.readinessGaps.length ? "warning" : "default"
    );
    drawSectionTitle("07", "Readiness action plan", "Open prerequisites that affect safety, access, or scheduling.");
    drawList("Actions", model.readinessGaps, { empty: "No preparation gaps selected; validate every input during scope review." });
    drawSectionTitle("08", "Planning assumptions", "Conditions used to produce this draft recommendation.");
    drawList("Assumptions", model.assumptions);
    const extendedGovernancePage = model.readinessGaps.length > 6;
    if (extendedGovernancePage) {
      addContentPage("04 / GOVERNANCE", "Scope guardrails and next step", "Exclusions, decision checkpoint, and the path to a signed engagement");
    }
    drawSectionTitle("09", "Exclusions", "Always excluded unless separately authorized and agreed in writing.");
    drawList("Outside this draft", model.exclusions);
    if (extendedGovernancePage) {
      drawSectionTitle("10", "Decision checkpoint", "The planning result to validate during a short technical scope review.");
      drawRows([
        ["Engagement path", model.recommendation.name],
        ["Indicative test window", model.recommendation.indicativeWindow],
        ["Commercial next step", model.recommendation.commercialRoute],
      ]);
    }
    drawCallout("Next validation step", model.nextValidationStep, "default");
    drawCallout("Security note", model.securityNote, "warning");

    const pageCount = doc.getNumberOfPages();
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      doc.setPage(pageNumber);
      setStroke(COLORS.line);
      doc.setLineWidth(0.25);
      doc.line(left, 283, right, 283);
      setType(7, "normal", COLORS.muted);
      doc.text("Draft planning brief | Not authorization", left, 289);
      doc.text("balhence.com | contact@balhence.com", PAGE.width / 2, 289, { align: "center" });
      doc.text(`Page ${pageNumber} of ${pageCount}`, right, 289, { align: "right" });
    }

    return doc;
  }

  function create(model) {
    const doc = buildPdf(model);
    const bytes = doc.output("arraybuffer");
    return new Blob([bytes], { type: "application/pdf" });
  }

  function dateStamp(model) {
    const parsed = new Date(model.generatedAtISO);
    const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function download(model) {
    const blob = create(model);
    const filename = `balhence-draft-pentest-scope-${dateStamp(model)}.pdf`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { blob, filename };
  }

  window.BalhenceScopePdf = Object.freeze({ create, download, load });
})();
