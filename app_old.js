(function(){
"use strict";

const $ = id => document.getElementById(id);
const STORE = "devsense_complete_v7";
const PROFILE = "devsense_profile";
const THEME = "devsense_theme";
const USAGE_KEY = "devsense_usage_v1";
const STREAK_KEY = "devsense_streak_v1";
const SESSION_KEY_STORE = "devsense_personal_key_session";
const USAGE_ALLOWANCE = 100;
const CTX_LIMIT = 16000;

const VERIFIED_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-4-hydrogen", "gemini-helium", "gemini-flash-latest"];

const SVG = {
  back: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>`,
  dots: `<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`,
  gear: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  clip: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>`,
  chip: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>`,
  mic: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/></svg>`,
  send: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>`,
  copy: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  speaker: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`,
  regen: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`,
  down: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>`,
  wave: `<span class="tts-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>`
};

const ICON_COSMETICS = [
  { id: "cyber-atom", name: "Cyber Atom (Default)", colors: ["#3bf0f7", "#58abff", "#a87bff"], free: true },
  { id: "emerald-core", name: "Emerald Core", colors: ["#34f5a8", "#17b890", "#38e8f2"], free: true },
  { id: "solar-pulse", name: "Solar Pulse", colors: ["#fbbf24", "#f97316", "#ec4899"], free: true },
  { id: "royal-obsidian", name: "Obsidian Crown (Future Ad Reward)", colors: ["#94a3b8", "#38bdf8", "#a855f7"], free: false }
];

const defaults = () => ({
  projects: [{ id: "penalty-kings", name: "Penalty Kings", engine: "Godot / Web", description: "Football penalty-kick game. Main project notes and mechanics.", notes: [] }],
  knowledge: [], milestones: [], coachThreads: [], generalThreads: [],
  workflows: [{ id: "wf-1", title: "Game Launch Checklist", steps: [{ text: "Core loop playable", done: true }, { text: "Mobile touch controls tested", done: false }, { text: "Audio & polish pass", done: false }] }],
  appStudio: { name: "My First App", goal: "Interactive single-page tool", features: "Clean UI, save state, responsive layout", code: "<!DOCTYPE html>\n<html><body style='font-family:sans-serif;background:#081224;color:#edf8ff;padding:24px'><h2>Hello from DevSense App Studio!</h2><p>Edit this code or ask Coach to build your app.</p></body></html>", versions: [] },
  gameStudio: { title: "Penalty Kings 2D", genre: "Sports / Arcade", mechanics: "Aim, shot power bar, goalkeeper dive AI, 5-kick shootout", assets: "Striker sprite, goalie sprite, ball, goal net, whistle SFX" },
  activeCoachThreadId: null, activeGeneralThreadId: null, activeProject: "penalty-kings",
  autoVoice: false, voiceEnabled: true, useProjectContext: true, lowDataMode: false, notifyEnabled: false,
  sidebarOpen: false, menuTipDismissed: false, activeIcon: "cyber-atom",
  routeMode: "auto", geminiModel: "gemini-3.5-flash-lite", backendUrl: "/api/chat",
  verifiedModels: [...VERIFIED_MODELS], lastZone: "coach"
});

let data = defaults();
let profile = { name: "Creator", level: "Beginner" };
let nextZone = "coach", currentZone = "dashboard", busy = false, toastTimer = null, deferredInstallPrompt = null;
let pendingAttachments = [], plusMenuOpen = false, menuPopOpen = false, abortCtrl = null, chatSearchQuery = "";
let recognition = null, isListening = false, speakingMsgId = null, currentPreviewHtml = "";
let timerInterval = null, requestStartedAt = 0, lastChunkAt = 0, lastLatency = "0.0s";

function safeRead(k, fb) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
function save() { try { localStorage.setItem(STORE, JSON.stringify(data)); return true; } catch (e) { notify("Storage full. Export a backup."); return false; } }
function saveProfile() { try { localStorage.setItem(PROFILE, JSON.stringify(profile)); } catch (e) {} }
function esc(v) { return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function id() { return "ds-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7); }
function nowDate() { return new Date().toLocaleString(); }
function empty(msg) { return `<div class="empty">${esc(msg)}</div>`; }
function actionBtn(label, name, extra = "", key = "") { return `<button type="button" class="small-btn ${extra}" data-action="${name}" data-id="${esc(key)}">${esc(label)}</button>`; }

function notify(msg) {
  const t = $("toast"); if (!t) return;
  t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add("hidden"), 3000);
}

function makeThread(mode, title = "New Chat", messages = []) {
  const t = Date.now();
  return { id: id(), title, pinned: false, createdAt: t, updatedAt: t, messages: Array.isArray(messages) ? messages : [] };
}
function autoTitle(text) {
  const clean = String(text || "").replace(/\s+/g, " ").replace(/[`#>*_]/g, "").trim();
  if (!clean) return "New Chat";
  const words = clean.split(" ").slice(0, 6).join(" ");
  return (words.charAt(0).toUpperCase() + words.slice(1)).slice(0, 38) + (clean.length > 38 ? "…" : "");
}

function readInitial() {
  const v7 = safeRead(STORE, null);
  if (v7 && typeof v7 === "object") {
    data = { ...defaults(), ...v7 };
  } else {
    const src = safeRead("devsense_complete_v6", null) || safeRead("devsense_complete_v5", null) || safeRead("devsense_complete_v4", null) || safeRead("devsense_complete_v3", null);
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
        activeProject: src.activeProject || "penalty-kings",
        autoVoice: !!src.autoVoice,
        voiceEnabled: src.voiceEnabled !== undefined ? !!src.voiceEnabled : true,
        useProjectContext: src.useProjectContext !== undefined ? !!src.useProjectContext : true
      };
    }
    save();
  }
  if (!Array.isArray(data.verifiedModels) || !data.verifiedModels.length) data.verifiedModels = [...VERIFIED_MODELS];
  const p = safeRead(PROFILE, null);
  if (p && typeof p === "object") profile = { ...profile, ...p };
  applyTheme(localStorage.getItem(THEME) || "dark");
  document.body.classList.toggle("low-data", !!data.lowDataMode);
  applyCosmeticIcon(data.activeIcon || "cyber-atom");
}

function applyTheme(mode) {
  document.body.classList.remove("light", "black");
  if (mode === "light") document.body.classList.add("light");
  else if (mode === "black") document.body.classList.add("black");
  localStorage.setItem(THEME, mode);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = mode === "light" ? "#edf4fc" : mode === "black" ? "#000000" : "#050b16";
}
function currentTheme() {
  return document.body.classList.contains("light") ? "light" : document.body.classList.contains("black") ? "black" : "dark";
}
function cycleTheme() {
  const order = ["dark", "black", "light"];
  const next = order[(order.indexOf(currentTheme()) + 1) % order.length];
  applyTheme(next);
  notify("Theme: " + next.toUpperCase());
  if (currentZone === "settings") renderSettings();
  if (currentZone === "icon-shop") renderIconShop();
}
function applyCosmeticIcon(iconId) {
  const item = ICON_COSMETICS.find(i => i.id === iconId) || ICON_COSMETICS[0];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${item.colors[0]}"/><stop offset=".5" stop-color="${item.colors[1]}"/><stop offset="1" stop-color="${item.colors[2]}"/></linearGradient></defs><rect width="128" height="128" rx="28" fill="#061226"/><ellipse cx="64" cy="64" rx="48" ry="16" fill="none" stroke="url(#g)" stroke-width="4"/><ellipse cx="64" cy="64" rx="48" ry="16" transform="rotate(60 64 64)" fill="none" stroke="url(#g)" stroke-width="4"/><ellipse cx="64" cy="64" rx="48" ry="16" transform="rotate(120 64 64)" fill="none" stroke="url(#g)" stroke-width="4"/><circle cx="64" cy="64" r="22" fill="#07152a" stroke="url(#g)" stroke-width="3"/><text x="64" y="72" text-anchor="middle" font-family="system-ui,Arial" font-size="24" font-weight="900" fill="url(#g)">DS</text></svg>`;
  const link = $("appIconLink");
  if (link) { link.type = "image/svg+xml"; link.href = "data:image/svg+xml," + encodeURIComponent(svg); }
}

function updateNetworkUI() {
  const online = navigator.onLine !== false;
  document.querySelectorAll("#netBadge, .chat-net-badge").forEach(el => {
    el.classList.toggle("online", online); el.classList.toggle("offline", !online);
    const t = el.querySelector(".net-txt"); if (t) t.textContent = online ? "Online" : "Offline";
  });
}
function getPersonalKey() { try { return (sessionStorage.getItem(SESSION_KEY_STORE) || "").trim(); } catch (e) { return ""; } }
function setPersonalKey(k) { try { if (k) sessionStorage.setItem(SESSION_KEY_STORE, k); else sessionStorage.removeItem(SESSION_KEY_STORE); } catch (e) {} }
function updateStreak() {
  const today = new Date().toLocaleDateString("en-CA");
  const s = safeRead(STREAK_KEY, { lastDay: "", days: 0 });
  if (s.lastDay !== today) {
    const yest = new Date(Date.now() - 86400000).toLocaleDateString("en-CA");
    s.days = s.lastDay === yest ? (s.days || 0) + 1 : 1;
    s.lastDay = today;
    try { localStorage.setItem(STREAK_KEY, JSON.stringify(s)); } catch (e) {}
  }
  const el = $("streakValue");
  if (el) el.textContent = s.days + (s.days === 1 ? " day" : " days");
}
function usageToday() { const all = safeRead(USAGE_KEY, {}), d = new Date().toLocaleDateString("en-CA"); return all.day === d ? all : { day: d, count: 0 }; }
function recordUsageRequest() { const u = usageToday(); u.count++; try { localStorage.setItem(USAGE_KEY, JSON.stringify(u)); } catch (e) {} updateUsageCard(); }
function nextResetLabel() {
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
  const u = usageToday(), pct = Math.min(100, Math.round(u.count / USAGE_ALLOWANCE * 100));
  fill.style.width = pct + "%";
  $("usageCount").textContent = u.count + " tracked requests";
  $("usagePercent").textContent = pct + "% of DevSense planning target";
  $("usageReset").textContent = nextResetLabel();
}
function updateApiPill() {
  const pill = $("dashApiPill"), txt = $("dashApiText");
  if (!pill || !txt) return;
  const ready = navigator.onLine !== false && window.location.protocol !== "file:";
  pill.classList.toggle("ready", ready);
  const modeTxt = data.routeMode === "auto" ? "Auto (Flash + Helium)" : data.routeMode === "fast" ? "Fast (Flash)" : data.routeMode === "deep" ? "Deep (Helium)" : data.geminiModel;
  txt.textContent = ready ? `${modeTxt} · Ready` : "Offline Shell";
}

function decorateDashboard() {
  const meta = {
    "coach": { badge: "MAIN COACH", tags: ["Code Review", "Godot / JS", "Game Logic"] },
    "ai": { badge: "VOICE READY", tags: ["Voice Wave", "Step Math", "Free Chat"] },
    "app-studio": { badge: "", tags: ["Blueprints", "Live Preview"] },
    "game-studio": { badge: "", tags: ["Mechanics", "Assets"] },
    "workflows": { badge: "", tags: ["Pipelines", "Checklists"] },
    "icon-shop": { badge: "", tags: ["3 Themes", "Badges"] },
    "projects": { badge: "", tags: [data.projects.length + " Active"] },
    "knowledge": { badge: "", tags: [data.knowledge.length + " Saved"] },
    "progress": { badge: "", tags: [data.milestones.length + " Goals"] },
    "settings": { badge: "", tags: ["Router", "Backups"] }
  };
  document.querySelectorAll(".nav-card").forEach(card => {
    const z = card.dataset.zone, m = meta[z];
    if (!m || card.dataset.enhanced) return;
    card.dataset.enhanced = "1";
    const icon = card.querySelector(".nav-icon");
    if (icon) {
      const top = document.createElement("div"); top.className = "nav-card-top";
      icon.parentNode.insertBefore(top, icon); top.appendChild(icon);
      if (m.badge) { const b = document.createElement("span"); b.className = "nav-badge"; b.textContent = m.badge; top.appendChild(b); }
    }
    const tags = document.createElement("div"); tags.className = "nav-tags";
    tags.innerHTML = m.tags.map(t => `<span class="nav-tag">${esc(t)}</span>`).join("");
    card.appendChild(tags);
  });

  if (!$("bottomNav")) {
    const nav = document.createElement("nav");
    nav.id = "bottomNav"; nav.className = "bottom-nav"; nav.setAttribute("aria-label", "Quick navigation");
    nav.innerHTML = `
      <button type="button" class="bnav-btn active" data-bnav="dashboard"><span>⌂</span><span>Home</span></button>
      <button type="button" class="bnav-btn" data-bnav="coach"><span>⌘</span><span>Coach</span></button>
      <button type="button" class="bnav-btn" data-bnav="app-studio"><span>▣</span><span>Studio</span></button>
      <button type="button" class="bnav-btn" data-bnav="projects"><span>◫</span><span>Projects</span></button>
      <button type="button" class="bnav-btn" data-bnav="settings"><span>⚙</span><span>Settings</span></button>`;
    $("workspaceScreen")?.appendChild(nav);
    nav.addEventListener("click", e => {
      const b = e.target.closest("[data-bnav]"); if (!b) return;
      const z = b.dataset.bnav; if (z === "dashboard") showDashboard(); else goZone(z);
    });
  }
}
function syncBottomNav(zone) {
  document.querySelectorAll(".bnav-btn").forEach(b => b.classList.toggle("active", b.dataset.bnav === zone));
}

function updateScrollTools() {
  const show = !$("workspaceScreen").classList.contains("hidden") && currentZone !== "coach" && currentZone !== "ai";
  $("scrollTools").classList.toggle("hidden", !show);
}
function showScreen(which) {
  ["welcomeScreen", "profileScreen", "workspaceScreen"].forEach(x => $(x).classList.toggle("hidden", x !== which + "Screen"));
  if (which !== "workspace") { document.body.classList.remove("in-chat"); stopListening(); }
  updateScrollTools(); window.scrollTo({ top: 0, behavior: "instant" });
}
function showWelcome() { showScreen("welcome"); }
function showProfile(zone = "coach") {
  nextZone = zone; $("creatorName").value = profile.name === "Creator" ? "" : profile.name;
  $("skillLevel").value = profile.level; showScreen("profile");
}
function showWorkspace(zone = "dashboard") {
  showScreen("workspace"); decorateDashboard();
  $("profileLabel").textContent = profile.name;
  $("welcomeTitle").textContent = "Welcome back, " + profile.name + "!";
  updateApiPill(); updateNetworkUI(); updateUsageCard(); updateStreak();
  if (zone === "dashboard") showDashboard(); else goZone(zone);
}
function showDashboard() {
  stopListening(); document.body.classList.remove("in-chat");
  const main = $("workspaceMain");
  main.classList.remove("page-mode", "chat-mode"); main.classList.add("dashboard-mode");
  $("backWorkspace").classList.add("hidden"); $("zoneContent").innerHTML = "";
  currentZone = "dashboard"; syncBottomNav("dashboard");
  updateApiPill(); updateUsageCard(); updateScrollTools();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function goZone(zone) {
  if (zone !== "coach" && zone !== "ai") stopListening();
  currentZone = zone; data.lastZone = zone; save(); renderZone(zone);
  if (zone !== "coach" && zone !== "ai") window.scrollTo({ top: 0, behavior: "smooth" });
}
function renderZone(zone) {
  const p = $("zoneContent"); if (!p) return;
  currentZone = zone; plusMenuOpen = false; menuPopOpen = false;
  const isChat = zone === "coach" || zone === "ai";
  document.body.classList.toggle("in-chat", isChat);
  const main = $("workspaceMain");
  main.classList.remove("dashboard-mode");
  main.classList.add("page-mode");
  main.classList.toggle("chat-mode", isChat);
  $("backWorkspace").classList.remove("hidden");
  document.querySelectorAll(".nav-card").forEach(b => b.classList.toggle("active", b.dataset.zone === zone));
  syncBottomNav(zone);

  if (zone === "coach") renderChat("coach");
  else if (zone === "ai") renderChat("general");
  else if (zone === "app-studio") renderAppStudio();
  else if (zone === "game-studio") renderGameStudio();
  else if (zone === "workflows") renderWorkflows();
  else if (zone === "icon-shop") renderIconShop();
  else if (zone === "projects") renderProjects();
  else if (zone === "knowledge") renderKnowledge();
  else if (zone === "progress") renderProgress();
  else if (zone === "settings") renderSettings();
  else if (zone === "templates") renderTemplates();
  else renderChat("coach");
  updateScrollTools();
}

function isHtmlSnippet(lang, code) {
  if (/^html?$/i.test(lang)) return true;
  return /<!doctype\s+html|<html[\s>]|<body[\s>]|(<style[\s>][\s\S]*<\/style>)|(<canvas[\s>][\s\S]*<script)/i.test(code);
}
function renderMarkdown(raw) {
  const src = String(raw || "").replace(/\r\n/g, "\n"), parts = [], re = /```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g;
  let last = 0, m;
  while ((m = re.exec(src)) !== null) {
    if (m.index > last) parts.push({ type: "text", val: src.slice(last, m.index) });
    parts.push({ type: "code", lang: (m[1] || "code").trim(), val: m[2].replace(/\n$/, "") });
    last = re.lastIndex;
  }
  if (last < src.length) parts.push({ type: "text", val: src.slice(last) });
  return parts.map(part => {
    if (part.type === "code") {
      const enc = esc(encodeURIComponent(part.val));
      const htmlBtns = isHtmlSnippet(part.lang, part.val)
        ? `<button type="button" class="copy-code-btn preview-btn" data-action="preview-html" data-code="${enc}">▶ Live Preview</button><button type="button" class="copy-code-btn" data-action="download-html" data-code="${enc}">⬇ .html</button>`
        : "";
      return `<div class="code-block"><div class="code-head"><span>${esc(part.lang)}</span><div class="code-head-btns">${htmlBtns}<button type="button" class="copy-code-btn" data-action="copy-code" data-code="${enc}">Copy</button></div></div><pre><code>${esc(part.val)}</code></pre></div>`;
    }
    return formatTextBlocks(part.val);
  }).join("");
}
function formatInline(escaped) {
  const tokens = [];
  let s = escaped.replace(/(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+?\$|`[^`\n]+`)/g, m => {
    const idx = tokens.length; tokens.push(m.startsWith("`") ? `<code class="inline-code">${m.slice(1, -1)}</code>` : m);
    return `\u0000TK${idx}\u0000`;
  });
  s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^\*])\*([^*\n]+)\*/g, "$1<em>$2</em>").replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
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
    const h = t.match(/^(#{1,4})\s+(.+)$/); if (h) { flush(); close(); html += `<h${h[1].length}>${formatInline(h[2])}</h${h[1].length}>`; continue; }
    const bq = t.match(/^&gt;\s?(.*)$/); if (bq) { flush(); close(); html += `<blockquote>${formatInline(bq[1])}</blockquote>`; continue; }
    const ul = t.match(/^[-*]\s+(.+)$/); if (ul) { flush(); if (inOl) { html += "</ol>"; inOl = false; } if (!inUl) { html += "<ul>"; inUl = true; } html += `<li>${formatInline(ul[1])}</li>`; continue; }
    const ol = t.match(/^\d+\.\s+(.+)$/); if (ol) { flush(); if (inUl) { html += "</ul>"; inUl = false; } if (!inOl) { html += "<ol>"; inOl = true; } html += `<li>${formatInline(ol[1])}</li>`; continue; }
    close(); para.push(line);
  }
  flush(); close(); return html;
}
function typesetChatMath() {
  if (data.lowDataMode) return;
  const target = $("chatMessages");
  if (window.MathJax?.typesetPromise && target) window.MathJax.typesetPromise([target]).catch(() => {});
}
function openPreviewModal(code) { currentPreviewHtml = code; const f = $("previewFrame"); if (f) f.srcdoc = code; $("previewModal")?.classList.remove("hidden"); }
function closePreviewModal() { const f = $("previewFrame"); if (f) f.srcdoc = "about:blank"; $("previewModal")?.classList.add("hidden"); }
function downloadFile(content, filename, type = "text/html;charset=utf-8") {
  const blob = new Blob([content], { type }), url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500); notify("Downloaded " + filename);
}

function stripSpeech(text) { return String(text || "").replace(/```[\s\S]*?```/g, " Code block omitted. ").replace(/`([^`]+)`/g, "$1").replace(/[#>*_~$\\]/g, "").replace(/\s+/g, " ").trim(); }
function speakText(text, msgId = null) {
  if (!("speechSynthesis" in window)) return notify("Voice playback is not supported in this browser.");
  if (msgId && speakingMsgId === msgId) { stopSpeech(); return; }
  window.speechSynthesis.cancel();
  const clean = stripSpeech(text); if (!clean) return;
  const u = new SpeechSynthesisUtterance(clean); u.rate = 1.05; speakingMsgId = msgId;
  u.onend = u.onerror = () => { speakingMsgId = null; refreshSpeechButtons(); };
  window.speechSynthesis.speak(u); refreshSpeechButtons();
}
function stopSpeech() { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); speakingMsgId = null; refreshSpeechButtons(); }
function refreshSpeechButtons() {
  document.querySelectorAll("[data-action='speak-msg']").forEach(btn => {
    const active = speakingMsgId && btn.dataset.msgId === speakingMsgId;
    btn.classList.toggle("speaking", !!active);
    btn.innerHTML = active ? `${SVG.wave} AI Speaking...` : `${SVG.speaker} Listen`;
  });
}
function toggleVoiceInput() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return notify("Voice input is not supported in this browser.");
  if (isListening) { stopListening(); return; }
  const input = $("chatInput"), baseText = input ? input.value.trim() : "";
  recognition = new SR(); recognition.lang = navigator.language || "en-US"; recognition.interimResults = true;
  isListening = true; updateMicUI();
  recognition.onresult = e => {
    const txt = Array.from(e.results).map(r => String(r[0].transcript || "").trim()).filter(Boolean).join(" ").trim();
    const box = $("chatInput"); if (box) { box.value = (baseText ? baseText + " " : "") + txt; autoResize(box); }
  };
  recognition.onerror = err => { isListening = false; updateMicUI(); if (err.error === "not-allowed") notify("Microphone permission denied."); };
  recognition.onend = () => { isListening = false; recognition = null; updateMicUI(); $("chatInput")?.focus({ preventScroll: true }); };
  try { recognition.start(); } catch (e) { isListening = false; updateMicUI(); }
}
function stopListening() { if (recognition) { try { recognition.stop(); } catch (e) {} } isListening = false; recognition = null; updateMicUI(); }
function updateMicUI() {
  const btn = $("micBtn"); if (!btn) return;
  btn.classList.toggle("listening", isListening);
  btn.innerHTML = isListening ? `${SVG.mic} ${SVG.wave} Listening...` : `${SVG.mic}`;
}

function getThreads(m) { return m === "coach" ? data.coachThreads : data.generalThreads; }
function getActiveId(m) { return m === "coach" ? data.activeCoachThreadId : data.activeGeneralThreadId; }
function setActiveId(m, tid) { if (m === "coach") data.activeCoachThreadId = tid; else data.activeGeneralThreadId = tid; }
function ensureThread(m) {
  const list = getThreads(m); let t = list.find(x => x.id === getActiveId(m));
  if (!t) { if (list.length) { t = list[0]; setActiveId(m, t.id); } else { t = makeThread(m, "New Chat", []); list.unshift(t); setActiveId(m, t.id); save(); } }
  return t;
}
function startNewThread(m) {
  const list = getThreads(m), cur = list.find(x => x.id === getActiveId(m));
  if (cur && cur.messages.length === 0) { data.sidebarOpen = false; renderChat(m); return; }
  const t = makeThread(m, "New Chat", []); list.unshift(t); setActiveId(m, t.id);
  data.sidebarOpen = false; save(); renderChat(m);
}
function startNewThreadSummary(m, src) {
  const msgs = (src?.messages || []).filter(x => x.text), sum = ["Previous: " + (src?.title || "Chat"), ...msgs.slice(-6).map(x => (x.role === "user" ? "User: " : "DevSense: ") + x.text.slice(0, 260))].join("\n").slice(0, 4500);
  const t = makeThread(m, "Continued: " + (src?.title || "Chat"), []); t.summary = sum;
  getThreads(m).unshift(t); setActiveId(m, t.id); data.sidebarOpen = false; save(); renderChat(m); notify("Started new chat with summary.");
}
function estimateTokens(thread, extra = "") {
  return Math.ceil(((thread?.messages || []).reduce((n, m) => n + String(m.text || "").length, 0) + String(extra || "").length) / 4);
}
function renderSidebarList(m, activeId) {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const todayMs = start.getTime(), q = chatSearchQuery.trim().toLowerCase();
  const list = getThreads(m).filter(t => !q || t.title.toLowerCase().includes(q) || t.messages.some(x => x.text.toLowerCase().includes(q))).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const groups = { Pinned: list.filter(t => t.pinned), Today: list.filter(t => !t.pinned && (t.updatedAt || 0) >= todayMs), Earlier: list.filter(t => !t.pinned && (t.updatedAt || 0) < todayMs) };
  return Object.entries(groups).map(([lbl, arr]) => !arr.length ? "" : `<div class="thread-group">${lbl}</div>` + arr.map(t => `
    <div class="thread-row ${t.id === activeId ? "active" : ""}">
      <button type="button" class="thread-title-btn" data-action="select-thread" data-mode="${m}" data-id="${esc(t.id)}">${t.pinned ? "📌 " : ""}${esc(t.title)}</button>
      <div class="thread-tools">
        <button type="button" class="tiny-icon" data-action="pin-thread" data-mode="${m}" data-id="${esc(t.id)}">📌</button>
        <button type="button" class="tiny-icon" data-action="rename-thread" data-mode="${m}" data-id="${esc(t.id)}">✎</button>
        <button type="button" class="tiny-icon" data-action="delete-thread" data-mode="${m}" data-id="${esc(t.id)}">✕</button>
      </div>
    </div>`).join("")).join("") || `<div class="muted" style="padding:18px 12px;text-align:center">No matching chats.</div>`;
}
function updateScrollBtn() {
  const s = $("chatMessages"), b = $("chatScrollDown");
  if (s && b) b.classList.toggle("hidden", s.scrollHeight - s.scrollTop - s.clientHeight < 100);
}

function renderChat(mode) {
  const coach = mode === "coach", thread = ensureThread(mode);
  const project = data.projects.find(p => p.id === data.activeProject) || data.projects[0];
  const online = navigator.onLine !== false;
  const routeVal = data.routeMode === "manual" ? `manual:${data.geminiModel}` : data.routeMode;
  const routeLabel = data.routeMode === "auto" ? "Auto (Flash + Helium)" : data.routeMode === "fast" ? "Fast (Flash)" : data.routeMode === "deep" ? "Deep (Helium)" : data.geminiModel;
  const tokens = estimateTokens(thread), pct = Math.min(100, Math.round(tokens / CTX_LIMIT * 100));

  const suggestions = coach ? [
    ["Build HTML Game", "Create a single-file playable HTML5 mini-game.", "Build a complete single-file HTML/CSS/JS playable mini-game with score and restart."],
    ["Debug Code", "Fix errors and inspect scripts step by step.", "Help me debug a game loop or physics issue cleanly."],
    ["Godot & Controls", "Signals, InputMap, and clean scene design.", "Explain how Godot Input actions and signals work together."],
    ["App Blueprint", "Plan screens and mechanics before coding.", "Create a clean blueprint for my next app or game."]
  ] : [
    ["Step-by-Step Math", "Fractions, square roots & equations.", "Solve step by step: if b varies directly with a and b = 9 when a = 2, find b when a = 5."],
    ["Brainstorm Ideas", "Fresh project or study concepts.", "Help me brainstorm 5 creative ideas for a student project."],
    ["Read Public Link", "Paste an https:// link to summarize.", "Explain how public link reading works here."],
    ["Snap or Upload", "Camera or screenshot analysis.", "Tell me what photos or code files I can attach here."]
  ];

  const msgsHtml = thread.messages.length
    ? thread.messages.map((m, i) => renderBubble(m, i, mode, i === thread.messages.length - 1, project)).join("")
    : `<div class="chat-hero"><div class="hero-sparkle">${coach ? "⌘" : "✦"}</div><h3>${coach ? "DevSense Game & App Coach" : "Hello, " + esc(profile.name)}</h3><p>${coach ? "Streaming AI with Live HTML Preview & Download." : "Fast streaming AI with step-by-step math, URL reading, camera upload, and voice."}</p><div class="suggestion-grid">${suggestions.map(s => `<button type="button" class="suggestion-card" data-action="quick-prompt" data-mode="${mode}" data-prompt="${esc(s[2])}"><strong>${esc(s[0])}</strong><span>${esc(s[1])}</span></button>`).join("")}</div></div>`;

  const attachHtml = pendingAttachments.length ? `<div class="attach-strip">${pendingAttachments.map((a, idx) => `<div class="attach-chip">${a.kind === "image" ? `<img src="${a.previewUrl}" alt="">` : `<span>📄</span>`}<span>${esc(a.name)}</span><button type="button" class="tiny-icon" data-action="remove-attach" data-index="${idx}">✕</button></div>`).join("")}</div>` : "";
  const ctxHtml = pct >= 100
    ? `<span><strong>Conversation capacity reached.</strong> Saved in History.</span><button type="button" class="small-btn" data-action="new-thread-summary" data-mode="${mode}">＋ Start New Chat</button>`
    : pct >= 75 ? `<span>Approaching context capacity (~${pct}%). You can continue or start a new chat.</span>` : "";

  $("zoneContent").innerHTML = `
  <div class="gemini-shell ${data.sidebarOpen ? "" : "sidebar-collapsed"}" id="geminiShell">
   <aside class="chat-sidebar" aria-label="Chat history">
    <div class="sidebar-top">
     <button type="button" class="new-chat-btn" data-action="new-thread" data-mode="${mode}">＋ New ${coach ? "Coach" : "AI"} Chat</button>
     <input type="search" class="sidebar-search" id="chatHistorySearch" placeholder="Search chat history..." value="${esc(chatSearchQuery)}">
    </div>
    <div class="thread-list" id="threadList">${renderSidebarList(mode, thread.id)}</div>
    <div class="sidebar-foot"><span>${getThreads(mode).length} chats</span><button type="button" class="small-btn" data-action="open-settings">⚙ Settings</button></div>
   </aside>
   <div class="sidebar-backdrop" data-action="close-sidebar"></div>

   <div class="chat-main">
    <div class="chat-header-wrap">
     <div class="chat-topbar">
      <div class="chat-topbar-left">
       <button type="button" class="curved-back-btn" data-action="back-dashboard" title="Back to Dashboard">${SVG.back}</button>
       <span class="mini-atom" style="width:32px;height:32px;font-size:12px">DS</span>
       <div style="min-width:0">
        <strong style="font-size:14px;display:block;line-height:1.1">DevSense</strong>
        <small style="font-size:10.5px;color:var(--muted)">by THE.J Studios</small>
       </div>
      </div>
      <div class="chat-topbar-right">
       <span class="latency-pill">⏱ ${esc(lastLatency)} · ${esc(routeLabel.split(" ")[0])}</span>
       <button type="button" class="icon-btn" data-action="open-settings" title="Settings">${SVG.gear}</button>
       <button type="button" class="icon-btn" data-action="toggle-menu" title="More options">${SVG.dots}</button>
       <div class="chat-menu-pop ${menuPopOpen ? "" : "hidden"}" id="chatMenuPop">
        <button type="button" class="menu-item" data-action="toggle-sidebar">☰ Chat History &amp; Search</button>
        <button type="button" class="menu-item" data-action="new-thread" data-mode="${mode}">＋ New Chat</button>
        <button type="button" class="menu-item" data-action="export-chat" data-mode="${mode}">💾 Export This Chat</button>
        <button type="button" class="menu-item" data-action="toggle-theme">🎨 Switch Theme (${currentTheme()})</button>
        <button type="button" class="menu-item danger" data-action="clear-thread" data-mode="${mode}">🗑 Clear Current Chat</button>
        <button type="button" class="menu-item" data-action="open-settings">⚙ Full Settings</button>
       </div>
       ${!data.menuTipDismissed ? `<div class="menu-tip" id="menuTip"><button type="button" data-action="dismiss-tip">✕</button>Tap here for Chat History, Search, Clear Chat, Export &amp; Themes!</div>` : ""}
      </div>
     </div>
     <div class="chat-subbar">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
       <span class="zone-pill">${coach ? "⌘ Game-Dev Coach" : "✦ AI Chat Zone"} · ${esc(profile.name)}</span>
       <span class="net-badge chat-net-badge ${online ? "online" : "offline"}"><span class="net-dot"></span><span class="net-txt">${online ? "Online" : "Offline"}</span></span>
      </div>
      <select class="model-mini-select" id="routeModeSelect" title="Model Router">
       <option value="auto" ${routeVal === "auto" ? "selected" : ""}>⚡ Auto (Flash + Helium)</option>
       <option value="fast" ${routeVal === "fast" ? "selected" : ""}>🚀 Fast (Flash-Lite)</option>
       <option value="deep" ${routeVal === "deep" ? "selected" : ""}>🧠 Deep (Helium)</option>
       ${(data.verifiedModels || []).map(m => `<option value="manual:${esc(m)}" ${routeVal === "manual:" + m ? "selected" : ""}>Manual: ${esc(m)}</option>`).join("")}
      </select>
     </div>
    </div>

    <div id="chatContextNotice" class="chat-context-notice ${ctxHtml ? "visible" : ""} ${pct >= 100 ? "warning" : ""}">${ctxHtml}</div>

    <div class="chat-stream-wrap">
     <div class="chat-stream" id="chatMessages">
      ${thread.summary ? `<div class="chat-summary-card"><strong>Continuing from previous chat</strong><p>${esc(thread.summary)}</p></div>` : ""}
      ${msgsHtml}
     </div>
     <button type="button" id="chatScrollDown" class="chat-scroll-down hidden" data-action="scroll-chat-bottom">${SVG.down}</button>
    </div>

    <div class="composer-wrap">
     <div class="quick-chips-bar">
      <button type="button" class="q-chip" data-action="quick-prompt" data-mode="${mode}" data-prompt="Explain your previous point further with a clearer example.">Explain further</button>
      <button type="button" class="q-chip" data-action="quick-prompt" data-mode="${mode}" data-prompt="Review and fix any issues in the code above.">Fix this code</button>
      <button type="button" class="q-chip" data-action="quick-prompt" data-mode="${mode}" data-prompt="Let's continue building my active project step by step.">Continue project</button>
      <button type="button" class="q-chip" data-action="quick-prompt" data-mode="${mode}" data-prompt="Create a clean SVG diagram explaining this concept visually.">Create a diagram</button>
      <button type="button" class="q-chip" data-action="open-search">Search old chats</button>
     </div>
     <form id="chatForm" class="composer-box" data-mode="${mode}">
      <div class="plus-menu ${plusMenuOpen ? "" : "hidden"}" id="plusMenu">
       <button type="button" class="plus-item" data-action="pick-camera">📷 Take Photo (Camera)</button>
       <button type="button" class="plus-item" data-action="pick-image">🖼 Upload Image / Screenshot</button>
       <button type="button" class="plus-item" data-action="pick-file">📄 Attach Code / Text File</button>
       <button type="button" class="plus-item" data-action="stop-voice">■ Stop Voice Playback</button>
      </div>
      ${attachHtml}
      <textarea name="message" id="chatInput" placeholder="${coach ? "Ask DevSense Coach, request an HTML game/app, or tap +..." : "Ask DevSense AI anything, tap mic to speak, or + attach..."}" rows="1"></textarea>
      <input type="file" id="chatCameraInput" accept="image/*" capture="environment" hidden>
      <input type="file" id="chatImageInput" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden>
      <input type="file" id="chatFileInput" accept=".txt,.md,.gd,.js,.ts,.py,.json,.html,.css,.csv,.xml,.shader,.tscn" multiple hidden>
      <div class="composer-foot">
       <div class="composer-left">
        <button type="button" class="c-icon-btn" data-action="toggle-plus" title="Attach or Camera">＋</button>
        <button type="button" class="c-icon-btn" data-action="pick-file" title="Attach code or text">${SVG.clip}</button>
        ${coach && project ? `<button type="button" class="c-icon-btn ${data.useProjectContext ? "on" : ""}" data-action="toggle-context" title="Project Context: ${esc(project.name)} (${data.useProjectContext ? "ON" : "OFF"})">${SVG.chip}</button>` : ""}
       </div>
       <div class="composer-right">
        <button type="button" id="micBtn" class="mic-pill ${isListening ? "listening" : ""}" data-action="toggle-mic" title="Voice input">${isListening ? `${SVG.mic} ${SVG.wave} Listening...` : `${SVG.mic}`}</button>
        ${busy
         ? `<button type="button" class="send-btn stop" data-action="stop-generation" title="Stop">■</button>`
         : `<button type="submit" class="send-btn" title="Send">${SVG.send}</button>`}
       </div>
      </div>
     </form>
    </div>
   </div>
  </div>`;

  const stream = $("chatMessages");
  if (stream) { stream.scrollTop = stream.scrollHeight; stream.addEventListener("scroll", updateScrollBtn, { passive: true }); updateScrollBtn(); }
  typesetChatMath();
  const input = $("chatInput");
  if (input) { autoResize(input); if (window.innerWidth > 760) input.focus({ preventScroll: true }); }
}

function renderBubble(m, index, mode, isLast, project) {
  const isUser = m.role === "user";
  const initial = esc((profile.name || "C").charAt(0).toUpperCase());
  const bodyHtml = isUser ? `<p>${esc(m.text).replace(/\n/g, "<br>")}</p>` : renderMarkdown(m.text);
  const badges = Array.isArray(m.attachments) && m.attachments.length ? m.attachments.map(n => `<span class="attach-badge">📎 ${esc(n)}</span>`).join(" ") : "";
  const isSpeaking = speakingMsgId === m.id;
  const estTokens = Math.max(1, Math.round(String(m.text || "").length / 4));
  const meta = !isUser ? `⏱ Response: ${esc(m.elapsed || lastLatency)} · ~${estTokens} tokens · ${esc(m.modelUsed || data.geminiModel)}` : esc(m.date || "");

  if (isUser) {
    return `<div class="msg-row user"><article class="bubble"><div class="bubble-head"><span class="bubble-role">${esc(profile.name)}</span><span>${esc(m.date || "")}</span></div><div class="bubble-body">${bodyHtml}</div>${badges ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">${badges}</div>` : ""}</article><div class="user-init" title="${esc(profile.name)}">${initial}<i></i></div></div>`;
  }
  return `
  <div class="msg-row assistant">
   <div class="msg-avatar ai">✦</div>
   <article class="bubble">
    <div class="bubble-head"><span class="bubble-role">DevSense AI</span><span>${meta}</span></div>
    ${mode === "coach" && project && data.useProjectContext ? `<div class="memory-recap">[Memory Recap: ${esc(project.name)} · ${esc(project.engine)} · Level: ${esc(profile.level)}]</div>` : ""}
    ${m.routeNote && m.switchedFrom ? `<div class="route-note">↻ ${esc(m.routeNote)}</div>` : ""}
    <div class="bubble-body">${bodyHtml}</div>
    ${!isUser ? `<div class="bubble-actions">
     <button type="button" class="small-btn" data-action="copy-msg" data-mode="${mode}" data-index="${index}">${SVG.copy} Copy</button>
     <button type="button" class="speak-pill ${isSpeaking ? "speaking" : ""}" data-action="speak-msg" data-mode="${mode}" data-index="${index}" data-msg-id="${esc(m.id)}">${isSpeaking ? `${SVG.wave} AI Speaking...` : `${SVG.speaker} Listen`}</button>
     ${mode === "coach" ? `<button type="button" class="small-btn" data-action="save-knowledge" data-mode="${mode}" data-index="${index}">▤ Save</button>` : ""}
     ${isLast && !busy ? `<button type="button" class="small-btn" data-action="${m.isError ? "retry-msg" : "regen-msg"}" data-mode="${mode}">${SVG.regen} ${m.isError ? "Retry" : "Regenerate"}</button>` : ""}
    </div>
    <div class="mini-chips">
     <button type="button" class="mini-chip" data-action="quick-prompt" data-mode="${mode}" data-prompt="Give me a clean code suggestion for this.">💡 Code Suggestion</button>
     <button type="button" class="mini-chip" data-action="quick-prompt" data-mode="${mode}" data-prompt="Explain the math or logic behind this step by step.">📊 Explain Math</button>
     <button type="button" class="mini-chip" data-action="quick-prompt" data-mode="${mode}" data-prompt="Check this for potential bugs or edge cases.">🔧 Fix Bug</button>
    </div>` : ""}
   </article>
  </div>`;
}

function autoResize(el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 112) + "px"; }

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
    if (pendingAttachments.length >= 3) { notify("Max 3 attachments."); break; }
    if (f.size > 3 * 1024 * 1024) { notify(f.name + " exceeds 3 MB."); continue; }
    pendingAttachments.push(await readImageFile(f));
  }
  plusMenuOpen = false; renderChat(currentZone === "coach" ? "coach" : "general");
}
async function handleAttachedTextFiles(files) {
  for (const f of files) {
    if (pendingAttachments.length >= 3) { notify("Max 3 attachments."); break; }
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
    let sys = `${credit}\n\nRole: DevSense Game & App Coach (user level: ${profile.level}). When asked to build an HTML app or game, output one clean complete single-file \`\`\`html block so it runs in Live Preview.\n\n${mathGuide}`;
    if (data.useProjectContext && project) {
      const notes = (project.notes || []).slice(0, 4).map(n => "- " + n.text).join("\n");
      sys += `\n\nActive Project: ${project.name} (${project.engine}). ${project.description || ""}`;
      if (notes) sys += `\nNotes:\n${notes}`;
    }
    return sys;
  }
  return `${credit}\n\nRole: Helpful everyday AI assistant using clean Markdown.\n\n${mathGuide}`;
}

