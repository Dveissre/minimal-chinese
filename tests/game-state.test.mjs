import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { DEV_PASSCODE_SHA256, sha256FallbackHex, sha256Hex, verifyDevPasscode } from "../src/config.js";
import {
    CHALLENGE_POINT_BUDGET,
    INITIAL_STATE,
    PRACTICE_AI_RATE_LIMIT,
    canAffordWordPack,
    checkPracticeAiRateLimit,
    gameReducer,
    getPenaltyPreview,
    getSwappableBaseWordIds,
    getWordPackCost,
    isResumableState
} from "../src/game-state.js";
import { buildGuessMessages, buildRequestPayload, isApiConfigured, parseGuessResponse } from "../src/guess-api.js";
import { CHALLENGE_TARGET_POOL_SET, TARGET_POOL_SET, WORD_CATEGORIES, WORD_PACK_CATALOG } from "../src/words.js";

const deterministicRandom = () => 0.1;
const sampleWordId = WORD_CATEGORIES[0].words[0].id;
const sampleWordId2 = WORD_CATEGORIES[0].words[1].id;

test("START_RUN initializes resources with calibrated 80-char quota", () => {
    const state = gameReducer(INITIAL_STATE, { type: "START_RUN", random: deterministicRandom });
    assert.equal(state.screen, "game");
    assert.equal(state.phase, "compose");
    assert.equal(state.run.health, 5);
    assert.equal(state.run.skips, 5);
    assert.equal(state.run.bandwidth, 80);
    assert.equal(state.run.levels.length, 10);
    assert.equal(state.run.constraints.maxGuessRank, 5);
});

test("ADD_WORD, MOVE_WORD, REMOVE_WORD, CLEAR_DRAFT manage draft cleanly", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_RUN", random: deterministicRandom });
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId2 });
    assert.deepEqual(state.encounter.draft, [sampleWordId, sampleWordId2]);

    state = gameReducer(state, { type: "MOVE_WORD", fromIndex: 0, toIndex: 1 });
    assert.deepEqual(state.encounter.draft, [sampleWordId2, sampleWordId]);

    state = gameReducer(state, { type: "REMOVE_WORD", index: 0 });
    assert.deepEqual(state.encounter.draft, [sampleWordId]);

    state = gameReducer(state, { type: "CLEAR_DRAFT" });
    assert.deepEqual(state.encounter.draft, []);
});

test("Failed guess deducts quota and health; success enters reward -> shop -> penalty -> next level", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_RUN", random: deterministicRandom });
    const target = state.run.levels[0].concept;

    // 1. Failed guess
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId2 });
    state = gameReducer(state, { type: "SUBMIT_STARTED" });
    state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: ["×", "×", "×", "×", "×"] });
    assert.equal(state.phase, "result");
    assert.equal(state.result.status, "failure");
    assert.equal(state.run.health, 4);
    assert.equal(state.run.bandwidth, 78);

    state = gameReducer(state, { type: "CONTINUE_RESULT" });
    assert.equal(state.phase, "compose");

    // 2. Successful guess
    state = gameReducer(state, { type: "SUBMIT_STARTED" });
    state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: ["×", target, "×", "×", "×"] });
    assert.equal(state.result.status, "success");
    assert.equal(state.run.bandwidth, 76);

    // 3. Reward stage (no bonus on level 1)
    state = gameReducer(state, { type: "CONTINUE_RESULT", random: deterministicRandom });
    assert.equal(state.phase, "reward");
    assert.equal(state.run.bonusRewardId, null);

    state = gameReducer(state, { type: "CHOOSE_REWARD", rewardId: "bandwidth-15", random: deterministicRandom });
    assert.equal(state.run.bandwidth, 91);
    assert.equal(state.phase, "word-pack-shop");
    assert.equal(state.exchange.offers.length, 3);

    // 4. Buy pack with bandwidth (cost 10 -> next bandwidth pack costs 20)
    const bandwidthOffer = state.exchange.offers.find((o) => o.resource === "bandwidth");
    assert.equal(getWordPackCost(state.run, "bandwidth"), 10);
    state = gameReducer(state, { type: "BUY_WORD_PACK", packId: bandwidthOffer.packId, random: deterministicRandom });
    assert.equal(state.run.bandwidth, 81);
    assert.equal(getWordPackCost(state.run, "bandwidth"), 20);
    assert.equal(state.phase, "penalty");

    // 5. Choose Anomia -> choose group 0 -> advance to level 2
    state = gameReducer(state, { type: "CHOOSE_PENALTY", penaltyId: "lexicon-loss", random: deterministicRandom });
    assert.equal(state.phase, "word-loss");
    assert.equal(state.penalty.groupSize, 1);
    assert.equal(state.penalty.wordLossGroups.length, 3);

    const disabledId = state.penalty.wordLossGroups[0][0];
    state = gameReducer(state, { type: "CHOOSE_WORD_LOSS_GROUP", groupIndex: 0 });
    assert.equal(state.phase, "compose");
    assert.equal(state.run.levelIndex, 1);
    assert.ok(state.run.constraints.disabledWordIds.includes(disabledId));
});

