import {
    LEVEL_CATALOG,
    REWARD_CATALOG,
    RUN_CONFIG,
    WORD_CATEGORIES,
    WORDS_BY_ID,
    createLevelSequence,
    createReplacementLevel,
    createWordPackOffers,
    getUnlockedPackWords,
    getWordPack
} from "./words.js";

export const SAVE_STORAGE_KEY = "minimal-chinese:run-state:v1";

export const INITIAL_STATE = Object.freeze({
    screen: "start",
    phase: "compose",
    run: null,
    encounter: null,
    exchange: null,
    penalty: null,
    result: null,
    error: ""
});

export function createEncounter() {
    return {
        draft: [],
        latestGuesses: []
    };
}

export function createRun(random = Math.random) {
    const levels = createLevelSequence({ randomize: RUN_CONFIG.randomizeLevels, random });
    return {
        levels,
        levelIndex: 0,
        health: RUN_CONFIG.startingHealth,
        skips: RUN_CONFIG.startingSkips,
        bandwidth: RUN_CONFIG.startingBandwidth,
        cleared: 0,
        completedLevels: [],
        failedLevel: null,
        replaced: 0,
        attempts: 0,
        wordsTransmitted: 0,
        bonusRewardId: null,
        ownedPackIds: [],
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
            disabledWordIds: [],
            maxWordUses: null,
            maxGuessRank: 5
        },
        seenLevelIds: levels.map((level) => level.id),
        progress: Array(RUN_CONFIG.levelCount).fill("pending")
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

function replaceFuturePackConflicts(run, ownedPackIds, random = Math.random) {
    const forbiddenConcepts = getUnlockedPackWords(ownedPackIds).map((word) => word.text);
    const forbidden = new Set(forbiddenConcepts);
    const levels = [...run.levels];
    const seenLevelIds = [...run.seenLevelIds];

    for (let index = run.levelIndex + 1; index < levels.length; index += 1) {
        if (!forbidden.has(levels[index].concept)) continue;
        const replacement = createReplacementLevel(seenLevelIds, random, forbiddenConcepts);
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
        exchange: null,
        penalty: null,
        result: null,
        error: ""
    };
}

function finishRun(state, run) {
    return {
        ...state,
        screen: "summary",
        phase: "complete",
        run,
        encounter: null,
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
                run: createRun(random),
                encounter: createEncounter(),
                exchange: null,
                penalty: null,
                result: null,
                error: ""
            };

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
                    return finishRun(state, state.run);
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
            let replacementLevel = createReplacementLevel(seenLevelIds, random, excludedConcepts);
            if (!replacementLevel) {
                seenLevelIds = state.run.levels.map((level) => level.id);
                replacementLevel = createReplacementLevel(seenLevelIds, random, excludedConcepts);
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

export function isResumableState(saved) {
    if (!saved || typeof saved !== "object") return false;
    if (saved.screen !== "game" || !saved.run) return false;
    if (!Array.isArray(saved.run.levels) || saved.run.levels.length !== RUN_CONFIG.levelCount) return false;
    const levelById = new Map(LEVEL_CATALOG.map((item) => [item.id, item]));
    return saved.run.levels.every((lvl) => lvl && levelById.has(lvl.id));
}

export function saveGameState(state) {
    try {
        if (!state || state.screen !== "game" || !state.run) {
            window.localStorage.removeItem(SAVE_STORAGE_KEY);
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
        const levelById = new Map(LEVEL_CATALOG.map((item) => [item.id, item]));
        const hydratedLevels = parsed.run.levels.map((lvl) => ({ ...levelById.get(lvl.id) }));
        const safeDraft = Array.isArray(parsed.encounter?.draft)
            ? parsed.encounter.draft.filter((id) => WORDS_BY_ID.has(id))
            : [];
        return {
            ...parsed,
            phase: parsed.phase === "evaluating" ? "compose" : parsed.phase,
            run: {
                ...parsed.run,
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
