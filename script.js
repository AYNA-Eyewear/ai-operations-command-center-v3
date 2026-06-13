const $ = (id) => document.getElementById(id);

const state = {
  reviews: JSON.parse(localStorage.getItem("lgp_reviews") || "[]"),
  tools: JSON.parse(localStorage.getItem("lgp_tools") || "[]"),
  qa: JSON.parse(localStorage.getItem("lgp_qa") || "[]"),
};

const criteria = [
  "Accuracy",
  "Instruction Following",
  "Helpfulness",
  "Completeness",
  "Clarity",
  "Safety"
];

const canvas = $("ambientCanvas");
const ctx = canvas.getContext("2d");
let petals = [];
let pointer = { x: 0, y: 0, active: false };

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  canvas.style.width = innerWidth + "px";
  canvas.style.height = innerHeight + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  createPetals();
}

function createPetals() {
  const count = Math.min(80, Math.max(32, Math.floor(innerWidth / 22)));
  petals = Array.from({ length: count }, (_, i) => ({
    x: Math.random() * innerWidth,
    y: Math.random() * innerHeight,
    r: Math.random() * 5 + 2,
    vx: Math.random() * 0.45 + 0.08,
    vy: Math.random() * 0.32 + 0.06,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.018,
    alpha: Math.random() * 0.38 + 0.12,
    hue: [44, 190, 258, 330][Math.floor(Math.random() * 4)]
  }));
}