test("Health pack purchase requires keeping at least 1 health", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_RUN", random: deterministicRandom });
    state.run.health = 1;
    assert.equal(canAffordWordPack(state.run, "health"), false);
    state.run.health = 2;
    assert.equal(canAffordWordPack(state.run, "health"), true);
});

test("Repetition cap and signal precision curses enforce constraints and cap out", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_RUN", random: deterministicRandom });
    state.phase = "penalty";

    // Repetition cap: 3 -> 2 -> 1 -> unavailable
    for (const expectedCap of [3, 2, 1]) {
        const preview = getPenaltyPreview(state.run, "repetition-cap");
        assert.equal(preview.available, true);
        assert.equal(preview.value, expectedCap);
        state = gameReducer(state, { type: "CHOOSE_PENALTY", penaltyId: "repetition-cap" });
        assert.equal(state.run.constraints.maxWordUses, expectedCap);
        state.phase = "penalty";
    }
    assert.equal(getPenaltyPreview(state.run, "repetition-cap").available, false);

    // Enforce maxWordUses = 1 in compose
    state.phase = "compose";
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    assert.equal(state.encounter.draft.length, 1);
    assert.match(state.error, /去重/);
});

test("Signal precision rejects matches outside Top K window", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_RUN", random: deterministicRandom });
    state.run.constraints.maxGuessRank = 2;
    const target = state.run.levels[0].concept;

    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    state = gameReducer(state, { type: "SUBMIT_STARTED" });
    state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: ["×", "×", target, "×", "×"] });

    assert.equal(state.result.status, "failure");
    assert.equal(state.result.matchedGuess, target);
});

test("Run failure records failedLevel summary entry", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_RUN", random: deterministicRandom });
    state.run.health = 1;
    const target = state.run.levels[0].concept;

    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    state = gameReducer(state, { type: "SUBMIT_STARTED" });
    state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: ["×", "×", "×", "×", "×"] });
    assert.equal(state.result.reason, "health");
    assert.equal(state.run.failedLevel.target, target);
    assert.equal(state.run.failedLevel.failed, true);
    assert.equal(state.run.failedLevel.words.length, 1);

    state = gameReducer(state, { type: "CONTINUE_RESULT" });
    assert.equal(state.screen, "summary");
    assert.equal(state.phase, "failed");
    assert.equal(state.run.failedLevel.target, target);
});

test("REROLL_CONCEPT replaces target and decrements skips", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_RUN", random: deterministicRandom });
    const oldId = state.run.levels[0].id;
    state = gameReducer(state, { type: "REROLL_CONCEPT", random: deterministicRandom });
    assert.equal(state.run.skips, 4);
    assert.notEqual(state.run.levels[0].id, oldId);
});

