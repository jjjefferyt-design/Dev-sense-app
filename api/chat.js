
"use strict";

/**
 * DevSense 1.1 — Gemini backend
 * Deploy this file as: api/chat.js
 * Required Vercel environment variable: GEMINI_API_KEY
 * Optional environment variable: GEMINI_MODEL
 *
 * Request contract:
 * { application, mode, model, skillLevel, creator,
 *   systemInstruction, message, images:[{mimeType,base64}],
 *   history:[{role:"user"|"assistant",content}] }
 *
 * Response:
 * { reply, modelUsed, resetAt }
 */

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const MAX_TEXT_CHARS = 120000;
const MAX_IMAGES = 4;
const MAX_IMAGE_BASE64_CHARS = 8 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 55000;
const MAX_OUTPUT_TOKENS = 4096;

function getPacificParts(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);

  const values = {};

  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }

  return values;
}

// Finds the next midnight in Pacific time, accounting for PST/PDT.
function getNextResetISO() {
  const now = new Date();
  const p = getPacificParts(now);
  const nextDay = new Date(
    Date.UTC(p.year, p.month - 1, p.day + 1)
  );

  const target = {
    year: nextDay.getUTCFullYear(),
    month: nextDay.getUTCMonth() + 1,
    day: nextDay.getUTCDate(),
    hour: 0,
    minute: 0,
    second: 0
  };

  let guess = Date.UTC(
    target.year,
    target.month - 1,
    target.day,
    0, 0, 0
  );

  for (let i = 0; i < 3; i++) {
    const atGuess = getPacificParts(new Date(guess));

    const representedAsUtc = Date.UTC(
      atGuess.year,
      atGuess.month - 1,
      atGuess.day,
      atGuess.hour,
      atGuess.minute,
      atGuess.second
    );

    const targetAsUtc = Date.UTC(
      target.year,
      target.month - 1,
      target.day,
      target.hour,
      target.minute,
      target.second
    );

    guess += targetAsUtc - representedAsUtc;
  }

  return new Date(guess).toISOString();
}

function send(res, status, payload) {
  return res.status(status).json(payload);
}

function safeString(value, maxLength = MAX_TEXT_CHARS) {
  if (typeof value !== "string") return "";
  return value.slice(0, maxLength);
}

function normalizeHistory(body) {
  const source =
    Array.isArray(body.history) && body.history.length
      ? body.history
      : [{
          role: "user",
          content: safeString(body.message || "Hello")
        }];

  const contents = [];

  for (const item of source) {
    if (!item || typeof item !== "object") continue;

    const role =
      item.role === "assistant" || item.role === "model"
        ? "model"
        : "user";

    const content = safeString(
      item.content || item.text || " "
    );

    const part = { text: content || " " };
    const previous = contents[contents.length - 1];

    // Merge adjacent messages with the same role.
    if (previous && previous.role === role) {
      previous.parts.push(part);
    } else {
      contents.push({
        role,
        parts: [part]
      });
    }
  }

  // Gemini requires the first turn to be from the user.
  while (contents.length && contents[0].role !== "user") {
    contents.shift();
  }

  return contents;
}

function attachImages(contents, images) {
  if (!contents.length || !Array.isArray(images)) return;

  let lastUser = -1;

  for (let i = contents.length - 1; i >= 0; i--) {
    if (contents[i].role === "user") {
      lastUser = i;
      break;
    }
  }

  if (lastUser < 0) return;

  let added = 0;

  for (const image of images) {
    if (added >= MAX_IMAGES) break;
    if (!image || typeof image !== "object") continue;

    const mimeType = safeString(image.mimeType, 100);
    const base64 = safeString(
      image.base64,
      MAX_IMAGE_BASE64_CHARS
    );

    if (
      !/^image\/(png|jpeg|jpg|webp|gif)$/i.test(mimeType) ||
      !base64
    ) {
      continue;
    }

    contents[lastUser].parts.push({
      inline_data: {
        mime_type: mimeType
          .toLowerCase()
          .replace("image/jpg", "image/jpeg"),
        data: base64.replace(
          /^data:image\/[a-z0-9.+-]+;base64,/i,
          ""
        )
      }
    });

    added++;
  }
}

function getGoogleErrorMessage(data, fallback) {
  return safeString(
    data && data.error && data.error.message,
    1200
  ) || fallback;
}

