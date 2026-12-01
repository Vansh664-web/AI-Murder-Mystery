"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");

const ID_PATTERN = /^case_[0-9a-f-]{36}$/i;

class CaseStore {
  constructor(directory) {
    this.directory = directory;
    this.cache = new Map();
    this.locks = new Map();
    this.ready = false;
  }

  async init() {
    await fs.mkdir(this.directory, { recursive: true });
    this.ready = true;
    return this;
  }

  fileFor(id) {
    if (!ID_PATTERN.test(String(id || ""))) {
      throw new Error("Invalid case id");
    }
    return path.join(this.directory, `${id}.json`);
  }

  async save(caseData) {
    if (!this.ready) await this.init();
    const file = this.fileFor(caseData.id);
    const temporary = `${file}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(caseData, null, 2), "utf8");
    await fs.rename(temporary, file);
    this.cache.set(caseData.id, caseData);
    return caseData;
  }

  async get(id) {
    if (!this.ready) await this.init();
    if (this.cache.has(id)) return this.cache.get(id);
    try {
      const file = this.fileFor(id);
      const text = await fs.readFile(file, "utf8");
      const caseData = JSON.parse(text);
      this.cache.set(id, caseData);
      return caseData;
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
  }

  /** Serialise mutations per case so two requests cannot overwrite each other. */
  async update(id, updater) {
    const previous = this.locks.get(id) || Promise.resolve();
    const run = previous.then(async () => {
      const caseData = await this.get(id);
      if (!caseData) return null;
      const result = await updater(caseData);
      await this.save(caseData);
      return result === undefined ? caseData : result;
    });
    this.locks.set(
      id,
      run.catch(() => {}).finally(() => {
        if (this.locks.get(id) === run) this.locks.delete(id);
      })
    );
    return run;
  }

  async list(limit = 12) {
    if (!this.ready) await this.init();
    let entries = [];
    try {
      entries = await fs.readdir(this.directory, { withFileTypes: true });
    } catch (_) {
      return [];
    }
    const files = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .map((entry) => entry.name)
      .sort()
      .reverse()
      .slice(0, Math.max(1, limit));
    const cases = [];
    for (const file of files) {
      try {
        const text = await fs.readFile(path.join(this.directory, file), "utf8");
        const data = JSON.parse(text);
        cases.push({
          id: data.id,
          title: data.title,
          difficulty: data.difficulty,
          createdAt: data.createdAt,
          status: data.progress?.status || "active",
          suspects: data.suspects?.length || 0,
          clues: data.clues?.length || 0,
        });
      } catch (_) {
        // A half-written or corrupt file should never break the archive.
      }
    }
    return cases;
  }
}

module.exports = { CaseStore, ID_PATTERN };