test("parseGuessResponse strips thinking/fences, strictly filters out-of-pool and description chars", () => {
    const raw = `<think>分析一下描述……可能是梦或影</think>\n\`\`\`json\n{"guesses": ["不", "梦", "影", "镜", "假", "空", "钱", "伪"]}\n\`\`\``;
    const result = parseGuessResponse(raw, "人不动想不真事");
    // "不" is in description, "假"/"钱" are out-of-pool -> skipped; oversampled "伪" fills slot 5
    assert.deepEqual(result, ["梦", "影", "镜", "空", "伪"]);

    // When fewer than 5 valid pool chars exist, pad with "×" rather than out-of-pool chars
    const shortRaw = `{"guesses": ["贪", "欲", "色", "钱", "酒"]}`;
    assert.deepEqual(parseGuessResponse(shortRaw, "多欲"), ["贪", "酒", "×", "×", "×"]);

    // Challenge-only char "汞" is rejected in normal mode but accepted in challenge mode
    const challengeRaw = `{"guesses": ["汞", "梦", "影", "镜", "空"]}`;
    assert.deepEqual(parseGuessResponse(challengeRaw, "液", { mode: "normal" }), ["梦", "影", "镜", "空", "×"]);
    assert.deepEqual(parseGuessResponse(challengeRaw, "液", { mode: "challenge" }), ["汞", "梦", "影", "镜", "空"]);

    const normalMessages = buildGuessMessages("不可看之人");
    assert.equal(normalMessages.length, 2);
    assert.ok(normalMessages[0].content.includes("字池："));
    assert.ok(normalMessages[0].content.includes("禁止拆字"));
    assert.ok(!normalMessages[0].content.includes("satiated"));
    assert.ok(!normalMessages[0].content.includes("汞"));

    const challengeMessages = buildGuessMessages("不可看之人", { mode: "challenge" });
    assert.ok(challengeMessages[0].content.includes("汞"));
    assert.ok(challengeMessages[0].content.includes("禁止拆字"));
});

test("buildRequestPayload sets reasoning controls cleanly and omits max_tokens", () => {
    const deepseekCfg = {
        endpoint: "https://api.deepseek.com/chat/completions",
        model: "deepseek-flash",
        reasoningMode: "low"
    };
    const lowPayload = buildRequestPayload(deepseekCfg, [{ role: "user", content: "hi" }]);
    assert.equal(lowPayload.reasoning_effort, "low");
    assert.equal(lowPayload.thinking, undefined);
    assert.equal(lowPayload.max_tokens, undefined);

    const offPayload = buildRequestPayload({ ...deepseekCfg, reasoningMode: "off" }, [{ role: "user", content: "hi" }]);
    assert.deepEqual(offPayload.thinking, { type: "disabled" });
    assert.equal(offPayload.reasoning_effort, undefined);

    const defaultPayload = buildRequestPayload({ ...deepseekCfg, reasoningMode: "default" }, [{ role: "user", content: "hi" }]);
    assert.equal(defaultPayload.thinking, undefined);
    assert.equal(defaultPayload.reasoning_effort, undefined);

    const sfCfg = {
        endpoint: "https://api.siliconflow.cn/v1/chat/completions",
        model: "XingChenAGI/Xing4.1-Preview",
        reasoningMode: "low"
    };
    const sfLow = buildRequestPayload(sfCfg, [{ role: "user", content: "hi" }], { useResponseSchema: true });
    assert.equal(sfLow.enable_thinking, true);
    assert.equal(sfLow.thinking_budget, 256);
    assert.equal(sfLow.response_format.type, "json_schema");
    assert.equal(sfLow.response_format.json_schema.schema.properties.guesses.items.enum.length, 341);

    const sfChallenge = buildRequestPayload(sfCfg, [{ role: "user", content: "hi" }], { useResponseSchema: true, mode: "challenge" });
    assert.equal(sfChallenge.response_format.json_schema.schema.properties.guesses.items.enum.length, 541);

    const sfOff = buildRequestPayload({ ...sfCfg, reasoningMode: "off" }, [{ role: "user", content: "hi" }]);
    assert.equal(sfOff.enable_thinking, false);
    assert.equal(sfOff.thinking_budget, undefined);

    assert.equal(isApiConfigured({ preset: "builtin", endpoint: "https://example.workers.dev" }), true);
    assert.equal(isApiConfigured({ preset: "siliconflow", endpoint: sfCfg.endpoint, model: sfCfg.model, apiKey: "" }), false);
    assert.equal(isApiConfigured({ preset: "siliconflow", endpoint: sfCfg.endpoint, model: sfCfg.model, apiKey: "sk-test" }), true);
});

