# OpenClaw Memory-Hybrid Plugin (Cortecs Embeddings)

This is a guide to setting up a hybrid memory configuration using the embeddings from cortecs. 
To get more details/information on this memory system checkout https://clawdboss.ai/posts/give-your-clawdbot-permanent-memory.

The installation process consists of four prompts. Before starting make sure that you copy the two files in this repo, **config.ts and index.ts** to your **.openclaw/workspace** folder. 
Afterwards simply give your agent the four prompt one after another. **Make sure to replace YOUR_CORTECS_API Keys in the prompts either by your actual API key or the recommended approach to be more secure, setup the cortecs API key environment variable by yourself.**

By default bge-multilingual-gemma2 is configured in the prompts to be the embedding model, if you want to change that, replace it in the prompt by your desired model. Note that you most likely also need to adjust the embedding.dimension paramaters if you change the model.

---
```md
## Prompt 1: Create the Plugin Files

I need you to create an OpenClaw memory-hybrid plugin adapted for Cortecs embeddings.

Create the following 4 files in my OpenClaw extensions directory:

- Windows: `%APPDATA%\npm\node_modules\openclaw\extensions\memory-hybrid\`
- Linux: `/usr/lib/node_modules/openclaw/extensions/memory-hybrid/`

Create the directory if it doesn't exist, then create these files exactly as shown.

### File 1 — `package.json`


{
  "name": "@openclaw/memory-hybrid",
  "version": "2026.1.24",
  "type": "module",
  "description": "Hybrid memory plugin: SQLite+FTS5 for structured facts, LanceDB for semantic search",
  "dependencies": {
    "@lancedb/lancedb": "^0.23.0",
    "@sinclair/typebox": "0.34.47",
    "better-sqlite3": "^11.0.0"
  },
  "openclaw": {
    "extensions": ["./index.ts"]
  }
}


### File 2 — `openclaw.plugin.json`

{
  "id": "memory-hybrid",
  "kind": "memory",
  "uiHints": {
    "embedding.apiKey": {
      "label": "Cortecs API Key",
      "sensitive": true,
      "placeholder": "sk-proj-...",
      "help": "API key for Cortecs embeddings (or use ${Cortecs_API_KEY})"
    },
    "embedding.model": {
      "label": "Embedding Model",
      "placeholder": "bge-multilingual-gemma2",
      "help": "Cortecs embedding model to use"
    },
    "embedding.preference": {
      "label": "Routing Preference",
      "placeholder": "balanced",
      "help": "Cortecs routing preference: speed, cost, or balanced"
    },
    "embedding.dimensions": {
      "label": "Embedding Dimensions",
      "placeholder": "1024",
      "help": "Vector size returned by the selected embedding model"
    },
    "lanceDbPath": {
      "label": "LanceDB Path",
      "placeholder": "~/.openclaw/memory/lancedb",
      "advanced": true
    },
    "sqlitePath": {
      "label": "SQLite Path",
      "placeholder": "~/.openclaw/memory/facts.db",
      "advanced": true
    },
    "autoCapture": {
      "label": "Auto-Capture",
      "help": "Automatically capture important information from conversations"
    },
    "autoRecall": {
      "label": "Auto-Recall",
      "help": "Automatically inject relevant memories into context"
    }
  },
  "configSchema": {
    "type": "object",
    "additionalProperties": false,
    "properties": {
      "embedding": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "apiKey": { "type": "string" },
          "model": { "type": "string" },
          "preference": {
            "type": "string",
            "enum": ["speed", "cost", "balanced"]
          },
          "dimensions": { "type": "number" }
        },
        "required": ["apiKey"]
      },
      "lanceDbPath": { "type": "string" },
      "sqlitePath": { "type": "string" },
      "autoCapture": { "type": "boolean" },
      "autoRecall": { "type": "boolean" }
    },
    "required": ["embedding"]
  }
}


### File 3 — `config.ts` located in workspace
### File 4 — `index.ts` located in workspace
```

---

