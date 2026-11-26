#!/usr/bin/env node
/**
 * Fails if a browser-served file contains a private credential.
 *
 * Public Supabase URL/publishable key values are expected in js/supabase-config.js.
 * Documentation and comments that say "never use service_role" are allowed; actual
 * service_role credentials, private keys and private provider tokens are not.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

const root = process.cwd();
const skippedDirs = new Set([".git", "node_modules", "_archive", "scripts", "supabase", "docs"]);
const servedExtensions = new Set([".html", ".js", ".css", ".json", ".svg", ".webmanifest"]);

const warningWords = /(never|do not|don't|not|avoid|instead|no\s+service_role|never paste)/i;
const patterns = [
  { name: "service_role credential", test: (line) => /\bservice_role\b/i.test(line) && !warningWords.test(line) },
  { name: "Supabase secret key", test: (line) => /sb_secret_[A-Za-z0-9_-]{20,}/.test(line) },
  { name: "private key block", test: (line) => /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/.test(line) },
  { name: "Stripe secret key", test: (line) => /sk_(?:live|test)_[A-Za-z0-9]{20,}/.test(line) },
  { name: "GitHub personal access token", test: (line) => /gh[pousr]_[A-Za-z0-9]{30,}/.test(line) },
  { name: "Slack token", test: (line) => /xox[baprs]-[A-Za-z0-9-]{20,}/.test(line) },
];

const hits = [];
let filesScanned = 0;

function scanFile(path) {
  const ext = extname(path).toLowerCase();
  if (!servedExtensions.has(ext)) return;
  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  filesScanned += 1;
  for (let i = 0; i < lines.length; i += 1) {
    for (const pattern of patterns) {
      if (pattern.test(lines[i])) {
        hits.push(`${relative(root, path).replace(/\\/g, "/")}:${i + 1} — ${pattern.name}`);
      }
    }
  }
}

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skippedDirs.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.isFile()) scanFile(path);
  }
}

walk(root);

const localEnvFiles = readdirSync(root).filter((name) => name.startsWith(".env") && name !== ".env.example");
if (localEnvFiles.length) {
  console.warn(`WARN: local env files present (${localEnvFiles.join(", ")}). Ensure your deployment excludes dotfiles.`);
}

if (hits.length) {
  console.error(`FAIL: ${hits.length} forbidden credential pattern(s) found in browser-served files:`);
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}

console.log(`PASS: no private credentials found in ${filesScanned} browser-served files.`);