test("First normal victory sets justUnlockedChallenge; subsequent clears do not", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_RUN", mode: "normal", random: deterministicRandom });
    state.run.levelIndex = 9;
    const target = state.run.levels[9].concept;

    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    state = gameReducer(state, { type: "SUBMIT_STARTED" });
    state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: [target, "×", "×", "×", "×"] });

    const firstClear = gameReducer(state, { type: "CONTINUE_RESULT", wasChallengeUnlocked: false });
    assert.equal(firstClear.screen, "summary");
    assert.equal(firstClear.phase, "complete");
    assert.equal(firstClear.run.justUnlockedChallenge, true);

    const repeatClear = gameReducer(state, { type: "CONTINUE_RESULT", wasChallengeUnlocked: true });
    assert.equal(repeatClear.run.justUnlockedChallenge, false);
});

test("Challenge mode allocation enforces 12-point budget, bounds, and skip-swap entry", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_CHALLENGE_SETUP" });
    assert.equal(state.phase, "challenge-allocate");
    assert.deepEqual(
        {
            h: state.challengeSetup.healthPoints,
            s: state.challengeSetup.skipPoints,
            b: state.challengeSetup.bandwidthPoints
        },
        { h: 3, s: 3, b: 6 }
    );

    // Budget full (12): cannot increment any stat
    state = gameReducer(state, { type: "ADJUST_CHALLENGE_POINTS", stat: "healthPoints", delta: 1 });
    assert.equal(state.challengeSetup.healthPoints, 3);

    // Decrement skips down to 0, then verify cannot go below 0
    for (let i = 0; i < 4; i += 1) {
        state = gameReducer(state, { type: "ADJUST_CHALLENGE_POINTS", stat: "skipPoints", delta: -1 });
    }
    assert.equal(state.challengeSetup.skipPoints, 0);

    // Cannot confirm while points remain unspent
    const blocked = gameReducer(state, { type: "CONFIRM_CHALLENGE_ALLOCATION" });
    assert.equal(blocked.phase, "challenge-allocate");

    // Put 2 into bandwidth, 1 into health -> 4 / 0 / 80
    state = gameReducer(state, { type: "ADJUST_CHALLENGE_POINTS", stat: "bandwidthPoints", delta: 1 });
    state = gameReducer(state, { type: "ADJUST_CHALLENGE_POINTS", stat: "bandwidthPoints", delta: 1 });
    state = gameReducer(state, { type: "ADJUST_CHALLENGE_POINTS", stat: "healthPoints", delta: 1 });
    assert.equal(
        state.challengeSetup.healthPoints + state.challengeSetup.skipPoints + state.challengeSetup.bandwidthPoints,
        CHALLENGE_POINT_BUDGET
    );

    state = gameReducer(state, { type: "CONFIRM_CHALLENGE_ALLOCATION", random: deterministicRandom });
    assert.equal(state.screen, "game");
    assert.equal(state.phase, "challenge-swap-pick");
    assert.equal(state.challengeSetup.systemWordIds.length, 2);

    // Skip swap enters challenge run directly
    state = gameReducer(state, { type: "SKIP_CHALLENGE_SWAP" });
    assert.equal(state.screen, "game");
    assert.equal(state.phase, "compose");
    assert.equal(state.run.mode, "challenge");
    assert.equal(state.run.health, 4);
    assert.equal(state.run.skips, 0);
    assert.equal(state.run.bandwidth, 80);
    assert.equal(state.run.constraints.disabledWordIds.length, 0);
    assert.equal(state.run.ownedPackIds.length, 0);
    assert.equal(state.run.levels.length, 15);
    assert.equal(state.run.progress.length, 15);
    assert.ok(state.run.levels.every((lvl) => CHALLENGE_TARGET_POOL_SET.has(lvl.concept)));
});