```md
## Prompt 2: Install Dependencies

I just created the memory-hybrid plugin files for OpenClaw. Now I need to install the npm dependencies.

### Windows

cd "$env:APPDATA\npm\node_modules\openclaw\extensions\memory-hybrid"
npm install

cd "$env:USERPROFILE\.openclaw"
npm install better-sqlite3


### Linux


cd /usr/lib/node_modules/openclaw/extensions/memory-hybrid
npm install

cd ~/.openclaw
npm install better-sqlite3


If `better-sqlite3` fails to compile, install the C++ build toolchain first:

* Windows: Visual Studio Build Tools 2022, "Desktop development with C++"
* Linux:


sudo apt install build-essential python3


After installing, verify there are no errors in the npm output.
```
---
```md
## Prompt 3: Configure and Start

The memory-hybrid plugin files and dependencies are installed. Now configure OpenClaw to use it.

Open `openclaw.json`:

* Windows: `%USERPROFILE%\.openclaw\openclaw.json`
* Linux: `~/.openclaw/openclaw.json`

Make these changes:

### 1. Under `plugins.slots`, set:

"memory": "memory-hybrid"


### 2. Add the plugin entry under `plugins.entries`:

"memory-hybrid": {
  "enabled": true,
  "config": {
    "embedding": {
      "apiKey": "${Cortecs_API_KEY}",
      "model": "bge-multilingual-gemma2",
      "preference": "balanced",
      "dimensions": 1024
    },
    "autoCapture": true,
    "autoRecall": true
  }
}


### 3. Set the `Cortecs_API_KEY` environment variable

#### Windows

```powershell
[Environment]::SetEnvironmentVariable("Cortecs_API_KEY", "YOUR_CORTECS_API_KEY", "User")


#### Linux

Add this to `~/.bashrc`:

```bash
export Cortecs_API_KEY="YOUR_CORTECS_API_KEY"


Then reload shell config:

```bash
source ~/.bashrc


### 4. If a previous memory plugin exists in `plugins.entries`, leave it

OpenClaw may show a harmless warning that it is disabled.

### 5. Save the config as UTF-8 without BOM

Then restart OpenClaw:

openclaw gateway start

Check the logs for:


memory-hybrid: initialized


Then run:

openclaw hybrid-mem stats


It should show 0 facts in SQLite and 0 vectors in LanceDB until conversations start populating memory.
```
---

```md
## Prompt 4: Seed from Existing Memory Files (Optional)

My memory-hybrid plugin is running but the databases are empty. I have existing memory files I want to import.

Create a seed script at `~/.openclaw/seed-hybrid.mjs` that:

1. Reads `MEMORY.md` from `~/.openclaw/MEMORY.md`
2. Parses each line/section into individual facts
3. For each fact:

   * Detect the category (`preference`, `fact`, `decision`, `entity`, `other`)
   * Extract structured fields (`entity` / `key` / `value`) from patterns like:

     * `"X's Y is Z"` → entity: X, key: Y, value: Z
     * `"I prefer X"` → entity: user, key: prefer, value: X
     * `"We decided X because Y"` → entity: decision, key: X, value: Y
   * Store in SQLite (same schema as the plugin)
   * Generate an embedding via Cortecs
   * Store the vector in LanceDB
   * Skip duplicates:

     * exact text match for SQLite
     * > 95% cosine similarity for LanceDB
4. Also scan any daily memory files in `~/.openclaw/memory/YYYY-MM-DD.md`
5. Read the Cortecs API key from `openclaw.json` at `~/.openclaw/openclaw.json` and resolve `${Cortecs_API_KEY}` from environment
6. Use these database paths:

   * SQLite: `~/.openclaw/memory/facts.db`
   * LanceDB: `~/.openclaw/memory/lancedb`

Adapt the `MEMORY.md` parser to match the structure of my actual memory file.

Run with:


cd ~/.openclaw && node seed-hybrid.mjs


### `seed-hybrid.mjs`


import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import Database from "better-sqlite3";
import * as lancedb from "@lancedb/lancedb";
import { randomUUID } from "node:crypto";