function startTimer() {
  stopTimer(); requestStartedAt = performance.now(); lastChunkAt = requestStartedAt;
  timerInterval = setInterval(() => {
    const now = performance.now(), sec = ((now - requestStartedAt) / 1000).toFixed(1) + "s";
    const t = $("liveTimer"); if (t) t.textContent = sec;
    const s = $("slowNotice"); if (s) s.textContent = (now - lastChunkAt > 5500) ? "Taking longer due to your network — still working…" : "";
  }, 100);
}
function stopTimer() { if (timerInterval) { clearInterval(timerInterval); timerInterval = null; } return requestStartedAt ? ((performance.now() - requestStartedAt) / 1000).toFixed(1) + "s" : "0.0s"; }

async function sendChat(mode, text, isRegen = false) {
  if (busy) return;
  if (navigator.onLine === false) return notify("You are offline.");
  if (window.location.protocol === "file:") return notify("Open your live Vercel URL so /api/chat works.");
  stopListening();

  const thread = ensureThread(mode), atts = isRegen ? [] : [...pendingAttachments];
  if (!isRegen) {
    const clean = String(text || "").trim() || (atts.length ? "Please inspect the attached file(s)." : "");
    if (!clean) return;
    if (estimateTokens(thread, clean) >= CTX_LIMIT) { startNewThreadSummary(mode, thread); return; }
    if (thread.messages.length === 0 && thread.title === "New Chat") thread.title = autoTitle(clean);
    thread.messages.push({ id: id(), role: "user", text: clean, date: nowDate(), attachments: atts.map(a => a.name) });
    thread.updatedAt = Date.now(); pendingAttachments = []; plusMenuOpen = false; save();
  }

  busy = true; renderChat(mode);
  const streamBox = $("chatMessages");
  const statusEl = document.createElement("div"); statusEl.className = "stream-status-bar";
  statusEl.innerHTML = `<span><span class="thinking-dots"><span></span><span></span><span></span></span><span id="streamLabel">Routing…</span> <span id="slowNotice" class="slow-notice"></span></span><strong><span id="liveTimer">0.0s</span></strong>`;
  const liveRow = document.createElement("div"); liveRow.className = "msg-row assistant";
  liveRow.innerHTML = `<div class="msg-avatar ai">✦</div><article class="bubble"><div class="bubble-head"><span class="bubble-role">DevSense AI</span><span id="liveModelTag">Connecting…</span></div><div id="liveRouteNote" class="route-note hidden"></div><div class="bubble-body" id="liveStreamBody"><p class="muted">Waiting for response…</p></div></article>`;
  streamBox.appendChild(statusEl); streamBox.appendChild(liveRow); streamBox.scrollTop = streamBox.scrollHeight;

  startTimer(); abortCtrl = new AbortController();
  const hardTimeout = setTimeout(() => abortCtrl?.abort(), 45000);
  let fullText = "", modelUsed = "", switchedFrom = null, routeNote = "", isError = false;

  try {
    let fullMsg = thread.messages[thread.messages.length - 1]?.text || "";
    const images = [];
    for (const a of atts) {
      if (a.kind === "text") fullMsg += `\n\n--- Attached File: ${a.name} ---\n\`\`\`\n${a.content}\n\`\`\``;
      else if (a.kind === "image") images.push({ mimeType: a.mimeType, base64: a.base64 });
    }
    const history = thread.messages.slice(data.lowDataMode ? -4 : -8).map(m => ({ role: m.role, content: m.text }));
    if (history.length && history[history.length - 1].role === "user") history[history.length - 1].content = fullMsg;

    const headers = { "Content-Type": "application/json" };
    const pk = getPersonalKey(); if (pk) headers["x-personal-key"] = pk;

    recordUsageRequest();
    const res = await fetch(data.backendUrl || "/api/chat", {
      method: "POST", headers,
      body: JSON.stringify({
        application: "DevSense", mode, stream: true,
        routeMode: data.routeMode, model: data.geminiModel, lowData: !!data.lowDataMode,
        systemInstruction: buildSystemInstruction(mode) + (thread.summary ? "\n\nSummary:\n" + thread.summary : ""),
        message: fullMsg, images, history
      }),
      signal: abortCtrl.signal
    });

    const ct = res.headers.get("content-type") || "";
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      const err = new Error(j.error || "Service unavailable");
      err.status = res.status; err.code = j.code || ""; err.resetAt = j.resetAt; throw err;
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
          const block = buf.slice(0, m.index); buf = buf.slice(m.index + m[0].length);
          const dataLines = block.split(/\r?\n/).filter(l => l.startsWith("data:")).map(l => l.slice(5).trim());
          if (!dataLines.length) continue;
          let evt = null; try { evt = JSON.parse(dataLines.join("\n")); } catch (e) { continue; }
          if (evt.type === "meta") {
            modelUsed = evt.modelUsed || ""; switchedFrom = evt.switchedFrom || null; routeNote = evt.routeNote || "";
            const mt = $("liveModelTag"); if (mt && modelUsed) mt.textContent = modelUsed;
            if (switchedFrom && routeNote) { const rn = $("liveRouteNote"); if (rn) { rn.textContent = "↻ " + routeNote; rn.classList.remove("hidden"); } }
            const sl = $("streamLabel"); if (sl) sl.textContent = `Streaming (${modelUsed || "Gemini"})…`;
          } else if (evt.type === "chunk" && evt.text) {
            fullText += evt.text;
            const bEl = $("liveStreamBody"); if (bEl) bEl.innerHTML = renderMarkdown(fullText);
            if (streamBox.scrollHeight - streamBox.scrollTop - streamBox.clientHeight < 180) streamBox.scrollTop = streamBox.scrollHeight;
          } else if (evt.type === "error") throw new Error(evt.error || "Stream interrupted");
        }
      }
    } else {
      const j = await res.json(); fullText = j.reply || ""; modelUsed = j.modelUsed || ""; switchedFrom = j.switchedFrom || null; routeNote = j.routeNote || "";
    }
    if (!fullText.trim()) throw new Error("Empty response returned.");
  } catch (err) {
    if (err.name === "AbortError") fullText = fullText.trim() ? fullText + "\n\n_Stopped._" : "_Stopped._";
    else if (err.code === "QUOTA_EXCEEDED" || err.status === 429) {
      isError = true; const when = err.resetAt ? new Date(err.resetAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "later";
      fullText = `**Shared free AI allowance reached.**\n\nPlease try again after **${when}**. Your saved projects and conversations are safe.`;
    } else { isError = true; fullText = `**Could not complete request.**\n\n${err.message || "Please check your connection and tap Retry."}`; }
  } finally { clearTimeout(hardTimeout); abortCtrl = null; busy = false; }

  const elapsed = stopTimer(); lastLatency = elapsed;
  const replyMsg = { id: id(), role: "assistant", text: fullText, date: nowDate(), elapsed, modelUsed, switchedFrom, routeNote, isError };
  thread.messages.push(replyMsg); thread.updatedAt = Date.now();
  if (thread.messages.length > 200) thread.messages.splice(0, thread.messages.length - 200);
  save(); renderChat(mode);
  if (data.autoVoice && data.voiceEnabled && !isError && !fullText.endsWith("_Stopped._")) speakText(fullText, replyMsg.id);
}

