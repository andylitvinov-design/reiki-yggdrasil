import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(resolve(root, file), "utf8");
const index = read("agent-memory/index.md");
const topics = [...index.matchAll(/`(topics\/[^`]+\.md)`/g)].map((m) => m[1]);
assert.ok(topics.length >= 7, "include learn-pass and auth in the scoped index");
for (const topic of topics) {
  assert.ok(existsSync(resolve(root, "agent-memory", topic)), `missing indexed topic: ${topic}`);
}
assert.ok(topics.includes("topics/auth.md") && topics.includes("topics/learn-pass.md"));
const learning = read("agent-memory/topics/learn-pass.md");
for (const guard of ["agent-skills/learn-pass.md", "agent-skills/save-runtime.md", "one-time", "upsert", "no raw", "no lesson", "candidate", "metrics.md", "owner authorization"]) {
  assert.ok(learning.includes(guard), `Missing learning guard: ${guard}`);
}
const agents = read("AGENTS.md");
for (const marker of ["Applied memory", "Possible new lessons", "Saved lessons", "repeat-error", "agent-skills/save.md", "agent-skills/save-runtime.md", "agent-memory/topics/learn-pass.md"]) {
  assert.ok(agents.includes(marker), `Missing agent memory report/router marker: ${marker}`);
}
const delivery = read("docs/delivery-loop-technical-details.md");
for (const marker of ["Applied memory", "Possible new lessons", "Saved lessons", "do not claim a lesson was saved"]) {
  assert.ok(delivery.includes(marker), `Missing delivery evidence field: ${marker}`);
}
console.log("Agent Memory routing contract: all scoped topic files and learning/reporting guards verified.");
