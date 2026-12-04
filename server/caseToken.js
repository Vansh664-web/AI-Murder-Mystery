"use strict";

const crypto = require("node:crypto");

/**
 * Cases are kept on the server, but Vercel may run several isolated instances
 * and its /tmp storage disappears when an instance is recycled. To keep a case
 * playable everywhere we also hand the client an encrypted, authenticated copy
 * of the full case. The client cannot read the hidden solution; it can only
 * send the blob back and have the server reopen it.
 *
 * The key is derived from CASE_SECRET (recommended) or, when that is not set,
 * from the existing Gemini key so existing deployments keep working. Local
 * development without either key gets a random per-process key; in that mode
 * the filesystem store is the source of truth.
 */

const VERSION = 1;
const PREFIX = "mmcase1.";
const MAX_TOKEN_LENGTH = 400_000;
const KEY_MATERIAL = String(
  process.env.CASE_SECRET || process.env.GEMINI_API_KEY || crypto.randomBytes(32).toString("hex")
).trim();
const KEY = crypto.createHash("sha256").update(`ai-murder-mystery-case:${KEY_MATERIAL}`).digest();

class CaseTokenError extends Error {
  constructor(message) {
    super(message || "The case token is not valid");
    this.code = "CASE_TOKEN_INVALID";
    this.status = 400;
  }
}

function seal(caseData) {
  if (!caseData || typeof caseData !== "object") {
    throw new CaseTokenError("Only a case object can be sealed");
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", KEY, iv);
  cipher.setAAD(Buffer.from(`mmcase:${VERSION}`));
  const plaintext = Buffer.from(JSON.stringify(caseData), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  const payload = Buffer.concat([Buffer.from([VERSION]), iv, tag, encrypted]).toString("base64url");
  return `${PREFIX}${payload}`;
}

function open(token) {
  const text = String(token || "").trim();
  if (!text) throw new CaseTokenError("A case token is required");
  if (text.length > MAX_TOKEN_LENGTH) throw new CaseTokenError("The case token is too large");
  if (!text.startsWith(PREFIX)) throw new CaseTokenError("The case token has an unknown format");
  let buffer;
  try {
    buffer = Buffer.from(text.slice(PREFIX.length), "base64url");
  } catch (_) {
    throw new CaseTokenError("The case token could not be decoded");
  }
  if (buffer.length < 1 + 12 + 16 + 2) throw new CaseTokenError("The case token is incomplete");
  const version = buffer[0];
  if (version !== VERSION) throw new CaseTokenError("The case token version is not supported");
  const iv = buffer.subarray(1, 13);
  const tag = buffer.subarray(13, 29);
  const encrypted = buffer.subarray(29);
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", KEY, iv);
    decipher.setAAD(Buffer.from(`mmcase:${VERSION}`));
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
    const caseData = JSON.parse(plaintext);
    if (!caseData || typeof caseData !== "object" || !caseData.id) {
      throw new CaseTokenError("The case token does not contain a case");
    }
    return caseData;
  } catch (error) {
    if (error instanceof CaseTokenError) throw error;
    throw new CaseTokenError("The case token could not be verified");
  }
}

module.exports = { seal, open, CaseTokenError, PREFIX, MAX_TOKEN_LENGTH };