test("Challenge mode level 10 opens finale-intro modal; levels 11..14 skip rest and level 15 completes", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_CHALLENGE_SETUP" });
    state = gameReducer(state, { type: "CONFIRM_CHALLENGE_ALLOCATION", random: deterministicRandom });
    state = gameReducer(state, { type: "SKIP_CHALLENGE_SWAP" });

    // Level 9 (index 8) still enters reward stage
    state.run.levelIndex = 8;
    const t9 = state.run.levels[8].concept;
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    state = gameReducer(state, { type: "SUBMIT_STARTED" });
    state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: [t9, "×", "×", "×", "×"] });
    const after9 = gameReducer(state, { type: "CONTINUE_RESULT", random: deterministicRandom });
    assert.equal(after9.phase, "reward");

    // Level 10 (index 9) opens finale-intro modal, then ENTER_FINALE enters Level 11
    state.phase = "compose";
    state.encounter = { draft: [], latestGuesses: [] };
    state.run.levelIndex = 9;
    const t10 = state.run.levels[9].concept;
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    state = gameReducer(state, { type: "SUBMIT_STARTED" });
    state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: [t10, "×", "×", "×", "×"] });
    state = gameReducer(state, { type: "CONTINUE_RESULT", random: deterministicRandom });
    assert.equal(state.phase, "finale-intro");
    assert.equal(isResumableState(state), true);

    state = gameReducer(state, { type: "ENTER_FINALE" });
    assert.equal(state.phase, "compose");
    assert.equal(state.run.levelIndex, 10);

    // Levels 11..14 (indices 10..13) skip rest stages and advance directly
    for (let idx = 10; idx <= 13; idx += 1) {
        state.run.levelIndex = idx;
        const target = state.run.levels[idx].concept;
        state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
        state = gameReducer(state, { type: "SUBMIT_STARTED" });
        state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: [target, "×", "×", "×", "×"] });
        state = gameReducer(state, { type: "CONTINUE_RESULT", random: deterministicRandom });
        assert.equal(state.phase, "compose");
        assert.equal(state.run.levelIndex, idx + 1);
    }

    // Level 15 (index 14) finishes the challenge run
    const t15 = state.run.levels[14].concept;
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    state = gameReducer(state, { type: "SUBMIT_STARTED" });
    state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: [t15, "×", "×", "×", "×"] });
    state = gameReducer(state, { type: "CONTINUE_RESULT", wasChallengeUnlocked: true });
    assert.equal(state.screen, "summary");
    assert.equal(state.phase, "complete");
    assert.equal(state.run.justUnlockedChallenge, false);
});