function isDailyQuotaError(data, message) {
  const text = (
    `${message || ""} ${JSON.stringify(data || {})}`
  ).toLowerCase();

  return /per.?day|daily|requestsperday|generate_content_free_tier_requests|quota.?exceeded.*day|day.*quota/.test(text);
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, OPTIONS"
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type"
  );
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const resetAt = getNextResetISO();

  if (req.method === "GET") {
    return send(res, 200, {
      ok: true,
      status: "DevSense Cloud AI is running.",
      resetAt
    });
  }

  if (req.method !== "POST") {
    return send(res, 405, {
      code: "METHOD_NOT_ALLOWED",
      error: "Method not allowed.",
      resetAt
    });
  }

  const apiKey = safeString(
    process.env.GEMINI_API_KEY || "",
    500
  ).trim();

  if (!apiKey) {
    return send(res, 503, {
      code: "MISSING_API_KEY",
      error: "DevSense AI is not configured yet. Please try again later.",
      resetAt
    });
  }

  let body;

  try {
    body =
      typeof req.body === "string"
        ? JSON.parse(req.body)
        : (req.body || {});

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      throw new Error("Invalid request body");
    }
  } catch (_) {
    return send(res, 400, {
      code: "INVALID_REQUEST",
      error: "The chat request was not valid JSON.",
      resetAt
    });
  }

  if (body.mode === "ping") {
    return send(res, 200, {
      ok: true,
      reply: "DevSense Cloud AI Connected!",
      resetAt
    });
  }

  const model = safeString(
    body.model ||
    process.env.GEMINI_MODEL ||
    DEFAULT_MODEL,
    120
  ).trim();

  if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
    return send(res, 400, {
      code: "INVALID_MODEL",
      error: "The selected Gemini model ID is not valid.",
      resetAt
    });
  }

  const contents = normalizeHistory(body);

  if (!contents.length) {
    return send(res, 400, {
      code: "EMPTY_MESSAGE",
      error: "Please enter a message and try again.",
      resetAt
    });
  }

  attachImages(contents, body.images);

  const systemInstruction = safeString(
    body.systemInstruction ||
    "You are DevSense AI. Be helpful, accurate, and clear.",
    30000
  );

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  );

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          system_instruction: {
            parts: [{ text: systemInstruction }]
          },
          generationConfig: {
            maxOutputTokens: MAX_OUTPUT_TOKENS,
            temperature: 0.7
          },
          contents
        }),
        signal: controller.signal
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const googleMessage = getGoogleErrorMessage(
        data,
        "Gemini could not complete this request."
      );

      if (response.status === 429) {
        const daily = isDailyQuotaError(
          data,
          googleMessage
        );

        return send(res, 429, {
          code: daily
            ? "QUOTA_EXCEEDED"
            : "RATE_LIMITED",
          error: daily
            ? "The daily Gemini usage limit has been reached. Please try again after the reset time."
            : "Gemini is receiving too many requests right now. Please wait a little and try again.",
          resetAt
        });
      }

      if (response.status === 404) {
        return send(res, 400, {
          code: "MODEL_NOT_FOUND",
          error: `The selected Gemini model (${model}) was not found or is unavailable to this API key. Choose another available model in Settings & Data.`,
          resetAt
        });
      }

      if (response.status === 400) {
        return send(res, 400, {
          code: "INVALID_REQUEST_TO_GEMINI",
          error: "Gemini rejected this request. Check the selected model and the message or attachment, then try again.",
          resetAt
        });
      }

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        return send(res, 503, {
          code: "GEMINI_ACCESS_ERROR",
          error: "DevSense could not access the selected Gemini model. Check the API key, project permissions, and model availability in Google AI Studio.",
          resetAt
        });
      }

      return send(res, 503, {
        code: "SERVICE_BUSY",
        error: "DevSense AI is temporarily unavailable. Please wait a moment and try again.",
        resetAt
      });
    }

    const reply = (
      data &&
      data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      Array.isArray(data.candidates[0].content.parts)
    )
      ? data.candidates[0].content.parts
          .map(part =>
            typeof part.text === "string"
              ? part.text
              : ""
          )
          .join("")
          .trim()
      : "";

    if (!reply) {
      const finishReason =
        data &&
        data.candidates &&
        data.candidates[0] &&
        data.candidates[0].finishReason;

      return send(res, 502, {
        code: "EMPTY_MODEL_RESPONSE",
        error: finishReason === "SAFETY"
          ? "Gemini could not provide a response to that request. Please rephrase it and try again."
          : "Gemini returned an empty response. Please try again.",
        resetAt
      });
    }

    return send(res, 200, {
      reply,
      modelUsed: model,
      resetAt
    });

  } catch (error) {
    if (error && error.name === "AbortError") {
      return send(res, 504, {
        code: "REQUEST_TIMEOUT",
        error: "DevSense took too long to receive a reply. Your message is saved; please try again.",
        resetAt
      });
    }

    return send(res, 503, {
      code: "NETWORK_ERROR",
      error: "DevSense could not reach Gemini right now. Check your connection and try again.",
      resetAt
    });

  } finally {
    clearTimeout(timeout);
  }
};
