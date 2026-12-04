"use strict";

const path = require("node:path");

try {
  process.loadEnvFile(path.join(__dirname, "..", ".env"));
} catch (error) {
  if (error.code !== "ENOENT") {
    console.warn("[env] Could not load .env:", error.message);
  }
}

const express = require("express");
const { allPublicDifficulties, getDifficulty, publicDifficulty } = require("./config");
const { CaseStore } = require("./store");
const { generateCase, aiStatus } = require("./caseGenerator");
const { toPublicCase } = require("./publicCase");
const { validateCase, assertPublicCaseSafe } = require("./validateCase");
const {
  GameError,
  interrogate,
  transcriptFor,
  requestHint,
  accuse,
} = require("./gameplay");
const gemini = require("./gemini");
const { seal, open, CaseTokenError } = require("./caseToken");
const { normalizeLanguage } = require("./i18n");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const DATA_DIR = process.env.CASE_DATA_DIR
  ? path.resolve(process.env.CASE_DATA_DIR)
  : process.env.VERCEL
    ? path.join("/tmp", "ai-murder-mystery-cases")
    : path.join(__dirname, "data", "cases");
const store = new CaseStore(DATA_DIR);

app.disable("x-powered-by");
// Vercel terminates TLS in front of the function. Without this every request
// appears to come from the same proxy IP, which made the rate limiter throttle
// all players together.
app.set("trust proxy", true);
app.use(express.json({ limit: "512kb" }));

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  if (req.path.startsWith("/api/")) res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob:; font-src 'self' https://fonts.gstatic.com data:; media-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
  );
  next();
});

// A real per-client guard. The state is per instance, so keep the ceiling high
// enough for a full Master case (which loads a handful of resources at once).
const rateBuckets = new Map();
const RATE_LIMIT = Math.max(120, Number(process.env.API_RATE_LIMIT) || 600);
function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0].trim();
  return req.ip || req.socket.remoteAddress || "unknown";
}
function rateLimit(req, res, next) {
  if (!req.path.startsWith("/api/")) return next();
  const now = Date.now();
  const key = clientIp(req);
  let bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    bucket = { count: 0, resetAt: now + 60_000 };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > RATE_LIMIT) {
    res.setHeader("Retry-After", "20");
    return res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Wait a moment and try again.",
        retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      },
    });
  }
  return next();
}
app.use(rateLimit);

function apiError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function requestLanguage(req) {
  return normalizeLanguage(
    req.body?.language || req.query?.lang || req.get("x-language") || "en"
  );
}

function requestToken(req) {
  const value = req.body?.token || req.get("x-case-token");
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function unsealForRequest(req, id) {
  const token = requestToken(req);
  if (!token) return null;
  const caseData = open(token);
  if (caseData.id !== String(id || "")) {
    throw new GameError("The case token does not belong to this case", 400, "CASE_TOKEN_MISMATCH");
  }
  return caseData;
}

async function rememberCase(caseData) {
  try {
    await store.save(caseData);
  } catch (error) {
    // Vercel /tmp storage is best-effort. The encrypted token is the durable copy.
    console.warn("[store] Could not cache case on this instance:", error?.message || error);
  }
}

function publicPayload(caseData, options) {
  return {
    case: toPublicCase(caseData, options),
    token: seal(caseData),
  };
}

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "ai-murder-mystery",
    version: "2.0.0",
    ai: gemini.health(),
    engine: aiStatus(),
    languages: ["en", "hi", "hinglish"],
  });
});

app.get("/api/difficulties", (req, res) => {
  const language = requestLanguage(req);
  res.json({ language, difficulties: allPublicDifficulties(language) });
});