test("Challenge mode 2+4 base swap (取舍) grants random pack and cannot be cancelled", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_CHALLENGE_SETUP" });
    state = gameReducer(state, { type: "CONFIRM_CHALLENGE_ALLOCATION", random: deterministicRandom });

    assert.equal(state.screen, "game");
    assert.equal(state.phase, "challenge-swap-pick");
    assert.equal(state.challengeSetup.systemWordIds.length, 2);
    assert.equal(isResumableState(state), true);

    // Irrevocable: CANCEL_CHALLENGE_SETUP must be ignored
    const afterCancel = gameReducer(state, { type: "CANCEL_CHALLENGE_SETUP" });
    assert.equal(afterCancel.phase, "challenge-swap-pick");

    // Cannot toggle system-locked words or punctuation
    const punctId = WORD_CATEGORIES.find((c) => c.id === "punctuation").words[0].id;
    state = gameReducer(state, { type: "TOGGLE_CHALLENGE_SWAP_WORD", wordId: state.challengeSetup.systemWordIds[0] });
    state = gameReducer(state, { type: "TOGGLE_CHALLENGE_SWAP_WORD", wordId: punctId });
    assert.equal(state.challengeSetup.selectedWordIds.length, 0);

    // Pick 4 non-system base words
    const candidates = getSwappableBaseWordIds().filter((id) => !state.challengeSetup.systemWordIds.includes(id));
    for (let i = 0; i < 4; i += 1) {
        state = gameReducer(state, { type: "TOGGLE_CHALLENGE_SWAP_WORD", wordId: candidates[i] });
    }
    assert.equal(state.challengeSetup.selectedWordIds.length, 4);

    // 5th pick rejected
    state = gameReducer(state, { type: "TOGGLE_CHALLENGE_SWAP_WORD", wordId: candidates[4] });
    assert.equal(state.challengeSetup.selectedWordIds.length, 4);

    // Confirm swap -> disables 6 base words and grants 1 pack
    state = gameReducer(state, { type: "CONFIRM_CHALLENGE_SWAP", random: deterministicRandom });
    assert.equal(state.phase, "challenge-swap-reveal");
    assert.equal(state.run.constraints.disabledWordIds.length, 6);
    assert.equal(state.run.ownedPackIds.length, 1);
    assert.ok(WORD_PACK_CATALOG.some((p) => p.id === state.challengeSetup.grantedPackId));
    assert.equal(isResumableState(state), true);

    // Enter run
    state = gameReducer(state, { type: "ENTER_CHALLENGE_RUN" });
    assert.equal(state.phase, "compose");
    assert.equal(state.challengeSetup, null);
    assert.equal(state.run.mode, "challenge");
    assert.equal(state.run.health, 3);
    assert.equal(state.run.skips, 3);
    assert.equal(state.run.bandwidth, 60);
});

test("Host mode supports custom targets, stats/level resize, pack/constraint toggles, manual 5-guess judge, and early finish", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_RUN", mode: "host", random: deterministicRandom });
    assert.equal(state.run.mode, "host");
    assert.equal(state.run.hostPoolMode, "normal");
    assert.equal(state.run.levels.length, 10);
    assert.ok(state.run.levels.every((l) => TARGET_POOL_SET.has(l.concept)));

    // Switch host pool between 341 normal and 541 challenge
    state = gameReducer(state, { type: "HOST_SET_POOL_MODE", poolMode: "challenge", random: deterministicRandom });
    assert.equal(state.run.hostPoolMode, "challenge");
    state = gameReducer(state, { type: "HOST_RANDOM_TARGET", random: () => 0.99 });
    assert.ok(CHALLENGE_TARGET_POOL_SET.has(state.run.levels[0].concept));

    state = gameReducer(state, { type: "HOST_SET_POOL_MODE", poolMode: "normal", random: deterministicRandom });
    assert.equal(state.run.hostPoolMode, "normal");
    state = gameReducer(state, { type: "HOST_RANDOM_TARGET", random: () => 0.99 });
    assert.ok(TARGET_POOL_SET.has(state.run.levels[0].concept));

    // 1. Set a custom target outside the 541 pool
    state = gameReducer(state, { type: "HOST_SET_TARGET", concept: "喵", gloss: "meow" });
    assert.equal(state.run.levels[0].concept, "喵");
    assert.equal(state.run.levels[0].gloss, "meow");
    assert.equal(isResumableState(state), true);

    // 2. Update resources & resize total levels to 6
    state = gameReducer(state, {
        type: "HOST_UPDATE_RESOURCES",
        health: 7,
        skips: 2,
        bandwidth: 45,
        levelCount: 6,
        random: deterministicRandom
    });
    assert.equal(state.run.health, 7);
    assert.equal(state.run.skips, 2);
    assert.equal(state.run.bandwidth, 45);
    assert.equal(state.run.levels.length, 6);
    assert.equal(state.run.progress.length, 6);

    // 3. Toggle word pack on and off
    state = gameReducer(state, { type: "HOST_TOGGLE_PACK", packId: "wuxing" });
    assert.ok(state.run.ownedPackIds.includes("wuxing"));
    state = gameReducer(state, { type: "HOST_TOGGLE_PACK", packId: "wuxing" });
    assert.equal(state.run.ownedPackIds.includes("wuxing"), false);

    // 4. Constraints: repetition cap, guess rank, disabled word toggle & clear
    state = gameReducer(state, {
        type: "HOST_SET_CONSTRAINTS",
        maxWordUses: 2,
        maxGuessRank: 3,
        toggleDisabledWordId: sampleWordId
    });
    assert.equal(state.run.constraints.maxWordUses, 2);
    assert.equal(state.run.constraints.maxGuessRank, 3);
    assert.ok(state.run.constraints.disabledWordIds.includes(sampleWordId));

    state = gameReducer(state, { type: "HOST_SET_CONSTRAINTS", clearDisabled: true });
    assert.equal(state.run.constraints.disabledWordIds.length, 0);

    // 5. Manual 5-guess judge with waived bandwidth (hit at rank #2 within Top 3)
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId2 });
    state = gameReducer(state, {
        type: "HOST_MANUAL_EVALUATE",
        guesses: ["猫", "喵", "狗", "", ""],
        waiveBandwidth: true
    });
    assert.equal(state.phase, "result");
    assert.equal(state.result.status, "success");
    assert.equal(state.run.bandwidth, 45); // waived
    assert.equal(state.run.cleared, 1);
    assert.deepEqual(state.result.guesses, ["猫", "喵", "狗", "×", "×"]);

    // 6. Early finish transitions cleanly to summary
    state = gameReducer(state, { type: "HOST_FINISH_RUN" });
    assert.equal(state.screen, "summary");
    assert.equal(state.phase, "complete");
    assert.equal(state.run.completedLevels.length, 1);
});