const HOME = os.homedir();
const OPENCLAW_DIR = path.join(HOME, ".openclaw");
const MEMORY_MD = path.join(OPENCLAW_DIR, "MEMORY.md");
const MEMORY_DIR = path.join(OPENCLAW_DIR, "memory");
const OPENCLAW_JSON = path.join(OPENCLAW_DIR, "openclaw.json");
const SQLITE_PATH = path.join(MEMORY_DIR, "facts.db");
const LANCEDB_PATH = path.join(MEMORY_DIR, "lancedb");
const LANCE_TABLE = "memories";

function resolveEnvVars(value) {
  return String(value).replace(/\$\{([^}]+)\}/g, (_, envVar) => {
    const envValue = process.env[envVar];
    if (!envValue) throw new Error(`Environment variable ${envVar} is not set`);
    return envValue;
  });
}

function loadConfig() {
  const raw = fs.readFileSync(OPENCLAW_JSON, "utf8");
  const json = JSON.parse(raw);
  const plugin =
    json?.plugins?.entries?.["memory-hybrid"]?.config;

  if (!plugin?.embedding?.apiKey) {
    throw new Error("Could not find plugins.entries['memory-hybrid'].config.embedding.apiKey in openclaw.json");
  }

  return {
    apiKey: resolveEnvVars(plugin.embedding.apiKey),
    model: plugin.embedding.model || "bge-multilingual-gemma2",
    preference: plugin.embedding.preference || "balanced",
    dimensions: plugin.embedding.dimensions || 1024,
  };
}

function detectCategory(text) {
  const lower = text.toLowerCase();
  if (/decided|chose|went with|selected|always use|never use|over.*because|instead of.*since|will use|budeme/i.test(lower))
    return "decision";
  if (/prefer|like|love|hate|want/i.test(lower)) return "preference";
  if (/\+\d{10,}|@[\w.-]+\.\w+|is called|name is/i.test(lower))
    return "entity";
  if (/born|birthday|lives|works|is\s|are\s|has\s|have\s/i.test(lower))
    return "fact";
  return "other";
}

function extractStructuredFields(text, category) {
  const lower = text.toLowerCase();

  const decisionMatch = text.match(
    /(?:decided|chose|picked|went with|selected|choosing)\s+(?:to\s+)?(?:use\s+)?(.+?)(?:\s+(?:because|since|for|due to|over)\s+(.+?))?\.?$/i,
  );
  if (decisionMatch) {
    return {
      entity: "decision",
      key: decisionMatch[1].trim().slice(0, 100),
      value: decisionMatch[2]?.trim() || "no rationale recorded",
    };
  }

  const choiceMatch = text.match(
    /(?:use|using|chose|prefer|picked)\s+(.+?)\s+(?:over|instead of|rather than)\s+(.+?)(?:\s+(?:because|since|for|due to)\s+(.+?))?\.?$/i,
  );
  if (choiceMatch) {
    return {
      entity: "decision",
      key: `${choiceMatch[1].trim()} over ${choiceMatch[2].trim()}`,
      value: choiceMatch[3]?.trim() || "preference",
    };
  }

  const ruleMatch = text.match(
    /(?:always|never|must|should always|should never)\s+(.+?)\.?$/i,
  );
  if (ruleMatch) {
    return {
      entity: "convention",
      key: ruleMatch[1].trim().slice(0, 100),
      value: lower.includes("never") ? "never" : "always",
    };
  }

  const possessiveMatch = text.match(
    /(?:(\w+(?:\s+\w+)?)'s|[Mm]y)\s+(.+?)\s+(?:is|are|was)\s+(.+?)\.?$/,
  );
  if (possessiveMatch) {
    return {
      entity: possessiveMatch[1] || "user",
      key: possessiveMatch[2].trim(),
      value: possessiveMatch[3].trim(),
    };
  }

  const preferMatch = text.match(
    /[Ii]\s+(prefer|like|love|hate|want|need|use)\s+(.+?)\.?$/,
  );
  if (preferMatch) {
    return {
      entity: "user",
      key: preferMatch[1],
      value: preferMatch[2].trim(),
    };
  }

  const emailMatch = text.match(/([\w.-]+@[\w.-]+\.\w+)/);
  if (emailMatch) {
    return { entity: null, key: "email", value: emailMatch[1] };
  }

  const phoneMatch = text.match(/(\+?\d{10,})/);
  if (phoneMatch) {
    return { entity: null, key: "phone", value: phoneMatch[1] };
  }

  if (category === "entity") {
    const words = text.split(/\s+/);
    const properNouns = words.filter((w) => /^[A-Z][a-z]+/.test(w));
    if (properNouns.length > 0) {
      return { entity: properNouns[0], key: null, value: null };
    }
  }

  return { entity: null, key: null, value: null };
}

function calculateCosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (!magA || !magB) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

async function embedText(text, cfg) {
  const resp = await fetch("https://api.cortecs.ai/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      input: text,
      preference: cfg.preference,
    }),
  });

  if (!resp.ok) {
    throw new Error(`Embedding failed: ${resp.status} ${resp.statusText}\n${await resp.text()}`);
  }

  const json = await resp.json();
  const embedding = json?.data?.[0]?.embedding;
  if (!Array.isArray(embedding)) {
    throw new Error("Embedding response missing data[0].embedding");
  }
  return embedding;
}

