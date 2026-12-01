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
app.use(express.json({ limit: "64kb" }));

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob:; font-src 'self' https://fonts.gstatic.com data:; media-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
  );
  next();
});

// Small in-memory abuse guard. The game already limits questions per case; this
// protects the API from obvious request floods.
const rateBuckets = new Map();
function rateLimit(req, res, next) {
  if (!req.path.startsWith("/api/")) return next();
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || "unknown";
  let bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    bucket = { count: 0, resetAt: now + 60_000 };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > 240) {
    return res.status(429).json({
      error: { code: "RATE_LIMITED", message: "Too many requests. Wait a moment and try again." },
    });
  }
  return next();
}
app.use(rateLimit);

function apiError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "ai-murder-mystery",
    version: "2.0.0",
    ai: gemini.health(),
    engine: aiStatus(),
  });
});

app.get("/api/difficulties", (req, res) => {
  res.json({ difficulties: allPublicDifficulties() });
});

app.get("/api/cases", async (req, res, next) => {
  try {
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 12));
    const cases = await store.list(limit);
    res.json({
      cases: cases.map((entry) => {
        const difficulty = getDifficulty(entry.difficulty);
        return {
          ...entry,
          difficulty: difficulty ? publicDifficulty(difficulty) : { id: entry.difficulty },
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
    const caseData = await generateCase(difficulty, { seed });
    const validation = validateCase(caseData, difficulty.id);
    if (!validation.ok) {
      console.error("[case] Generated case failed validation:", validation.errors);
      return apiError(res, 500, "CASE_VALIDATION_FAILED", "The case engine produced an invalid case. Please retry.");
    }

    const publicCase = toPublicCase(caseData);
    const safety = assertPublicCaseSafe(publicCase, caseData);
    if (!safety.ok) {
      console.error("[case] Public payload safety check failed:", safety.leaks);
      return apiError(res, 500, "CASE_SAFETY_FAILED", "The case engine produced an unsafe payload. Please retry.");
    }

    await store.save(caseData);
    res.status(201).json({ case: publicCase });
  } catch (error) {
    next(error);
  }
});

app.get("/api/cases/:id", async (req, res, next) => {
  try {
    const caseData = await store.get(req.params.id);
    if (!caseData) return apiError(res, 404, "CASE_NOT_FOUND", "Case not found");
    const solved = caseData.progress?.status === "solved";
    const publicCase = toPublicCase(caseData, { includeSolution: solved });
    const safety = assertPublicCaseSafe(publicCase, caseData, { allowSolution: solved });
    if (!safety.ok) {
      console.error("[case] Public payload safety check failed:", safety.leaks);
      return apiError(res, 500, "CASE_SAFETY_FAILED", "This case could not be displayed safely.");
    }
    res.json({ case: publicCase });
  } catch (error) {
    next(error);
  }
});

app.get("/api/cases/:id/transcript/:suspectId", async (req, res, next) => {
  try {
    const caseData = await store.get(req.params.id);
    if (!caseData) return apiError(res, 404, "CASE_NOT_FOUND", "Case not found");
    const transcript = transcriptFor(caseData, req.params.suspectId);
    res.json(transcript);
  } catch (error) {
    next(error);
  }
});

app.post("/api/cases/:id/interrogate", async (req, res, next) => {
  try {
    const result = await store.update(req.params.id, async (caseData) => {
      return interrogate(caseData, {
        suspectId: req.body?.suspectId,
        question: req.body?.question,
      });
    });
    if (!result) return apiError(res, 404, "CASE_NOT_FOUND", "Case not found");
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.post("/api/cases/:id/hint", async (req, res, next) => {
  try {
    const result = await store.update(req.params.id, async (caseData) => {
      return requestHint(caseData);
    });
    if (!result) return apiError(res, 404, "CASE_NOT_FOUND", "Case not found");
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.post("/api/cases/:id/accuse", async (req, res, next) => {
  try {
    const result = await store.update(req.params.id, async (caseData) => {
      const accusation = await accuse(caseData, req.body || {});
      return {
        result: accusation,
        case: toPublicCase(caseData, { includeSolution: true }),
      };
    });
    if (!result) return apiError(res, 404, "CASE_NOT_FOUND", "Case not found");
    res.json(result);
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
    maxAge: process.env.NODE_ENV === "production" ? "1h" : 0,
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
