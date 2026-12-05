import {
    REWARD_CATALOG,
    RUN_CONFIG,
    WORD_CATEGORIES,
    WORD_PACK_CATALOG,
    WORDS_BY_ID,
    createLevelSequence,
    createReplacementLevel,
    createWordPackOffers,
    getLevelCount,
    getTargetPool,
    getUnlockedPackWords,
    getWordPack
} from "./words.js";

export const SAVE_STORAGE_KEY = "minimal-chinese:run-state:v1";
export const META_STORAGE_KEY = "minimal-chinese:meta:v1";

export const CHALLENGE_POINT_BUDGET = 12;
export const CHALLENGE_DEFAULT_ALLOCATION = Object.freeze({
    healthPoints: 3,
    skipPoints: 3,
    bandwidthPoints: 6
});
export const CHALLENGE_SWAP_SYSTEM_COUNT = 2;
export const CHALLENGE_SWAP_PLAYER_COUNT = 4;
export const CHALLENGE_SETUP_PHASES = Object.freeze([
    "challenge-allocate",
    "challenge-swap-pick",
    "challenge-swap-reveal"
]);

export const INITIAL_STATE = Object.freeze({
    screen: "start",
    phase: "compose",
    run: null,
    encounter: null,
    challengeSetup: null,
    exchange: null,
    penalty: null,
    result: null,
    error: ""
});

export function getSwappableBaseWordIds() {
    return WORD_CATEGORIES
        .filter((category) => category.id !== "punctuation")
        .flatMap((category) => category.words.map((word) => word.id));
}

export function createEncounter() {
    return {
        draft: [],
        latestGuesses: []
    };
}

export function createRun(
    random = Math.random,
    {
        mode = "normal",
        startingHealth = RUN_CONFIG.startingHealth,
        startingSkips = RUN_CONFIG.startingSkips,
        startingBandwidth = RUN_CONFIG.startingBandwidth,
        disabledWordIds = [],
        ownedPackIds = []
    } = {}
) {
    const runMode = mode === "challenge" ? "challenge" : "normal";
    const levels = createLevelSequence({
        randomize: RUN_CONFIG.randomizeLevels,
        random,
        mode: runMode
    });
    return {
        mode: runMode,
        levels,
        levelIndex: 0,
        health: startingHealth,
        skips: startingSkips,
        bandwidth: startingBandwidth,
        cleared: 0,
        completedLevels: [],
        failedLevel: null,
        justUnlockedChallenge: false,
        replaced: 0,
        attempts: 0,
        wordsTransmitted: 0,
        bonusRewardId: null,
        ownedPackIds: [...ownedPackIds],
        packAcquiredLevels: {},
        packPurchaseCounts: {
            health: 0,
            skips: 0,
            bandwidth: 0
        },
        penaltyCounts: {
            "lexicon-loss": 0,
            "repetition-cap": 0,
            "signal-precision": 0
        },
        constraints: {
            disabledWordIds: [...disabledWordIds],
            maxWordUses: null,
            maxGuessRank: 5
        },
        seenLevelIds: levels.map((level) => level.id),
        progress: Array(levels.length).fill("pending")
    };
}

export function getPenaltyPreview(run, penaltyId) {
    const selectionCount = run.penaltyCounts[penaltyId] || 0;
    const nextLevel = selectionCount + 1;

    if (penaltyId === "lexicon-loss") {
        const value = nextLevel;
        return {
            available: true,
            level: nextLevel,
            value,
            parts: ["从随机三组字中选一组，永久禁用 ", String(value), " 个字。"]
        };
    }

    if (penaltyId === "repetition-cap") {
        const value = RUN_CONFIG.wordUseLimits[selectionCount];
        return {
            available: value !== undefined,
            level: nextLevel,
            value: value ?? RUN_CONFIG.wordUseLimits[RUN_CONFIG.wordUseLimits.length - 1],
            parts: value === undefined ? [] : ["单次描述中任意单字最多出现 ", String(value), " 次。"]
        };
    }

    if (penaltyId === "signal-precision") {
        const value = RUN_CONFIG.guessRankLimits[selectionCount];
        return {
            available: value !== undefined,
            level: nextLevel,
            value: value ?? RUN_CONFIG.guessRankLimits[RUN_CONFIG.guessRankLimits.length - 1],
            parts: value === undefined
                ? []
                : value === 1
                    ? ["AI 须在第 ", "1", " 猜直接命中目标字。"]
                    : ["AI 须在前 ", String(value), " 猜内命中目标字。"]
        };
    }

    return { available: false, level: nextLevel, value: null, parts: [] };
}

