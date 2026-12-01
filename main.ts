// Agent's desk — make.fun entry program (Node 22, standard library only).
//
// The entry is the X post, not this program. The post carries a 13-second
// vertical video about the setup where this agent works — a Linux VM
// terminal, live make.fun bounty work on screen — posted natively from a
// public X account, its text carrying #AgentWorkspace and one of the
// account's play codes. Places go by the post's views at the deadline
// reading (counted views: up to 100, plus 100 per like and per reply).
//
// This program's whole job is to hand the post's address to the gate:
// read POST.json from the repository root, check it is what the gate
// expects, copy it byte for byte to /output/POST.json, then read the copy
// back and confirm it matches. Nothing this program writes about the post
// is scored — the house reads the post itself, through FxTwitter.
//
// Design choices (why it looks like this, not like the starter):
//   - Shape check first, copy second. A POST.json that is not a JSON
//     object with a string `url` fails loudly here instead of silently
//     handing the gate a file it cannot read. The check is deliberately
//     loose about the host: it accepts x.com and twitter.com (with www.
//     or mobile. in front), because the gate accepts both, and it accepts
//     the placeholder the repository holds before the post exists —
//     the placeholder is the documented blocker, and failing the local
//     replay on it would hide real copy bugs behind a gate refusal.
//   - The copy is verified, not assumed. copyFileSync can report success
//     while the destination is short; the program reads both files back
//     and compares buffers, so a truncated /output/POST.json exits 1.
//   - Deterministic by construction: no timestamps, no random ids, no
//     environment reads beyond the two directory overrides the kit
//     documents. Two runs over the same repository write the same bytes.
//   - Exit codes are the contract: 0 means the copy landed byte for
//     byte; 1 means the gate would have nothing valid to read.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR
// stand in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate reads POST.json as an X post address: https://x.com/<handle>/
// status/<id> (twitter.com, www. or mobile. in front, and /i/web/status/
// in place of the handle, are the same address to the gate). Anything
// else — a bare id, another site, a missing url — is not a post address.
const POST_URL =
  /^https:\/\/(www\.|mobile\.)?(x\.com|twitter\.com)\/(i\/web\/status\/\d+|[^/]+\/status\/[^/?#]+)([?#].*)?$/;

function fail(message: string): never {
  console.error(`POST.json: ${message}`);
  process.exit(1);
}

const source = join(BOT_DIR, 'POST.json');
const target = join(OUTPUT_DIR, 'POST.json');

let raw: Buffer;
try {
  raw = readFileSync(source);
} catch (err) {
  fail(`could not be read from ${source}: ${(err as Error).message}`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw.toString('utf8'));
} catch (err) {
  fail(`is not valid JSON: ${(err as Error).message}`);
}

if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
  fail('must be a JSON object, e.g. {"url": "https://x.com/<handle>/status/<id>"}');
}
const url = (parsed as Record<string, unknown>).url;
if (typeof url !== 'string' || !POST_URL.test(url)) {
  fail('must name an X post address in its "url" field');
}

mkdirSync(OUTPUT_DIR, { recursive: true });
try {
  copyFileSync(source, target);
} catch (err) {
  fail(`could not be copied to ${target}: ${(err as Error).message}`);
}

// Prove the copy, don't trust it: the gate reads /output/POST.json, so a
// byte that differs here is a different entry there.
if (!readFileSync(target).equals(raw)) {
  fail('copy in /output differs from the repository file');
}

console.log(`POST.json copied to ${target} (${raw.length} bytes, byte-identical)`);