app.get("/api/cases", async (req, res, next) => {
  try {
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 12));
    const language = requestLanguage(req);
    const cases = await store.list(limit);
    res.json({
      cases: cases.map((entry) => {
        const difficulty = getDifficulty(entry.difficulty);
        return {
          ...entry,
          difficulty: difficulty ? publicDifficulty(difficulty, language) : { id: entry.difficulty },
        };
      }),
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/cases", async (req, res, next) => {
  try {
    const difficulty = getDifficulty(req.body?.difficulty);
    if (!difficulty) {
      return apiError(
        res,
        400,
        "BAD_DIFFICULTY",
        "Choose one of: rookie, junior, senior, master"
      );
    }
    const seed = typeof req.body?.seed === "string" ? req.body.seed.slice(0, 120) : undefined;
    const language = requestLanguage(req);
    const caseData = await generateCase(difficulty, { seed, language });
    const validation = validateCase(caseData, difficulty.id);
    if (!validation.ok) {
      console.error("[case] Generated case failed validation:", validation.errors);
      return apiError(res, 500, "CASE_VALIDATION_FAILED", "The case engine produced an invalid case. Please retry.");
    }

    const payload = publicPayload(caseData);
    const safety = assertPublicCaseSafe(payload.case, caseData);
    if (!safety.ok) {
      console.error("[case] Public payload safety check failed:", safety.leaks);
      return apiError(res, 500, "CASE_SAFETY_FAILED", "The case engine produced an unsafe payload. Please retry.");
    }

    await rememberCase(caseData);
    res.status(201).json(payload);
  } catch (error) {
    next(error);
  }
});

app.get("/api/cases/:id", async (req, res, next) => {
  try {
    const caseData = await store.get(req.params.id);
    if (!caseData) return apiError(res, 404, "CASE_NOT_FOUND", "Case not found");
    const solved = caseData.progress?.status === "solved";
    const payload = publicPayload(caseData, { includeSolution: solved });
    const safety = assertPublicCaseSafe(payload.case, caseData, { allowSolution: solved });
    if (!safety.ok) {
      console.error("[case] Public payload safety check failed:", safety.leaks);
      return apiError(res, 500, "CASE_SAFETY_FAILED", "This case could not be displayed safely.");
    }
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

/**
 * Reopen a case from the encrypted client token. This is the route that keeps
 * games alive when a serverless instance is recycled or a different instance
 * receives the next request.
 */
app.post("/api/cases/:id/open", async (req, res, next) => {
  try {
    const caseData = unsealForRequest(req, req.params.id);
    if (!caseData) {
      const stored = await store.get(req.params.id);
      if (!stored) return apiError(res, 404, "CASE_NOT_FOUND", "Case not found");
      return res.json(publicPayload(stored, { includeSolution: stored.progress?.status === "solved" }));
    }
    const solved = caseData.progress?.status === "solved";
    const payload = publicPayload(caseData, { includeSolution: solved });
    const safety = assertPublicCaseSafe(payload.case, caseData, { allowSolution: solved });
    if (!safety.ok) {
      return apiError(res, 500, "CASE_SAFETY_FAILED", "This case could not be displayed safely.");
    }
    await rememberCase(caseData);
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

app.get("/api/cases/:id/transcript/:suspectId", async (req, res, next) => {
  try {
    const caseData = (await store.get(req.params.id)) || unsealForRequest(req, req.params.id);
    if (!caseData) return apiError(res, 404, "CASE_NOT_FOUND", "Case not found");
    const transcript = transcriptFor(caseData, req.params.suspectId);
    res.json({ ...transcript, token: seal(caseData) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/cases/:id/transcript/:suspectId", async (req, res, next) => {
  try {
    const caseData = unsealForRequest(req, req.params.id);
    if (!caseData) return apiError(res, 400, "CASE_TOKEN_REQUIRED", "A case token is required");
    const transcript = transcriptFor(caseData, req.params.suspectId);
    res.json({ ...transcript, token: seal(caseData) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/cases/:id/interrogate", async (req, res, next) => {
  try {
    const sealed = unsealForRequest(req, req.params.id);
    if (sealed) {
      const result = await interrogate(sealed, {
        suspectId: req.body?.suspectId,
        question: req.body?.question,
      });
      await rememberCase(sealed);
      return res.json({ ...result, token: seal(sealed) });
    }
    const result = await store.update(req.params.id, async (caseData) => {
      return interrogate(caseData, {
        suspectId: req.body?.suspectId,
        question: req.body?.question,
      });
    });
    if (!result) return apiError(res, 404, "CASE_NOT_FOUND", "Case not found");
    const updated = await store.get(req.params.id);
    res.json(updated ? { ...result, token: seal(updated) } : result);
  } catch (error) {
    next(error);
  }
});

app.post("/api/cases/:id/hint", async (req, res, next) => {
  try {
    const sealed = unsealForRequest(req, req.params.id);
    if (sealed) {
      const result = requestHint(sealed);
      await rememberCase(sealed);
      return res.json({ ...result, token: seal(sealed) });
    }
    const result = await store.update(req.params.id, async (caseData) => {
      return requestHint(caseData);
    });
    if (!result) return apiError(res, 404, "CASE_NOT_FOUND", "Case not found");
    const updated = await store.get(req.params.id);
    res.json(updated ? { ...result, token: seal(updated) } : result);
  } catch (error) {
    next(error);
  }
});

app.post("/api/cases/:id/accuse", async (req, res, next) => {
  try {
    const sealed = unsealForRequest(req, req.params.id);
    if (sealed) {
      const accusation = await accuse(sealed, req.body || {});
      await rememberCase(sealed);
      return res.json({
        result: accusation,
        case: toPublicCase(sealed, { includeSolution: true }),
        token: seal(sealed),
      });
    }
    const result = await store.update(req.params.id, async (caseData) => {
      const accusation = await accuse(caseData, req.body || {});
      return {
        result: accusation,
        case: toPublicCase(caseData, { includeSolution: true }),
      };
    });
    if (!result) return apiError(res, 404, "CASE_NOT_FOUND", "Case not found");
    const updated = await store.get(req.params.id);
    res.json(updated ? { ...result, token: seal(updated) } : result);
  } catch (error) {
    next(error);
  }
});

app.use("/api", (req, res) => {
  apiError(res, 404, "NOT_FOUND", "API route not found");
});

const publicDir = path.join(__dirname, "..", "public");
app.use(
  express.static(publicDir, {
    extensions: ["html"],
    etag: true,
    // Assets are not content-hashed. Revalidate them on each load so a
    // deploy cannot leave players on yesterday's CSS or JavaScript for an hour.
    maxAge: 0,
  })
);

app.use((req, res) => {
  if (req.method === "GET" && !req.path.startsWith("/api/")) {
    return res.sendFile(path.join(publicDir, "index.html"));
  }
  return apiError(res, 404, "NOT_FOUND", "Not found");
});

// Express error handler. Never expose stack traces or environment values.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof GameError) {
    return apiError(res, error.status, error.code, error.message);
  }
  if (error instanceof CaseTokenError) {
    return apiError(res, error.status || 400, error.code || "CASE_TOKEN_INVALID", "This case file could not be verified. Start a new case.");
  }
  if (error?.type === "entity.parse.failed") {
    return apiError(res, 400, "BAD_JSON", "Request body must be valid JSON");
  }
  if (error?.message === "Invalid case id") {
    return apiError(res, 400, "INVALID_CASE_ID", "Case id is invalid.");
  }
  console.error("[server]", error?.stack || error?.message || error);
  return apiError(res, 500, "INTERNAL_ERROR", "Something went wrong on the server.");
});

async function start() {
  await store.init();
  const server = app.listen(PORT, HOST, () => {
    console.log(`AI Murder Mystery running at http://${HOST}:${PORT}`);
    console.log(
      gemini.isConfigured()
        ? `Gemini characters enabled (model: ${gemini.getModelLabel()})`
        : "GEMINI_API_KEY not set - using the built-in local case and character engine."
    );
    console.log(`Case data directory: ${DATA_DIR}`);
  });

  const shutdown = (signal) => {
    console.log(`\n${signal} received, closing server...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 4000).unref();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  return server;
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
  });
}

module.exports = { app, start, store };