function ensureSqlite(db) {
  db.pragma("journal_mode = WAL");

  db.exec(`
    CREATE TABLE IF NOT EXISTS facts (
      id TEXT PRIMARY KEY,
      text TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'other',
      importance REAL NOT NULL DEFAULT 0.7,
      entity TEXT,
      key TEXT,
      value TEXT,
      source TEXT NOT NULL DEFAULT 'conversation',
      created_at INTEGER NOT NULL
    )
  `);

  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS facts_fts USING fts5(
      text,
      category,
      entity,
      key,
      value,
      content=facts,
      content_rowid=rowid,
      tokenize='porter unicode61'
    )
  `);

  db.exec(`
    CREATE TRIGGER IF NOT EXISTS facts_ai AFTER INSERT ON facts BEGIN
      INSERT INTO facts_fts(rowid, text, category, entity, key, value)
      VALUES (new.rowid, new.text, new.category, new.entity, new.key, new.value);
    END;

    CREATE TRIGGER IF NOT EXISTS facts_ad AFTER DELETE ON facts BEGIN
      INSERT INTO facts_fts(facts_fts, rowid, text, category, entity, key, value)
      VALUES ('delete', old.rowid, old.text, old.category, old.entity, old.key, old.value);
    END;

    CREATE TRIGGER IF NOT EXISTS facts_au AFTER UPDATE ON facts BEGIN
      INSERT INTO facts_fts(facts_fts, rowid, text, category, entity, key, value)
      VALUES ('delete', old.rowid, old.text, old.category, old.entity, old.key, old.value);
      INSERT INTO facts_fts(rowid, text, category, entity, key, value)
      VALUES (new.rowid, new.text, new.category, new.entity, new.key, new.value);
    END
  `);

  const cols = db.prepare(`PRAGMA table_info(facts)`).all();
  const colNames = new Set(cols.map((c) => c.name));

  if (!colNames.has("decay_class")) {
    db.exec(`
      ALTER TABLE facts ADD COLUMN decay_class TEXT NOT NULL DEFAULT 'stable';
      ALTER TABLE facts ADD COLUMN expires_at INTEGER;
      ALTER TABLE facts ADD COLUMN last_confirmed_at INTEGER;
      ALTER TABLE facts ADD COLUMN confidence REAL NOT NULL DEFAULT 1.0;
    `);

    db.exec(`
      UPDATE facts SET last_confirmed_at = created_at WHERE last_confirmed_at IS NULL;
    `);
  }
}

function hasExactDuplicate(db, text) {
  const row = db.prepare(`SELECT id FROM facts WHERE text = ? LIMIT 1`).get(text);
  return !!row;
}

function insertFact(db, fact) {
  const id = randomUUID();
  const now = Date.now();
  const nowSec = Math.floor(now / 1000);

  db.prepare(`
    INSERT INTO facts (
      id, text, category, importance, entity, key, value, source, created_at,
      decay_class, expires_at, last_confirmed_at, confidence
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    fact.text,
    fact.category,
    fact.importance,
    fact.entity,
    fact.key,
    fact.value,
    fact.source,
    now,
    fact.decayClass || "stable",
    null,
    nowSec,
    1.0,
  );

  return id;
}

