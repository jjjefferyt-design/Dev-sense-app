const CANDIDATE_POOL = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
  "gemini-helium",
  "gemini-flash-latest"
];

let cachedModels = null;
let cachedAt = 0;

function getNextResetISO() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  }).formatToParts(now);
  const get = t => Number(parts.find(p => p.type === t)?.value || 0);
  const ptAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  const offsetMs = ptAsUtc - now.getTime();
  const ptTomorrow = Date.UTC(get("year"), get("month") - 1, get("day") + 1, 0, 0, 0);
  return new Date(ptTomorrow - offsetMs).toISOString();
}

async function getVerifiedModels(apiKey, useCache) {
  if (useCache && cachedModels && Date.now() - cachedAt < 600000) return cachedModels;
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=100", {
      headers: { "x-goog-api-key": apiKey }
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return CANDIDATE_POOL;
    const list = (j.models || [])
      .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
      .map(m => String(m.name || "").replace(/^models\//, ""))
      .filter(Boolean);
    if (list.length) {
      if (useCache) { cachedModels = list; cachedAt = Date.now(); }
      return list;
    }
  } catch (e) {}
  return CANDIDATE_POOL;
}

function isComplexPrompt(text, mode, hasImages, hasUrl) {
  if (hasImages || hasUrl || mode === "coach") return true;
  if (String(text || "").length > 260) return true;
  return /\b(code|html|css|javascript|gdscript|godot|python|solve|equation|fraction|sqrt|algebra|calculus|debug|error|algorithm|architecture|physics|three\.js|blueprint)\b/i.test(text || "");
}

function buildRoutePlan(routeMode, manualModel, verified, complex) {
  const verifiedSet = new Set(verified);
  const knownFree = CANDIDATE_POOL.filter(m => verifiedSet.has(m));
  const pool = knownFree.length ? knownFree : CANDIDATE_POOL;
  const flashFirst = pool.filter(m => /flash-lite|3\.8-flash|flash-latest/i.test(m));
  const fastPrimary = flashFirst[0] || pool[0];

  if (routeMode === "manual" && manualModel && verifiedSet.has(manualModel)) {
    return {
      primary: manualModel,
      fallback: manualModel === fastPrimary ? null : fastPrimary,
      reason: "Manual selection"
    };
  }
  if (routeMode === "fast") {
    return {
      primary: fastPrimary,
      fallback: pool.find(m => m !== fastPrimary) || null,
      reason: "Fast Flash mode"
    };
  }
  if (routeMode === "deep") {
    const deepModel = verifiedSet.has("gemini-helium")
      ? "gemini-helium"
      : (pool.find(m => /hydrogen|3\.8-flash/i.test(m)) || fastPrimary);
    return {
      primary: deepModel,
      fallback: deepModel === fastPrimary ? null : fastPrimary,
      reason: "Helium reasoning mode"
    };
  }
  if (complex && verifiedSet.has("gemini-helium")) {
    return {
      primary: "gemini-helium",
      fallback: fastPrimary,
      reason: "Auto-routed complex request to Helium"
    };
  }
  return {
    primary: fastPrimary,
    fallback: pool.find(m => m !== fastPrimary) || null,
    reason: "Auto-routed to Flash for speed"
  };
}

function buildContents(rawHistory, message, images) {
  const raw = (Array.isArray(rawHistory) && rawHistory.length
    ? rawHistory
    : [{ role: "user", content: message || "Hello" }]).slice(-10);
  const contents = [];
  for (let i = 0; i < raw.length; i++) {
    const m = raw[i] || {};
    const role = m.role === "assistant" ? "model" : "user";
    const parts = [{ text: String(m.content || " ") }];
    if (i === raw.length - 1 && role === "user" && Array.isArray(images)) {
      for (const img of images.slice(0, 3)) {
        if (img && img.base64 && img.mimeType && String(img.base64).length < 4500000) {
          parts.push({ inline_data: { mime_type: String(img.mimeType), data: String(img.base64) } });
        }
      }
    }
    if (contents.length && contents[contents.length - 1].role === role) {
      contents[contents.length - 1].parts.push(...parts);
    } else {
      contents.push({ role, parts });
    }
  }
  while (contents.length && contents[0].role !== "user") contents.shift();
  return contents;
}

function buildPayload(model, systemInstruction, contents, complex, hasUrl, lowData) {
  const genConfig = { maxOutputTokens: lowData ? 800 : (complex ? 2048 : 1100) };
  if (/helium|3\.8-flash|4-hydrogen/i.test(model)) {
    genConfig.thinkingConfig = { thinkingLevel: complex ? "low" : "minimal" };
  }
  const payload = {
    system_instruction: { parts: [{ text: String(systemInstruction || "You are DevSense AI.") }] },
    generationConfig: genConfig,
    contents
  };
  if (hasUrl) payload.tools = [{ url_context: {} }];
  return payload;
}

async function callUpstream(apiKey, model, payload, stream, signal) {
  const method = stream ? "streamGenerateContent?alt=sse" : "generateContent";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${method}`;
  let r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(payload),
    signal
  });
  if (r.status === 400 && (payload.tools || payload.generationConfig?.thinkingConfig)) {
    const cleanPayload = {
      ...payload,
      generationConfig: { maxOutputTokens: payload.generationConfig.maxOutputTokens }
    };
    delete cleanPayload.tools;
    r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(cleanPayload),
      signal
    });
  }
  return r;
}

function extractUrlSources(candidate) {
  const meta = candidate?.urlContextMetadata?.urlMetadata || candidate?.url_context_metadata?.url_metadata || [];
  if (!Array.isArray(meta)) return [];
  return meta.map(u => ({
    url: u.retrievedUrl || u.retrieved_url || "",
    status: u.urlRetrievalStatus || u.url_retrieval_status || ""
  })).filter(u => u.url);
}

function nextSseSplit(buf) {
  const crlf = buf.indexOf("\r\n\r\n");
  const lf = buf.indexOf("\n\n");
  if (crlf === -1 && lf === -1) return null;
  if (crlf !== -1 && (lf === -1 || crlf < lf)) return { index: crlf, step: 4 };
  return { index: lf, step: 2 };
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-personal-key");

  if (req.method === "OPTIONS") return res.status(204).end();

  const resetAt = getNextResetISO();
  const personalKey = String(req.headers["x-personal-key"] || "").trim();
  const apiKey = personalKey || String(process.env.GEMINI_API_KEY || "").trim();

  if (req.method === "GET") {
    const verified = apiKey ? await getVerifiedModels(apiKey, !personalKey) : [];
    const usable = CANDIDATE_POOL.filter(m => verified.includes(m));
    return res.status(200).json({
      ok: true,
      status: "DevSense v1.2 AI router ready.",
      availableModels: usable.length ? usable : verified.slice(0, 8),
      resetAt
    });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (!apiKey) {
    return res.status(503).json({
      error: "DevSense AI is temporarily unavailable. Please try again shortly.",
      resetAt
    });
  }

  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
  } catch (e) {
    return res.status(400).json({ error: "Invalid JSON request body.", resetAt });
  }

  const upstreamCtrl = new AbortController();
  const timeout = setTimeout(() => upstreamCtrl.abort(), 35000);
  res.on("close", () => { if (!res.writableEnded) upstreamCtrl.abort(); });

  try {
    const verified = await getVerifiedModels(apiKey, !personalKey);
    const usable = CANDIDATE_POOL.filter(m => verified.includes(m));

    if (body.mode === "ping") {
      return res.status(200).json({
        ok: true,
        reply: "DevSense v1.2 Cloud AI Connected!",
        availableModels: usable.length ? usable : verified.slice(0, 8),
        resetAt
      });
    }

    const wantStream = body.stream !== false;
    const message = String(body.message || "");
    const hasImages = Array.isArray(body.images) && body.images.length > 0;
    const hasUrl = /https?:\/\/[^\s<>"]+/i.test(message);
    const complex = isComplexPrompt(message, body.mode, hasImages, hasUrl);
    const contents = buildContents(body.history, message, body.images);
    const plan = buildRoutePlan(body.routeMode || "auto", body.model, verified, complex);

    let activeModel = plan.primary;
    let switchedFrom = null;
    let routeNote = plan.reason;

    let payload = buildPayload(activeModel, body.systemInstruction, contents, complex, hasUrl, !!body.lowData);
    let upstream = await callUpstream(apiKey, activeModel, payload, wantStream, upstreamCtrl.signal);

    if (!upstream.ok && (upstream.status === 429 || upstream.status === 503 || upstream.status === 404) && plan.fallback) {
      switchedFrom = activeModel;
      activeModel = plan.fallback;
      routeNote = upstream.status === 429
        ? `Switched from ${switchedFrom} to ${activeModel} due to free-tier demand.`
        : `Switched from ${switchedFrom} to ${activeModel} for availability.`;
      payload = buildPayload(activeModel, body.systemInstruction, contents, complex, hasUrl, !!body.lowData);
      upstream = await callUpstream(apiKey, activeModel, payload, wantStream, upstreamCtrl.signal);
    }

    if (!upstream.ok) {
      if (upstream.status === 429) {
        return res.status(429).json({ code: "QUOTA_EXCEEDED", resetAt, error: "Shared free AI limit reached for now." });
      }
      return res.status(503).json({
        code: "SERVICE_BUSY",
        resetAt,
        error: "DevSense AI is busy right now. Please try again in a moment."
      });
    }

    if (!wantStream) {
      const data = await upstream.json().catch(() => ({}));
      const candidate = data?.candidates?.[0];
      const reply = candidate?.content?.parts?.filter(p => !p.thought).map(p => p.text || "").join("").trim() || "";
      if (!reply) {
        return res.status(503).json({ code: "SERVICE_BUSY", resetAt, error: "No response received. Please try again." });
      }
      return res.status(200).json({
        reply,
        modelUsed: activeModel,
        switchedFrom,
        routeNote,
        urlSources: extractUrlSources(candidate),
        resetAt
      });
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    if (typeof res.flushHeaders === "function") res.flushHeaders();

    res.write(`data: ${JSON.stringify({ type: "meta", modelUsed: activeModel, switchedFrom, routeNote, resetAt })}\n\n`);

    const decoder = new TextDecoder();
    let sseBuffer = "";
    let lastUrlSources = [];

    for await (const rawChunk of upstream.body) {
      sseBuffer += decoder.decode(rawChunk, { stream: true });
      let split;
      while ((split = nextSseSplit(sseBuffer)) !== null) {
        const block = sseBuffer.slice(0, split.index);
        sseBuffer = sseBuffer.slice(split.index + split.step);

        const dataLines = block.split(/\r?\n/).filter(l => l.startsWith("data:")).map(l => l.slice(5).trim());
        if (!dataLines.length) continue;
        const jsonStr = dataLines.join("\n");
        if (!jsonStr || jsonStr === "[DONE]") continue;

        try {
          const parsed = JSON.parse(jsonStr);
          const candidate = parsed?.candidates?.[0];
          const srcs = extractUrlSources(candidate);
          if (srcs.length) lastUrlSources = srcs;
          const parts = candidate?.content?.parts || [];
          const text = parts.filter(p => !p.thought).map(p => p.text || "").join("");
          if (text) res.write(`data: ${JSON.stringify({ type: "chunk", text })}\n\n`);
        } catch (e) {}
      }
    }

    res.write(`data: ${JSON.stringify({ type: "done", urlSources: lastUrlSources })}\n\n`);
    return res.end();
  } catch (err) {
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ type: "error", error: "Connection interrupted." })}\n\n`);
      return res.end();
    }
    return res.status(503).json({
      code: "SERVICE_BUSY",
      resetAt,
      error: "Could not complete your request right now. Please try again."
    });
  } finally {
    clearTimeout(timeout);
  }
};