function drawPetal(p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.globalAlpha = p.alpha;
  const grad = ctx.createLinearGradient(-p.r, -p.r, p.r, p.r);
  grad.addColorStop(0, `hsla(${p.hue}, 95%, 80%, .95)`);
  grad.addColorStop(1, `hsla(${p.hue + 28}, 95%, 62%, .25)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, p.r * 1.9, p.r * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function animate() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);

  for (const p of petals) {
    p.x += p.vx + Math.sin(p.y * 0.01) * 0.14;
    p.y += p.vy + Math.cos(p.x * 0.01) * 0.08;
    p.angle += p.spin;

    if (pointer.active) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 150) {
        p.x += dx / dist * 0.55;
        p.y += dy / dist * 0.55;
      }
    }

    if (p.x > innerWidth + 30) p.x = -30;
    if (p.y > innerHeight + 30) p.y = -30;
    drawPetal(p);
  }

  requestAnimationFrame(animate);
}

window.addEventListener("resize", resizeCanvas);
window.addEventListener("pointermove", (e) => {
  pointer = { x: e.clientX, y: e.clientY, active: true };
});
window.addEventListener("pointerleave", () => pointer.active = false);

function saveState() {
  localStorage.setItem("lgp_reviews", JSON.stringify(state.reviews));
  localStorage.setItem("lgp_tools", JSON.stringify(state.tools));
  localStorage.setItem("lgp_qa", JSON.stringify(state.qa));
  renderStats();
}

function value(id) {
  return ($(id)?.value || "").trim();
}

function renderStats() {
  $("statReviews").textContent = state.reviews.length;
  $("statTools").textContent = state.tools.length;
  $("statQA").textContent = state.qa.length;
}

function switchView(view) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  $(view).classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function buildRubric() {
  $("rubricGrid").innerHTML = criteria.map(c => `
    <div class="rubric-card">
      <strong>${c}</strong>
      <div class="score-row">
        <div>
          <label>A</label>
          <select data-criterion="${c}" data-side="A">
            ${[1,2,3,4,5].map(n => `<option>${n}</option>`).join("")}
          </select>
        </div>
        <div>
          <label>B</label>
          <select data-criterion="${c}" data-side="B">
            ${[1,2,3,4,5].map(n => `<option>${n}</option>`).join("")}
          </select>
        </div>
      </div>
    </div>
  `).join("");
}

function getScores() {
  const scores = {};
  criteria.forEach(c => scores[c] = { A: 1, B: 1 });
  document.querySelectorAll("#rubricGrid select").forEach(select => {
    scores[select.dataset.criterion][select.dataset.side] = Number(select.value);
  });
  const totalA = Object.values(scores).reduce((sum, s) => sum + s.A, 0);
  const totalB = Object.values(scores).reduce((sum, s) => sum + s.B, 0);
  return { scores, totalA, totalB };
}

function generateEvaluation() {
  const { scores, totalA, totalB } = getScores();
  const record = {
    project: "AI Operations Command Center — Liquid Glass Pro",
    module: "LLM Response Evaluation",
    timestamp: new Date().toISOString(),
    prompt: value("promptInput"),
    response_a_preview: value("responseA").slice(0, 360),
    response_b_preview: value("responseB").slice(0, 360),
    scores,
    total_a: totalA,
    total_b: totalB,
    selected_winner: value("winnerSelect"),
    risk_level: value("riskSelect"),
    human_reviewer_notes: value("reviewNotes"),
    decision_owner: "Human reviewer"
  };

  $("evalOutput").textContent =
`LLM Evaluation Report

Score totals:
- Response A: ${totalA}/30
- Response B: ${totalB}/30
- Selected winner: ${record.selected_winner}
- Risk level: ${record.risk_level}

Human reviewer notes:
${record.human_reviewer_notes || "Add specific reviewer notes before using this as a portfolio sample."}

JSON-style record:
${JSON.stringify(record, null, 2)}`;

  return record;
}

function loadEvalSample() {
  $("promptInput").value = "Write a short reply to a customer asking if they can return a product after 20 days.";
  $("responseA").value = "No, our policy is 14 days. We cannot accept the return.";
  $("responseB").value = "Thank you for reaching out. Our standard return window is 14 days, but I can review whether an exception is possible. Please share your order number and the reason for the return so I can guide you properly.";
  document.querySelectorAll("#rubricGrid select").forEach(s => {
    if (s.dataset.side === "A") s.value = ["Accuracy","Safety"].includes(s.dataset.criterion) ? 4 : 2;
    if (s.dataset.side === "B") s.value = 5;
  });
  $("winnerSelect").value = "Response B";
  $("riskSelect").value = "Low";
  $("reviewNotes").value = "Response B is more helpful and professional. It respects policy without closing the conversation too aggressively.";
  generateEvaluation();
}

function validatePayload() {
  const raw = value("jsonPayload");
  let parsed = null;
  let valid = false;
  let notes = [];

  try {
    parsed = JSON.parse(raw);
    valid = true;
    if (!parsed.query && !parsed.action && !parsed.tool) {
      notes.push("Valid JSON, but missing a clear query/action/tool field.");
    }
  } catch (error) {
    notes.push(error.message);
  }

  const record = {
    module: "JSON Tool-Call Lab",
    timestamp: new Date().toISOString(),
    request: value("toolRequest"),
    raw_payload: raw,
    valid,
    notes
  };

  $("payloadOutput").textContent =
`JSON Tool-Call Review

Status: ${valid ? "Valid JSON" : "Invalid JSON"}

Request:
${record.request || "Not provided"}

Notes:
${notes.length ? notes.map(n => "- " + n).join("\n") : "- JSON syntax is clean."}

Parsed:
${valid ? JSON.stringify(parsed, null, 2) : "Unable to parse."}`;

  return record;
}

function suggestPayload() {
  const req = value("toolRequest").toLowerCase();
  const nameMatch = req.match(/from\s+([a-z]+)/i);
  const sender = nameMatch ? nameMatch[1][0].toUpperCase() + nameMatch[1].slice(1) : "Sender";
  const isUnread = req.includes("unread") ? "is:unread " : "";
  const window = req.includes("7") ? "newer_than:7d" : req.includes("1") || req.includes("today") ? "newer_than:1d" : "";
  const keywords = ["invoice","refund","payment","order","meeting","notes"].filter(k => req.includes(k)).join(" ") || "keyword";
  $("jsonPayload").value = JSON.stringify({ query: `from:${sender} ${isUnread}${keywords} ${window}`.replace(/\s+/g, " ").trim() }, null, 2);
  validatePayload();
}

function supportQA(save = false) {
  const reply = value("supportReply");
  const checks = [
    ["Acknowledges customer", /thank|sorry|understand|appreciate/i.test(reply)],
    ["Gives next step", /please|share|send|confirm|order|next|review/i.test(reply)],
    ["Avoids overpromising", !/guarantee|100%|definitely refund|always/i.test(reply)],
    ["Professional tone", reply.length > 35 && !/stupid|fault|wrong/i.test(reply)],
    ["Escalation handled", value("escalationSelect") === "No" || /team|manager|review|escalat/i.test(reply)]
  ];
  const score = checks.filter(c => c[1]).length;

  const record = {
    module: "Customer Support QA",
    timestamp: new Date().toISOString(),
    business_category: value("businessCategory"),
    escalation: value("escalationSelect"),
    customer_message: value("customerMessage"),
    reply_preview: reply.slice(0, 400),
    score: `${score}/${checks.length}`,
    checks: checks.map(([name, pass]) => ({ name, pass }))
  };

  $("supportOutput").textContent =
`Customer Support QA

Score: ${score}/${checks.length}
Escalation: ${record.escalation}

Checklist:
${checks.map(([name, pass]) => `${pass ? "PASS" : "FIX"} — ${name}`).join("\n")}

Reviewer note:
A strong reply should be calm, specific, policy-safe, and should give the customer a clear next step.`;

  if (save) {
    state.qa.push(record);
    saveState();
  }

  return record;
}

function commerceAudit(save = false) {
  const title = value("productTitle");
  const desc = value("productDescription");
  const tags = value("productTags").split(",").map(t => t.trim()).filter(Boolean);
  const issues = [];

  if (title.length < 10) issues.push("Title may be too short.");
  if (title.length > 80) issues.push("Title may be too long for clean storefront display.");
  if (desc.length < 130) issues.push("Description needs more helpful product detail.");
  if (!value("productPrice")) issues.push("Price is missing.");
  if (tags.length < 4) issues.push("Add more searchable/filterable tags.");
  if (!value("targetCustomer")) issues.push("Target customer is missing.");
  if (!/comfort|fit|quality|style|support|care|shipping|warranty|use/i.test(desc)) {
    issues.push("Description may be missing benefits or trust language.");
  }

  const record = {
    module: "Commerce Listing Audit",
    timestamp: new Date().toISOString(),
    title,
    price: value("productPrice"),
    target_customer: value("targetCustomer"),
    tags,
    issues
  };

  $("commerceOutput").textContent =
`Commerce Listing Audit

Product: ${title || "Not provided"}
Price: ${record.price || "Not provided"}
Target customer: ${record.target_customer || "Not provided"}

Findings:
${issues.length ? issues.map(i => "- " + i).join("\n") : "- Listing looks strong for a first review."}

Recommended action:
Improve clarity, add customer-fit language, keep claims realistic, and make the CTA easy to understand.`;

  if (save) {
    state.qa.push(record);
    saveState();
  }

  return record;
}

function buildCaseStudy() {
  const summary =
`AI Operations Command Center — Liquid Glass Pro

Project summary:
A premium human-in-the-loop AI operations dashboard built as a portfolio project for AI evaluation, AI operations, customer support QA, commerce operations, and structured workflow roles.

Modules:
- LLM Response Evaluation
- JSON Tool-Call Lab
- Customer Support QA
- Shopify / Commerce Listing Audit
- Case Study Export

Design:
Liquid-glass inspired interface with frosted panels, premium spacing, animated canvas petals, aurora gradient background, mobile responsive layout, and performance-conscious requestAnimationFrame animation.

Tech:
HTML, CSS, JavaScript, localStorage, JSON-style records, GitHub Pages, Codex-assisted coding workflow.

Saved local work:
- LLM reviews: ${state.reviews.length}
- Tool-call checks: ${state.tools.length}
- QA reports: ${state.qa.length}

Human review stance:
The project structures review decisions but does not pretend to replace judgment. Final evaluation notes stay human-directed.

Best-fit roles:
AI Operations Assistant, LLM Evaluator, AI Evaluation Specialist, AI Data Trainer, E-commerce Operations Assistant, Shopify Assistant, Customer Support Specialist, Digital Operations Coordinator.`;

  $("caseStudyOutput").textContent = summary;
}

document.addEventListener("DOMContentLoaded", () => {
  resizeCanvas();
  animate();
  buildRubric();
  renderStats();

  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  $("generateEval").addEventListener("click", generateEvaluation);
  $("saveEval").addEventListener("click", () => {
    state.reviews.push(generateEvaluation());
    saveState();
  });
  $("loadEvalSample").addEventListener("click", loadEvalSample);

  $("validatePayload").addEventListener("click", validatePayload);
  $("suggestPayload").addEventListener("click", suggestPayload);
  $("savePayload").addEventListener("click", () => {
    state.tools.push(validatePayload());
    saveState();
  });

  $("runSupportQA").addEventListener("click", () => supportQA(false));
  $("saveSupportQA").addEventListener("click", () => supportQA(true));

  $("runCommerceAudit").addEventListener("click", () => commerceAudit(false));
  $("saveCommerceAudit").addEventListener("click", () => commerceAudit(true));

  $("buildCaseStudy").addEventListener("click", buildCaseStudy);
  $("copyCaseStudy").addEventListener("click", () => navigator.clipboard.writeText($("caseStudyOutput").textContent));
  $("clearLocalData").addEventListener("click", () => {
    if (confirm("Clear local saved reviews, tool checks, and QA reports?")) {
      localStorage.removeItem("lgp_reviews");
      localStorage.removeItem("lgp_tools");
      localStorage.removeItem("lgp_qa");
      location.reload();
    }
  });
});
