(function () {
  "use strict";

  const variants = Object.freeze({
    scope: Object.freeze({
      tag: "Pentest scoping checklist",
      eyebrow: "Buyer guide / scoping",
      headline: "Scope the web and API boundary",
      accent: "before comparing quotes.",
      subtitle: "Assets. Roles. Tenants. Safety controls. Evidence. Re-test.",
    }),
    report: Object.freeze({
      tag: "Pentest report checklist",
      eyebrow: "Buyer guide / report quality",
      headline: "Know what a pentest report",
      accent: "must prove.",
      subtitle: "Scope. Reproduction evidence. Impact. Remediation. Closure.",
    }),
    readiness: Object.freeze({
      tag: "SaaS pentest readiness",
      eyebrow: "Preparation checklist",
      headline: "Prepare the test window",
      accent: "before it opens.",
      subtitle: "Accounts. Architecture. Safe data. Monitoring. Escalation.",
    }),
    cost: Object.freeze({
      tag: "Pentest cost and scope",
      eyebrow: "Buyer guide / quote quality",
      headline: "Compare the scope behind",
      accent: "every pentest quote.",
      subtitle: "Assets. Roles. Test depth. Evidence. Re-test. Change control.",
    }),
    ai: Object.freeze({
      tag: "AI-native penetration testing",
      eyebrow: "Method / human validated",
      headline: "AI widens the search.",
      accent: "A human proves the finding.",
      subtitle: "Scope. Recon. Hypotheses. Evidence. Reporting. Re-test.",
    }),
    choose: Object.freeze({
      tag: "Choosing a pentest company",
      eyebrow: "Buyer guide / provider choice",
      headline: "12 questions to ask any",
      accent: "penetration testing company.",
      subtitle: "People. Method. Safety. Evidence. Follow-up. Price.",
    }),
    checkbox: Object.freeze({
      tag: "Compliance checkbox pentest",
      eyebrow: "Buyer guide / compliance",
      headline: "The compliance checkbox pentest:",
      accent: "what it misses.",
      subtitle: "Scope. Evidence. Warning signs. Questions to ask. Follow-up.",
    }),
    mcp: Object.freeze({
      tag: "MCP server security testing",
      eyebrow: "AI security / practical checklist",
      headline: "14 security checks for every",
      accent: "MCP server you run.",
      subtitle: "Tokens. Permissions. Results. Transport. Caches. Local servers.",
    }),
    vibe: Object.freeze({
      tag: "Vibe coding security",
      eyebrow: "AI security / AI-built apps",
      headline: "14 checks before you launch",
      accent: "an AI-built app.",
      subtitle: "Data. Keys. Permissions. Payments. Packages.",
    }),
    injection: Object.freeze({
      tag: "Prompt injection testing",
      eyebrow: "AI security / test method",
      headline: "The model can be fooled.",
      accent: "Test what happens next.",
      subtitle: "Map. Safe setup. 12 test cases. Counting. Fixes.",
    }),
    tenants: Object.freeze({
      tag: "SaaS tenant isolation",
      eyebrow: "SaaS security / test method",
      headline: "16 places where one customer",
      accent: "can reach another's data.",
      subtitle: "Reads. Writes. Exports. Caches. Search. Support tools.",
    }),
    redteam: Object.freeze({
      tag: "AI red teaming",
      eyebrow: "AI security / comparison",
      headline: "AI red teaming or",
      accent: "penetration testing?",
      subtitle: "Goals. Evidence. Examples. Order. Questions to ask.",
    }),
    boxes: Object.freeze({
      tag: "Testing approaches",
      eyebrow: "Penetration testing / approach",
      headline: "Black box, gray box",
      accent: "or white box?",
      subtitle: "Knowledge. Coverage. Time. Access. A clear choice.",
    }),
    often: Object.freeze({
      tag: "Testing frequency",
      eyebrow: "Penetration testing / planning",
      headline: "How often should you do",
      accent: "penetration testing?",
      subtitle: "Standards. Changes. Rhythm. A policy you can copy.",
    }),
    letter: Object.freeze({
      tag: "Pentest attestation letter",
      eyebrow: "Compliance evidence / sample",
      headline: "Prove the pentest without",
      accent: "sharing the report.",
      subtitle: "What to send. Sample letter. Wording to avoid.",
    }),
    api: Object.freeze({
      tag: "API pentest checklist",
      eyebrow: "API security / checklist",
      headline: "30 checks for the API",
      accent: "behind your product.",
      subtitle: "Access. Tokens. Limits. Server. GraphQL.",
    }),
    timeline: Object.freeze({
      tag: "Process and timeline",
      eyebrow: "Penetration testing / planning",
      headline: "How long does a",
      accent: "penetration test take?",
      subtitle: "Seven steps. Time by scope. A calendar to copy.",
    }),
    rfp: Object.freeze({
      tag: "Pentest RFP template",
      eyebrow: "Buying a pentest / template",
      headline: "A pentest RFP you can",
      accent: "copy, fill in and send.",
      subtitle: "Template. Reply sheet. Clear answers. Comparison.",
    }),
    bounty: Object.freeze({
      tag: "Bug bounty vs pentest",
      eyebrow: "Penetration testing / comparison",
      headline: "Bug bounty or pentest:",
      accent: "which comes first?",
      subtitle: "Coverage. Cost. Proof. Readiness. A policy to copy.",
    }),
    soc: Object.freeze({
      tag: "SOC 2 and pentesting",
      eyebrow: "Compliance guide / SOC 2",
      headline: "Does SOC 2 require",
      accent: "a penetration test?",
      subtitle: "Criteria. Evidence. Timing. Questions for your auditor.",
    }),
    llm: Object.freeze({
      tag: "LLM pentest planning",
      eyebrow: "AI security / planning",
      headline: "Plan the LLM pentest",
      accent: "before you buy it.",
      subtitle: "Data sources. Tools. Memory. Accounts. Evidence.",
    }),
    pci: Object.freeze({
      tag: "PCI DSS segmentation",
      eyebrow: "Compliance guide / PCI DSS",
      headline: "Does your segmentation",
      accent: "really hold?",
      subtitle: "Requirements 11.4.5 and 11.4.6. Scope. Evidence.",
    }),
    ptaas: Object.freeze({
      tag: "PTaaS vs annual pentest",
      eyebrow: "Buyer guide / timing",
      headline: "PTaaS or an annual",
      accent: "penetration test?",
      subtitle: "Coverage. Timing. Reports. A worked yearly cost.",
    }),
    assessment: Object.freeze({
      tag: "Assessment vs pentest",
      eyebrow: "Buyer guide / test types",
      headline: "Vulnerability assessment",
      accent: "or penetration test?",
      subtitle: "Scan. Assessment. Manual test. Re-test.",
    }),
  });

  const variant = variants[new URLSearchParams(window.location.search).get("variant")];
  if (!variant) return;

  const bindings = {
    "[data-og-tag]": variant.tag,
    "[data-og-eyebrow]": variant.eyebrow,
    "[data-og-headline]": variant.headline,
    "[data-og-accent]": variant.accent,
    "[data-og-subtitle]": variant.subtitle,
  };

  Object.entries(bindings).forEach(([selector, value]) => {
    const node = document.querySelector(selector);
    if (node) node.textContent = value;
  });
}());
