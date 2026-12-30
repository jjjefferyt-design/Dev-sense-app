const DEFAULT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
  "gemini-helium",
  "gemini-flash-latest"
];

const RATE_LIMIT_CACHE = new Map();

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function getApiKey() {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
}

function isCoolingDown(model) {
  const until = RATE_LIMIT_CACHE.get(model);
  if (!until) return false;
  if (Date.now() > until) {
    RATE_LIMIT_CACHE.delete(model);
    return false;
  }
  return true;
}

function markCooldown(model, ms = 60_000) {
  RATE_LIMIT_CACHE.set(model, Date.now() + ms);
}

function resolveCandidateModels(body = {}) {
  const verified = Array.isArray(process.env.GEMINI_MODELS)
    ? DEFAULT_MODELS
    : (process.env.GEMINI_ALLOWED_MODELS
        ? process.env.GEMINI_ALLOWED_MODELS.split(",").map(s => s.trim()).filter(Boolean)
        : DEFAULT_MODELS);

  const routeMode = String(body.routeMode || "auto").toLowerCase();
  const requestedModel = String(body.model || "").trim();
  const msg = String(body.message || "").toLowerCase();
  const hasImages = Array.isArray(body.images) && body.images.length > 0;

  const isComplex =
    hasImages ||
    /\b(code|debug|shader|godot|script|sql|regex|algorithm|proof|integral|derivative|physics|chemistry|calculate|solve|blueprint)\b/.test(msg);

  let order;
  if (routeMode === "manual" && requestedModel) {
    order = [requestedModel, ...verified.filter(m => m !== requestedModel)];
  } else if (routeMode === "fast") {
    order = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-flash-latest", ...verified];
  } else if (routeMode === "deep") {
    order = ["gemini-helium", "gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.5-flash-lite"];
  } else {
    // auto
    order = isComplex
      ? ["gemini-helium", "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-flash-latest"]
      : ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-flash-latest", "gemini-helium"];
  }

  return [...new Set(order.filter(Boolean))];
}

function buildContents(body = {}) {
  const contents = [];
  const history = Array.isArray(body.history) ? body.history.slice(-10) : [];

  for (let i = 0; i < history.length; i++) {
    const item = history[i];
    if (!item || !item.content) continue;
    const role = item.role === "assistant" ? "model" : "user";
    const parts = [{ text: String(item.content).slice(0, 20000) }];

    // Attach images only to the final user turn so we don't resend old base64 blobs
    if (i === history.length - 1 && role === "user" && Array.isArray(body.images)) {
      for (const img of body.images.slice(0, 3)) {
        if (img && img.base64 && img.mimeType) {
          parts.push({
            inlineData: {
              mimeType: String(img.mimeType),
              data: String(img.base64)
            }
          });
        }
      }
    }
    contents.push({ role, parts });
  }

  if (!contents.length) {
    const parts = [{ text: String(body.message || "Hello").slice(0, 20000) }];
    if (Array.isArray(body.images)) {
      for (const img of body.images.slice(0, 3)) {
        if (img && img.base64 && img.mimeType) {
          parts.push({
            inlineData: {
              mimeType: String(img.mimeType),
              data: String(img.base64)
            }
          });
        }
      }
    }
    contents.push({ role: "user", parts });
  }

  return contents;
}

function parseGeminiError(status, rawText) {
  let message = rawText || `Gemini error (${status})`;
  let resetAt = null;
  try {
    const parsed = JSON.parse(rawText);
    message = parsed?.error?.message || message;
    const retryInfo = (parsed?.error?.details || []).find(d => d.retryDelay);
    if (retryInfo?.retryDelay) {
      const secs = parseInt(String(retryInfo.retryDelay).replace(/\D/g, ""), 10);
      if (!Number.isNaN(secs)) resetAt = new Date(Date.now() + secs * 1000).toISOString();
    }
  } catch (_) {}
  return { message, resetAt };
}

async function callGemini({ apiKey, model, contents, systemInstruction, stream }) {
  const endpoint = stream ? "streamGenerateContent?alt=sse" : "generateContent";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${endpoint}`;

  const payload = {
    contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048
    }
  };

  if (systemInstruction) {
    payload.systemInstruction = {
      parts: [{ text: String(systemInstruction).slice(0, 12000) }]
    };
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify(payload)
  });

  return res;
}

function writeSse(res, obj) {
  res.write(`data: ${JSON.stringify(obj)}\n\n`);
}

export default async function handler(req, res) {
  setCors(res);

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method === "GET") {
    const availableModels = (process.env.GEMINI_ALLOWED_MODELS
      ? process.env.GEMINI_ALLOWED_MODELS.split(",").map(s => s.trim()).filter(Boolean)
      : DEFAULT_MODELS);
    return res.status(200).json({
      ok: true,
      configured: Boolean(getApiKey()),
      availableModels
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY is not configured in Vercel environment variables."
    });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch (_) { body = {}; }
  }
  body = body && typeof body === "object" ? body : {};

  const contents = buildContents(body);
  const systemInstruction = body.systemInstruction || "";
  const wantStream = body.stream !== false;
  const candidates = resolveCandidateModels(body);

  let chosenModel = null;
  let switchedFrom = null;
  let routeNote = "";
  let upstreamRes = null;
  let lastError = { status: 503, message: "No model responded", resetAt: null };

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    if (i > 0 && isCoolingDown(model)) continue;

    const r = await callGemini({ apiKey, model, contents, systemInstruction, stream: wantStream });
    if (r.ok) {
      chosenModel = model;
      upstreamRes = r;
      if (i > 0) {
        switchedFrom = candidates[0];
        routeNote = `Switched from ${candidates[0]} to ${model} for reliability.`;
      }
      break;
    }

    const rawErr = await r.text().catch(() => "");
    const parsedErr = parseGeminiError(r.status, rawErr);
    lastError = { status: r.status, ...parsedErr };

    if (r.status === 429) {
      markCooldown(model, 60_000);
      continue;
    }
    if (r.status === 404 || r.status === 400 || r.status === 503) {
      continue;
    }
    break;
  }

  if (!upstreamRes || !chosenModel) {
    const isQuota = lastError.status === 429;
    return res.status(isQuota ? 429 : (lastError.status || 502)).json({
      error: lastError.message || "AI service unavailable",
      code: isQuota ? "QUOTA_EXCEEDED" : "UPSTREAM_ERROR",
      resetAt: lastError.resetAt
    });
  }

  if (!wantStream) {
    const json = await upstreamRes.json().catch(() => ({}));
    const reply = (json?.candidates?.[0]?.content?.parts || [])
      .map(p => p.text || "")
      .join("");
    return res.status(200).json({
      reply,
      modelUsed: chosenModel,
      switchedFrom,
      routeNote
    });
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    "Connection": "keep-alive"
  });

  writeSse(res, {
    type: "meta",
    modelUsed: chosenModel,
    switchedFrom,
    routeNote
  });

  const reader = upstreamRes.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload);
          const chunkText = (parsed?.candidates?.[0]?.content?.parts || [])
            .map(p => p.text || "")
            .join("");
          if (chunkText) {
            writeSse(res, { type: "chunk", text: chunkText });
          }
        } catch (_) {}
      }
    }
  } catch (err) {
    writeSse(res, { type: "error", error: err?.message || "Stream interrupted" });
  } finally {
    res.end();
  }
}