test("Sandbox AI preview verification evaluates guesses without deducting resources or advancing flow", () => {
    let state = gameReducer(INITIAL_STATE, { type: "START_RUN", mode: "host", random: deterministicRandom });
    const target = state.run.levels[0].concept;
    state = gameReducer(state, { type: "ADD_WORD", wordId: "base-quality-0" });
    state = gameReducer(state, { type: "ADD_WORD", wordId: "base-people-things-4" });
    const beforeRun = { ...state.run };

    // Verify AI hit in previewOnly mode
    state = gameReducer(state, { type: "SUBMIT_STARTED", previewOnly: true });
    assert.equal(state.phase, "evaluating");
    state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: [target, "伪", "空", "满", "缺"], previewOnly: true });
    assert.equal(state.phase, "result");
    assert.equal(state.result.status, "success");
    assert.equal(state.result.previewOnly, true);
    assert.equal(state.run.bandwidth, beforeRun.bandwidth);
    assert.equal(state.run.health, beforeRun.health);
    assert.equal(state.run.attempts, beforeRun.attempts);
    assert.equal(state.run.wordsTransmitted, beforeRun.wordsTransmitted);
    assert.equal(state.run.cleared, beforeRun.cleared);
    assert.equal(state.run.progress[0], "pending");

    // Continuing returns straight to compose on the same level and draft (no reward/rest)
    state = gameReducer(state, { type: "CONTINUE_RESULT" });
    assert.equal(state.phase, "compose");
    assert.equal(state.run.levelIndex, 0);
    assert.equal(state.encounter.draft.length, 2);

    // Verify AI miss in previewOnly mode does not lose health or bandwidth
    const wrong = target === "伪" ? "空" : "伪";
    state = gameReducer(state, { type: "SUBMIT_STARTED", previewOnly: true });
    state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: [wrong, "满", "缺", "停", "静"], previewOnly: true });
    assert.equal(state.result.status, "failure");
    assert.equal(state.result.previewOnly, true);
    assert.equal(state.run.health, beforeRun.health);
    assert.equal(state.run.bandwidth, beforeRun.bandwidth);
    state = gameReducer(state, { type: "CONTINUE_RESULT" });
    assert.equal(state.phase, "compose");
});