function renderAppStudio() {
  const s = data.appStudio || defaults().appStudio;
  $("zoneContent").innerHTML = `
   <h3>App Creation Studio</h3><p>Design a blueprint, ask Coach to build it, edit the code live, preview safely, or download your <code>.html</code> app.</p>
   <form class="form-grid" id="appBlueprintForm">
    <input name="name" value="${esc(s.name)}" placeholder="App Name">
    <input name="goal" value="${esc(s.goal)}" placeholder="Main Goal">
    <textarea name="features" placeholder="Key screens & features...">${esc(s.features)}</textarea>
    <div class="actions"><button type="submit" class="btn primary">Save Blueprint &amp; Generate with Coach</button></div>
   </form>
   <div class="settings-block">
    <div class="inline-row"><h4>Editable App Code (HTML/CSS/JS)</h4><div class="actions" style="margin:0"><button type="button" class="small-btn" data-action="app-preview">▶ Live Preview</button><button type="button" class="small-btn" data-action="app-download">⬇ Download .html</button></div></div>
    <textarea id="appCodeEditor" class="control" style="min-height:170px;margin-top:10px;font-family:monospace;font-size:12.5px">${esc(s.code)}</textarea>
    <div class="actions"><button type="button" class="btn primary" data-action="app-save-version">Save Code Snapshot</button></div>
    ${(s.versions || []).length ? `<h4 style="margin-top:14px">Version History (${s.versions.length})</h4>` + s.versions.map((v, i) => `<div class="item inline-row"><span>${esc(v.date)}</span><button type="button" class="small-btn" data-action="app-restore" data-index="${i}">Restore</button></div>`).join("") : ""}
   </div>`;
}
function renderGameStudio() {
  const g = data.gameStudio || defaults().gameStudio;
  $("zoneContent").innerHTML = `
   <h3>Game Creation Studio</h3><p>Plan game genres, mechanics, characters, assets, and launch right into Game-Dev Coach.</p>
   <form class="form-grid" id="gameBlueprintForm">
    <input name="title" value="${esc(g.title)}" placeholder="Game Title">
    <input name="genre" value="${esc(g.genre)}" placeholder="Genre (e.g. Sports, Runner, Puzzle)">
    <textarea name="mechanics" placeholder="Core gameplay mechanics...">${esc(g.mechanics)}</textarea>
    <textarea name="assets" placeholder="Characters, scenes & sound checklist...">${esc(g.assets)}</textarea>
    <div class="actions"><button type="submit" class="btn primary">Save &amp; Build Mechanics in Coach</button></div>
   </form>`;
}
function renderWorkflows() {
  $("zoneContent").innerHTML = `
   <h3>Workflow Designer</h3><p>Save repeatable build pipelines and checklists for your apps and games.</p>
   <form class="form-grid" id="workflowForm"><input name="title" placeholder="Checklist title (e.g. Android Release Prep)" required><input name="steps" placeholder="Steps separated by commas (e.g. Test mobile, Build PWA, Wrap APK)" required><button type="submit" class="btn primary">Add Workflow</button></form>
   ${(data.workflows || []).map(w => `<div class="item"><strong>${esc(w.title)}</strong>${w.steps.map((st, idx) => `<label style="display:flex;gap:8px;align-items:center;margin-top:7px"><input type="checkbox" data-action="wf-toggle" data-id="${esc(w.id)}" data-index="${idx}" ${st.done ? "checked" : ""}><span style="${st.done ? "text-decoration:line-through;opacity:.6" : ""}">${esc(st.text)}</span></label>`).join("")}<div class="actions">${actionBtn("Delete", "wf-delete", "danger", w.id)}</div></div>`).join("") || empty("No workflows yet.")}`;
}
function renderIconShop() {
  $("zoneContent").innerHTML = `
   <h3>Icon Shop &amp; Themes</h3><p>Customize your DevSense app icon and switch between Dark, Black (OLED), and Light themes.</p>
   <div class="settings-block"><h4>Themes</h4><div class="actions"><button type="button" class="small-btn" data-action="set-theme" data-id="dark">Dark (Cosmic)</button><button type="button" class="small-btn" data-action="set-theme" data-id="black">Black (OLED)</button><button type="button" class="small-btn" data-action="set-theme" data-id="light">Light (White)</button></div></div>
   <div class="l2-grid">${ICON_COSMETICS.map(ic => `<div class="l2-card"><strong>${esc(ic.name)}</strong><small>${ic.free ? "Free cosmetic" : "Unlocks in future Android APK"}</small><div class="actions"><button type="button" class="small-btn" ${!ic.free ? "disabled" : ""} data-action="pick-icon" data-id="${esc(ic.id)}">${data.activeIcon === ic.id ? "✓ Equipped" : ic.free ? "Equip Icon" : "Coming in APK"}</button></div></div>`).join("")}</div>`;
}
function renderProjects() {
  const project = data.projects.find(p => p.id === data.activeProject) || data.projects[0];
  $("zoneContent").innerHTML = `<h3>Projects</h3><div class="l2-card"><div class="inline-row"><div><span class="badge">${esc(project?.engine || "")}</span><h3 style="margin:8px 0 4px">${esc(project?.name || "")}</h3></div><span class="muted">${project?.notes?.length || 0} notes</span></div><p>${esc(project?.description || "")}</p></div>${project ? `<form class="form-grid" id="projectNoteForm"><textarea name="note" placeholder="Add project note..." required></textarea><button type="submit" class="btn primary">Save Note</button></form>${project.notes.map(n => `<article class="item"><p>${esc(n.text)}</p><div class="muted">${esc(n.date)}</div><div class="actions">${actionBtn("Delete", "delete-note", "danger", n.id)}</div></article>`).join("") || empty("No notes yet.")}` : ""}<h3>All Projects</h3><div class="l2-grid">${data.projects.map(p => `<div class="l2-card"><strong>${esc(p.name)} ${p.id === data.activeProject ? '<span class="badge">Active</span>' : ""}</strong><small>${esc(p.engine)}</small><div class="actions">${actionBtn("Open", "switch-project", "", p.id)} ${actionBtn("Delete", "delete-project", "danger", p.id)}</div></div>`).join("")}</div><h3>New Project</h3><form class="form-grid" id="newProjectForm"><input name="name" placeholder="Name" required><input name="engine" placeholder="Engine"><textarea name="description" placeholder="Description"></textarea><button type="submit" class="btn primary">Create Project</button></form>`;
}
function knowledgeItems(items) { return items.length ? items.map(x => `<article class="item"><div class="inline-row"><strong>${esc(x.title)}</strong><span class="badge">${esc(x.category)}</span></div><div class="bubble-body" style="margin-top:8px">${renderMarkdown(x.content)}</div><div class="muted">${esc(x.date)}</div><div class="actions">${actionBtn("Delete", "delete-knowledge", "danger", x.id)}</div></article>`).join("") : empty("Knowledge Base is empty."); }
function renderKnowledge() { $("zoneContent").innerHTML = `<h3>Knowledge Base</h3><form class="form-grid" id="knowledgeForm"><input name="title" placeholder="Title" required><select name="category"><option>Godot / GDScript</option><option>JavaScript / Web</option><option>Game Mechanics</option><option>Debugging</option><option>Other</option></select><textarea name="content" placeholder="Notes or code..." required></textarea><button type="submit" class="btn primary">Save</button></form><div class="inline-row"><h3>Saved (${data.knowledge.length})</h3><input id="knowledgeSearch" class="search-input" style="max-width:220px" placeholder="Search..."></div><div id="knowledgeList">${knowledgeItems(data.knowledge)}</div>`; }
function renderProgress() {
  const done = data.milestones.filter(m => m.done).length, total = data.milestones.length, pct = total ? Math.round(done / total * 100) : 0;
  $("zoneContent").innerHTML = `<h3>Progress</h3><div class="l2-card"><div class="inline-row"><strong>${pct}% completed</strong><small>${done} / ${total}</small></div><div class="progress-track"><span style="width:${pct}%"></span></div></div><form class="form-grid" id="milestoneForm"><input name="title" placeholder="New milestone" required><input name="project" placeholder="Project"><button type="submit" class="btn primary">Add Milestone</button></form>${total ? data.milestones.map(m => `<article class="item"><div class="inline-row"><strong>${esc(m.title)}</strong><span class="badge">${m.done ? "Completed" : "In progress"}</span></div><p class="muted">${esc(m.project || "General")}</p><div class="actions">${actionBtn(m.done ? "Mark incomplete" : "Mark completed", "toggle-milestone", "", m.id)} ${actionBtn("Delete", "delete-milestone", "danger", m.id)}</div></article>`).join("") : empty("No milestones yet.")}`;
}
function renderTemplates() {
  const t = [["Snake", "Classic grid snake game.", "HTML / JS"], ["Runner", "Endless runner starter.", "Godot"], ["Shooter", "Target & projectile starter.", "Godot"], ["Penalty Game", "Penalty-kick football game.", "Godot / Web"]];
  $("zoneContent").innerHTML = `<h3>Game Templates</h3><div class="template-grid">${t.map(x => `<div class="l2-card"><strong>${esc(x[0])}</strong><p>${esc(x[1])}</p><small>${esc(x[2])}</small><div class="actions"><button type="button" class="small-btn" data-action="use-template" data-template="${esc(x[0])}">Use template</button></div></div>`).join("")}</div>`;
}
function renderSettings() {
  const pk = getPersonalKey();
  $("zoneContent").innerHTML = `
   <h3>Settings &amp; Data</h3>
   <div class="settings-block"><h4>Creator Profile</h4><div class="field"><label>Name</label><input class="control" id="settingsName" value="${esc(profile.name)}"></div><div class="field"><label>Level</label><select class="control" id="settingsLevel"><option ${profile.level === "Beginner" ? "selected" : ""}>Beginner</option><option ${profile.level === "Intermediate" ? "selected" : ""}>Intermediate</option><option ${profile.level === "Advanced" ? "selected" : ""}>Advanced</option></select></div><button type="button" class="btn primary" data-action="save-settings-profile">Save Profile</button></div>
   <div class="settings-block"><h4>Themes &amp; Voice</h4><div class="actions"><button type="button" class="small-btn" data-action="set-theme" data-id="dark">Dark</button><button type="button" class="small-btn" data-action="set-theme" data-id="black">Black (OLED)</button><button type="button" class="small-btn" data-action="set-theme" data-id="light">Light</button></div><label style="display:flex;gap:8px;margin-top:10px"><input type="checkbox" id="voiceEnabled" ${data.voiceEnabled ? "checked" : ""}> Enable voice playback</label><label style="display:flex;gap:8px;margin-top:6px"><input type="checkbox" id="autoVoice" ${data.autoVoice ? "checked" : ""}> Auto-speak AI replies</label><div class="actions"><button type="button" class="small-btn" data-action="test-voice">Test Voice</button><button type="button" class="small-btn" data-action="enable-notifs">Enable Reminders</button></div></div>
   <div class="settings-block"><h4>AI Auto-Router &amp; Low-Data</h4><div class="field"><label>Routing Mode</label><select class="control" id="settingsRouteMode"><option value="auto" ${data.routeMode === "auto" ? "selected" : ""}>Auto (Flash + Helium)</option><option value="fast" ${data.routeMode === "fast" ? "selected" : ""}>Fast (Flash-Lite)</option><option value="deep" ${data.routeMode === "deep" ? "selected" : ""}>Deep (Helium)</option></select></div><label style="display:flex;gap:8px;margin-bottom:10px"><input type="checkbox" id="lowDataToggle" ${data.lowDataMode ? "checked" : ""}> Low-Data Mode</label><div class="actions"><button type="button" class="btn primary" data-action="verify-models">Verify Live Models</button></div><div id="verifyResult" class="status-note">Verified: ${(data.verifiedModels || []).map(esc).join(", ")}</div><div class="field"><label>Optional Personal Gemini Key (Session only, never saved to server)</label><input class="control" id="personalKeyInput" type="password" placeholder="AIza... (leave empty for Standard DevSense)" value="${esc(pk)}"></div><button type="button" class="small-btn" data-action="save-personal-key">Save Session Key</button></div>
   <div class="settings-block"><h4>Support &amp; Backups</h4><p class="status-note">Support THE.J Studios or export a JSON backup of your workspace.</p><div class="actions"><a class="small-btn" href="mailto:jjjefferyt@gmail.com?subject=Support%20THE.J%20Studios">♡ Support / Contact THE.J Studios</a><button type="button" class="btn primary" data-action="export">Export JSON</button><button type="button" class="small-btn" data-action="import">Import JSON</button><button type="button" class="small-btn danger" data-action="reset">Reset Data</button><input type="file" id="importFile" accept=".json,application/json" hidden></div></div>`;
}