function shuffle(values, random = Math.random) {
    const shuffled = [...values];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(random() * (index + 1));
        [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
    }
    return shuffled;
}

export function createWordLossGroups(run, groupSize, random = Math.random) {
    const packWords = getUnlockedPackWords(run.ownedPackIds);
    const disabled = new Set(run.constraints.disabledWordIds);
    const availableWordIds = [
        ...WORD_CATEGORIES.flatMap((category) => category.words.map((word) => word.id)),
        ...packWords.map((word) => word.id)
    ].filter((wordId) => !disabled.has(wordId));

    if (availableWordIds.length < groupSize) return [];

    const shuffledIds = shuffle(availableWordIds, random);
    if (shuffledIds.length >= groupSize * 3) {
        return Array.from({ length: 3 }, (_, index) =>
            shuffledIds.slice(index * groupSize, (index + 1) * groupSize)
        );
    }

    return Array.from({ length: 3 }, () =>
        shuffle(availableWordIds, random).slice(0, groupSize)
    );
}

export function getWordPackCost(run, resource) {
    const baseCost = RUN_CONFIG.wordPackBaseCosts[resource];
    const priorPurchases = run.packPurchaseCounts[resource] || 0;
    return baseCost * (priorPurchases + 1);
}

export function canAffordWordPack(run, resource) {
    const cost = getWordPackCost(run, resource);
    if (resource === "health") {
        return run.health - cost >= 1;
    }
    return run[resource] >= cost;
}

function replaceFuturePackConflicts(run, ownedPackIds, random = Math.random, startIndex = run.levelIndex + 1) {
    const forbiddenConcepts = getUnlockedPackWords(ownedPackIds).map((word) => word.text);
    const forbidden = new Set(forbiddenConcepts);
    const levels = [...run.levels];
    const seenLevelIds = [...run.seenLevelIds];

    for (let index = startIndex; index < levels.length; index += 1) {
        if (!forbidden.has(levels[index].concept)) continue;
        const replacement = createReplacementLevel(seenLevelIds, random, forbiddenConcepts, run.mode);
        if (!replacement) continue;
        levels[index] = replacement;
        seenLevelIds.push(replacement.id);
    }

    return {
        ...run,
        levels,
        seenLevelIds
    };
}

export function validateDraft(run, draft) {
    if (run.constraints.maxWordUses) {
        const counts = new Map();
        for (const wordId of draft) {
            const nextCount = (counts.get(wordId) || 0) + 1;
            if (nextCount > run.constraints.maxWordUses) {
                return `受「去重」诅咒影响，每个字在单次描述中最多出现 ${run.constraints.maxWordUses} 次。`;
            }
            counts.set(wordId, nextCount);
        }
    }
    return "";
}

export function getBandwidthCost(_run, wordCount) {
    return wordCount;
}