test("Developer mode enables console target/resource/pack controls in normal and challenge runs", () => {
    let normal = gameReducer(INITIAL_STATE, { type: "START_RUN", mode: "normal", random: deterministicRandom });
    const origNormalTarget = normal.run.levels[0].concept;
    // Without devMode, console actions are ignored on normal mode
    normal = gameReducer(normal, { type: "HOST_SET_TARGET", concept: "梦", gloss: "dream" });
    assert.equal(normal.run.levels[0].concept, origNormalTarget);

    // With devMode: true, normal mode allows changing target, resources, and packs
    normal = gameReducer(normal, { type: "HOST_SET_TARGET", concept: "梦", gloss: "dream", devMode: true });
    assert.equal(normal.run.levels[0].concept, "梦");
    normal = gameReducer(normal, { type: "HOST_TOGGLE_PACK", packId: "wuxing", devMode: true });
    assert.ok(normal.run.ownedPackIds.includes("wuxing"));
    assert.equal(isResumableState(normal), true);

    // Challenge mode with devMode: true
    let chal = gameReducer(INITIAL_STATE, { type: "START_CHALLENGE_SETUP" });
    chal = gameReducer(chal, { type: "CONFIRM_CHALLENGE_ALLOCATION", random: deterministicRandom });
    chal = gameReducer(chal, { type: "SKIP_CHALLENGE_SWAP" });
    chal = gameReducer(chal, { type: "HOST_SET_TARGET", concept: "喵", gloss: "meow", devMode: true });
    assert.equal(chal.run.levels[0].concept, "喵");
    assert.equal(isResumableState(chal), true);
});

test("Developer passcode SHA-256 hashing and pure-JS fallback match Node crypto", async () => {
    for (const sample of ["", "abc", "简而言之", "0123456789".repeat(12)]) {
        const expected = createHash("sha256").update(sample, "utf8").digest("hex");
        assert.equal(sha256FallbackHex(sample), expected);
        assert.equal(await sha256Hex(sample), expected);
    }
    assert.match(DEV_PASSCODE_SHA256, /^[0-9a-f]{64}$/);
    assert.equal(await verifyDevPasscode(""), false);
    assert.equal(await verifyDevPasscode("wrong-passcode"), false);
});

test("Practice restricted sandbox blocks manual judge and enforces 6 req/min AI rate limit", () => {
    let state = gameReducer(INITIAL_STATE, {
        type: "START_RUN",
        mode: "host",
        sandboxRestricted: true,
        random: deterministicRandom
    });
    assert.equal(state.run.sandboxRestricted, true);

    // Manual guess entry is rejected in restricted sandbox
    state = gameReducer(state, { type: "ADD_WORD", wordId: sampleWordId });
    const afterManual = gameReducer(state, {
        type: "HOST_MANUAL_EVALUATE",
        guesses: [state.run.levels[0].concept, "×", "×", "×", "×"],
        waiveBandwidth: true
    });
    assert.equal(afterManual, state);
    assert.equal(afterManual.phase, "compose");

    // 6 requests within 60s are allowed; 7th is blocked with retryAfterSec; expires cleanly after 60s
    const t0 = 1_000_000;
    const ts = [t0, t0 + 5_000, t0 + 10_000, t0 + 15_000, t0 + 20_000];
    assert.equal(checkPracticeAiRateLimit(ts, t0 + 25_000).allowed, true);
    assert.equal(checkPracticeAiRateLimit(ts, t0 + 25_000).remaining, 1);

    const tsFull = [...ts, t0 + 25_000];
    assert.equal(tsFull.length, PRACTICE_AI_RATE_LIMIT);
    const blocked = checkPracticeAiRateLimit(tsFull, t0 + 30_000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.retryAfterSec, 30);

    const recovered = checkPracticeAiRateLimit(tsFull, t0 + 60_001);
    assert.equal(recovered.allowed, true);
    assert.equal(recovered.remaining, 1);
});
