// main.ts — quote-tweet entry for u-kangdanker-quote-tweet-haniff-s-post-x-engagement-7b806bfc.
// Reads POST.json from the repo root, validates that it names one X post,
// and copies it byte-for-byte to the output directory. Nothing else is
// written: the house reads the post itself and writes its counts.
// Node 22, stdlib only. Run: node main.ts
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));

// The grader mounts /output; locally fall back to <repo>/out when /output
// cannot be created (e.g. a sandbox without write access there).
function resolveOutDir(): string {
  const envDir = process.env.MAKEFUN_OUTPUT_DIR;
  if (envDir) return resolve(envDir);
  try {
    mkdirSync("/output", { recursive: true });
    return "/output";
  } catch {
    return join(repoRoot, "out");
  }
}

const POST_URL_RE =
  /^https:\/\/(www\.|mobile\.)?(x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)([?#].*)?$/;

function main(): void {
  const src = join(repoRoot, "POST.json");
  if (!existsSync(src)) {
    throw new Error("POST.json not found in the repo root");
  }
  const raw = readFileSync(src, "utf8");

  let post: unknown;
  try {
    post = JSON.parse(raw);
  } catch {
    throw new Error("POST.json is not valid JSON");
  }
  if (typeof post !== "object" || post === null || Array.isArray(post)) {
    throw new Error("POST.json must be a JSON object");
  }
  const keys = Object.keys(post);
  if (keys.length !== 1 || keys[0] !== "url") {
    throw new Error('POST.json must contain exactly one key: "url"');
  }
  const url = (post as { url: unknown }).url;
  if (typeof url !== "string" || url.includes(" ") || !POST_URL_RE.test(url)) {
    throw new Error("POST.json url is not a valid X post URL");
  }

  // Prepare the output directory WITHOUT ever removing the directory
  // itself: the grader mounts it as a volume, and removing a mount point
  // fails. Only its children are cleared, one by one.
  const outDir = resolveOutDir();
  mkdirSync(outDir, { recursive: true });
  for (const child of readdirSync(outDir)) {
    rmSync(join(outDir, child), { recursive: true, force: true });
  }
  writeFileSync(join(outDir, "POST.json"), raw, "utf8");

  // Read back what was written and prove it is byte-identical to the
  // source and still names the same post: a silent short write or a
  // stray transform must fail loudly instead of shipping a bad entry.
  const written = readFileSync(join(outDir, "POST.json"), "utf8");
  if (written !== raw) {
    throw new Error("read-back mismatch: /output/POST.json differs from POST.json");
  }
  const writtenPost = JSON.parse(written) as { url: string };
  if (writtenPost.url !== url) {
    throw new Error("read-back mismatch: written url differs from POST.json url");
  }
  console.log(`copied POST.json -> ${join(outDir, "POST.json")}`);
}

main();