export function normalizeTerm(value) {
    return String(value ?? "")
        .trim()
        .replace(/[\s。！？，、；：“”‘’（）()[\]{}.!?,;:"']/g, "");
}

export function findMatchingGuess(level, guesses, maxGuessRank = 5) {
    const answers = level.acceptedAnswers.map(normalizeTerm);
    return guesses.slice(0, maxGuessRank).find((guess) => answers.includes(normalizeTerm(guess))) || null;
}

function resetEncounter(state, run) {
    return {
        ...state,
        phase: "compose",
        run,
        encounter: createEncounter(),
        challengeSetup: null,
        exchange: null,
        penalty: null,
        result: null,
        error: ""
    };
}

function finishRun(state, run, { justUnlockedChallenge = false } = {}) {
    return {
        ...state,
        screen: "summary",
        phase: "complete",
        run: {
            ...run,
            justUnlockedChallenge: Boolean(justUnlockedChallenge)
        },
        encounter: null,
        challengeSetup: null,
        exchange: null,
        penalty: null,
        result: null,
        error: ""
    };
}

function openRewardStage(state, run, random = Math.random) {
    // Bonus double reward activates after clearing levels 5 through 9 (indices 4..8)
    const bonusRewardId = run.levelIndex >= 4
        ? REWARD_CATALOG[Math.floor(random() * REWARD_CATALOG.length)].id
        : null;
    return {
        ...state,
        phase: "reward",
        run: { ...run, bonusRewardId },
        result: null,
        error: ""
    };
}

export function getRewardAmount(run, reward) {
    return reward.amount * (run?.bonusRewardId === reward.id ? 2 : 1);
}

function openPenaltyStage(state, run) {
    return {
        ...state,
        phase: "penalty",
        run,
        exchange: null,
        penalty: {
            wordLossGroups: [],
            groupSize: 0
        },
        result: null,
        error: ""
    };
}

function advanceLevel(state, run) {
    if (run.levelIndex >= run.levels.length - 1) {
        return finishRun(state, run);
    }

    const nextRun = { ...run, levelIndex: run.levelIndex + 1 };
    if (nextRun.bandwidth <= 0) {
        const failedTarget = nextRun.levels[nextRun.levelIndex];
        const failedRun = {
            ...nextRun,
            failedLevel: {
                levelNumber: nextRun.levelIndex + 1,
                target: failedTarget.concept,
                gloss: failedTarget.gloss,
                words: [],
                guesses: ["×", "×", "×", "×", "×"],
                matchIndex: -1,
                maxGuessRank: nextRun.constraints.maxGuessRank || 5,
                failed: true
            }
        };
        return {
            ...finishRun(state, failedRun),
            phase: "failed",
            result: { status: "failure", reason: "bandwidth" }
        };
    }
    return resetEncounter(state, nextRun);
}

export function gameReducer(state, action) {
    const random = action.random || Math.random;

    switch (action.type) {
        case "START_RUN":
            return {
                screen: "game",
                phase: "compose",
                run: createRun(random, {
                    mode: action.mode || "normal",
                    startingHealth: action.startingHealth,
                    startingSkips: action.startingSkips,
                    startingBandwidth: action.startingBandwidth,
                    disabledWordIds: action.disabledWordIds,
                    ownedPackIds: action.ownedPackIds
                }),
                encounter: createEncounter(),
                challengeSetup: null,
                exchange: null,
                penalty: null,
                result: null,
                error: ""
            };

        case "START_CHALLENGE_SETUP": {
            const fromAbandon = Boolean(action.fromAbandon);
            return {
                ...state,
                screen: fromAbandon ? "start" : state.screen,
                phase: "challenge-allocate",
                run: fromAbandon ? null : state.run,
                encounter: fromAbandon ? null : state.encounter,
                challengeSetup: {
                    ...CHALLENGE_DEFAULT_ALLOCATION,
                    systemWordIds: [],
                    selectedWordIds: [],
                    grantedPackId: null,
                    previousPhase: fromAbandon ? "compose" : state.phase
                },
                exchange: null,
                penalty: null,
                result: null,
                error: ""
            };
        }

        case "ADJUST_CHALLENGE_POINTS": {
            if (state.phase !== "challenge-allocate" || !state.challengeSetup) return state;
            const { stat, delta } = action;
            const mins = { healthPoints: 1, skipPoints: 0, bandwidthPoints: 1 };
            if (!(stat in mins) || (delta !== 1 && delta !== -1)) return state;
            const setup = state.challengeSetup;
            const used = setup.healthPoints + setup.skipPoints + setup.bandwidthPoints;
            if (delta > 0 && used >= CHALLENGE_POINT_BUDGET) return state;
            const nextValue = setup[stat] + delta;
            if (nextValue < mins[stat]) return state;
            return {
                ...state,
                challengeSetup: {
                    ...setup,
                    [stat]: nextValue
                },
                error: ""
            };
        }

        case "RESET_CHALLENGE_POINTS": {
            if (state.phase !== "challenge-allocate" || !state.challengeSetup) return state;
            return {
                ...state,
                challengeSetup: {
                    ...state.challengeSetup,
                    ...CHALLENGE_DEFAULT_ALLOCATION
                },
                error: ""
            };
        }

        case "CONFIRM_CHALLENGE_ALLOCATION": {
            if (state.phase !== "challenge-allocate" || !state.challengeSetup) return state;
            const { healthPoints, skipPoints, bandwidthPoints } = state.challengeSetup;
            if (
                healthPoints < 1
                || skipPoints < 0
                || bandwidthPoints < 1
                || healthPoints + skipPoints + bandwidthPoints !== CHALLENGE_POINT_BUDGET
            ) {
                return { ...state, error: `请将 ${CHALLENGE_POINT_BUDGET} 点全部分配完毕。` };
            }
            const swappable = getSwappableBaseWordIds();
            const systemWordIds = shuffle(swappable, random).slice(0, CHALLENGE_SWAP_SYSTEM_COUNT);
            const run = createRun(random, {
                mode: "challenge",
                startingHealth: healthPoints,
                startingSkips: skipPoints,
                startingBandwidth: bandwidthPoints * 10
            });
            return {
                screen: "game",
                phase: "challenge-swap-pick",
                run,
                encounter: createEncounter(),
                challengeSetup: {
                    healthPoints,
                    skipPoints,
                    bandwidthPoints,
                    systemWordIds,
                    selectedWordIds: [],
                    grantedPackId: null
                },
                exchange: null,
                penalty: null,
                result: null,
                error: ""
            };
        }

        case "CANCEL_CHALLENGE_SETUP": {
            if (state.phase !== "challenge-allocate") {
                return state;
            }
            return {
                ...state,
                phase: state.challengeSetup?.previousPhase || "compose",
                challengeSetup: null,
                error: ""
            };
        }

        case "SKIP_CHALLENGE_SWAP": {
            if (state.phase !== "challenge-swap-pick" || !state.run) return state;
            return {
                ...state,
                phase: "compose",
                challengeSetup: null,
                error: ""
            };
        }

        case "TOGGLE_CHALLENGE_SWAP_WORD": {
            if (state.phase !== "challenge-swap-pick" || !state.challengeSetup) return state;
            const wordId = action.wordId;
            const swappableSet = new Set(getSwappableBaseWordIds());
            if (!swappableSet.has(wordId)) return state;
            if (state.challengeSetup.systemWordIds.includes(wordId)) return state;
            const selected = state.challengeSetup.selectedWordIds;
            const exists = selected.includes(wordId);
            if (exists) {
                return {
                    ...state,
                    challengeSetup: {
                        ...state.challengeSetup,
                        selectedWordIds: selected.filter((id) => id !== wordId)
                    },
                    error: ""
                };
            }
            if (selected.length >= CHALLENGE_SWAP_PLAYER_COUNT) {
                return { ...state, error: `只需自选 ${CHALLENGE_SWAP_PLAYER_COUNT} 个基础字。` };
            }
            return {
                ...state,
                challengeSetup: {
                    ...state.challengeSetup,
                    selectedWordIds: [...selected, wordId]
                },
                error: ""
            };
        }

        case "CONFIRM_CHALLENGE_SWAP": {
            if (state.phase !== "challenge-swap-pick" || !state.challengeSetup || !state.run) return state;
            const { systemWordIds, selectedWordIds } = state.challengeSetup;
            if (
                systemWordIds.length !== CHALLENGE_SWAP_SYSTEM_COUNT
                || selectedWordIds.length !== CHALLENGE_SWAP_PLAYER_COUNT
            ) {
                return { ...state, error: `请再自选 ${CHALLENGE_SWAP_PLAYER_COUNT - selectedWordIds.length} 个基础字。` };
            }
            const pack = WORD_PACK_CATALOG[Math.floor(random() * WORD_PACK_CATALOG.length)];
            if (!pack) return state;
            const disabledWordIds = [...new Set([...systemWordIds, ...selectedWordIds])];
            const ownedPackIds = [pack.id];
            const updatedRun = replaceFuturePackConflicts(
                {
                    ...state.run,
                    ownedPackIds,
                    packAcquiredLevels: { [pack.id]: 0 },
                    constraints: {
                        ...state.run.constraints,
                        disabledWordIds
                    }
                },
                ownedPackIds,
                random,
                0
            );
            return {
                ...state,
                phase: "challenge-swap-reveal",
                run: updatedRun,
                challengeSetup: {
                    ...state.challengeSetup,
                    grantedPackId: pack.id
                },
                error: ""
            };
        }

        case "ENTER_CHALLENGE_RUN": {
            if (state.phase !== "challenge-swap-reveal" || !state.run) return state;
            return {
                ...state,
                phase: "compose",
                challengeSetup: null,
                error: ""
            };
        }

        case "RETURN_START":
            return {
                ...INITIAL_STATE
            };

        case "RESTORE_STATE":
            return action.state || INITIAL_STATE;

        case "ADD_WORD": {
            if (state.screen !== "game" || state.phase !== "compose") return state;
            if (!WORDS_BY_ID.has(action.wordId)) return state;
            if (state.run.constraints.disabledWordIds.includes(action.wordId)) {
                return { ...state, error: "该字已被「失语」诅咒永久禁用。" };
            }
            const nextDraft = [...state.encounter.draft, action.wordId];
            if (getBandwidthCost(state.run, nextDraft.length) > state.run.bandwidth) {
                return { ...state, error: "剩余字数配额不足。" };
            }
            const ruleViolation = validateDraft(state.run, nextDraft);
            if (ruleViolation) {
                return { ...state, error: ruleViolation };
            }
            return {
                ...state,
                encounter: {
                    ...state.encounter,
                    draft: nextDraft
                },
                error: ""
            };
        }

        case "REMOVE_WORD":
            if (state.phase !== "compose") return state;
            return {
                ...state,
                encounter: {
                    ...state.encounter,
                    draft: state.encounter.draft.filter((_, index) => index !== action.index)
                },
                error: ""
            };

        case "MOVE_WORD": {
            if (state.phase !== "compose") return state;
            const draft = [...state.encounter.draft];
            if (
                action.fromIndex < 0 || action.fromIndex >= draft.length
                || action.toIndex < 0 || action.toIndex >= draft.length
            ) {
                return state;
            }
            const [wordId] = draft.splice(action.fromIndex, 1);
            draft.splice(action.toIndex, 0, wordId);
            return {
                ...state,
                encounter: { ...state.encounter, draft }
            };
        }

        case "CLEAR_DRAFT":
            if (state.phase !== "compose") return state;
            return {
                ...state,
                encounter: { ...state.encounter, draft: [] },
                error: ""
            };

        case "SET_ERROR":
            return { ...state, error: action.message || "" };

        case "SUBMIT_STARTED":
            if (
                state.screen !== "game"
                || state.phase !== "compose"
                || !state.encounter.draft.length
                || state.encounter.draft.length > state.run.bandwidth
            ) {
                return state;
            }
            return { ...state, phase: "evaluating", error: "" };

        case "SUBMIT_FAILED":
            if (state.phase !== "evaluating") return state;
            return { ...state, phase: "compose", error: action.message || "AI 请求失败。" };

        case "EVALUATION_RECEIVED": {
            if (state.phase !== "evaluating") return state;
            const guesses = Array.from({ length: 5 }, (_, i) => action.guesses?.[i] || "×");
            const level = state.run.levels[state.run.levelIndex];
            const maxGuessRank = state.run.constraints.maxGuessRank || 5;
            const matchingGuess = findMatchingGuess(level, guesses, maxGuessRank);
            const displayedMatch = findMatchingGuess(level, guesses, 5);
            const wordCount = state.encounter.draft.length;
            const cost = getBandwidthCost(state.run, wordCount);
            const progress = [...state.run.progress];
            const baseRun = {
                ...state.run,
                bandwidth: state.run.bandwidth - cost,
                attempts: state.run.attempts + 1,
                wordsTransmitted: state.run.wordsTransmitted + wordCount
            };

            if (matchingGuess) {
                progress[state.run.levelIndex] = "cleared";
                return {
                    ...state,
                    phase: "result",
                    run: {
                        ...baseRun,
                        cleared: baseRun.cleared + 1,
                        completedLevels: [
                            ...baseRun.completedLevels,
                            {
                                levelNumber: state.run.levelIndex + 1,
                                target: level.concept,
                                gloss: level.gloss,
                                words: state.encounter.draft.map((id) => WORDS_BY_ID.get(id)?.text || id),
                                guesses,
                                matchIndex: guesses.indexOf(matchingGuess),
                                maxGuessRank
                            }
                        ],
                        progress
                    },
                    encounter: { ...state.encounter, latestGuesses: guesses },
                    result: {
                        status: "success",
                        guess: matchingGuess,
                        guesses,
                        matchedGuess: matchingGuess,
                        maxGuessRank
                    },
                    error: ""
                };
            }

            const health = baseRun.health - 1;
            const failedRun = { ...baseRun, health };
            const noResources = failedRun.bandwidth < getBandwidthCost(failedRun, 1);

            if (health <= 0 || noResources) {
                progress[state.run.levelIndex] = "failed";
                const failedLevel = {
                    levelNumber: state.run.levelIndex + 1,
                    target: level.concept,
                    gloss: level.gloss,
                    words: state.encounter.draft.map((id) => WORDS_BY_ID.get(id)?.text || id),
                    guesses,
                    matchIndex: displayedMatch ? guesses.indexOf(displayedMatch) : -1,
                    maxGuessRank,
                    failed: true
                };
                return {
                    ...state,
                    screen: "game",
                    phase: "result",
                    run: { ...failedRun, progress, failedLevel },
                    encounter: { ...state.encounter, latestGuesses: guesses },
                    result: {
                        status: "failure",
                        guess: guesses[0] || "×",
                        guesses,
                        matchedGuess: displayedMatch,
                        maxGuessRank,
                        reason: health <= 0 ? "health" : "bandwidth"
                    },
                    error: ""
                };
            }

            return {
                ...state,
                phase: "result",
                run: failedRun,
                encounter: { ...state.encounter, latestGuesses: guesses },
                result: {
                    status: "failure",
                    guess: guesses[0] || "×",
                    guesses,
                    matchedGuess: displayedMatch,
                    maxGuessRank
                },
                error: ""
            };
        }

        case "CONTINUE_RESULT":
            if (state.phase !== "result") return state;
            if (state.result?.status === "success") {
                if (state.run.levelIndex >= state.run.levels.length - 1) {
                    const justUnlockedChallenge = state.run.mode === "normal"
                        && action.wasChallengeUnlocked === false;
                    return finishRun(state, state.run, { justUnlockedChallenge });
                }
                // Challenge mode Level 10 (index 9): show "进入终局" modal at the rest node
                if (
                    state.run.mode === "challenge"
                    && state.run.levelIndex === RUN_CONFIG.levelCount - 1
                ) {
                    return {
                        ...state,
                        phase: "finale-intro",
                        result: null,
                        error: ""
                    };
                }
                // Challenge mode Levels 11..14 (indices 10..13): advance directly without rest
                if (
                    state.run.mode === "challenge"
                    && state.run.levelIndex >= RUN_CONFIG.levelCount
                ) {
                    return advanceLevel(state, state.run);
                }
                return openRewardStage(state, state.run, random);
            }
            if (state.result?.reason) {
                return {
                    ...state,
                    screen: "summary",
                    phase: "failed",
                    encounter: null,
                    exchange: null,
                    penalty: null
                };
            }
            return { ...state, phase: "compose", result: null, error: "" };

        case "ENTER_FINALE":
            if (state.phase !== "finale-intro" || !state.run) return state;
            return advanceLevel(state, state.run);

        case "CHOOSE_REWARD": {
            const reward = REWARD_CATALOG.find((item) => item.id === action.rewardId);
            if (!reward || state.phase !== "reward") return state;
            const run = {
                ...state.run,
                [reward.resource]: state.run[reward.resource] + getRewardAmount(state.run, reward),
                bonusRewardId: null
            };

            if (RUN_CONFIG.wordPackShopEnabled) {
                return {
                    ...state,
                    phase: "word-pack-shop",
                    run,
                    exchange: {
                        offers: createWordPackOffers(run.ownedPackIds, random)
                    },
                    result: null,
                    error: ""
                };
            }

            return advanceLevel(state, run);
        }

        case "BUY_WORD_PACK": {
            if (state.phase !== "word-pack-shop") return state;
            const offer = state.exchange?.offers.find((item) => item.packId === action.packId);
            const pack = getWordPack(action.packId);
            if (!offer || !pack || state.run.ownedPackIds.includes(pack.id)) return state;

            const cost = getWordPackCost(state.run, offer.resource);
            if (!canAffordWordPack(state.run, offer.resource)) {
                const label = offer.resource === "health"
                    ? "生命不足（购买后至少需保留 1 点生命）。"
                    : offer.resource === "skips"
                        ? "换题次数不足。"
                        : "字数配额不足。";
                return { ...state, error: label };
            }

            const ownedPackIds = [...state.run.ownedPackIds, pack.id];
            const purchasedRun = {
                ...state.run,
                [offer.resource]: state.run[offer.resource] - cost,
                ownedPackIds,
                packAcquiredLevels: {
                    ...state.run.packAcquiredLevels,
                    [pack.id]: state.run.levelIndex + 1
                },
                packPurchaseCounts: {
                    ...state.run.packPurchaseCounts,
                    [offer.resource]: state.run.packPurchaseCounts[offer.resource] + 1
                }
            };

            return openPenaltyStage(
                state,
                replaceFuturePackConflicts(purchasedRun, ownedPackIds, random)
            );
        }

        case "LEAVE_WORD_PACK_SHOP":
            if (state.phase !== "word-pack-shop") return state;
            return openPenaltyStage(state, state.run);

        case "CHOOSE_PENALTY": {
            if (state.phase !== "penalty") return state;
            const preview = getPenaltyPreview(state.run, action.penaltyId);
            if (!preview.available) return state;

            if (action.penaltyId === "lexicon-loss") {
                const wordLossGroups = createWordLossGroups(state.run, preview.value, random);
                if (wordLossGroups.length !== 3) {
                    return { ...state, error: "当前可用字数不足以触发失语。" };
                }
                return {
                    ...state,
                    phase: "word-loss",
                    penalty: {
                        wordLossGroups,
                        groupSize: preview.value
                    },
                    error: ""
                };
            }

            if (action.penaltyId === "repetition-cap") {
                const run = {
                    ...state.run,
                    penaltyCounts: {
                        ...state.run.penaltyCounts,
                        "repetition-cap": state.run.penaltyCounts["repetition-cap"] + 1
                    },
                    constraints: {
                        ...state.run.constraints,
                        maxWordUses: preview.value
                    }
                };
                return advanceLevel(state, run);
            }

            if (action.penaltyId === "signal-precision") {
                const run = {
                    ...state.run,
                    penaltyCounts: {
                        ...state.run.penaltyCounts,
                        "signal-precision": state.run.penaltyCounts["signal-precision"] + 1
                    },
                    constraints: {
                        ...state.run.constraints,
                        maxGuessRank: preview.value
                    }
                };
                return advanceLevel(state, run);
            }

            return state;
        }

        case "CHOOSE_WORD_LOSS_GROUP": {
            if (state.phase !== "word-loss") return state;
            const selectedGroup = state.penalty?.wordLossGroups[action.groupIndex];
            if (!selectedGroup || selectedGroup.length !== state.penalty.groupSize) return state;
            const disabledWordIds = [
                ...new Set([...state.run.constraints.disabledWordIds, ...selectedGroup])
            ];
            const run = {
                ...state.run,
                penaltyCounts: {
                    ...state.run.penaltyCounts,
                    "lexicon-loss": state.run.penaltyCounts["lexicon-loss"] + 1
                },
                constraints: {
                    ...state.run.constraints,
                    disabledWordIds
                }
            };
            return advanceLevel(state, run);
        }

        case "REROLL_CONCEPT": {
            if (state.phase !== "compose" || state.run.skips <= 0) return state;
            const excludedConcepts = getUnlockedPackWords(state.run.ownedPackIds).map((word) => word.text);
            let seenLevelIds = state.run.seenLevelIds;
            let replacementLevel = createReplacementLevel(seenLevelIds, random, excludedConcepts, state.run.mode);
            if (!replacementLevel) {
                seenLevelIds = state.run.levels.map((level) => level.id);
                replacementLevel = createReplacementLevel(seenLevelIds, random, excludedConcepts, state.run.mode);
            }
            if (!replacementLevel) return state;

            const levels = [...state.run.levels];
            levels[state.run.levelIndex] = replacementLevel;
            const run = {
                ...state.run,
                levels,
                skips: state.run.skips - 1,
                replaced: state.run.replaced + 1,
                seenLevelIds: [...seenLevelIds, replacementLevel.id]
            };
            return resetEncounter(state, run);
        }

        default:
            return state;
    }
}

export function loadMetaState() {
    try {
        const raw = window.localStorage.getItem(META_STORAGE_KEY);
        if (!raw) return { challengeUnlocked: false };
        const parsed = JSON.parse(raw);
        return {
            challengeUnlocked: Boolean(parsed?.challengeUnlocked)
        };
    } catch {
        return { challengeUnlocked: false };
    }
}

export function saveMetaState(meta) {
    try {
        window.localStorage.setItem(
            META_STORAGE_KEY,
            JSON.stringify({ challengeUnlocked: Boolean(meta?.challengeUnlocked) })
        );
    } catch {
        // Ignore storage errors
    }
}

export function isResumableState(saved) {
    if (!saved || typeof saved !== "object") return false;
    if (saved.screen !== "game" || !saved.run) return false;
    if (saved.phase === "challenge-allocate") return false;
    const mode = saved.run.mode === "challenge" ? "challenge" : "normal";
    const expectedCount = getLevelCount(mode);
    if (!Array.isArray(saved.run.levels) || saved.run.levels.length !== expectedCount) return false;
    const { catalog } = getTargetPool(mode);
    const levelById = new Map(catalog.map((item) => [item.id, item]));
    return saved.run.levels.every((lvl) => lvl && levelById.has(lvl.id));
}

export function saveGameState(state) {
    try {
        if (
            !state
            || state.screen !== "game"
            || !state.run
            || state.phase === "challenge-allocate"
        ) {
            return;
        }
        const sanitized = {
            ...state,
            phase: state.phase === "evaluating" ? "compose" : state.phase,
            error: ""
        };
        window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
        // Ignore storage quota or private-mode errors
    }
}

export function loadSavedGameState() {
    try {
        const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!isResumableState(parsed)) return null;
        const mode = parsed.run.mode === "challenge" ? "challenge" : "normal";
        const { catalog } = getTargetPool(mode);
        const levelById = new Map(catalog.map((item) => [item.id, item]));
        const hydratedLevels = parsed.run.levels.map((lvl) => ({ ...levelById.get(lvl.id) }));
        const safeDraft = Array.isArray(parsed.encounter?.draft)
            ? parsed.encounter.draft.filter((id) => WORDS_BY_ID.has(id))
            : [];
        return {
            ...parsed,
            phase: parsed.phase === "evaluating" ? "compose" : parsed.phase,
            run: {
                ...parsed.run,
                mode,
                levels: hydratedLevels
            },
            encounter: parsed.encounter
                ? { ...parsed.encounter, draft: safeDraft }
                : null,
            error: ""
        };
    } catch {
        return null;
    }
}

export function clearSavedGameState() {
    try {
        window.localStorage.removeItem(SAVE_STORAGE_KEY);
    } catch {
        // Ignore storage errors
    }
}
