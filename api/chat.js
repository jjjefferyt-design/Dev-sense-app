module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method === "GET") return res.status(200).json({ ok: true, status: "DevSense secure AI backend is running." });
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY is not set in Vercel Environment Variables." });

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    if (body.mode === "ping") return res.status(200).json({ ok: true, reply: "DevSense Secure Backend Connected!" });

    const model = String(body.model || process.env.GEMINI_MODEL || "gemini-helium").trim();
    const raw = Array.isArray(body.history) && body.history.length ? body.history : [{ role: "user", content: body.message || "Hello" }];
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

    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: body.systemInstruction || "You are DevSense AI." }] },
        contents
      })
    });

    const data = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(r.status).json({ error: data?.error?.message || `Gemini HTTP ${r.status}` });

    const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim() || "No reply returned.";
    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
