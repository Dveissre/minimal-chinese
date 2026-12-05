import assert from "node:assert/strict";
import test from "node:test";
import {
    INITIAL_STATE,
    canAffordWordPack,
    gameReducer,
    getPenaltyPreview,
    getWordPackCost
} from "../src/game-state.js";
import { buildGuessMessages, buildRequestPayload, isApiConfigured, parseGuessResponse } from "../src/guess-api.js";
import { WORD_CATEGORIES } from "../src/words.js";

const deterministicRandom = () => 0.1;
const sampleWordId = WORD_CATEGORIES[0].words[0].id;
const sampleWordId2 = WORD_CATEGORIES[0].words[1].id;

test("START_RUN initializes resources with calibrated 50-char quota", () => {
    const state = gameReducer(INITIAL_STATE, { type: "START_RUN", random: deterministicRandom });
    assert.equal(state.screen, "game");
    assert.equal(state.phase, "compose");
    assert.equal(state.run.health, 5);
    assert.equal(state.run.skips, 5);
    assert.equal(state.run.bandwidth, 50);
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
    assert.equal(state.run.bandwidth, 48);

    state = gameReducer(state, { type: "CONTINUE_RESULT" });
    assert.equal(state.phase, "compose");

    // 2. Successful guess
    state = gameReducer(state, { type: "SUBMIT_STARTED" });
    state = gameReducer(state, { type: "EVALUATION_RECEIVED", guesses: ["×", target, "×", "×", "×"] });
    assert.equal(state.result.status, "success");
    assert.equal(state.run.bandwidth, 46);

    // 3. Reward stage (no bonus on level 1)
    state = gameReducer(state, { type: "CONTINUE_RESULT", random: deterministicRandom });
    assert.equal(state.phase, "reward");
    assert.equal(state.run.bonusRewardId, null);

    state = gameReducer(state, { type: "CHOOSE_REWARD", rewardId: "bandwidth-15", random: deterministicRandom });
    assert.equal(state.run.bandwidth, 61);
    assert.equal(state.phase, "word-pack-shop");
    assert.equal(state.exchange.offers.length, 3);

    // 4. Buy pack with bandwidth (cost 10 -> next bandwidth pack costs 20)
    const bandwidthOffer = state.exchange.offers.find((o) => o.resource === "bandwidth");
    assert.equal(getWordPackCost(state.run, "bandwidth"), 10);
    state = gameReducer(state, { type: "BUY_WORD_PACK", packId: bandwidthOffer.packId, random: deterministicRandom });
    assert.equal(state.run.bandwidth, 51);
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

    const messages = buildGuessMessages("不能看的人");
    assert.equal(messages.length, 2);
    assert.ok(messages[0].content.includes("字池："));
    assert.ok(!messages[0].content.includes("satiated"));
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
    assert.equal(sfLow.response_format.json_schema.schema.properties.guesses.items.enum.length, 314);

    const sfOff = buildRequestPayload({ ...sfCfg, reasoningMode: "off" }, [{ role: "user", content: "hi" }]);
    assert.equal(sfOff.enable_thinking, false);
    assert.equal(sfOff.thinking_budget, undefined);

    assert.equal(isApiConfigured({ preset: "builtin", endpoint: "https://example.workers.dev" }), true);
    assert.equal(isApiConfigured({ preset: "siliconflow", endpoint: sfCfg.endpoint, model: sfCfg.model, apiKey: "" }), false);
    assert.equal(isApiConfigured({ preset: "siliconflow", endpoint: sfCfg.endpoint, model: sfCfg.model, apiKey: "sk-test" }), true);
});
