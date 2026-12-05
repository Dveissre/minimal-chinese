import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
    LEVEL_CATALOG,
    PROMPT_TARGET_POOL_TEXT,
    TARGET_POOL_SET,
    WORD_CATEGORIES,
    WORD_PACK_CATALOG,
    WORDS_BY_ID
} from "../src/words.js";

const SINGLE_CJK = /^[\u3400-\u9fff]$/;
const SINGLE_EN_WORD = /^[a-z]+$/;

const baseWords = WORD_CATEGORIES.flatMap((c) => c.words);
const packWords = WORD_PACK_CATALOG.flatMap((p) => p.words);

assert.equal(WORD_CATEGORIES.length, 12, "Expected 12 base categories");
assert.equal(baseWords.length, 61, "Expected 60 base characters + 1 punctuation tile");
assert.equal(WORD_PACK_CATALOG.length, 26, "Expected 26 word packs");
assert.equal(packWords.length, 137, "Expected 137 total pack characters");
assert.equal(LEVEL_CATALOG.length, 314, "Expected 314 target characters");
assert.equal(WORDS_BY_ID.size, baseWords.length + packWords.length, "All word IDs must be unique");

const seenChars = new Map();
const registerChar = (char, source) => {
    if (seenChars.has(char)) {
        throw new Error(`Duplicate character "${char}" in ${source} and ${seenChars.get(char)}`);
    }
    seenChars.set(char, source);
};

for (const w of baseWords) {
    if (w.categoryId === "punctuation") {
        assert.equal(w.text, "。", "Only punctuation tile allowed is 。");
    } else {
        assert.match(w.text, SINGLE_CJK, `Base tile "${w.text}" must be a single CJK character`);
    }
    registerChar(w.text, `base:${w.categoryId}`);
}

for (const pack of WORD_PACK_CATALOG) {
    assert.ok(pack.words.length >= 3 && pack.words.length <= 7, `Pack ${pack.name} size out of range`);
    for (const w of pack.words) {
        assert.match(w.text, SINGLE_CJK, `Pack tile "${w.text}" must be a single CJK character`);
        registerChar(w.text, `pack:${pack.name}`);
    }
}

const seenGlosses = new Map();
for (const level of LEVEL_CATALOG) {
    assert.match(level.concept, SINGLE_CJK, `Target "${level.concept}" must be a single CJK character`);
    registerChar(level.concept, "target-pool");

    assert.match(level.gloss, SINGLE_EN_WORD, `Target "${level.concept}" gloss "${level.gloss}" must be a single lowercase English word`);
    if (seenGlosses.has(level.gloss)) {
        throw new Error(`Duplicate English gloss "${level.gloss}" for "${level.concept}" and "${seenGlosses.get(level.gloss)}"`);
    }
    seenGlosses.set(level.gloss, level.concept);
}

const promptChars = Array.from(PROMPT_TARGET_POOL_TEXT.replace(/\s+/g, ""));
assert.equal(promptChars.length, LEVEL_CATALOG.length, "Prompt pool count must match LEVEL_CATALOG");
assert.equal(new Set(promptChars).size, LEVEL_CATALOG.length, "Prompt pool must have unique characters");
for (const ch of promptChars) {
    assert.ok(TARGET_POOL_SET.has(ch), `Prompt pool char "${ch}" not in TARGET_POOL_SET`);
}
assert.ok(!/[a-z]/i.test(PROMPT_TARGET_POOL_TEXT), "Prompt pool text must not contain English glosses");

const workerSource = readFileSync(new URL("../worker/index.js", import.meta.url), "utf8");
assert.ok(
    workerSource.includes(`const TARGET_POOL_TEXT = "${PROMPT_TARGET_POOL_TEXT}";`),
    "worker/index.js TARGET_POOL_TEXT must match PROMPT_TARGET_POOL_TEXT in src/words.js"
);

console.log(
    `[OK] Data validated: ${baseWords.length} base tiles, ${WORD_PACK_CATALOG.length} packs (${packWords.length} chars), ${LEVEL_CATALOG.length} targets (${seenChars.size} unique total).`
);