async function ensureLance(cfg) {
  const db = await lancedb.connect(LANCEDB_PATH);
  const tables = await db.tableNames();

  let table;
  if (tables.includes(LANCE_TABLE)) {
    table = await db.openTable(LANCE_TABLE);
  } else {
    table = await db.createTable(LANCE_TABLE, [
      {
        id: "__schema__",
        text: "",
        vector: new Array(cfg.dimensions).fill(0),
        importance: 0,
        category: "other",
        createdAt: 0,
      },
    ]);
    await table.delete('id = "__schema__"');
  }

  return table;
}

async function hasVectorDuplicate(table, vector, threshold = 0.95) {
  const results = await table.vectorSearch(vector).limit(1).toArray();
  if (!results.length) return false;
  const existing = results[0].vector;
  const sim = calculateCosineSimilarity(vector, existing);
  return sim >= threshold;
}

function parseMemoryContent(content, sourceLabel) {
  const facts = [];
  const lines = content.split(/\r?\n/);

  let currentHeading = "";
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith("#")) {
      currentHeading = line.replace(/^#+\s*/, "").trim();
      continue;
    }

    const cleaned = line.replace(/^[-*>\s]+/, "").trim();
    if (cleaned.length < 3) continue;

    facts.push({
      text: currentHeading ? `${currentHeading}: ${cleaned}` : cleaned,
      source: sourceLabel,
    });
  }

  return facts;
}

async function main() {
  fs.mkdirSync(MEMORY_DIR, { recursive: true });

  const cfg = loadConfig();
  const db = new Database(SQLITE_PATH);
  ensureSqlite(db);
  const lanceTable = await ensureLance(cfg);

  const allFacts = [];

  if (fs.existsSync(MEMORY_MD)) {
    const content = fs.readFileSync(MEMORY_MD, "utf8");
    allFacts.push(...parseMemoryContent(content, "seed:MEMORY.md"));
  }

  if (fs.existsSync(MEMORY_DIR)) {
    for (const name of fs.readdirSync(MEMORY_DIR)) {
      if (!/^\d{4}-\d{2}-\d{2}\.md$/.test(name)) continue;
      const filePath = path.join(MEMORY_DIR, name);
      const content = fs.readFileSync(filePath, "utf8");
      allFacts.push(...parseMemoryContent(content, `seed:${name}`));
    }
  }

  let imported = 0;
  let skippedExact = 0;
  let skippedVector = 0;
  let failed = 0;

  for (const item of allFacts) {
    const text = item.text.trim();
    if (!text) continue;

    try {
      if (hasExactDuplicate(db, text)) {
        skippedExact++;
        continue;
      }

      const category = detectCategory(text);
      const structured = extractStructuredFields(text, category);
      const vector = await embedText(text, cfg);

      if (await hasVectorDuplicate(lanceTable, vector, 0.95)) {
        skippedVector++;
        continue;
      }

      const id = insertFact(db, {
        text,
        category,
        importance: 0.8,
        entity: structured.entity,
        key: structured.key,
        value: structured.value,
        source: item.source,
        decayClass: "stable",
      });

      await lanceTable.add([{
        id,
        text,
        vector,
        importance: 0.8,
        category,
        createdAt: Date.now(),
      }]);

      imported++;
      console.log(`Imported: ${text.slice(0, 100)}`);
    } catch (err) {
      failed++;
      console.error(`Failed: ${text.slice(0, 100)}`);
      console.error(err);
    }
  }

  const sqliteCount = db.prepare(`SELECT COUNT(*) AS cnt FROM facts`).get().cnt;
  const lanceCount = await lanceTable.countRows();

  console.log("\nDone.");
  console.log(`Imported: ${imported}`);
  console.log(`Skipped exact duplicates: ${skippedExact}`);
  console.log(`Skipped vector duplicates: ${skippedVector}`);
  console.log(`Failed: ${failed}`);
  console.log(`SQLite facts: ${sqliteCount}`);
  console.log(`LanceDB vectors: ${lanceCount}`);

  db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

```
```
