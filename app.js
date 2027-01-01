(function(){
"use strict";

const $ = id => document.getElementById(id);
const STORE = "devsense_complete_v6";
const PROFILE = "devsense_profile";
const THEME = "devsense_theme";
const USAGE_KEY = "devsense_usage_v1";
const USAGE_PLANNING_ALLOWANCE = 100;
const DEV_SENSE_CONTEXT_LIMIT = 16000;

const VERIFIED_DEFAULT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
  "gemini-helium",
  "gemini-flash-latest"
];

const UP_ARROW_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>`;
const MIC_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/></svg>`;
const DOWN_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>`;
const SPEAKER_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`;
const WAVE_HTML = `<span class="tts-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`;

const defaults = () => ({
  projects: [],
  knowledge: [], milestones: [], coachThreads: [], generalThreads: [],
  activeCoachThreadId: null, activeGeneralThreadId: null, activeProject: null,
  autoVoice: false, voiceEnabled: true, useProjectContext: true, lowDataMode: false,
  sidebarOpen: window.innerWidth > 860,
  routeMode: "auto", geminiModel: "gemini-3.5-flash-lite", backendUrl: "/api/chat",
  verifiedModels: [...VERIFIED_DEFAULT_MODELS],
  lastZone: "coach", workflows: [], streak: { count: 0, lastDay: "" }, selectedIcon: "classic", notificationsEnabled: false
});

let data = defaults();
let profile = { name: "Creator", level: "Beginner" };
let nextZone = "coach", currentZone = "dashboard", busy = false, toastTimer = null, deferredInstallPrompt = null;
let pendingAttachments = [], plusMenuOpen = false, abortCtrl = null, chatSearchQuery = "";
let recognition = null, isListening = false, speakingMsgId = null, currentPreviewHtml = "", voiceRestartTimer = null, voiceTranscriptBase = "";
let timerInterval = null, requestStartedAt = 0, lastChunkAt = 0;

function safeRead(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } }
function save() { try { localStorage.setItem(STORE, JSON.stringify(data)); return true; } catch (e) { notify("Storage is full. Export a JSON backup."); return false; } }
function saveProfile() { try { localStorage.setItem(PROFILE, JSON.stringify(profile)); } catch (e) { notify("Could not save creator profile."); } }
function esc(v) { return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function id() { return "ds-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7); }
function nowDate() { return new Date().toLocaleString(); }
function empty(msg) { return `<div class="empty">${esc(msg)}</div>`; }
function actionBtn(label, name, extra = "", key = "") { return `<button type="button" class="small-btn ${extra}" data-action="${name}" data-id="${esc(key)}">${esc(label)}</button>`; }

function notify(message, undoCallback = null) {
  const t = $("toast"); t.innerHTML = "";
  const span = document.createElement("span"); span.textContent = message; t.appendChild(span);
  if (typeof undoCallback === "function") {
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "toast-action"; btn.textContent = "Undo";
    btn.onclick = () => { undoCallback(); t.classList.add("hidden"); }; t.appendChild(btn);
  }
  t.classList.remove("hidden"); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), undoCallback ? 5500 : 3000);
}

