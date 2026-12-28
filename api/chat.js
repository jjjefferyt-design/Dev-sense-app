const FREE_FALLBACKS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
  "gemini-helium",
  "gemini-flash-latest"
];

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
  const ptTomorrowUtc = Date.UTC(get("year"), get("month") - 1, get("day") + 1, 0, 0, 0);
  return new Date(ptTomorrowUtc - offsetMs).toISOString();
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(204).end();
  const resetAt = getNextResetISO();
  if (req.method === "GET") return res.status(200).json({ ok: true, status: "DevSense Cloud AI is running.", resetAt });
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return res.status(503).json({ error: "DevSense AI is temporarily unavailable. Please try again shortly.", resetAt });

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    if (body.mode === "ping") return res.status(200).json({ ok: true, reply: "DevSense Cloud AI Connected!", resetAt });

    const requested = String(body.model || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
    const candidates = [requested, ...FREE_FALLBACKS.filter(m => m !== requested)];

    const raw = (Array.isArray(body.history) && body.history.length ? body.history : [{ role: "user", content: body.message || "Hello" }]).slice(-10);
    const contents = [];
    for (let i = 0; i < raw.length; i++) {
      const m = raw[i];
      const role = m.role === "assistant" ? "model" : "user";
      const parts = [{ text: String(m.content || " ") }];
      if (i === raw.length - 1 && role === "user" && Array.isArray(body.images)) {
        for (const img of body.images) {
          if (img && img.base64 && img.mimeType) parts.push({ inline_data: { mime_type: img.mimeType, data: img.base64 } });
        }
      }
      if (contents.length && contents[contents.length - 1].role === role) contents[contents.length - 1].parts.push(...parts);
      else contents.push({ role, parts });
    }
    while (contents.length && contents[0].role !== "user") contents.shift();

    let lastStatus = 503;
    for (const model of candidates) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 22000);
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: body.systemInstruction || "You are DevSense AI." }] },
            generationConfig: { maxOutputTokens: 1200 },
            contents
          }),
          signal: ctrl.signal
        });
        clearTimeout(timer);
        const data = await r.json().catch(() => ({}));
        if (r.ok) {
          const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
          if (reply) return res.status(200).json({ reply, modelUsed: model, resetAt });
        }
        lastStatus = r.status;
        if (r.status !== 429 && r.status !== 404 && r.status !== 503 && r.status !== 500) break;
      } catch (e) {
        clearTimeout(timer);
      }
    }

    if (lastStatus === 429) {
      return res.status(429).json({
        code: "QUOTA_EXCEEDED",
        resetAt,
        error: "Daily AI usage limit reached for now."
      });
    }
    return res.status(503).json({
      code: "SERVICE_BUSY",
      resetAt,
      error: "DevSense AI is busy right now. Please wait a moment and try again."
    });
  } catch (err) {
    return res.status(500).json({ error: "Could not process your request right now. Please try again.", resetAt });
  }
};