window.addEventListener("online", () => { updateNetworkUI(); updateApiPill(); notify("Online"); });
window.addEventListener("offline", () => { updateNetworkUI(); updateApiPill(); notify("Offline"); });
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstallPrompt = e; $("installAppBtn")?.classList.remove("hidden"); });

$("installAppBtn")?.addEventListener("click", async () => { if (!deferredInstallPrompt) return; deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt = null; $("installAppBtn")?.classList.add("hidden"); });
$("getStarted").addEventListener("click", () => { if (safeRead(PROFILE, null)) showWorkspace("dashboard"); else showProfile("dashboard"); });
$("browseTemplates").addEventListener("click", () => { if (safeRead(PROFILE, null)) showWorkspace("templates"); else showProfile("templates"); });
$("resumeProject").addEventListener("click", () => { if (safeRead(PROFILE, null)) showWorkspace("projects"); else showProfile("projects"); });
$("feedbackCopy")?.addEventListener("click", async () => { try { await navigator.clipboard.writeText("DevSense Feedback:\nType: \nDetails: "); notify("Copied feedback template."); } catch (e) {} });
$("backToWelcome").addEventListener("click", showWelcome);
$("saveProfile").addEventListener("click", () => { profile = { name: $("creatorName").value.trim() || "Creator", level: $("skillLevel").value }; saveProfile(); showWorkspace(nextZone); });
$("brandHome").addEventListener("click", showWelcome);
$("backWorkspace").addEventListener("click", showDashboard);
$("dashApiPill").addEventListener("click", () => goZone("settings"));
$("settingsGearBtn")?.addEventListener("click", () => goZone("settings"));
$("editProfile").addEventListener("click", () => showProfile(currentZone === "dashboard" ? "dashboard" : currentZone));
$("themeButton").addEventListener("click", cycleTheme);
document.querySelectorAll(".nav-card").forEach(b => b.addEventListener("click", () => goZone(b.dataset.zone)));
$("goTop").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
$("goBottom").addEventListener("click", () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" }));
$("previewCloseBtn")?.addEventListener("click", closePreviewModal);
$("previewDownloadBtn")?.addEventListener("click", () => { if (currentPreviewHtml) downloadFile(currentPreviewHtml, "devsense-app.html"); });
$("previewModal")?.addEventListener("click", e => { if (e.target.id === "previewModal") closePreviewModal(); });

$("zoneContent").addEventListener("submit", async e => {
  e.preventDefault(); const form = e.target, fd = new FormData(form);
  if (form.id === "newProjectForm") { const p = { id: id(), name: String(fd.get("name") || "").trim(), engine: String(fd.get("engine") || "").trim() || "Godot / Web", description: String(fd.get("description") || "").trim(), notes: [] }; if (!p.name) return; data.projects.push(p); data.activeProject = p.id; save(); renderProjects(); }
  if (form.id === "projectNoteForm") { const p = data.projects.find(x => x.id === data.activeProject), n = String(fd.get("note") || "").trim(); if (p && n) { p.notes.unshift({ id: id(), text: n, date: nowDate() }); save(); renderProjects(); } }
  if (form.id === "knowledgeForm") { const t = String(fd.get("title") || "").trim(), c = String(fd.get("content") || "").trim(); if (t && c) { data.knowledge.unshift({ id: id(), title: t, category: String(fd.get("category") || "Other"), content: c, date: nowDate() }); save(); renderKnowledge(); } }
  if (form.id === "milestoneForm") { const t = String(fd.get("title") || "").trim(); if (t) { data.milestones.unshift({ id: id(), title: t, project: String(fd.get("project") || "").trim(), done: false, date: nowDate() }); save(); renderProgress(); } }
  if (form.id === "workflowForm") { const t = String(fd.get("title") || "").trim(), st = String(fd.get("steps") || "").split(",").map(s => ({ text: s.trim(), done: false })).filter(s => s.text); if (t && st.length) { data.workflows.unshift({ id: id(), title: t, steps: st }); save(); renderWorkflows(); } }
  if (form.id === "appBlueprintForm") {
    data.appStudio = { ...data.appStudio, name: String(fd.get("name") || ""), goal: String(fd.get("goal") || ""), features: String(fd.get("features") || "") };
    save(); goZone("coach");
    await sendChat("coach", `Build a complete single-file HTML/CSS/JS app from this blueprint:\nApp: ${data.appStudio.name}\nGoal: ${data.appStudio.goal}\nFeatures: ${data.appStudio.features}`);
  }
  if (form.id === "gameBlueprintForm") {
    data.gameStudio = { title: String(fd.get("title") || ""), genre: String(fd.get("genre") || ""), mechanics: String(fd.get("mechanics") || ""), assets: String(fd.get("assets") || "") };
    save(); goZone("coach");
    await sendChat("coach", `Help me plan and code this game:\nTitle: ${data.gameStudio.title}\nGenre: ${data.gameStudio.genre}\nMechanics: ${data.gameStudio.mechanics}\nAssets: ${data.gameStudio.assets}`);
  }
  if (form.id === "chatForm") { const mode = form.dataset.mode, msg = String(fd.get("message") || "").trim(); if (msg || pendingAttachments.length) await sendChat(mode, msg); }
});

$("zoneContent").addEventListener("keydown", e => { if (e.target.id === "chatInput" && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("chatForm")?.requestSubmit(); } });
$("zoneContent").addEventListener("input", e => {
  if (e.target.id === "knowledgeSearch") { const q = e.target.value.toLowerCase(); $("knowledgeList").innerHTML = knowledgeItems(data.knowledge.filter(x => (x.title + " " + x.category + " " + x.content).toLowerCase().includes(q))); }
  if (e.target.id === "chatHistorySearch") { chatSearchQuery = e.target.value; const m = currentZone === "coach" ? "coach" : "general"; const tl = $("threadList"); if (tl) tl.innerHTML = renderSidebarList(m, ensureThread(m).id); }
  if (e.target.id === "chatInput") autoResize(e.target);
});

$("zoneContent").addEventListener("change", async e => {
  const t = e.target;
  if (t.dataset.action === "wf-toggle") { const w = data.workflows.find(x => x.id === t.dataset.id); if (w && w.steps[Number(t.dataset.index)]) { w.steps[Number(t.dataset.index)].done = t.checked; save(); renderWorkflows(); } return; }
  if (t.id === "autoVoice") { data.autoVoice = t.checked; save(); }
  if (t.id === "voiceEnabled") { data.voiceEnabled = t.checked; save(); }
  if (t.id === "lowDataToggle") { data.lowDataMode = t.checked; document.body.classList.toggle("low-data", data.lowDataMode); save(); }
  if (t.id === "settingsRouteMode") { data.routeMode = t.value; save(); updateApiPill(); }
  if (t.id === "routeModeSelect") { const v = t.value; if (v.startsWith("manual:")) { data.routeMode = "manual"; data.geminiModel = v.slice(7); } else data.routeMode = v; save(); updateApiPill(); renderChat(currentZone === "coach" ? "coach" : "general"); }
  if (t.id === "chatCameraInput" || t.id === "chatImageInput") { const fs = Array.from(t.files || []); if (fs.length) await handleAttachedImages(fs); t.value = ""; }
  if (t.id === "chatFileInput") { const fs = Array.from(t.files || []); if (fs.length) await handleAttachedTextFiles(fs); t.value = ""; }
  if (t.id === "importFile") {
    const f = t.files?.[0];
    if (f) { try { const b = JSON.parse(await f.text()); if (b?.application !== "DevSense" || !b?.workspace) throw new Error("Invalid backup"); if (confirm("Restore backup?")) { data = { ...defaults(), ...b.workspace }; if (b.profile) { profile = { ...profile, ...b.profile }; saveProfile(); } save(); renderZone(currentZone); notify("Restored."); } } catch (err) { notify("Import failed: " + err.message); } t.value = ""; }
  }
});

$("zoneContent").addEventListener("click", async e => {
  const b = e.target.closest("[data-action]");
  if (!b) {
    if (plusMenuOpen && !e.target.closest("#plusMenu")) { plusMenuOpen = false; $("plusMenu")?.classList.add("hidden"); }
    if (menuPopOpen && !e.target.closest("#chatMenuPop")) { menuPopOpen = false; $("chatMenuPop")?.classList.add("hidden"); }
    return;
  }
  const a = b.dataset.action, k = b.dataset.id, m = b.dataset.mode || (currentZone === "coach" ? "coach" : "general");

  if (a === "back-dashboard") showDashboard();
  if (a === "toggle-menu") { menuPopOpen = !menuPopOpen; $("chatMenuPop")?.classList.toggle("hidden", !menuPopOpen); }
  if (a === "dismiss-tip") { data.menuTipDismissed = true; save(); $("menuTip")?.remove(); }
  if (a === "open-search") { data.sidebarOpen = true; save(); $("geminiShell")?.classList.remove("sidebar-collapsed"); $("chatHistorySearch")?.focus(); }
  if (a === "toggle-sidebar") { data.sidebarOpen = !data.sidebarOpen; menuPopOpen = false; save(); renderChat(m); }
  if (a === "close-sidebar") { data.sidebarOpen = false; save(); $("geminiShell")?.classList.add("sidebar-collapsed"); }
  if (a === "new-thread") startNewThread(m);
  if (a === "new-thread-summary") startNewThreadSummary(m, ensureThread(m));
  if (a === "clear-thread" && confirm("Clear current chat?")) { ensureThread(m).messages = []; save(); renderChat(m); }
  if (a === "export-chat") { const t = ensureThread(m); downloadFile(t.messages.map(x => `[${x.role.toUpperCase()}]\n${x.text}\n`).join("\n"), (t.title || "devsense-chat") + ".txt", "text/plain"); }
  if (a === "select-thread") { setActiveId(m, k); data.sidebarOpen = false; save(); renderChat(m); }
  if (a === "pin-thread") { const t = getThreads(m).find(x => x.id === k); if (t) { t.pinned = !t.pinned; save(); renderChat(m); } }
  if (a === "rename-thread") { const t = getThreads(m).find(x => x.id === k); if (t) { const n = prompt("Rename:", t.title); if (n && n.trim()) { t.title = n.trim().slice(0, 60); save(); renderChat(m); } } }
  if (a === "delete-thread") { const l = getThreads(m), i = l.findIndex(x => x.id === k); if (i !== -1 && confirm("Delete chat?")) { l.splice(i, 1); if (getActiveId(m) === k) setActiveId(m, l[0]?.id || null); save(); renderChat(m); } }
  if (a === "toggle-plus") { plusMenuOpen = !plusMenuOpen; $("plusMenu")?.classList.toggle("hidden", !plusMenuOpen); }
  if (a === "pick-camera") $("chatCameraInput")?.click();
  if (a === "pick-image") $("chatImageInput")?.click();
  if (a === "pick-file") $("chatFileInput")?.click();
  if (a === "remove-attach") { pendingAttachments.splice(Number(b.dataset.index), 1); renderChat(m); }
  if (a === "toggle-context") { data.useProjectContext = !data.useProjectContext; save(); renderChat(m); }
  if (a === "open-settings") goZone("settings");
  if (a === "quick-prompt") await sendChat(m, b.dataset.prompt || "");
  if (a === "stop-generation") abortCtrl?.abort();
  if (a === "toggle-mic") toggleVoiceInput();
  if (a === "scroll-chat-bottom") $("chatMessages")?.scrollTo({ top: $("chatMessages").scrollHeight, behavior: "smooth" });
  if (a === "regen-msg" || a === "retry-msg") { const t = ensureThread(m); if (t.messages.at(-1)?.role === "assistant") t.messages.pop(); if (t.messages.at(-1)?.role === "user") await sendChat(m, "", true); }
  if (a === "copy-msg") { const msg = ensureThread(m).messages[Number(b.dataset.index)]; if (msg) { try { await navigator.clipboard.writeText(msg.text); notify("Copied."); } catch (e) {} } }
  if (a === "copy-code") { try { await navigator.clipboard.writeText(decodeURIComponent(b.dataset.code || "")); notify("Code copied."); } catch (e) {} }
  if (a === "preview-html") openPreviewModal(decodeURIComponent(b.dataset.code || ""));
  if (a === "download-html") downloadFile(decodeURIComponent(b.dataset.code || ""), "devsense-creation.html");
  if (a === "speak-msg") { if (!data.voiceEnabled) return notify("Voice disabled."); const msg = ensureThread(m).messages[Number(b.dataset.index)]; if (msg) speakText(msg.text, msg.id); }
  if (a === "save-knowledge") { const t = ensureThread(m), msg = t.messages[Number(b.dataset.index)]; if (msg) { data.knowledge.unshift({ id: id(), title: t.title || "Coach Note", category: "Game Mechanics", content: msg.text, date: nowDate() }); save(); notify("Saved."); } }
  if (a === "stop-voice") { stopSpeech(); plusMenuOpen = false; $("plusMenu")?.classList.add("hidden"); }

  if (a === "app-preview") openPreviewModal($("appCodeEditor")?.value || data.appStudio.code);
  if (a === "app-download") downloadFile($("appCodeEditor")?.value || data.appStudio.code, "devsense-app.html");
  if (a === "app-save-version") {
    const code = $("appCodeEditor")?.value || "";
    data.appStudio.code = code; data.appStudio.versions = [{ date: nowDate(), code }, ...(data.appStudio.versions || [])].slice(0, 5);
    save(); renderAppStudio(); notify("Code snapshot saved!");
  }
  if (a === "app-restore") { const v = data.appStudio.versions?.[Number(b.dataset.index)]; if (v) { data.appStudio.code = v.code; save(); renderAppStudio(); notify("Version restored."); } }
  if (a === "wf-delete") { data.workflows = data.workflows.filter(w => w.id !== k); save(); renderWorkflows(); }
  if (a === "pick-icon") { data.activeIcon = k; save(); applyCosmeticIcon(k); renderIconShop(); notify("App icon updated!"); }
  if (a === "set-theme") { applyTheme(k); if (currentZone === "settings") renderSettings(); if (currentZone === "icon-shop") renderIconShop(); }
  if (a === "toggle-theme") cycleTheme();
  if (a === "switch-project") { data.activeProject = k; save(); renderProjects(); }
  if (a === "delete-note") { const p = data.projects.find(x => x.id === data.activeProject); if (p) { p.notes = p.notes.filter(n => n.id !== k); save(); renderProjects(); } }
  if (a === "delete-project") { if (data.projects.length <= 1) return notify("Keep at least one project."); data.projects = data.projects.filter(p => p.id !== k); if (data.activeProject === k) data.activeProject = data.projects[0].id; save(); renderProjects(); }
  if (a === "delete-knowledge") { data.knowledge = data.knowledge.filter(x => x.id !== k); save(); renderKnowledge(); }
  if (a === "toggle-milestone") { const ms = data.milestones.find(x => x.id === k); if (ms) { ms.done = !ms.done; save(); renderProgress(); } }
  if (a === "delete-milestone") { data.milestones = data.milestones.filter(x => x.id !== k); save(); renderProgress(); }
  if (a === "test-voice") speakText("DevSense version 1.2 is ready.", "test-voice");
  if (a === "enable-notifs") { if ("Notification" in window) { const p = await Notification.requestPermission(); notify("Notifications: " + p); } else notify("Not supported."); }
  if (a === "save-settings-profile") { profile = { name: $("settingsName").value.trim() || "Creator", level: $("settingsLevel").value }; saveProfile(); $("profileLabel").textContent = profile.name; $("welcomeTitle").textContent = "Welcome back, " + profile.name + "!"; notify("Saved."); renderSettings(); }
  if (a === "save-personal-key") { setPersonalKey($("personalKeyInput")?.value.trim() || ""); notify("Session key updated (cleared when tab closes)."); }
  if (a === "verify-models") {
    const out = $("verifyResult"); if (out) out.textContent = "Checking models…";
    try { const r = await fetch(data.backendUrl || "/api/chat"); const j = await r.json(); if (Array.isArray(j.availableModels) && j.availableModels.length) { data.verifiedModels = j.availableModels; save(); if (out) out.textContent = "✓ Verified: " + j.availableModels.join(", "); notify("Models verified!"); } } catch (err) { if (out) out.textContent = "✕ Check failed."; }
  }
  if (a === "export") downloadFile(JSON.stringify({ application: "DevSense", schemaVersion: 7, exportedAt: new Date().toISOString(), profile, workspace: data }, null, 2), "DevSense_Backup.json", "application/json");
  if (a === "import") $("importFile")?.click();
  if (a === "reset" && confirm("Reset all DevSense data?")) { data = defaults(); save(); updateApiPill(); showDashboard(); notify("Reset complete."); }
  if (a === "use-template") { const n = b.dataset.template; const p = { id: id(), name: n + " Project", engine: n === "Snake" ? "HTML / JS" : "Godot / Web", description: n + " starter.", notes: [] }; data.projects.push(p); data.activeProject = p.id; save(); goZone("projects"); }
});

if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

readInitial();
showWelcome();
updateApiPill();
updateUsageCard();
updateNetworkUI();
updateStreak();
})();