function makeThread(mode, title = "New Chat", messages = []) {
  const t = Date.now();
  return { id: id(), title, pinned: false, createdAt: t, updatedAt: t, messages: Array.isArray(messages) ? messages : [] };
}
function autoTitleFromPrompt(text) {
  const clean = String(text || "").replace(/\s+/g, " ").replace(/[`#>*_]/g, "").trim();
  if (!clean) return "New Chat";
  const words = clean.split(" ").slice(0, 7).join(" ");
  const titled = words.charAt(0).toUpperCase() + words.slice(1);
  return clean.split(" ").length > 7 || titled.length > 42 ? titled.slice(0, 42).trim() + "…" : titled;
}

function readInitial() {
  const v6 = safeRead(STORE, null);
  if (v6 && typeof v6 === "object") {
    data = { ...defaults(), ...v6 };
  } else {
    const src = safeRead("devsense_complete_v5", null) || safeRead("devsense_complete_v4", null) || safeRead("devsense_complete_v3", null) || safeRead("devsense_complete_v2", null) || safeRead("devsense_complete_v1", null) || safeRead("devsense_layer2_data", null);
    if (src && typeof src === "object") {
      data = {
        ...defaults(),
        projects: Array.isArray(src.projects) && src.projects.length ? src.projects : defaults().projects,
        knowledge: Array.isArray(src.knowledge) ? src.knowledge : [],
        milestones: Array.isArray(src.milestones) ? src.milestones : [],
        coachThreads: Array.isArray(src.coachThreads) ? src.coachThreads : [],
        generalThreads: Array.isArray(src.generalThreads) ? src.generalThreads : [],
        activeCoachThreadId: src.activeCoachThreadId || null,
        activeGeneralThreadId: src.activeGeneralThreadId || null,
        activeProject: src.activeProject || (Array.isArray(src.projects) && src.projects[0]?.id) || null,
        autoVoice: !!src.autoVoice,
        voiceEnabled: src.voiceEnabled !== undefined ? !!src.voiceEnabled : true,
        useProjectContext: src.useProjectContext !== undefined ? !!src.useProjectContext : true
      };
    }
    save();
  }
  if (!Array.isArray(data.verifiedModels) || !data.verifiedModels.length) data.verifiedModels = [...VERIFIED_DEFAULT_MODELS];
  if (!data.backendUrl) data.backendUrl = "/api/chat";
  const p = safeRead(PROFILE, null);
  if (p && typeof p === "object") profile = { ...profile, ...p };
  const savedTheme = localStorage.getItem(THEME) || "dark";
  document.body.classList.toggle("light", savedTheme === "light");
  document.body.classList.toggle("black", savedTheme === "black");
  const themeBtn = $("themeButton"); if (themeBtn) { themeBtn.textContent = savedTheme === "light" ? "☼" : savedTheme === "black" ? "◐" : "☾"; themeBtn.title = `Theme: ${savedTheme}. Tap to change.`; }
  document.body.classList.toggle("low-data", !!data.lowDataMode);
}

/* ============== NETWORK, USAGE & PWA ============== */
function updateNetworkUI() {
  const online = navigator.onLine !== false;
  const badge = $("netBadge");
  if (badge) {
    badge.classList.toggle("online", online);
    badge.classList.toggle("offline", !online);
    const txt = badge.querySelector(".net-txt");
    if (txt) txt.textContent = online ? "Online" : "Offline";
  }
}
function usageToday() {
  const all = safeRead(USAGE_KEY, {}); const day = new Date().toLocaleDateString("en-CA");
  return all.day === day ? all : { day, count: 0 };
}
function recordUsageRequest() {
  const u = usageToday(); u.count++;
  try { localStorage.setItem(USAGE_KEY, JSON.stringify(u)); } catch (e) {}
  updateUsageCard();
}
function nextPacificResetLabel() {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(now);
    const get = t => Number(parts.find(p => p.type === t)?.value || 0);
    const ptAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
    const reset = new Date(Date.UTC(get("year"), get("month") - 1, get("day") + 1, 0, 0, 0) - (ptAsUtc - now.getTime()));
    return "Resets approx. " + reset.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch (e) { return "Daily reset estimated"; }
}
function updateUsageCard() {
  const fill = $("usageFill"); if (!fill) return;
  const u = usageToday(), pct = Math.min(100, Math.round(u.count / USAGE_PLANNING_ALLOWANCE * 100));
  fill.style.width = pct + "%";
  $("usageCount").textContent = u.count + " tracked requests";
  $("usagePercent").textContent = pct + "% of DevSense planning target";
  $("usageReset").textContent = nextPacificResetLabel();
}
function updateApiPill() {
  const pill = $("dashApiPill"), txt = $("dashApiText");
  if (!pill || !txt) return;
  const ready = navigator.onLine !== false && window.location.protocol !== "file:";
  pill.classList.toggle("ready", ready);
  const label = data.routeMode === "auto" ? "Auto (Flash + Helium)" : data.routeMode === "fast" ? "Fast (Flash)" : data.routeMode === "deep" ? "Deep (Helium)" : data.geminiModel;
  txt.textContent = ready ? `${label} · Ready` : "Offline / Local Shell";
}

/* ============== SCREENS & ZONES ============== */
function updateScrollTools() {
  const show = !$("workspaceScreen").classList.contains("hidden") && currentZone !== "coach" && currentZone !== "ai";
  $("scrollTools").classList.toggle("hidden", !show);
}
function showScreen(which) {
  if (which !== "workspace") document.body.classList.remove("in-chat");
  ["welcomeScreen", "profileScreen", "workspaceScreen"].forEach(x => $(x).classList.toggle("hidden", x !== which + "Screen"));
  if (which !== "workspace") stopListening();
  updateScrollTools(); window.scrollTo({ top: 0, behavior: "instant" });
}
function showWelcome() { showScreen("welcome"); }
function showProfile(zone = "coach") {
  nextZone = zone; $("creatorName").value = profile.name === "Creator" ? "" : profile.name;
  $("skillLevel").value = profile.level; showScreen("profile");
}
function showWorkspace(zone = "dashboard") {
  showScreen("workspace"); $("profileLabel").textContent = profile.name;
  $("welcomeTitle").textContent = "Welcome back, " + profile.name + ".";
  updateApiPill(); updateNetworkUI();
  if (zone === "dashboard") showDashboard(); else goZone(zone);
}
function setActiveNav(zone) { document.querySelectorAll(".nav-card").forEach(b => b.classList.toggle("active", b.dataset.zone === zone)); }
function showDashboard() {
  document.body.classList.remove("in-chat");
  stopListening(); const main = $("workspaceMain");
  main.classList.remove("page-mode", "chat-mode"); main.classList.add("dashboard-mode");
  $("backWorkspace").classList.add("hidden"); $("zoneContent").innerHTML = "";
  currentZone = "dashboard"; updateApiPill(); updateUsageCard(); updateScrollTools();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function goZone(zone) {
  if (zone !== "coach" && zone !== "ai") stopListening();
  currentZone = zone; data.lastZone = zone; save(); renderZone(zone); updateScrollTools();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function renderZone(zone) {
  const p = $("zoneContent"); if (!p) return;
  document.body.classList.toggle("in-chat", zone === "coach" || zone === "ai");
  currentZone = zone; plusMenuOpen = false;
  const main = $("workspaceMain"); main.classList.remove("dashboard-mode"); main.classList.add("page-mode");
  main.classList.toggle("chat-mode", zone === "coach" || zone === "ai");
  $("backWorkspace").classList.remove("hidden"); setActiveNav(zone);
  if (zone === "coach") renderChat("coach");
  else if (zone === "ai") renderChat("general");
  else if (zone === "projects") renderProjects();
  else if (zone === "knowledge") renderKnowledge();
  else if (zone === "progress") renderProgress();
  else if (zone === "settings") renderSettings();
  else if (zone === "templates") renderTemplates();
  else if (zone === "app-studio") renderCreationStudio("app");
  else if (zone === "game-studio") renderCreationStudio("game");
  else if (zone === "workflows") renderWorkflows();
  else if (zone === "icon-shop") renderIconShop();
  else renderChat("coach");
  updateScrollTools();
}

/* ============== MARKDOWN, MATH PROTECTION & HTML PREVIEW ============== */
function isHtmlSnippet(lang, code) {
  if (/^html?$/i.test(lang)) return true;
  return /<!doctype\s+html|<html[\s>]|<body[\s>]|(<style[\s>][\s\S]*<\/style>)|(<canvas[\s>][\s\S]*<script)/i.test(code);
}
function renderMarkdown(raw) {
  const src = String(raw || "").replace(/\r\n/g, "\n");
  const parts = [], fenceRe = /```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g;
  let last = 0, m;
  while ((m = fenceRe.exec(src)) !== null) {
    if (m.index > last) parts.push({ type: "text", val: src.slice(last, m.index) });
    parts.push({ type: "code", lang: (m[1] || "code").trim(), val: m[2].replace(/\n$/, "") });
    last = fenceRe.lastIndex;
  }
  if (last < src.length) parts.push({ type: "text", val: src.slice(last) });
  return parts.map(part => {
    if (part.type === "code") {
      const enc = esc(encodeURIComponent(part.val));
      const htmlBtns = isHtmlSnippet(part.lang, part.val)
        ? `<button type="button" class="copy-code-btn preview-btn" data-action="preview-html" data-code="${enc}">▶ Live Preview</button><button type="button" class="copy-code-btn" data-action="download-html" data-code="${enc}">⬇ Download .html</button>`
        : "";
      return `<div class="code-block"><div class="code-head"><span>${esc(part.lang)}</span><div class="code-head-btns">${htmlBtns}<button type="button" class="copy-code-btn" data-action="copy-code" data-code="${enc}">Copy code</button></div></div><pre><code>${esc(part.val)}</code></pre></div>`;
    }
    return formatTextBlocks(part.val);
  }).join("");
}
function formatInline(escaped) {
  const tokens = [];
  let s = escaped.replace(/(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+?\$|`[^`\n]+`)/g, m => {
    const idx = tokens.length;
    tokens.push(m.startsWith("`") ? `<code class="inline-code">${m.slice(1, -1)}</code>` : m);
    return `\u0000TK${idx}\u0000`;
  });
  s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^\*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  s = s.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
  return s.replace(/\u0000TK(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
}
function formatTextBlocks(text) {
  const lines = esc(text).split("\n");
  let html = "", inUl = false, inOl = false, para = [];
  const flush = () => { if (para.length) { html += `<p>${formatInline(para.join("<br>"))}</p>`; para = []; } };
  const close = () => { if (inUl) { html += "</ul>"; inUl = false; } if (inOl) { html += "</ol>"; inOl = false; } };
  for (const line of lines) {
    const t = line.trim();
    if (!t) { flush(); close(); continue; }
    if (/^---+$/.test(t)) { flush(); close(); html += "<hr>"; continue; }
    const h = t.match(/^(#{1,4})\s+(.+)$/);
    if (h) { flush(); close(); html += `<h${h[1].length}>${formatInline(h[2])}</h${h[1].length}>`; continue; }
    const bq = t.match(/^&gt;\s?(.*)$/);
    if (bq) { flush(); close(); html += `<blockquote>${formatInline(bq[1])}</blockquote>`; continue; }
    const ul = t.match(/^[-*]\s+(.+)$/);
    if (ul) { flush(); if (inOl) { html += "</ol>"; inOl = false; } if (!inUl) { html += "<ul>"; inUl = true; } html += `<li>${formatInline(ul[1])}</li>`; continue; }
    const ol = t.match(/^\d+\.\s+(.+)$/);
    if (ol) { flush(); if (inUl) { html += "</ul>"; inUl = false; } if (!inOl) { html += "<ol>"; inOl = true; } html += `<li>${formatInline(ol[1])}</li>`; continue; }
    close(); para.push(line);
  }
  flush(); close(); return html;
}
function typesetChatMath() {
  if (data.lowDataMode) return;
  const target = $("chatMessages");
  if (window.MathJax?.typesetPromise && target) window.MathJax.typesetPromise([target]).catch(() => {});
}
window.__devsenseTypeset = typesetChatMath;

function openPreviewModal(code) {
  currentPreviewHtml = code;
  const frame = $("previewFrame");
  if (frame) frame.srcdoc = code;
  $("previewModal")?.classList.remove("hidden");
}
function closePreviewModal() {
  const frame = $("previewFrame"); if (frame) frame.srcdoc = "about:blank";
  $("previewModal")?.classList.add("hidden");
}
function downloadHtmlFile(code, filename = "devsense-app.html") {
  const blob = new Blob([code], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  notify("HTML file downloaded!");
}

/* ============== VOICE (TTS WAVEFORM & MIC) ============== */
function stripMarkdownForSpeech(text) {
  return String(text || "").replace(/```[\s\S]*?```/g, " Code block omitted. ").replace(/`([^`]+)`/g, "$1").replace(/[#>*_~$\\]/g, "").replace(/\s+/g, " ").trim();
}
function speakText(text, msgId = null) {
  if (!("speechSynthesis" in window)) { notify("Voice playback is not supported in this browser."); return; }
  if (msgId && speakingMsgId === msgId) { stopSpeech(); return; }
  window.speechSynthesis.cancel();
  const clean = stripMarkdownForSpeech(text); if (!clean) return;
  const u = new SpeechSynthesisUtterance(clean); u.rate = 1.05;
  speakingMsgId = msgId;
  u.onend = u.onerror = () => { speakingMsgId = null; refreshSpeechButtons(); };
  window.speechSynthesis.speak(u); refreshSpeechButtons();
}
function stopSpeech() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  speakingMsgId = null; refreshSpeechButtons();
}
function refreshSpeechButtons() {
  document.querySelectorAll("[data-action='speak-msg']").forEach(btn => {
    const active = speakingMsgId && btn.dataset.msgId === speakingMsgId;
    btn.innerHTML = active ? `${WAVE_HTML} Stop` : `${SPEAKER_SVG} Listen`;
  });
}
function startRecognitionSession() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || !isListening) return;
  recognition = new SR();
  recognition.lang = navigator.language || "en-US";
  recognition.interimResults = true;
  recognition.continuous = true;
  recognition.onresult = e => {
    const transcript = Array.from(e.results).map(r => String(r[0].transcript || "").trim()).filter(Boolean).join(" ").trim();
    const box = $("chatInput");
    if (box) { box.value = (voiceTranscriptBase ? voiceTranscriptBase + " " : "") + transcript; autoResizeTextarea(box); }
  };
  recognition.onerror = err => {
    if (err.error === "not-allowed" || err.error === "service-not-allowed") {
      isListening = false; updateMicUI(); notify("Microphone access denied. Check browser permissions.");
    }
  };
  recognition.onend = () => {
    const box = $("chatInput");
    if (box) voiceTranscriptBase = box.value.trim();
    recognition = null;
    if (isListening) {
      clearTimeout(voiceRestartTimer);
      voiceRestartTimer = setTimeout(() => { if (isListening) startRecognitionSession(); }, 280);
    } else updateMicUI();
  };
  try { recognition.start(); } catch (e) {
    clearTimeout(voiceRestartTimer);
    voiceRestartTimer = setTimeout(() => { if (isListening && !recognition) startRecognitionSession(); }, 500);
  }
}
function toggleVoiceInput() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { notify("Voice input is not supported in this browser."); return; }
  if (isListening) { stopListening(); return; }
  const input = $("chatInput");
  voiceTranscriptBase = input ? input.value.trim() : "";
  isListening = true; updateMicUI(); startRecognitionSession();
}
function stopListening() { isListening = false; clearTimeout(voiceRestartTimer); if (recognition) { try { recognition.stop(); } catch (e) {} } recognition = null; updateMicUI(); }
function updateMicUI() {
  const btn = $("micBtn"); if (btn) btn.classList.toggle("listening", isListening);
  const wave = $("userVoiceWavefront");
  if (wave) { wave.hidden = !isListening; wave.classList.toggle("active", isListening); }
}

/* ============== CHAT THREADS & STREAMING ============== */
function getThreads(mode) { return mode === "coach" ? data.coachThreads : data.generalThreads; }
function getActiveThreadId(mode) { return mode === "coach" ? data.activeCoachThreadId : data.activeGeneralThreadId; }
function setActiveThreadId(mode, tid) { if (mode === "coach") data.activeCoachThreadId = tid; else data.activeGeneralThreadId = tid; }
function ensureActiveThread(mode) {
  const threads = getThreads(mode); let thread = threads.find(t => t.id === getActiveThreadId(mode));
  if (!thread) {
    if (threads.length) { thread = threads[0]; setActiveThreadId(mode, thread.id); }
    else { thread = makeThread(mode, "New Chat", []); threads.unshift(thread); setActiveThreadId(mode, thread.id); save(); }
  }
  return thread;
}
function startNewThread(mode) {
  const threads = getThreads(mode), cur = threads.find(t => t.id === getActiveThreadId(mode));
  if (cur && cur.messages.length === 0) { if (window.innerWidth <= 860) data.sidebarOpen = false; renderChat(mode); return; }
  const t = makeThread(mode, "New Chat", []); threads.unshift(t); setActiveThreadId(mode, t.id);
  if (window.innerWidth <= 860) data.sidebarOpen = false;
  save(); renderChat(mode);
}
function makeConversationSummary(thread) {
  const msgs = (thread?.messages || []).filter(m => m.text && m.text.trim());
  const u = msgs.filter(m => m.role === "user").slice(-6).map(m => "User: " + m.text.trim().replace(/\s+/g, " ").slice(0, 320));
  const a = msgs.filter(m => m.role === "assistant").slice(-4).map(m => "DevSense: " + m.text.trim().replace(/\s+/g, " ").slice(0, 260));
  return ["Previous chat: " + (thread?.title || "Chat"), ...u, ...a].join("\n").slice(0, 5000);
}
function startNewThreadWithSummary(mode, sourceThread) {
  const threads = getThreads(mode), t = makeThread(mode, "Continued: " + (sourceThread?.title || "Chat"), []);
  t.summary = makeConversationSummary(sourceThread); threads.unshift(t); setActiveThreadId(mode, t.id);
  if (window.innerWidth <= 860) data.sidebarOpen = false;
  save(); renderChat(mode); notify("New chat started with a summary.");
}
function estimateThreadTokens(thread, extra = "") {
  const chars = (thread?.messages || []).reduce((n, m) => n + String(m.text || "").length, 0) + String(extra || "").length;
  return Math.ceil(chars / 4);
}
function updateChatContextNotice(thread) {
  const el = $("chatContextNotice"); if (!el) return;
  const tokens = estimateThreadTokens(thread), pct = Math.min(100, Math.round(tokens / DEV_SENSE_CONTEXT_LIMIT * 100));
  if (pct < 75) { el.className = "chat-context-notice"; el.textContent = ""; return; }
  if (tokens >= DEV_SENSE_CONTEXT_LIMIT) {
    el.className = "chat-context-notice visible warning";
    el.innerHTML = `<span><strong>Conversation capacity reached.</strong> Previous messages stay saved in History.</span><button type="button" class="small-btn" data-action="new-thread-summary" data-mode="${currentZone === "coach" ? "coach" : "general"}">＋ Start New Chat</button>`;
  } else {
    el.className = "chat-context-notice visible";
    el.textContent = `Approaching context capacity (~${pct}%). You can continue or start a new chat anytime.`;
  }
}

function renderThreadSidebar(mode, activeId) {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const todayMs = start.getTime(), q = chatSearchQuery.trim().toLowerCase();
  const list = getThreads(mode).filter(t => !q || t.title.toLowerCase().includes(q) || t.messages.some(m => m.text.toLowerCase().includes(q))).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const groups = { Pinned: list.filter(t => t.pinned), Today: list.filter(t => !t.pinned && (t.updatedAt || 0) >= todayMs), Earlier: list.filter(t => !t.pinned && (t.updatedAt || 0) < todayMs) };
  const html = Object.entries(groups).map(([label, arr]) => !arr.length ? "" : `<div class="thread-group">${label}</div>` + arr.map(t => `
    <div class="thread-row ${t.id === activeId ? "active" : ""}">
      <button type="button" class="thread-title-btn" data-action="select-thread" data-mode="${mode}" data-id="${esc(t.id)}" title="${esc(t.title)}">${t.pinned ? "📌 " : ""}${esc(t.title)}</button>
      <div class="thread-tools">
        <button type="button" class="tiny-icon" data-action="pin-thread" data-mode="${mode}" data-id="${esc(t.id)}" title="Pin">📌</button>
        <button type="button" class="tiny-icon" data-action="rename-thread" data-mode="${mode}" data-id="${esc(t.id)}" title="Rename">✎</button>
        <button type="button" class="tiny-icon" data-action="delete-thread" data-mode="${mode}" data-id="${esc(t.id)}" title="Delete">✕</button>
      </div>
    </div>`).join("")).join("");
  return html || `<div class="muted" style="padding:18px 12px;text-align:center">No matching conversations.</div>`;
}
function updateChatScrollDownBtn() {
  const s = $("chatMessages"), b = $("chatScrollDown");
  if (s && b) b.classList.toggle("hidden", s.scrollHeight - s.scrollTop - s.clientHeight < 110);
}

function renderChat(mode) {
  const coach = mode === "coach", thread = ensureActiveThread(mode);
  const project = data.projects.find(p => p.id === data.activeProject) || data.projects[0];
  const collapsed = !data.sidebarOpen;
  const routeVal = data.routeMode === "manual" ? `manual:${data.geminiModel}` : data.routeMode;

  const suggestions = [
    ["Code Suggestion", "Get a practical idea for your code or project.", "Suggest a useful code improvement for the project or task I describe."],
    ["Explain Math", "Work through a maths problem clearly.", "Explain this maths problem step by step, showing the reasoning."],
    ["Fix Bug", "Find the cause and help repair an issue.", "Help me diagnose and fix this bug. Ask for the relevant code or error if needed."]
  ];

  const msgsHtml = thread.messages.length
    ? thread.messages.map((m, i) => renderBubble(m, i, mode, i === thread.messages.length - 1)).join("")
    : `<div class="chat-hero">
         <div class="hero-sparkle">${coach ? "⌘" : "✦"}</div>
         <h3>${coach ? "DevSense Game & App Coach" : "Hello, " + esc(profile.name)}</h3>
         <p>${coach ? "Streaming AI with Live HTML Preview & Download. Ask for games, apps, scripts, or debugging." : "Fast streaming AI with step-by-step math, URL reading, camera/image upload, and voice."}</p>
         <div class="suggestion-grid">${suggestions.map(s => `<button type="button" class="suggestion-card" data-action="quick-prompt" data-mode="${mode}" data-prompt="${esc(s[2])}"><strong>${esc(s[0])}</strong><span>${esc(s[1])}</span></button>`).join("")}</div>
       </div>`;

  const attachHtml = pendingAttachments.length ? `<div class="attach-strip">${pendingAttachments.map((a, idx) => `
    <div class="attach-chip">${a.kind === "image" ? `<img src="${a.previewUrl}" alt="">` : `<span>📄</span>`}<span>${esc(a.name)}</span>
      <button type="button" class="tiny-icon" data-action="remove-attach" data-index="${idx}">✕</button>
    </div>`).join("")}</div>` : "";

  $("zoneContent").innerHTML = `
  <div class="gemini-shell ${collapsed ? "sidebar-collapsed" : ""}" id="geminiShell">
   <aside class="chat-sidebar" aria-label="Chat history">
    <div class="sidebar-top">
     <button type="button" class="new-chat-btn" data-action="new-thread" data-mode="${mode}">＋ New ${coach ? "Coach" : "AI"} Chat</button>
     <input type="search" class="sidebar-search" id="chatHistorySearch" placeholder="Search chat history..." value="${esc(chatSearchQuery)}">
    </div>
    <div class="thread-list" id="threadList">${renderThreadSidebar(mode, thread.id)}</div>
    <div class="sidebar-foot"><span>${getThreads(mode).length} chats</span><button type="button" class="small-btn" data-action="open-settings">⚙️ Settings</button></div>
   </aside>
   <div class="sidebar-backdrop" data-action="close-sidebar"></div>

   <div class="chat-main">
    <div class="chat-topbar">
     <div class="chat-topbar-left">
      <button type="button" class="curved-back-btn" data-action="back-dashboard" title="Back to workspace" aria-label="Back to workspace">‹</button>
      <button type="button" class="icon-btn" data-action="toggle-sidebar" title="Chat History" aria-label="Open chat history">☰</button>
      <div class="chat-title-block">
       <strong>${coach ? "⌘ Coach" : "✦ AI Chat"} <span class="badge">${esc(thread.title)}</span></strong>
       <small>${data.lowDataMode ? "Low-Data Mode ON" : "Streaming Auto-Router"}</small>
      </div>
     </div>
     <div class="chat-topbar-right">
      <select class="model-mini-select" id="routeModeSelect" title="Model Router">
       <option value="auto" ${routeVal === "auto" ? "selected" : ""}>⚡ Auto (Flash + Helium)</option>
       <option value="fast" ${routeVal === "fast" ? "selected" : ""}>🚀 Fast (Flash-Lite)</option>
       <option value="deep" ${routeVal === "deep" ? "selected" : ""}>🧠 Deep (Helium)</option>
       ${(data.verifiedModels || []).map(m => `<option value="manual:${esc(m)}" ${routeVal === "manual:" + m ? "selected" : ""}>Manual: ${esc(m)}</option>`).join("")}
      </select>
      ${coach && project ? `<button type="button" class="mode-pill ${data.useProjectContext ? "on" : ""}" data-action="toggle-context">▣ ${esc(project.name)} ${data.useProjectContext ? "ON" : "OFF"}</button>` : ""}
      <div class="chat-menu-wrap"><button type="button" class="icon-btn chat-menu-trigger" data-action="toggle-chat-menu" aria-label="More chat actions" title="More actions">⋮</button><div class="chat-menu-pop hidden" id="chatMenuPop"><button type="button" class="menu-item" data-action="export">⇩ Export backup</button><button type="button" class="menu-item" data-action="clear-active-chat">⌫ Clear this chat</button><button type="button" class="menu-item" data-action="open-settings">⚙ Settings &amp; model</button></div></div>
     </div>
    </div>
    <div id="chatContextNotice" class="chat-context-notice" aria-live="polite"></div>

    <div class="chat-stream-wrap">
     <div class="chat-stream" id="chatMessages">
      ${thread.summary ? `<div class="chat-summary-card"><strong>Continuing from previous chat</strong><p>${esc(thread.summary)}</p></div>` : ""}
      ${msgsHtml}
     </div>
     <button type="button" id="chatScrollDown" class="chat-scroll-down hidden" data-action="scroll-chat-bottom" title="Jump to latest">${DOWN_SVG}</button>
    </div>

    <div class="composer-wrap">
     <div id="userVoiceWavefront" class="user-voice-wavefront ${isListening ? "active" : ""}" aria-live="polite" ${isListening ? "" : "hidden"}><span class="voice-wave-label">Listening to you</span>${WAVE_HTML}</div>
     <div class="quick-chips-bar" aria-label="Chat follow-up actions">
      <button type="button" class="q-chip" data-action="context-followup" data-follow="Explain further">✦ Explain further</button>
      <button type="button" class="q-chip" data-action="context-followup" data-follow="Fix this code">⌘ Fix this code</button>
      <button type="button" class="q-chip" data-action="context-followup" data-follow="Continue project">↗ Continue project</button>
      <button type="button" class="q-chip" data-action="context-followup" data-follow="Create a diagram">◇ Create a diagram</button>
      <button type="button" class="q-chip" data-action="focus-history">⌕ Search old chats</button>
     </div>
     <form id="chatForm" class="composer-box" data-mode="${mode}">
      <div class="plus-menu ${plusMenuOpen ? "" : "hidden"}" id="plusMenu">
       <button type="button" class="plus-item" data-action="pick-camera">📷 Take Photo (Camera)</button>
       <button type="button" class="plus-item" data-action="pick-image">🖼 Upload Image / Screenshot</button>
       <button type="button" class="plus-item" data-action="pick-file">📄 Attach Code / Script / Text</button>
       ${coach && project ? `<button type="button" class="plus-item" data-action="toggle-context">▣ Project Context: ${data.useProjectContext ? "ON" : "OFF"}</button>` : ""}
       <button type="button" class="plus-item" data-action="stop-voice">■ Stop Voice Playback</button>
      </div>
      ${attachHtml}
      <div class="composer-row">
       <button type="button" class="plus-btn" data-action="toggle-plus" title="Attach photo, file, or options">＋</button>
       <input type="file" id="chatCameraInput" accept="image/*" capture="environment" hidden>
       <input type="file" id="chatImageInput" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden>
       <input type="file" id="chatFileInput" accept=".txt,.md,.gd,.js,.ts,.py,.json,.html,.css,.csv,.xml,.shader,.tscn" multiple hidden>
       <textarea name="message" id="chatInput" placeholder="${coach ? "Ask DevSense Coach, request an HTML game/app, or tap +..." : "Ask DevSense anything, paste a link, or tap mic..."}" rows="1"></textarea>
       <button type="button" id="micBtn" class="mic-btn ${isListening ? "listening" : ""}" data-action="toggle-mic" title="Voice input">${MIC_SVG}</button>
       ${busy
        ? `<button type="button" class="send-btn stop" data-action="stop-generation" title="Stop generating">■</button>`
        : `<button type="submit" class="send-btn" aria-label="Send message" title="Send message">${UP_ARROW_SVG}</button>`}
      </div>
     </form>
     <div class="composer-hint">
      <span>${coach ? "Coach · " + esc(profile.level) : "AI Chat"} · Auto-Router</span>
      <span>Enter to send · Shift+Enter for new line</span>
     </div>
    </div>
   </div>
  </div>`;

  const stream = $("chatMessages");
  if (stream) { stream.scrollTop = stream.scrollHeight; stream.addEventListener("scroll", updateChatScrollDownBtn, { passive: true }); updateChatScrollDownBtn(); }
  updateChatContextNotice(thread); typesetChatMath();
  const input = $("chatInput");
  if (input) { autoResizeTextarea(input); if (window.innerWidth > 760) input.focus({ preventScroll: true }); }
}

function renderBubble(m, index, mode, isLast) {
  const isUser = m.role === "user";
  const bodyHtml = isUser ? `<p>${esc(m.text).replace(/\n/g, "<br>")}</p>` : renderMarkdown(m.text);
  const shouldFold = String(m.text || "").length > 950;
  const badges = Array.isArray(m.attachments) && m.attachments.length ? m.attachments.map(n => `<span class="attach-badge">📎 ${esc(n)}</span>`).join(" ") : "";
  const isSpeaking = speakingMsgId === m.id;
  const metaLabel = !isUser && (m.modelUsed || m.elapsed) ? `${esc(m.modelUsed || "")}${m.elapsed ? " · " + esc(m.elapsed) : ""}` : esc(m.date || "");
  return `
  <div class="msg-row ${isUser ? "user" : "assistant"}" data-msg-row="${esc(m.id)}">
   ${!isUser ? `<div class="msg-avatar ai" aria-hidden="true">✦</div>` : ""}
   <article class="bubble">
    <div class="bubble-head"><span class="bubble-role">${isUser ? esc(profile.name) : "DevSense AI"}</span><span>${metaLabel}</span></div>
    ${m.routeNote && m.switchedFrom ? `<div class="route-note">↻ ${esc(m.routeNote)}</div>` : ""}
    <div class="bubble-body ${shouldFold ? "folded" : ""}">${bodyHtml}</div>
    ${shouldFold ? `<button type="button" class="fold-toggle" data-action="toggle-message-fold">Show more</button>` : ""}
    ${badges ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">${badges}</div>` : ""}
    ${!isUser ? `<div class="bubble-actions">
     <button type="button" class="small-btn" data-action="copy-msg" data-mode="${mode}" data-index="${index}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg> Copy</button>
     <button type="button" class="small-btn" data-action="speak-msg" data-mode="${mode}" data-index="${index}" data-msg-id="${esc(m.id)}">${isSpeaking ? `${WAVE_HTML} Stop` : `${SPEAKER_SVG} Listen`}</button>
     ${mode === "coach" ? `<button type="button" class="small-btn" data-action="save-knowledge" data-mode="${mode}" data-index="${index}">▤ Save Knowledge</button>` : ""}
     ${isLast && !busy ? `<button type="button" class="small-btn" data-action="${m.isError ? "retry-msg" : "regen-msg"}" data-mode="${mode}">${m.isError ? "↻ Retry" : "↻ Regenerate"}</button>` : ""}
    </div>` : ""}
   </article>
  </div>`;
}

function autoResizeTextarea(el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 140) + "px"; }

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => { const url = String(r.result || ""); resolve({ kind: "image", name: file.name, mimeType: file.type || "image/png", base64: url.split(",")[1] || "", previewUrl: url }); };
    r.onerror = () => reject(new Error("Could not read " + file.name));
    r.readAsDataURL(file);
  });
}
async function handleAttachedImages(files) {
  for (const f of files) {
    if (pendingAttachments.length >= 3) { notify("Max 3 attachments per message."); break; }
    if (f.size > 3 * 1024 * 1024) { notify(f.name + " exceeds 3 MB."); continue; }
    pendingAttachments.push(await readImageFile(f));
  }
  plusMenuOpen = false; renderChat(currentZone === "coach" ? "coach" : "general");
}
async function handleAttachedTextFiles(files) {
  for (const f of files) {
    if (pendingAttachments.length >= 3) { notify("Max 3 attachments per message."); break; }
    if (f.size > 512 * 1024) { notify(f.name + " exceeds 512 KB."); continue; }
    pendingAttachments.push({ kind: "text", name: f.name, content: (await f.text()).slice(0, 35000) });
  }
  plusMenuOpen = false; renderChat(currentZone === "coach" ? "coach" : "general");
}

function buildSystemInstruction(mode) {
  const credit = `Identity: You are DevSense AI, created by Jeffrey Timipere of J and I Studios Incorporation and THE.J Studios (powered by Google Gemini). If asked who built DevSense, credit Jeffrey Timipere, J and I Studios Incorporation, and THE.J Studios. Assisting ${profile.name}.`;
  const mathGuide = `For math, explain step by step using LaTeX: \\( ... \\) inline and \\[ ... \\] displayed, \\frac{a}{b} for fractions, \\sqrt{x} for square roots. Never wrap math in code blocks.`;
  if (mode === "coach") {
    const project = data.projects.find(p => p.id === data.activeProject) || data.projects[0];
    let sys = `${credit}\n\nRole: DevSense Game & App Coach (user level: ${profile.level}). When asked to create an HTML app or game, output a clean complete single-file \`\`\`html code block so the user can run it in Live Preview.\n\n${mathGuide}`;
    if (data.useProjectContext && project) {
      const notes = (project.notes || []).slice(0, 4).map(n => "- " + n.text).join("\n");
      sys += `\n\nActive Project: ${project.name} (${project.engine}). ${project.description || ""}`;
      if (notes) sys += `\nRecent Notes:\n${notes}`;
    }
    return sys;
  }
  return `${credit}\n\nRole: Helpful everyday AI assistant using clean Markdown.\n\n${mathGuide}`;
}

function startResponseTimer() {
  stopResponseTimer();
  requestStartedAt = performance.now();
  lastChunkAt = requestStartedAt;
  timerInterval = setInterval(() => {
    const now = performance.now();
    const totalSec = ((now - requestStartedAt) / 1000).toFixed(1) + "s";
    const tEl = $("liveTimer"); if (tEl) tEl.textContent = totalSec;
    const sEl = $("slowNotice");
    if (sEl) sEl.textContent = (now - lastChunkAt > 5500) ? "Taking longer due to your network — still working…" : "";
  }, 100);
}
function stopResponseTimer() {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  return requestStartedAt ? ((performance.now() - requestStartedAt) / 1000).toFixed(1) + "s" : "";
}

async function sendChat(mode, text, isRegen = false) {
  if (busy) return;
  if (navigator.onLine === false) { notify("You are offline. Reconnect to send AI prompts."); return; }
  if (window.location.protocol === "file:") { notify("Open your live Vercel URL so /api/chat works."); return; }

  stopListening();
  const thread = ensureActiveThread(mode);
  const atts = isRegen ? [] : [...pendingAttachments];

  if (!isRegen) {
    const clean = String(text || "").trim() || (atts.length ? "Please inspect the attached file(s)." : "");
    if (!clean) return;
    if (estimateThreadTokens(thread, clean) >= DEV_SENSE_CONTEXT_LIMIT) { startNewThreadWithSummary(mode, thread); return; }
    if (thread.messages.length === 0 && thread.title === "New Chat") thread.title = autoTitleFromPrompt(clean);
    thread.messages.push({ id: id(), role: "user", text: clean, date: nowDate(), attachments: atts.map(a => a.name) });
    thread.updatedAt = Date.now(); pendingAttachments = []; plusMenuOpen = false; save();
  }

  busy = true;
  renderChat(mode);
  const streamBox = $("chatMessages");
  const statusEl = document.createElement("div");
  statusEl.className = "stream-status-bar";
  statusEl.innerHTML = `<span><span class="thinking-dots"><span></span><span></span><span></span></span><span id="streamLabel">Routing &amp; generating…</span> <span id="slowNotice" class="slow-notice"></span></span><strong><span id="liveTimer">0.0s</span></strong>`;
  const liveRow = document.createElement("div");
  const liveMsgId = id();
  liveRow.className = "msg-row assistant";
  liveRow.innerHTML = `<div class="msg-avatar ai">✦</div><article class="bubble"><div class="bubble-head"><span class="bubble-role">DevSense AI</span><span id="liveModelTag">Connecting…</span></div><div id="liveRouteNote" class="route-note hidden"></div><div class="bubble-body" id="liveStreamBody"><p class="muted thinking-copy"><span class="thinking-dots"><span></span><span></span><span></span></span>Thinking…</p></div></article>`;
  streamBox.appendChild(statusEl);
  streamBox.appendChild(liveRow);
  streamBox.scrollTop = streamBox.scrollHeight;

  startResponseTimer();
  abortCtrl = new AbortController();
  const hardTimeout = setTimeout(() => abortCtrl?.abort(), 45000);

  let fullText = "", modelUsed = "", switchedFrom = null, routeNote = "", isError = false;
  try {
    let fullMsg = thread.messages[thread.messages.length - 1]?.text || "";
    const images = [];
    for (const a of atts) {
      if (a.kind === "text") fullMsg += `\n\n--- Attached File: ${a.name} ---\n\`\`\`\n${a.content}\n\`\`\``;
      else if (a.kind === "image") images.push({ mimeType: a.mimeType, base64: a.base64 });
    }
    const histLimit = data.lowDataMode ? -4 : -8;
    const history = thread.messages.slice(histLimit).map(m => ({ role: m.role, content: m.text }));
    if (history.length && history[history.length - 1].role === "user") history[history.length - 1].content = fullMsg;

    recordUsageRequest();
    const res = await fetch(data.backendUrl.trim() || "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        application: "DevSense", mode, stream: true,
        routeMode: data.routeMode, model: data.geminiModel, lowData: !!data.lowDataMode,
        systemInstruction: buildSystemInstruction(mode) + (thread.summary ? "\n\nPrevious conversation summary:\n" + thread.summary : ""),
        message: fullMsg, images, history
      }),
      signal: abortCtrl.signal
    });

    const ct = res.headers.get("content-type") || "";
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const err = new Error(errJson.error || "Service unavailable");
      err.status = res.status; err.code = errJson.code || ""; err.resetAt = errJson.resetAt;
      throw err;
    }

    if (ct.includes("text/event-stream") && res.body) {
      const reader = res.body.getReader(), decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        lastChunkAt = performance.now();
        buf += decoder.decode(value, { stream: true });
        let m;
        while ((m = buf.match(/\r?\n\r?\n/)) !== null) {
          const block = buf.slice(0, m.index);
          buf = buf.slice(m.index + m[0].length);
          const dataLines = block.split(/\r?\n/).filter(l => l.startsWith("data:")).map(l => l.slice(5).trim());
          if (!dataLines.length) continue;
          let evt = null;
          try { evt = JSON.parse(dataLines.join("\n")); } catch (e) { continue; }
          if (evt.type === "meta") {
            modelUsed = evt.modelUsed || ""; switchedFrom = evt.switchedFrom || null; routeNote = evt.routeNote || "";
            const mt = $("liveModelTag"); if (mt && modelUsed) mt.textContent = modelUsed;
            if (switchedFrom && routeNote) { const rn = $("liveRouteNote"); if (rn) { rn.textContent = "↻ " + routeNote; rn.classList.remove("hidden"); } }
            const sl = $("streamLabel"); if (sl) sl.textContent = `Thinking · ${modelUsed || "Gemini"}…`;
          } else if (evt.type === "chunk" && evt.text) {
            fullText += evt.text;
            const bodyEl = $("liveStreamBody");
            if (bodyEl) bodyEl.innerHTML = renderMarkdown(fullText);
            if (streamBox.scrollHeight - streamBox.scrollTop - streamBox.clientHeight < 180) streamBox.scrollTop = streamBox.scrollHeight;
          } else if (evt.type === "error") {
            throw new Error(evt.error || "Stream interrupted");
          }
        }
      }
    } else {
      const j = await res.json();
      fullText = j.reply || ""; modelUsed = j.modelUsed || ""; switchedFrom = j.switchedFrom || null; routeNote = j.routeNote || "";
    }
    if (!fullText.trim()) throw new Error("Empty response returned.");
  } catch (err) {
    if (err.name === "AbortError") {
      fullText = fullText.trim() ? fullText + "\n\n_Generation stopped._" : "_Generation stopped._";
    } else if (err.code === "QUOTA_EXCEEDED" || err.status === 429) {
      isError = true;
      const when = err.resetAt ? new Date(err.resetAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "later";
      fullText = `**Shared free AI allowance reached.**\n\nPlease try again after **${when}**. Your saved projects and conversations are safe.`;
    } else {
      isError = true;
      fullText = `**Could not complete that request.**\n\n${err.message || "Please check your internet connection and tap Retry."}`;
    }
  } finally {
    clearTimeout(hardTimeout); abortCtrl = null; busy = false;
  }

  const elapsed = stopResponseTimer();
  const replyMsg = { id: liveMsgId, role: "assistant", text: fullText, date: nowDate(), elapsed, modelUsed, switchedFrom, routeNote, isError };
  thread.messages.push(replyMsg);
  thread.updatedAt = Date.now();
  if (thread.messages.length > 200) thread.messages.splice(0, thread.messages.length - 200);
  save(); renderChat(mode); typesetChatMath();
  if (data.autoVoice && data.voiceEnabled && !isError && !fullText.endsWith("_Generation stopped._")) speakText(fullText, replyMsg.id);
}

/* ============== APP / GAME CREATION, WORKFLOWS & ICON SHOP ============== */
function renderCreationStudio(kind) {
  const isApp = kind === "app";
  const heading = isApp ? "App Creation Studio" : "Game Creation Studio";
  const idName = isApp ? "appBlueprintForm" : "gameBlueprintForm";
  const items = isApp
    ? ["User accounts / profiles", "Dashboard and navigation", "Data storage", "Search and filters", "Accessibility", "Offline support"]
    : ["Player controls", "Core gameplay loop", "Levels and progression", "Scoring and rewards", "Audio and feedback", "Save / resume"];
  $("zoneContent").innerHTML = `<h3>${heading}</h3>
    <p>Start with a clear project blueprint. DevSense will organise the screens, features, logic, assets, milestones, and testing plan before writing code.</p>
    <div class="l2-card"><strong>Blueprint first</strong><p class="muted">The assistant should identify missing decisions, recommend a simple architecture, and avoid generating a large project until the plan is clear.</p></div>
    <form class="form-grid" id="${idName}">
      <input name="name" placeholder="Project name" maxlength="80" required>
      <input name="platform" placeholder="Platform (web, Android, Godot, etc.)">
      <select name="experience"><option>Beginner-friendly</option><option>Intermediate</option><option>Advanced</option></select>
      <textarea name="idea" placeholder="Describe your idea and what the project should do..." required></textarea>
      <textarea name="mustHave" placeholder="Must-have features (one per line)"></textarea>
      <textarea name="constraints" placeholder="Available tools, budget, device limits, offline needs, or other constraints"></textarea>
      <button type="submit" class="btn primary">Create Project Blueprint</button>
    </form>
    <div class="l2-card"><strong>Suggested checklist</strong><ul>${items.map(x=>`<li>${x}</li>`).join("")}</ul></div>
    <p class="status-note">Blueprint first: agree on the plan before generating the full build. You can also edit a starter HTML page below, preview it, and download it.</p>
    ${isApp ? `<section class="studio-code-panel"><div class="studio-code-heading"><strong>Editable App Code (HTML/CSS/JS)</strong><span class="studio-code-hint">Edit · Preview · Download</span></div><div class="studio-code-actions"><button type="button" class="small-btn preview-btn" data-action="studio-preview">▶ Live Preview</button><button type="button" class="small-btn" data-action="studio-download">↓ Download .html</button></div><textarea id="studioCodeEditor" class="studio-code-editor" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Editable HTML application code">${esc(`<!DOCTYPE html>
<html>
<body style='font-family:sans-serif;background:#081224;color:#edf8ff;padding:24px'>
<h2>Hello from DevSense App Studio!</h2>
<p>Edit this code or ask Coach to build your app.</p>
</body>
</html>`)}</textarea></section>` : ""}`;
}
function renderWorkflows() {
  const rows = (data.workflows || []).map(w => `<article class="item"><strong>${esc(w.name)}</strong><p>${esc(w.steps)}</p><div class="muted">${esc(w.date || "")}</div><div class="actions">${actionBtn("Delete", "delete-workflow", "danger", w.id)}</div></article>`).join("");
  $("zoneContent").innerHTML = `<h3>Workflow Designer</h3><p>Save repeatable project workflows and checklists. These are stored locally in this browser.</p>
    <form class="form-grid" id="workflowForm"><input name="name" placeholder="Workflow name" required maxlength="80"><textarea name="steps" placeholder="Step 1...&#10;Step 2...&#10;Step 3..." required></textarea><button class="btn primary" type="submit">Save Workflow</button></form>
    <div id="workflowList">${rows || empty("No workflows saved yet.")}</div>`;
}
function renderIconShop() {
  const chosen = data.selectedIcon || "classic";
  const icons = [
    ["classic", "Classic Atomic Code", "Original atomic orbit and circuit identity.", "./icon-default.png"],
    ["minimal", "Minimalist Pulse", "A clean, compact cyan pulse mark.", "./icon-minimal.svg"],
    ["emerald", "Emerald Core", "A vivid emerald centre with orbital rings.", "./icon-emerald.svg"],
    ["solar", "Solar Pulse", "Warm solar energy with a bright core.", "./icon-solar.svg"],
    ["obsidian", "Obsidian Crown", "A dark premium finish with a violet crown motif.", "./icon-obsidian.svg"]
  ];
  $("zoneContent").innerHTML = `<h3>DevSense Icon Shop</h3><p>Icon choices are cosmetic. They do not change AI access, models, tools, or workspace features.</p>
   <div class="l2-grid">${icons.map(([key,title,desc,src]) => `<article class="l2-card icon-shop-card"><img src="${src}" alt="${esc(title)} preview"><h4>${title}</h4><p>${desc}</p><button class="btn ${chosen === key ? "primary" : ""}" data-action="set-icon" data-icon="${key}" type="button">${chosen === key ? "Selected" : "Use icon"}</button></article>`).join("")}
    <article class="l2-card icon-shop-card future-icon-card"><div class="future-icon-art">✦</div><h4>Future designs</h4><p>More original DevSense designs may be added in a later update.</p><span class="badge">Coming later</span></article>
   </div><p class="status-note">Your selected icon updates the browser tab icon. Android launchers may keep the previous icon until the installed app refreshes or is reinstalled.</p>`;
}
function applyIconChoice(choice, persist = true) {
  const valid = ["classic", "minimal", "emerald", "solar", "obsidian"];
  const safe = valid.includes(choice) ? choice : "classic";
  data.selectedIcon = safe;
  const iconMap = { classic: "./icon-default.png", minimal: "./icon-minimal.svg", emerald: "./icon-emerald.svg", solar: "./icon-solar.svg", obsidian: "./icon-obsidian.svg" };
  const iconLink = document.getElementById("appIconLink"); if (iconLink) iconLink.href = iconMap[safe];
  const manifestLink = document.querySelector('link[rel="manifest"]');
  if (manifestLink) manifestLink.href = safe === "classic" ? "./manifest.json" : `./manifest-${safe}.json`;
  if (persist) save();
}
function updateDailyStreak() {
  const today = new Date().toLocaleDateString("en-CA");
  const st = data.streak || { count: 0, lastDay: "" };
  if (st.lastDay !== today) {
    const prev = new Date(); prev.setDate(prev.getDate() - 1);
    const yesterday = prev.toLocaleDateString("en-CA");
    st.count = st.lastDay === yesterday ? Math.max(1, Number(st.count || 0) + 1) : 1;
    st.lastDay = today; data.streak = st; save();
  }
  const el = $("streakValue"); if (el) el.textContent = `${st.count} day${st.count === 1 ? "" : "s"}`;
}
function sendTestNotification() {
  if (!("Notification" in window)) return notify("Notifications are not supported in this browser.");
  if (Notification.permission === "granted") { new Notification("DevSense", { body: "Your notifications are working." }); return; }
  if (Notification.permission === "denied") return notify("Notifications are blocked in browser settings.");
  Notification.requestPermission().then(p => {
    if (p === "granted") { data.notificationsEnabled = true; save(); new Notification("DevSense", { body: "Notifications are enabled." }); }
    else notify("Notification permission was not granted.");
  });
}

/* ============== PROJECTS, KNOWLEDGE, PROGRESS, TEMPLATES, SETTINGS ============== */
function renderProjectList(query = "") {
  const q = String(query || "").trim().toLowerCase();
  const items = data.projects.filter(p => (p.name + " " + p.engine + " " + p.description).toLowerCase().includes(q))
    .sort((a,b) => Number(!!b.pinned) - Number(!!a.pinned));
  return items.length ? items.map(p => `<div class="l2-card"><strong>${esc(p.name)} ${p.id === data.activeProject ? '<span class="badge">Active</span>' : ""} ${p.pinned ? '<span class="badge">Pinned</span>' : ""}</strong><small>${esc(p.engine)}</small><p>${esc(p.description || "")}</p><div class="actions">${actionBtn("Open", "switch-project", "", p.id)} ${actionBtn(p.pinned ? "Unpin" : "Pin", "toggle-project-pin", "", p.id)} ${actionBtn("Rename", "rename-project", "", p.id)} ${actionBtn("Delete", "delete-project", "danger", p.id)}</div></div>`).join("") : empty("No matching projects.");
}
function renderProjects() {
  const project = data.projects.find(p => p.id === data.activeProject) || data.projects[0];
  $("zoneContent").innerHTML = `
   <h3>Projects</h3><p>Keep every game or app in its own workspace. Pin important projects, search them, or rename them.</p>
   <div class="l2-card"><div class="inline-row"><div><span class="badge">${esc(project?.engine || "No engine")}</span><h3 style="margin:8px 0 4px">${esc(project?.name || "No project")}</h3></div><span class="muted">${project?.notes?.length || 0} notes</span></div><p style="margin:4px 0 0">${esc(project?.description || "")}</p></div>
   ${project ? `<form class="form-grid" id="projectNoteForm"><textarea name="note" placeholder="Write a development note, feature idea, or bug log..." required></textarea><button type="submit" class="btn primary">Save Project Note</button></form><h3>Project Notes</h3>${project.notes.length ? project.notes.map(n => `<article class="item"><p>${esc(n.text)}</p><div class="muted">${esc(n.date)}</div><div class="actions">${actionBtn("Delete note", "delete-note", "danger", n.id)}</div></article>`).join("") : empty("No notes yet.")}` : ""}
   <div class="inline-row"><h3>All Projects</h3><input id="projectSearch" class="search-input" style="max-width:240px" placeholder="Search projects..."></div><div class="l2-grid" id="projectList">${renderProjectList()}</div>
   <h3>Create New Project</h3><form class="form-grid" id="newProjectForm"><input name="name" placeholder="Project name" required maxlength="70"><input name="engine" placeholder="Engine / stack (e.g. Godot, HTML/JS)"><textarea name="description" placeholder="What is this project about?"></textarea><button type="submit" class="btn primary">Create Project</button></form>`;
}
function knowledgeItems(items) {
  return items.length ? items.map(x => `<article class="item"><div class="inline-row"><strong>${esc(x.title)}</strong><span class="badge">${esc(x.category)}</span></div><div class="bubble-body" style="margin-top:8px">${renderMarkdown(x.content)}</div><div class="muted" style="margin-top:6px">${esc(x.date)}</div><div class="actions">${actionBtn("Delete", "delete-knowledge", "danger", x.id)}</div></article>`).join("") : empty("Knowledge Base is empty.");
}
function renderKnowledge() {
  $("zoneContent").innerHTML = `<h3>Knowledge Base</h3><p>Save code patterns, fixes, and decisions.</p><form class="form-grid" id="knowledgeForm"><input name="title" placeholder="Title" required maxlength="100"><select name="category"><option>Godot / GDScript</option><option>JavaScript / Web</option><option>Blender / 3D Assets</option><option>Game Mechanics</option><option>Debugging</option><option>Other</option></select><textarea name="content" placeholder="Notes or code..." required></textarea><button type="submit" class="btn primary">Save to Knowledge Base</button></form><div class="inline-row"><h3>Saved (${data.knowledge.length})</h3><input id="knowledgeSearch" class="search-input" style="max-width:220px" placeholder="Search..."></div><div id="knowledgeList">${knowledgeItems(data.knowledge)}</div>`;
}
function renderProgress() {
  const done = data.milestones.filter(m => m.done).length, total = data.milestones.length, pct = total ? Math.round(done / total * 100) : 0;
  $("zoneContent").innerHTML = `<h3>Progress Tracker</h3><div class="l2-card"><div class="inline-row"><strong>${pct}% completed</strong><small>${done} / ${total}</small></div><div class="progress-track"><span style="width:${pct}%"></span></div></div><form class="form-grid" id="milestoneForm"><input name="title" placeholder="New milestone" required maxlength="100"><input name="project" placeholder="Project (optional)"><button type="submit" class="btn primary">Add Milestone</button></form>${total ? data.milestones.map(m => `<article class="item"><div class="inline-row"><strong>${esc(m.title)}</strong><span class="badge">${m.done ? "Completed" : "In progress"}</span></div><p class="muted">${esc(m.project || "General")}</p><div class="actions">${actionBtn(m.done ? "Mark incomplete" : "Mark completed", "toggle-milestone", "", m.id)} ${actionBtn("Delete", "delete-milestone", "danger", m.id)}</div></article>`).join("") : empty("No milestones yet.")}`;
}
function renderTemplates() {
  const t = [["Snake", "Classic grid snake game.", "JavaScript / HTML"], ["Runner", "Endless runner starter.", "Godot / GDScript"], ["Shooter", "Target & projectile starter.", "Godot / GDScript"], ["Penalty Game", "Penalty-kick football game.", "Godot / Web"]];
  $("zoneContent").innerHTML = `<h3>Game Templates</h3><div class="template-grid">${t.map(x => `<div class="l2-card"><strong>${esc(x[0])}</strong><p>${esc(x[1])}</p><small>${esc(x[2])}</small><div class="actions"><button type="button" class="small-btn" data-action="use-template" data-template="${esc(x[0])}">Use template</button></div></div>`).join("")}</div>`;
}
function renderSettings() {
  $("zoneContent").innerHTML = `
   <h3>Settings &amp; Data</h3>
   <div class="settings-block"><h4>Creator Profile</h4><div class="field"><label>Name</label><input class="control" id="settingsName" value="${esc(profile.name)}" maxlength="40"></div><div class="field"><label>Experience</label><select class="control" id="settingsLevel"><option ${profile.level === "Beginner" ? "selected" : ""}>Beginner</option><option ${profile.level === "Intermediate" ? "selected" : ""}>Intermediate</option><option ${profile.level === "Advanced" ? "selected" : ""}>Advanced</option></select></div><button type="button" class="btn primary" data-action="save-settings-profile">Save Profile</button></div>
   <div class="settings-block"><h4>AI Auto-Router &amp; Speed</h4>
    <p class="status-note">Auto mode uses fast Flash models for casual chat and Helium for heavy coding/math (with automatic 429 fallback to Flash).</p>
    <div class="field"><label>Default Routing Mode</label><select class="control" id="settingsRouteMode"><option value="auto" ${data.routeMode === "auto" ? "selected" : ""}>Auto (Flash + Helium)</option><option value="fast" ${data.routeMode === "fast" ? "selected" : ""}>Fast (Flash-Lite)</option><option value="deep" ${data.routeMode === "deep" ? "selected" : ""}>Deep (Helium)</option></select></div>
    <label style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><input type="checkbox" id="lowDataToggle" ${data.lowDataMode ? "checked" : ""}> Low-Data Mode (shorter history, fewer animations, skip heavy math fonts)</label>
    <div class="actions"><button type="button" class="btn primary" data-action="verify-models">Verify Live Models &amp; Test Connection</button></div>
    <div id="verifyResult" class="status-note">Verified models: ${(data.verifiedModels || []).map(esc).join(", ")}</div>
   </div>
   <div class="settings-block"><h4>Appearance &amp; Voice</h4><div class="inline-row" style="margin-bottom:10px"><span>Theme: <strong>${document.body.classList.contains("light") ? "Light" : document.body.classList.contains("black") ? "Black" : "Dark"}</strong></span><button type="button" class="small-btn" data-action="toggle-theme">Switch Theme</button></div><label style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><input type="checkbox" id="voiceEnabled" ${data.voiceEnabled ? "checked" : ""}> Enable voice playback</label><label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="autoVoice" ${data.autoVoice ? "checked" : ""}> Auto-speak AI replies</label><div class="actions"><button type="button" class="small-btn" data-action="test-voice">Test Voice</button><button type="button" class="small-btn" data-action="stop-voice">Stop Voice</button></div></div>
   <div class="settings-block"><h4>App Icon &amp; Notifications</h4><p>Choose a free cosmetic icon. AI features remain identical.</p><div class="actions"><button type="button" class="small-btn" data-action="open-icon-shop">Open Icon Shop</button><button type="button" class="small-btn" data-action="test-notification">Enable / Test Notifications</button></div></div>
   <div class="settings-block"><h4>Privacy &amp; Local Data</h4><p>Your chats, projects, and settings are stored in this browser on this device. Export a backup before clearing browser data or moving to another device. The AI request is sent to the DevSense backend for Gemini processing; keep your API key in Vercel environment settings, never in this page.</p></div>
   <div class="settings-block"><h4>Backups &amp; Reset</h4><div class="actions"><button type="button" class="btn primary" data-action="export">Export JSON</button><button type="button" class="small-btn" data-action="import">Import JSON</button><button type="button" class="small-btn danger" data-action="reset">Reset Data</button><input type="file" id="importFile" accept=".json,application/json" hidden></div></div>`;
}

function exportBackup() {
  const blob = new Blob([JSON.stringify({ application: "DevSense", schemaVersion: 6, exportedAt: new Date().toISOString(), profile, workspace: data }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = "DevSense_Backup.json";
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500); notify("Backup exported.");
}

/* ============== EVENTS ============== */
window.addEventListener("online", () => { updateNetworkUI(); updateApiPill(); notify("Back online!"); });
window.addEventListener("offline", () => { updateNetworkUI(); updateApiPill(); notify("You are offline."); });



$("getStarted").addEventListener("click", () => { if (safeRead(PROFILE, null)) showWorkspace("dashboard"); else showProfile("dashboard"); });
$("browseTemplates").addEventListener("click", () => { if (safeRead(PROFILE, null)) showWorkspace("templates"); else showProfile("templates"); });
$("resumeProject").addEventListener("click", () => { if (safeRead(PROFILE, null)) showWorkspace("projects"); else showProfile("projects"); });
$("feedbackCopy")?.addEventListener("click", async () => { try { await navigator.clipboard.writeText("DevSense v1.2 Feedback:\nType: \nDetails: "); notify("Feedback template copied."); } catch (e) { notify("Email jjjefferyt@gmail.com"); } });
$("backToWelcome").addEventListener("click", showWelcome);
$("saveProfile").addEventListener("click", () => { profile = { name: $("creatorName").value.trim() || "Creator", level: $("skillLevel").value }; saveProfile(); showWorkspace(nextZone); });
$("brandHome").addEventListener("click", showWelcome);
$("backWorkspace").addEventListener("click", showDashboard);
$("dashApiPill").addEventListener("click", () => goZone("settings"));
$("settingsGearBtn")?.addEventListener("click", () => goZone("settings"));
$("editProfile").addEventListener("click", () => showProfile(currentZone === "dashboard" ? "dashboard" : currentZone));
$("themeButton").addEventListener("click", () => {
  const current = document.body.classList.contains("light") ? "light" : document.body.classList.contains("black") ? "black" : "dark";
  const next = current === "dark" ? "black" : current === "black" ? "light" : "dark";
  document.body.classList.toggle("light", next === "light");
  document.body.classList.toggle("black", next === "black");
  localStorage.setItem(THEME, next);
  $("themeButton").textContent = next === "light" ? "☼" : next === "black" ? "◐" : "☾";
  $("themeButton").title = `Theme: ${next}. Tap to change.`;
  if (currentZone === "settings") renderSettings();
});
document.querySelectorAll(".nav-card").forEach(b => b.addEventListener("click", () => goZone(b.dataset.zone)));
$("goTop").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
$("goBottom").addEventListener("click", () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" }));
$("previewCloseBtn")?.addEventListener("click", closePreviewModal);
$("previewDownloadBtn")?.addEventListener("click", () => { if (currentPreviewHtml) downloadHtmlFile(currentPreviewHtml); });
$("previewModal")?.addEventListener("click", e => { if (e.target.id === "previewModal") closePreviewModal(); });

$("zoneContent").addEventListener("submit", async e => {
  e.preventDefault(); const form = e.target, fd = new FormData(form);
  if (form.id === "newProjectForm") { const p = { id: id(), name: String(fd.get("name") || "").trim(), engine: String(fd.get("engine") || "").trim() || "Not specified", description: String(fd.get("description") || "").trim(), notes: [] }; if (!p.name) return; data.projects.push(p); data.activeProject = p.id; save(); renderProjects(); notify("Project created."); }
  if (form.id === "projectNoteForm") { const p = data.projects.find(x => x.id === data.activeProject), n = String(fd.get("note") || "").trim(); if (p && n) { p.notes.unshift({ id: id(), text: n, date: nowDate() }); save(); renderProjects(); notify("Note saved."); } }
  if (form.id === "knowledgeForm") { const t = String(fd.get("title") || "").trim(), c = String(fd.get("content") || "").trim(); if (t && c) { data.knowledge.unshift({ id: id(), title: t, category: String(fd.get("category") || "Other"), content: c, date: nowDate() }); save(); renderKnowledge(); notify("Saved."); } }
  if (form.id === "milestoneForm") { const t = String(fd.get("title") || "").trim(); if (t) { data.milestones.unshift({ id: id(), title: t, project: String(fd.get("project") || "").trim(), done: false, date: nowDate() }); save(); renderProgress(); notify("Milestone added."); } }
  if (form.id === "appBlueprintForm" || form.id === "gameBlueprintForm") {
    const kind = form.id === "appBlueprintForm" ? "app" : "game";
    const name = String(fd.get("name") || "").trim();
    const prompt = `Create a complete ${kind.toUpperCase()} PROJECT BLUEPRINT before coding.\nProject: ${name}\nPlatform: ${fd.get("platform") || "Recommend the best practical platform"}\nExperience: ${fd.get("experience")}\nIdea: ${fd.get("idea")}\nMust-have features:\n${fd.get("mustHave") || "Recommend a sensible core feature set"}\nConstraints:\n${fd.get("constraints") || "None specified"}\n\nReturn: project goals, target users, feature breakdown, screens/scenes, user flow, architecture, data model, file/folder structure, required assets, milestone plan, testing checklist, risks, and recommended first build step. State assumptions and ask only essential questions. Do not write the full code until the blueprint is agreed.`;
    const project = { id: id(), name, engine: String(fd.get("platform") || (kind === "app" ? "App project" : "Game project")), description: String(fd.get("idea") || ""), notes: [] };
    data.projects.push(project); data.activeProject = project.id; save(); startNewThread("coach"); goZone("coach"); await sendChat("coach", prompt); notify("Blueprint started in Coach.");
  }
  if (form.id === "workflowForm") { data.workflows = data.workflows || []; data.workflows.unshift({ id: id(), name: String(fd.get("name") || "").trim(), steps: String(fd.get("steps") || "").trim(), date: nowDate() }); save(); renderWorkflows(); notify("Workflow saved."); }
  if (form.id === "chatForm") { const mode = form.dataset.mode, msg = String(fd.get("message") || "").trim(); if (msg || pendingAttachments.length) await sendChat(mode, msg); }
});

$("zoneContent").addEventListener("keydown", e => { if (e.target.id === "chatInput" && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("chatForm")?.requestSubmit(); } });
$("zoneContent").addEventListener("input", e => {
  if (e.target.id === "knowledgeSearch") { const q = e.target.value.toLowerCase(); $("knowledgeList").innerHTML = knowledgeItems(data.knowledge.filter(x => (x.title + " " + x.category + " " + x.content).toLowerCase().includes(q))); }
  if (e.target.id === "projectSearch") { $("projectList").innerHTML = renderProjectList(e.target.value); }
  if (e.target.id === "chatHistorySearch") { chatSearchQuery = e.target.value; const mode = currentZone === "coach" ? "coach" : "general"; const list = $("threadList"); if (list) list.innerHTML = renderThreadSidebar(mode, ensureActiveThread(mode).id); }
  if (e.target.id === "chatInput") autoResizeTextarea(e.target);
});

$("zoneContent").addEventListener("change", async e => {
  const t = e.target;
  if (t.id === "autoVoice") { data.autoVoice = t.checked; save(); }
  if (t.id === "voiceEnabled") { data.voiceEnabled = t.checked; save(); }
  if (t.id === "lowDataToggle") { data.lowDataMode = t.checked; document.body.classList.toggle("low-data", data.lowDataMode); save(); notify(data.lowDataMode ? "Low-Data Mode ON" : "Low-Data Mode OFF"); }
  if (t.id === "settingsRouteMode") { data.routeMode = t.value; save(); updateApiPill(); }
  if (t.id === "routeModeSelect") {
    const val = t.value;
    if (val.startsWith("manual:")) { data.routeMode = "manual"; data.geminiModel = val.slice(7); }
    else { data.routeMode = val; }
    save(); updateApiPill(); notify("Router set to " + (data.routeMode === "manual" ? data.geminiModel : data.routeMode));
  }
  if (t.id === "chatCameraInput" || t.id === "chatImageInput") { const files = Array.from(t.files || []); if (files.length) await handleAttachedImages(files); t.value = ""; }
  if (t.id === "chatFileInput") { const files = Array.from(t.files || []); if (files.length) await handleAttachedTextFiles(files); t.value = ""; }
  if (t.id === "importFile") {
    const file = t.files?.[0];
    if (file) {
      try {
        const b = JSON.parse(await file.text());
        if (b?.application !== "DevSense" || !b?.workspace || !Array.isArray(b.workspace.projects)) throw new Error("Invalid backup");
        if (confirm("Restore this backup? Current DevSense data will be replaced.")) {
          data = { ...defaults(), ...b.workspace };
          if (b.profile) { profile = { ...profile, ...b.profile }; saveProfile(); }
          save(); renderZone(currentZone); notify("Backup restored.");
        }
      } catch (err) { notify("Import failed: " + err.message); }
      t.value = "";
    }
  }
});

$("zoneContent").addEventListener("click", async e => {
  const b = e.target.closest("[data-action]");
  if (!b) { if (plusMenuOpen && !e.target.closest("#plusMenu")) { plusMenuOpen = false; $("plusMenu")?.classList.add("hidden"); } if (!e.target.closest(".chat-menu-wrap")) $("chatMenuPop")?.classList.add("hidden"); return; }
  const a = b.dataset.action, k = b.dataset.id, mode = b.dataset.mode || (currentZone === "coach" ? "coach" : "general");

  if (a === "back-dashboard") { showDashboard(); return; }
  if (a === "studio-preview") { const code = $("studioCodeEditor")?.value || ""; openPreviewModal(code); return; }
  if (a === "studio-download") { const code = $("studioCodeEditor")?.value || ""; if (!code.trim()) { notify("Add some HTML code first."); return; } downloadHtmlFile(code, "devsense-app.html"); return; }
  if (a === "toggle-sidebar") { data.sidebarOpen = !data.sidebarOpen; save(); $("geminiShell")?.classList.toggle("sidebar-collapsed", !data.sidebarOpen); }
  if (a === "close-sidebar") { data.sidebarOpen = false; save(); $("geminiShell")?.classList.add("sidebar-collapsed"); }
  if (a === "new-thread") startNewThread(mode);
  if (a === "new-thread-summary") startNewThreadWithSummary(mode, getThreads(mode).find(t => t.id === getActiveThreadId(mode)));
  if (a === "select-thread") { setActiveThreadId(mode, k); if (window.innerWidth <= 860) data.sidebarOpen = false; save(); renderChat(mode); }
  if (a === "pin-thread") { const t = getThreads(mode).find(x => x.id === k); if (t) { t.pinned = !t.pinned; save(); renderChat(mode); } }
  if (a === "rename-thread") { const t = getThreads(mode).find(x => x.id === k); if (t) { const n = prompt("Rename chat:", t.title); if (n && n.trim()) { t.title = n.trim().slice(0, 60); save(); renderChat(mode); } } }
  if (a === "delete-thread") { const l = getThreads(mode), i = l.findIndex(x => x.id === k); if (i !== -1 && confirm("Delete this chat?")) { l.splice(i, 1); if (getActiveThreadId(mode) === k) setActiveThreadId(mode, l[0]?.id || null); save(); renderChat(mode); } }
  if (a === "toggle-plus") { plusMenuOpen = !plusMenuOpen; $("plusMenu")?.classList.toggle("hidden", !plusMenuOpen); }
  if (a === "pick-camera") $("chatCameraInput")?.click();
  if (a === "pick-image") $("chatImageInput")?.click();
  if (a === "pick-file") $("chatFileInput")?.click();
  if (a === "remove-attach") { pendingAttachments.splice(Number(b.dataset.index), 1); renderChat(mode); }
  if (a === "toggle-context") { data.useProjectContext = !data.useProjectContext; save(); renderChat(mode); }
  if (a === "toggle-chat-menu") { const menu = $("chatMenuPop"); menu?.classList.toggle("hidden"); return; }
  if (a === "clear-active-chat") { const t = ensureActiveThread(mode); if (confirm("Clear messages in this chat?")) { t.messages = []; t.summary = ""; t.title = "New Chat"; t.updatedAt = Date.now(); save(); renderChat(mode); notify("Chat cleared."); } return; }
  if (a === "open-settings") goZone("settings");
  if (a === "open-icon-shop") goZone("icon-shop");
  if (a === "set-icon") { applyIconChoice(b.dataset.icon); renderIconShop(); notify("Icon preference saved."); }
  if (a === "test-notification") sendTestNotification();
  if (a === "delete-workflow" && confirm("Delete this workflow?")) { data.workflows = (data.workflows || []).filter(w => w.id !== k); save(); renderWorkflows(); }
  if (a === "quick-prompt") await sendChat(mode, b.dataset.prompt || "");
  if (a === "context-followup") {
    const t = ensureActiveThread(mode);
    const last = [...t.messages].reverse().find(m => m.role === "assistant")?.text || [...t.messages].reverse().find(m => m.role === "user")?.text || t.title;
    const topic = String(last).replace(/\s+/g, " ").slice(0, 700);
    const label = b.dataset.follow || "Continue";
    const prompts = {
      "Explain further": `Explain the current topic in more detail, using the conversation context. Topic: ${topic}`,
      "Fix this code": `Help me inspect and fix the code or technical issue discussed in this conversation. If the code is missing, ask me to paste it. Context: ${topic}`,
      "Continue project": `Continue the current project from the latest agreed decisions. Keep the existing requirements and explain the next practical step. Context: ${topic}`,
      "Create a diagram": `Create a clear diagram that explains the current topic. Context: ${topic}`
    };
    await sendChat(mode, prompts[label] || label);
  }
  if (a === "focus-history") {
    data.sidebarOpen = true; save(); $("geminiShell")?.classList.remove("sidebar-collapsed");
    const search = $("chatHistorySearch"); if (search) { search.focus({preventScroll:true}); search.scrollIntoView({block:"nearest"}); }
  }
  if (a === "toggle-message-fold") {
    const article = b.closest(".bubble"); const body = article?.querySelector(".bubble-body");
    if (body) { const folded = body.classList.toggle("folded"); b.textContent = folded ? "Show more" : "Show less"; }
  }
  if (a === "stop-generation") abortCtrl?.abort();
  if (a === "toggle-mic") toggleVoiceInput();
  if (a === "scroll-chat-bottom") $("chatMessages")?.scrollTo({ top: $("chatMessages").scrollHeight, behavior: "smooth" });
  if (a === "regen-msg" || a === "retry-msg") { const t = ensureActiveThread(mode); if (t.messages.at(-1)?.role === "assistant") t.messages.pop(); if (t.messages.at(-1)?.role === "user") await sendChat(mode, "", true); }
  if (a === "copy-msg") { const m = ensureActiveThread(mode).messages[Number(b.dataset.index)]; if (m) { try { await navigator.clipboard.writeText(m.text); notify("Copied."); } catch (err) { notify("Clipboard blocked."); } } }
  if (a === "copy-code") { try { await navigator.clipboard.writeText(decodeURIComponent(b.dataset.code || "")); notify("Code copied."); } catch (err) { notify("Could not copy."); } }
  if (a === "preview-html") openPreviewModal(decodeURIComponent(b.dataset.code || ""));
  if (a === "download-html") downloadHtmlFile(decodeURIComponent(b.dataset.code || ""));
  if (a === "speak-msg") { if (!data.voiceEnabled) return notify("Voice is disabled."); const m = ensureActiveThread(mode).messages[Number(b.dataset.index)]; if (m) speakText(m.text, m.id); }
  if (a === "save-knowledge") { const t = ensureActiveThread(mode), m = t.messages[Number(b.dataset.index)]; if (m) { data.knowledge.unshift({ id: id(), title: t.title || "Coach Note", category: "Game Mechanics", content: m.text, date: nowDate() }); save(); notify("Saved to Knowledge Base."); } }
  if (a === "stop-voice") { stopSpeech(); plusMenuOpen = false; $("plusMenu")?.classList.add("hidden"); }
  if (a === "switch-project") { data.activeProject = k; save(); renderProjects(); }
  if (a === "toggle-project-pin") { const p = data.projects.find(x => x.id === k); if (p) { p.pinned = !p.pinned; save(); renderProjects(); } }
  if (a === "rename-project") { const p = data.projects.find(x => x.id === k); if (p) { const n = prompt("Rename project:", p.name); if (n && n.trim()) { p.name = n.trim().slice(0, 70); save(); renderProjects(); } } }
  if (a === "delete-note") { const p = data.projects.find(x => x.id === data.activeProject); if (p && confirm("Delete note?")) { p.notes = p.notes.filter(n => n.id !== k); save(); renderProjects(); } }
  if (a === "delete-project") { if (data.projects.length <= 1) return notify("Keep at least one project."); if (confirm("Delete project?")) { data.projects = data.projects.filter(p => p.id !== k); if (data.activeProject === k) data.activeProject = data.projects[0].id; save(); renderProjects(); } }
  if (a === "delete-knowledge" && confirm("Delete entry?")) { data.knowledge = data.knowledge.filter(x => x.id !== k); save(); renderKnowledge(); }
  if (a === "toggle-milestone") { const m = data.milestones.find(x => x.id === k); if (m) { m.done = !m.done; save(); renderProgress(); } }
  if (a === "delete-milestone" && confirm("Delete milestone?")) { data.milestones = data.milestones.filter(x => x.id !== k); save(); renderProgress(); }
  if (a === "toggle-theme") $("themeButton").click();
  if (a === "test-voice") speakText("DevSense version 1.2 is ready.", "test-voice");
  if (a === "save-settings-profile") { profile = { name: $("settingsName").value.trim() || "Creator", level: $("settingsLevel").value }; saveProfile(); $("profileLabel").textContent = profile.name; $("welcomeTitle").textContent = "Welcome back, " + profile.name + "."; notify("Profile saved."); renderSettings(); }
  if (a === "verify-models") {
    const out = $("verifyResult"); if (out) out.textContent = "Checking verified models on your backend…";
    try {
      const r = await fetch(data.backendUrl || "/api/chat"); const j = await r.json();
      if (!r.ok || !Array.isArray(j.availableModels) || !j.availableModels.length) throw new Error(j.error || "Check failed");
      data.verifiedModels = j.availableModels; save();
      if (out) out.textContent = "✓ Verified models: " + j.availableModels.join(", ");
      notify("Models verified!");
    } catch (err) { if (out) out.textContent = "✕ " + err.message; }
  }
  if (a === "export") exportBackup();
  if (a === "import") $("importFile")?.click();
  if (a === "reset" && confirm("Reset all DevSense data on this browser?")) { data = defaults(); profile = { name: "Creator", level: "Beginner" }; save(); saveProfile(); updateApiPill(); showDashboard(); notify("Workspace reset."); }
  if (a === "use-template") { const n = b.dataset.template; const p = { id: id(), name: n + " Project", engine: n === "Snake" ? "HTML / JS" : "Godot / Web", description: n + " template workspace.", notes: [] }; data.projects.push(p); data.activeProject = p.id; save(); goZone("projects"); notify(n + " project created."); }
});

if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(new URL("./sw.js", window.location.href), { updateViaCache: "none" })
      .then(reg => reg.update().catch(() => {}))
      .catch(err => console.warn("DevSense service worker registration failed:", err));
  }, { once: true });
}

readInitial();
applyIconChoice(data.selectedIcon || "classic", false);
updateDailyStreak();
showWelcome();
updateApiPill();
updateUsageCard();
updateNetworkUI();
})();