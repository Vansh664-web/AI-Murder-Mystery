"use strict";

const { parseJsonLoose } = require("./utils");

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL = "gemini-flash-latest";
const FALLBACK_MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3-flash-preview"];

class GeminiNotConfiguredError extends Error {
  constructor() {
    super("GEMINI_API_KEY is not configured");
    this.code = "GEMINI_NOT_CONFIGURED";
  }
}

class GeminiRequestError extends Error {
  constructor(message, status) {
    super(message);
    this.code = "GEMINI_REQUEST_ERROR";
    this.status = status;
  }
}

function getApiKey() {
  return String(process.env.GEMINI_API_KEY || "").trim();
}

function isConfigured() {
  return getApiKey().length > 0;
}

function getModels() {
  const configured = String(process.env.GEMINI_MODEL || "").trim();
  const list = configured ? [configured, ...FALLBACK_MODELS] : [...FALLBACK_MODELS];
  return [...new Set(list.filter(Boolean))];
}

function getModelLabel() {
  return String(process.env.GEMINI_MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
}

function safeErrorMessage(error) {
  const message = String(error?.message || error || "Unknown Gemini error");
  return message.replace(/key=[^\s&]+/gi, "key=[redacted]").slice(0, 300);
}

async function requestModel({ model, system, messages, temperature, maxOutputTokens, jsonMode, timeoutMs, thinkingBudget }) {
  const apiKey = getApiKey();
  if (!apiKey) throw new GeminiNotConfiguredError();

  const generationConfig = {
    temperature,
    maxOutputTokens,
  };
  if (Number.isFinite(thinkingBudget)) {
    generationConfig.thinkingConfig = { thinkingBudget };
  }
  const body = {
    contents: messages.map((message) => ({
      role: message.role === "assistant" || message.role === "model" ? "model" : "user",
      parts: [{ text: String(message.text || "") }],
    })),
    generationConfig,
  };
  if (system) {
    body.systemInstruction = { parts: [{ text: String(system) }] };
  }
  if (jsonMode) {
    body.generationConfig.responseMimeType = "application/json";
  }

  const effectiveTimeout = Number(timeoutMs) > 0 ? Number(timeoutMs) : 45000;
  const response = await fetch(`${API_BASE}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(effectiveTimeout),
  });

  if (!response.ok) {
    let detail = "";
    try {
      const payload = await response.json();
      detail = payload?.error?.message || "";
    } catch (_) {
      detail = "";
    }
    const error = new GeminiRequestError(
      `Gemini ${response.status}${detail ? `: ${detail}` : ""}`,
      response.status
    );
    throw error;
  }

  const payload = await response.json();
  const parts = payload?.candidates?.[0]?.content?.parts || [];
  // Gemini 2.5 can return its hidden reasoning as separate "thought" parts.
  // Those must never reach a suspect's reply or the JSON parser.
  const text = parts
    .filter((part) => part && part.thought !== true)
    .map((part) => part.text || "")
    .join("")
    .trim();
  if (!text) {
    throw new GeminiRequestError("Gemini returned an empty response", 502);
  }
  return { text, model, raw: payload };
}

async function generateText(options) {
  if (!isConfigured()) throw new GeminiNotConfiguredError();
  const configuredModels = Array.isArray(options.models) ? options.models.filter(Boolean) : [];
  const models = configuredModels.length ? [...new Set(configuredModels)] : getModels();
  const messages = options.messages || [{ role: "user", text: options.prompt || "" }];
  const deadline = Number(options.deadline) > 0 ? Number(options.deadline) : 0;
  let lastError = null;

  const maxAttempts = options.maxAttempts ?? 1;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    for (const model of models) {
      const remaining = deadline ? deadline - Date.now() : Infinity;
      if (remaining <= 4000) break;
      const timeoutMs = deadline
        ? Math.min(Number(options.timeoutMs) || 45000, remaining)
        : options.timeoutMs;
      try {
        return await requestModel({
          model,
          system: options.system,
          messages,
          temperature: options.temperature ?? 0.85,
          maxOutputTokens: options.maxOutputTokens ?? 1200,
          jsonMode: options.jsonMode === true,
          timeoutMs,
          thinkingBudget: options.thinkingBudget,
        });
      } catch (error) {
        lastError = error;
        if (error instanceof GeminiNotConfiguredError) throw error;
        if (error?.status === 401 || error?.status === 403) {
          throw new GeminiRequestError("Gemini rejected the API key. Check GEMINI_API_KEY.", error.status);
        }
        // A JSON-mode 400 is sometimes model-specific. Try once without it.
        if (error?.status === 400 && options.jsonMode === true) {
          try {
            return await requestModel({
              model,
              system: options.system,
              messages,
              temperature: options.temperature ?? 0.85,
              maxOutputTokens: options.maxOutputTokens ?? 1200,
              jsonMode: false,
              timeoutMs,
              thinkingBudget: options.thinkingBudget,
            });
          } catch (retryError) {
            lastError = retryError;
          }
        }
        if (![400, 404, 429, 500, 502, 503, 504].includes(error?.status)) {
          throw error;
        }
      }
    }
    if (attempt < maxAttempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
  }

  throw new GeminiRequestError(
    `Gemini is unavailable after retries: ${safeErrorMessage(lastError)}`,
    lastError?.status || 503
  );
}

async function generateJson(options) {
  const result = await generateText({
    ...options,
    jsonMode: true,
    maxOutputTokens: options.maxOutputTokens ?? 8192,
  });
  return {
    data: parseJsonLoose(result.text),
    model: result.model,
    rawText: result.text,
  };
}

function health() {
  return {
    configured: isConfigured(),
    mode: isConfigured() ? "gemini" : "local",
    model: isConfigured() ? getModelLabel() : null,
  };
}

module.exports = {
  GeminiNotConfiguredError,
  GeminiRequestError,
  isConfigured,
  getModelLabel,
  getModels,
  generateText,
  generateJson,
  health,
  safeErrorMessage,
};
