import {
    CHALLENGE_POINT_BUDGET,
    CHALLENGE_SETUP_PHASES,
    CHALLENGE_SWAP_PLAYER_COUNT,
    INITIAL_STATE,
    canAffordWordPack,
    clearSavedGameState,
    gameReducer,
    getBandwidthCost,
    getPenaltyPreview,
    getSwappableBaseWordIds,
    getWordPackCost,
    loadMetaState,
    loadSavedGameState,
    saveGameState,
    saveMetaState
} from "./game-state.js";
import {
    API_PRESETS,
    REASONING_MODES,
    isApiConfigured,
    loadApiConfig,
    requestGuesses,
    saveApiConfig,
    testApiConnection
} from "./guess-api.js";
import {
    PENALTY_CATALOG,
    REWARD_CATALOG,
    WORD_CATEGORIES,
    WORDS_BY_ID,
    getUnlockedPackWords,
    getWordPack
} from "./words.js";
import { canvasToPngBlob, renderSummaryPoster } from "./share-image.js";

let state = INITIAL_STATE;
let metaState = loadMetaState();
let apiConfig = loadApiConfig();
let draggedDraftIndex = null;
let renderedLexiconKey = null;
let currentSharePoster = null;

const EVENT_PHASES = new Set(["reward", "word-pack-shop", "penalty", "word-loss", "finale-intro"]);
const CHALLENGE_SETUP_SET = new Set(CHALLENGE_SETUP_PHASES);
const el = {};

function cacheElements() {
    [
        "brand-btn",
        "open-rules-btn",
        "open-settings-btn",
        "api-status-dot",
        "start-screen",
        "start-api-banner",
        "banner-settings-btn",
        "resume-game-btn",
        "start-game-btn",
        "game-screen",
        "level-label",
        "abandon-run-btn",
        "health-value",
        "skips-value",
        "bandwidth-value",
        "run-progress",
        "encounter-section",
        "target-concept",
        "target-gloss",
        "rule-summary",
        "sentence-output",
        "sentence-placeholder",
        "last-attempt-bar",
        "last-attempt-guesses",
        "composer-message",
        "draft-count",
        "clear-btn",
        "skip-btn",
        "submit-btn",
        "lexicon-count",
        "word-bank",
        "event-overlay",
        "event-modal-card",
        "reward-panel",
        "reward-options",
        "word-pack-panel",
        "word-pack-options",
        "word-pack-message",
        "leave-word-pack-btn",
        "penalty-panel",
        "penalty-options",
        "penalty-message",
        "word-loss-panel",
        "word-loss-options",
        "finale-intro-panel",
        "enter-finale-btn",
        "difficulty-overlay",
        "difficulty-modal-card",
        "close-difficulty-btn",
        "choose-normal-btn",
        "choose-challenge-btn",
        "challenge-lock-note",
        "challenge-overlay",
        "challenge-modal-card",
        "cancel-challenge-setup-btn",
        "challenge-allocate-panel",
        "challenge-points-left",
        "alloc-health-val",
        "alloc-health-dec",
        "alloc-health-inc",
        "alloc-skips-val",
        "alloc-skips-dec",
        "alloc-skips-inc",
        "alloc-bandwidth-val",
        "alloc-bandwidth-dec",
        "alloc-bandwidth-inc",
        "challenge-allocate-message",
        "reset-challenge-points-btn",
        "confirm-challenge-points-btn",
        "challenge-swap-pick-panel",
        "swap-system-tiles",
        "swap-player-tiles",
        "swap-base-grid",
        "challenge-swap-message",
        "skip-challenge-swap-btn",
        "confirm-challenge-swap-btn",
        "challenge-swap-reveal-panel",
        "swap-reveal-pack-name",
        "swap-reveal-pack-tiles",
        "swap-reveal-lost-tiles",
        "enter-challenge-run-btn",
        "summary-screen",
        "summary-title",
        "summary-copy",
        "summary-home-btn",
        "share-summary-btn",
        "restart-game-btn",
        "summary-rows",
        "share-overlay",
        "close-share-btn",
        "share-preview-img",
        "share-feedback",
        "copy-share-btn",
        "download-share-btn",
        "result-overlay",
        "result-panel",
        "result-subtitle",
        "result-title",
        "result-detail",
        "result-guesses",
        "result-action-btn",
        "settings-overlay",
        "close-settings-btn",
        "settings-form",
        "api-preset-select",
        "api-preset-hint",
        "byok-fields",
        "api-endpoint-input",
        "api-model-input",
        "api-reasoning-select",
        "api-reasoning-hint",
        "api-key-input",
        "toggle-key-btn",
        "settings-feedback",
        "test-api-btn",
        "save-api-btn",
        "rules-overlay",
        "close-rules-btn"
    ].forEach((id) => {
        el[id] = document.getElementById(id);
    });
}

function currentLevel() {
    return state.run?.levels?.[state.run.levelIndex] || null;
}

function draftText() {
    return (state.encounter?.draft || [])
        .map((wordId) => WORDS_BY_ID.get(wordId)?.text || "")
        .join("");
}

function dispatch(action, { persist = true } = {}) {
    const prevPhase = state.phase;
    state = gameReducer(state, action);

    if (
        state.screen === "summary"
        && state.phase === "complete"
        && state.run?.mode === "normal"
        && !metaState.challengeUnlocked
    ) {
        metaState = { ...metaState, challengeUnlocked: true };
        saveMetaState(metaState);
    }

    if (persist) {
        if (state.screen === "game" && state.phase !== "challenge-allocate") {
            saveGameState(state);
        } else if (state.screen === "summary" && !CHALLENGE_SETUP_SET.has(state.phase)) {
            clearSavedGameState();
        }
    }
    render();
    if (prevPhase !== "result" && state.phase === "result") {
        el["result-panel"].focus();
    } else if (!EVENT_PHASES.has(prevPhase) && EVENT_PHASES.has(state.phase)) {
        el["event-modal-card"].focus();
    } else if (!CHALLENGE_SETUP_SET.has(prevPhase) && CHALLENGE_SETUP_SET.has(state.phase)) {
        el["challenge-modal-card"].focus();
    }
}

function updateModalBodyClass() {
    const anyOpen = !el["result-overlay"].hidden
        || !el["event-overlay"].hidden
        || !el["difficulty-overlay"].hidden
        || !el["challenge-overlay"].hidden
        || !el["settings-overlay"].hidden
        || !el["share-overlay"].hidden
        || !el["rules-overlay"].hidden;
    document.body.classList.toggle("modal-open", anyOpen);
}

function openDifficultyModal() {
    const unlocked = Boolean(metaState.challengeUnlocked);
    el["choose-challenge-btn"].disabled = !unlocked;
    el["challenge-lock-note"].hidden = unlocked;
    el["difficulty-overlay"].hidden = false;
    updateModalBodyClass();
    el["difficulty-modal-card"].focus();
}

function closeDifficultyModal() {
    el["difficulty-overlay"].hidden = true;
    updateModalBodyClass();
}

function renderApiStatus() {
    const configured = isApiConfigured(apiConfig);
    el["api-status-dot"].classList.toggle("is-configured", configured);
    el["api-status-dot"].classList.toggle("is-unconfigured", !configured);
    el["start-api-banner"].hidden = configured;
}

function renderStartScreen() {
    const saved = loadSavedGameState();
    if (saved) {
        const isChallenge = saved.run?.mode === "challenge";
        const isMidSwap = saved.phase === "challenge-swap-pick" || saved.phase === "challenge-swap-reveal";
        const levelNum = (saved.run?.levelIndex || 0) + 1;
        if (isMidSwap) {
            el["resume-game-btn"].textContent = "继续对局（挑战 · 取舍）";
        } else if (isChallenge) {
            el["resume-game-btn"].textContent = `继续对局（挑战 · 第 ${levelNum} / ${saved.run.levels.length} 关）`;
        } else {
            el["resume-game-btn"].textContent = `继续对局（第 ${levelNum} / ${saved.run.levels.length} 关）`;
        }
        el["resume-game-btn"].hidden = false;
        el["start-game-btn"].textContent = "开启新局";
        el["start-game-btn"].classList.remove("button-primary");
        el["start-game-btn"].classList.add("button-outline");
    } else {
        el["resume-game-btn"].hidden = true;
        el["start-game-btn"].textContent = "开始";
        el["start-game-btn"].classList.add("button-primary");
        el["start-game-btn"].classList.remove("button-outline");
    }
}

function renderRunHeader() {
    const run = state.run;
    if (!run) return;
    const levelNumber = run.levelIndex + 1;
    const isChallenge = run.mode === "challenge";
    const isFinale = isChallenge && run.levelIndex >= 10;
    const modePrefix = isChallenge ? (isFinale ? "挑战 · 终局 · " : "挑战 · ") : "";

    el["level-label"].textContent = `${modePrefix}第 ${String(levelNumber).padStart(2, "0")} / ${run.levels.length} 关`;
    el["health-value"].textContent = String(run.health);
    el["health-value"].classList.toggle("is-low", run.health <= 1);
    el["skips-value"].textContent = String(run.skips);
    el["skips-value"].classList.toggle("is-low", run.skips === 0);
    el["bandwidth-value"].textContent = `${run.bandwidth} 字`;
    el["bandwidth-value"].classList.toggle("is-low", run.bandwidth <= 12);

    el["run-progress"].classList.toggle("is-challenge", isChallenge);
    el["run-progress"].replaceChildren();
    run.progress.forEach((status, index) => {
        const li = document.createElement("li");
        li.className = `progress-step progress-${status}`;
        if (isChallenge && index >= 10) {
            li.classList.add("is-finale");
        }
        if (index === run.levelIndex && status === "pending") {
            li.classList.add("progress-current");
        }
        li.textContent = String(index + 1).padStart(2, "0");
        el["run-progress"].appendChild(li);
    });
}

function renderTargetAndConstraints() {
    const run = state.run;
    const level = currentLevel();
    if (!run || !level) return;

    el["target-concept"].textContent = level.concept;
    if (level.gloss) {
        el["target-gloss"].textContent = level.gloss;
        el["target-gloss"].hidden = false;
    } else {
        el["target-gloss"].textContent = "";
        el["target-gloss"].hidden = true;
    }

    const { disabledWordIds, maxWordUses, maxGuessRank } = run.constraints;
    const pills = [];
    if (disabledWordIds.length > 0) {
        pills.push({ label: "失语", value: `禁 ${disabledWordIds.length} 字` });
    }
    if (maxWordUses) {
        pills.push({ label: "去重", value: `至多 ${maxWordUses} 次` });
    }
    if (maxGuessRank < 5) {
        pills.push({
            label: "准心",
            value: maxGuessRank === 1 ? "首猜命中" : `前 ${maxGuessRank} 猜`
        });
    }

    el["rule-summary"].replaceChildren();
    if (pills.length === 0) {
        const empty = document.createElement("span");
        empty.textContent = "无约束 · Top 5";
        el["rule-summary"].appendChild(empty);
    } else {
        pills.forEach(({ label, value }) => {
            const pill = document.createElement("div");
            pill.className = "constraint-pill";
            const strong = document.createElement("strong");
            strong.textContent = label;
            const span = document.createElement("span");
            span.textContent = value;
            pill.append(strong, span);
            el["rule-summary"].appendChild(pill);
        });
    }
}

function renderComposer() {
    const run = state.run;
    const encounter = state.encounter;
    if (!run || !encounter) return;

    const draft = encounter.draft;
    const isEvaluating = state.phase === "evaluating";

    el["sentence-output"].replaceChildren();
    if (draft.length === 0) {
        el["sentence-placeholder"].hidden = false;
        el["sentence-output"].appendChild(el["sentence-placeholder"]);
    } else {
        draft.forEach((wordId, index) => {
            const word = WORDS_BY_ID.get(wordId);
            const tile = document.createElement("button");
            tile.type = "button";
            tile.className = "draft-tile";
            tile.textContent = word?.text || "?";
            tile.draggable = !isEvaluating;
            tile.title = "点击移除，拖拽调序";
            tile.dataset.index = String(index);

            tile.addEventListener("click", () => {
                if (!isEvaluating) {
                    dispatch({ type: "REMOVE_WORD", index });
                }
            });

            tile.addEventListener("dragstart", (event) => {
                draggedDraftIndex = index;
                tile.classList.add("is-dragging");
                if (event.dataTransfer) {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", String(index));
                }
            });

            tile.addEventListener("dragend", () => {
                draggedDraftIndex = null;
                tile.classList.remove("is-dragging");
                el["sentence-output"].querySelectorAll(".is-drop-target").forEach((node) => {
                    node.classList.remove("is-drop-target");
                });
            });

            tile.addEventListener("dragover", (event) => {
                event.preventDefault();
                if (draggedDraftIndex !== null && draggedDraftIndex !== index) {
                    tile.classList.add("is-drop-target");
                }
            });

            tile.addEventListener("dragleave", () => {
                tile.classList.remove("is-drop-target");
            });

            tile.addEventListener("drop", (event) => {
                event.preventDefault();
                tile.classList.remove("is-drop-target");
                if (draggedDraftIndex !== null && draggedDraftIndex !== index) {
                    dispatch({ type: "MOVE_WORD", fromIndex: draggedDraftIndex, toIndex: index });
                }
                draggedDraftIndex = null;
            });

            el["sentence-output"].appendChild(tile);
        });
    }

    const latest = encounter.latestGuesses || [];
    if (latest.length > 0 && state.phase === "compose") {
        el["last-attempt-bar"].hidden = false;
        el["last-attempt-guesses"].replaceChildren();
        latest.forEach((guess) => {
            const span = document.createElement("span");
            span.className = "mini-guess";
            span.textContent = guess;
            el["last-attempt-guesses"].appendChild(span);
        });
    } else {
        el["last-attempt-bar"].hidden = true;
    }

    el["draft-count"].textContent = String(draft.length);
    el["composer-message"].textContent = state.error || "";
    el["clear-btn"].disabled = isEvaluating || draft.length === 0;
    el["skip-btn"].disabled = isEvaluating || run.skips <= 0;
    el["skip-btn"].textContent = `换题（${run.skips}）`;
    el["submit-btn"].disabled = isEvaluating || draft.length === 0 || draft.length > run.bandwidth;
}

function createLexiconTile(word) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "word-tile";
    btn.dataset.wordId = word.id;
    btn.textContent = word.text;
    const usage = document.createElement("span");
    usage.className = "word-tile-usage";
    usage.hidden = true;
    btn.appendChild(usage);

    btn.addEventListener("click", () => {
        if (state.phase === "compose") {
            dispatch({ type: "ADD_WORD", wordId: word.id });
        }
    });
    return btn;
}

function buildLexiconDOM() {
    const run = state.run;
    if (!run) return;

    const key = run.ownedPackIds.join(",");
    if (renderedLexiconKey === key && el["word-bank"].childElementCount > 0) return;
    renderedLexiconKey = key;

    el["word-bank"].replaceChildren();

    const groups = [
        ...WORD_CATEGORIES.map((category) => ({
            name: category.name,
            isPack: false,
            words: category.words
        })),
        ...run.ownedPackIds
            .map((packId) => getWordPack(packId))
            .filter(Boolean)
            .map((pack) => ({
                name: pack.name,
                isPack: true,
                words: pack.words
            }))
    ];

    groups.forEach((group) => {
        const section = document.createElement("div");
        section.className = `lexicon-group${group.isPack ? " is-word-pack" : ""}`;

        const title = document.createElement("h3");
        title.className = "lexicon-group-title";
        const nameSpan = document.createElement("span");
        nameSpan.textContent = group.name;
        title.appendChild(nameSpan);
        if (group.isPack) {
            const tag = document.createElement("span");
            tag.className = "pack-tag";
            tag.textContent = "字包";
            title.appendChild(tag);
        }

        const tilesWrap = document.createElement("div");
        tilesWrap.className = "lexicon-tiles";
        group.words.forEach((word) => tilesWrap.appendChild(createLexiconTile(word)));

        section.append(title, tilesWrap);
        el["word-bank"].appendChild(section);
    });
}

function updateLexiconStates() {
    const run = state.run;
    if (!run) return;

    buildLexiconDOM();

    const disabledSet = new Set(run.constraints.disabledWordIds);
    const maxUses = run.constraints.maxWordUses;
    const draft = state.encounter?.draft || [];
    const counts = new Map();
    draft.forEach((id) => counts.set(id, (counts.get(id) || 0) + 1));

    const totalWords = WORD_CATEGORIES.reduce((sum, c) => sum + c.words.length, 0)
        + getUnlockedPackWords(run.ownedPackIds).length;
    const activeWords = totalWords - disabledSet.size;
    el["lexicon-count"].textContent = `可用 ${activeWords} / ${totalWords} 字`;

    const isCompose = state.phase === "compose";
    const quotaFull = getBandwidthCost(run, draft.length + 1) > run.bandwidth;

    el["word-bank"].querySelectorAll(".word-tile").forEach((btn) => {
        const wordId = btn.dataset.wordId;
        const isDisabled = disabledSet.has(wordId);
        const used = counts.get(wordId) || 0;
        const isCapped = Boolean(maxUses && used >= maxUses);
        const usageEl = btn.querySelector(".word-tile-usage");

        btn.classList.toggle("is-disabled", isDisabled);
        btn.classList.toggle("is-capped", !isDisabled && isCapped);
        btn.disabled = !isCompose || isDisabled || isCapped || quotaFull;

        if (usageEl) {
            if (isCompose && maxUses && used > 0 && !isDisabled) {
                usageEl.textContent = `${used}/${maxUses}`;
                usageEl.hidden = false;
            } else {
                usageEl.hidden = true;
            }
        }
    });
}

function renderRewardPanel() {
    const run = state.run;
    if (!run || state.phase !== "reward") return;
    el["reward-options"].replaceChildren();

    REWARD_CATALOG.forEach((reward) => {
        const isBonus = run.bonusRewardId === reward.id;
        const card = document.createElement("button");
        card.type = "button";
        card.className = `choice-card is-reward-card${isBonus ? " is-bonus" : ""}`;

        const top = document.createElement("div");
        top.className = "choice-card-top";
        const title = document.createElement("span");
        title.className = "choice-title";
        title.textContent = isBonus ? reward.bonusLabel : reward.label;
        top.appendChild(title);

        if (isBonus) {
            const badge = document.createElement("span");
            badge.className = "badge badge-vermilion";
            badge.textContent = "双倍";
            top.appendChild(badge);
        }

        card.appendChild(top);
        card.addEventListener("click", () => {
            dispatch({ type: "CHOOSE_REWARD", rewardId: reward.id });
        });
        el["reward-options"].appendChild(card);
    });
}

function formatCostLabel(resource, cost) {
    if (resource === "health") return `生命 -${cost}`;
    if (resource === "skips") return `换题 -${cost}`;
    return `配额 -${cost} 字`;
}

function renderWordPackPanel() {
    const run = state.run;
    if (!run || state.phase !== "word-pack-shop") return;
    const offers = state.exchange?.offers || [];
    el["word-pack-options"].replaceChildren();
    el["word-pack-message"].textContent = state.error || "";

    offers.forEach((offer) => {
        const pack = getWordPack(offer.packId);
        if (!pack) return;
        const cost = getWordPackCost(run, offer.resource);
        const affordable = canAffordWordPack(run, offer.resource);

        const card = document.createElement("button");
        card.type = "button";
        card.className = "choice-card";
        card.disabled = !affordable;

        const top = document.createElement("div");
        top.className = "choice-card-top";
        const title = document.createElement("span");
        title.className = "choice-title";
        title.textContent = pack.name;
        const costBadge = document.createElement("span");
        costBadge.className = `badge badge-cost${affordable ? "" : " is-unaffordable"}`;
        costBadge.textContent = formatCostLabel(offer.resource, cost);
        top.append(title, costBadge);

        const preview = document.createElement("div");
        preview.className = "pack-preview-tiles";
        pack.words.forEach((word) => {
            const tile = document.createElement("span");
            tile.className = "preview-tile";
            tile.textContent = word.text;
            preview.appendChild(tile);
        });

        card.append(top, preview);
        card.addEventListener("click", () => {
            dispatch({ type: "BUY_WORD_PACK", packId: pack.id });
        });
        el["word-pack-options"].appendChild(card);
    });
}

function renderPenaltyPanel() {
    const run = state.run;
    if (!run || state.phase !== "penalty") return;
    el["penalty-options"].replaceChildren();
    el["penalty-message"].textContent = state.error || "";

    PENALTY_CATALOG.forEach((penalty) => {
        const preview = getPenaltyPreview(run, penalty.id);
        if (!preview.available) return;

        const card = document.createElement("button");
        card.type = "button";
        card.className = "choice-card";

        const top = document.createElement("div");
        top.className = "choice-card-top";
        const title = document.createElement("span");
        title.className = "choice-title";
        title.textContent = penalty.name;
        const levelTag = document.createElement("span");
        levelTag.className = "badge badge-level";
        levelTag.textContent = `Lv. ${preview.level}`;
        top.append(title, levelTag);

        const desc = document.createElement("p");
        desc.className = "choice-desc penalty-desc";
        if (preview.parts.length === 3) {
            const num = document.createElement("strong");
            num.className = "highlight-num";
            num.textContent = preview.parts[1];
            desc.append(
                document.createTextNode(preview.parts[0]),
                num,
                document.createTextNode(preview.parts[2])
            );
        }

        card.append(top, desc);
        card.addEventListener("click", () => {
            dispatch({ type: "CHOOSE_PENALTY", penaltyId: penalty.id });
        });
        el["penalty-options"].appendChild(card);
    });
}

function renderWordLossPanel() {
    if (state.phase !== "word-loss") return;
    const groups = state.penalty?.wordLossGroups || [];
    el["word-loss-options"].replaceChildren();

    groups.forEach((group, groupIndex) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "choice-card";

        const top = document.createElement("div");
        top.className = "choice-card-top";
        const title = document.createElement("span");
        title.className = "choice-title";
        title.textContent = `方案 ${groupIndex + 1}`;
        const tag = document.createElement("span");
        tag.className = "badge badge-cost";
        tag.textContent = `禁用 ${group.length} 字`;
        top.append(title, tag);

        const preview = document.createElement("div");
        preview.className = "pack-preview-tiles";
        group.forEach((wordId) => {
            const tile = document.createElement("span");
            tile.className = "preview-tile";
            tile.textContent = WORDS_BY_ID.get(wordId)?.text || "?";
            preview.appendChild(tile);
        });

        card.append(top, preview);
        card.addEventListener("click", () => {
            dispatch({ type: "CHOOSE_WORD_LOSS_GROUP", groupIndex });
        });
        el["word-loss-options"].appendChild(card);
    });
}

function renderEventOverlay() {
    const showEvent = state.screen === "game" && EVENT_PHASES.has(state.phase) && Boolean(state.run);
    el["event-overlay"].hidden = !showEvent;
    if (!showEvent) return;

    el["reward-panel"].hidden = state.phase !== "reward";
    el["word-pack-panel"].hidden = state.phase !== "word-pack-shop";
    el["penalty-panel"].hidden = state.phase !== "penalty";
    el["word-loss-panel"].hidden = state.phase !== "word-loss";
    el["finale-intro-panel"].hidden = state.phase !== "finale-intro";

    renderRewardPanel();
    renderWordPackPanel();
    renderPenaltyPanel();
    renderWordLossPanel();
}

function renderResultModal() {
    const show = state.screen === "game" && state.phase === "result" && Boolean(state.result);
    el["result-overlay"].hidden = !show;
    if (!show) return;

    const result = state.result;
    const level = currentLevel();
    const isSuccess = result.status === "success";

    el["result-title"].textContent = isSuccess ? "猜中" : "未中";
    el["result-title"].classList.toggle("is-success", isSuccess);
    el["result-title"].classList.toggle("is-failure", !isSuccess);

    if (isSuccess) {
        el["result-detail"].textContent = "";
        el["result-detail"].hidden = true;
        if (state.run.levelIndex >= state.run.levels.length - 1) {
            el["result-action-btn"].textContent = "查看通关战绩";
        } else if (state.run.mode === "challenge" && state.run.levelIndex === 9) {
            el["result-action-btn"].textContent = "继续";
        } else if (state.run.mode === "challenge" && state.run.levelIndex >= 10) {
            el["result-action-btn"].textContent = "下一关";
        } else {
            el["result-action-btn"].textContent = "进入过关休整";
        }
    } else if (result.reason === "health") {
        el["result-detail"].hidden = false;
        el["result-detail"].textContent = `目标字「${level.concept}」未进入前 ${result.maxGuessRank} 猜，生命归零。`;
        el["result-action-btn"].textContent = "查看本局结算";
    } else if (result.reason === "bandwidth") {
        el["result-detail"].hidden = false;
        el["result-detail"].textContent = `目标字「${level.concept}」未进入前 ${result.maxGuessRank} 猜，字数配额已耗尽。`;
        el["result-action-btn"].textContent = "查看本局结算";
    } else {
        const nearMissNote = result.matchedGuess
            ? `（虽落在第 ${result.guesses.indexOf(result.matchedGuess) + 1} 位，但超出当前 Top ${result.maxGuessRank} 窗口）`
            : "";
        el["result-detail"].hidden = false;
        el["result-detail"].textContent = `生命 -1，剩余 ${state.run.health} 点。可调整描述或换题。${nearMissNote}`;
        el["result-action-btn"].textContent = "返回修改";
    }

    el["result-guesses"].replaceChildren();
    result.guesses.forEach((guess, index) => {
        const slot = document.createElement("div");
        slot.className = "guess-slot";
        const inWindow = index < result.maxGuessRank;
        if (!inWindow) slot.classList.add("is-out-of-rank");
        if (isSuccess && guess === result.matchedGuess) {
            slot.classList.add("is-match");
        } else if (!isSuccess && result.matchedGuess && guess === result.matchedGuess) {
            slot.classList.add("is-near-miss");
        }

        const rankEl = document.createElement("span");
        rankEl.className = "guess-rank";
        rankEl.textContent = `#${index + 1}`;
        const charEl = document.createElement("span");
        charEl.className = "guess-char";
        charEl.textContent = guess;
        slot.append(rankEl, charEl);
        el["result-guesses"].appendChild(slot);
    });
}

function renderChallengeSetupOverlay() {
    const show = CHALLENGE_SETUP_SET.has(state.phase) && Boolean(state.challengeSetup);
    el["challenge-overlay"].hidden = !show;
    if (!show) return;

    const setup = state.challengeSetup;
    const canCancel = state.phase === "challenge-allocate";
    el["cancel-challenge-setup-btn"].hidden = !canCancel;

    el["challenge-allocate-panel"].hidden = state.phase !== "challenge-allocate";
    el["challenge-swap-pick-panel"].hidden = state.phase !== "challenge-swap-pick";
    el["challenge-swap-reveal-panel"].hidden = state.phase !== "challenge-swap-reveal";

    if (state.phase === "challenge-allocate") {
        const used = setup.healthPoints + setup.skipPoints + setup.bandwidthPoints;
        const left = CHALLENGE_POINT_BUDGET - used;
        el["challenge-points-left"].textContent = String(left);
        el["challenge-points-left"].classList.toggle("is-pending", left > 0);
        el["alloc-health-val"].textContent = String(setup.healthPoints);
        el["alloc-skips-val"].textContent = String(setup.skipPoints);
        el["alloc-bandwidth-val"].textContent = `${setup.bandwidthPoints * 10} 字`;

        el["alloc-health-dec"].disabled = setup.healthPoints <= 1;
        el["alloc-health-inc"].disabled = left <= 0;
        el["alloc-skips-dec"].disabled = setup.skipPoints <= 0;
        el["alloc-skips-inc"].disabled = left <= 0;
        el["alloc-bandwidth-dec"].disabled = setup.bandwidthPoints <= 1;
        el["alloc-bandwidth-inc"].disabled = left <= 0;
        el["confirm-challenge-points-btn"].disabled = left !== 0;
        el["challenge-allocate-message"].textContent = state.error || "";
    } else if (state.phase === "challenge-swap-pick") {
        const systemSet = new Set(setup.systemWordIds);
        const selectedSet = new Set(setup.selectedWordIds);

        el["swap-system-tiles"].replaceChildren();
        setup.systemWordIds.forEach((wordId) => {
            const tile = document.createElement("span");
            tile.className = "preview-tile is-system-locked";
            tile.textContent = WORDS_BY_ID.get(wordId)?.text || "?";
            el["swap-system-tiles"].appendChild(tile);
        });

        el["swap-player-tiles"].replaceChildren();
        for (let i = 0; i < CHALLENGE_SWAP_PLAYER_COUNT; i += 1) {
            const pickedId = setup.selectedWordIds[i];
            if (pickedId) {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "preview-tile is-player-picked";
                btn.textContent = WORDS_BY_ID.get(pickedId)?.text || "?";
                btn.title = "点击取消选择";
                btn.addEventListener("click", () => {
                    dispatch({ type: "TOGGLE_CHALLENGE_SWAP_WORD", wordId: pickedId });
                });
                el["swap-player-tiles"].appendChild(btn);
            } else {
                const slot = document.createElement("span");
                slot.className = "preview-tile is-empty-slot";
                slot.textContent = "·";
                el["swap-player-tiles"].appendChild(slot);
            }
        }

        el["confirm-challenge-swap-btn"].disabled = setup.selectedWordIds.length !== CHALLENGE_SWAP_PLAYER_COUNT;
        el["challenge-swap-message"].textContent = state.error || "";

        const reachedCap = setup.selectedWordIds.length >= CHALLENGE_SWAP_PLAYER_COUNT;
        el["swap-base-grid"].replaceChildren();
        getSwappableBaseWordIds().forEach((wordId) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "swap-tile";
            btn.textContent = WORDS_BY_ID.get(wordId)?.text || "?";
            if (systemSet.has(wordId)) {
                btn.classList.add("is-system-locked");
                btn.disabled = true;
            } else if (selectedSet.has(wordId)) {
                btn.classList.add("is-player-selected");
                btn.addEventListener("click", () => {
                    dispatch({ type: "TOGGLE_CHALLENGE_SWAP_WORD", wordId });
                });
            } else {
                btn.disabled = reachedCap;
                btn.addEventListener("click", () => {
                    dispatch({ type: "TOGGLE_CHALLENGE_SWAP_WORD", wordId });
                });
            }
            el["swap-base-grid"].appendChild(btn);
        });
    } else if (state.phase === "challenge-swap-reveal") {
        const pack = getWordPack(setup.grantedPackId);
        el["swap-reveal-pack-name"].textContent = pack?.name || "";
        el["swap-reveal-pack-tiles"].replaceChildren();
        (pack?.words || []).forEach((word) => {
            const tile = document.createElement("span");
            tile.className = "preview-tile";
            tile.textContent = word.text;
            el["swap-reveal-pack-tiles"].appendChild(tile);
        });

        const lostIds = [...setup.systemWordIds, ...setup.selectedWordIds];
        el["swap-reveal-lost-tiles"].replaceChildren();
        lostIds.forEach((wordId) => {
            const tile = document.createElement("span");
            tile.className = "preview-tile is-lost";
            tile.textContent = WORDS_BY_ID.get(wordId)?.text || "?";
            el["swap-reveal-lost-tiles"].appendChild(tile);
        });
    }
}

function getSummaryContext(run) {
    const effectivePhase = CHALLENGE_SETUP_SET.has(state.phase)
        ? state.challengeSetup?.previousPhase
        : state.phase;
    const isVictory = effectivePhase === "complete";
    const rows = [...run.completedLevels];
    if (!isVictory) {
        if (run.failedLevel) {
            rows.push(run.failedLevel);
        } else {
            const current = run.levels[run.levelIndex];
            if (current) {
                rows.push({
                    levelNumber: run.levelIndex + 1,
                    target: current.concept,
                    gloss: current.gloss,
                    words: [],
                    guesses: state.result?.guesses || ["×", "×", "×", "×", "×"],
                    matchIndex: -1,
                    maxGuessRank: run.constraints?.maxGuessRank || 5,
                    failed: true
                });
            }
        }
    }
    return { isVictory, rows };
}

function renderSummaryScreen() {
    const run = state.run;
    if (!run || state.screen !== "summary") return;

    const { isVictory, rows } = getSummaryContext(run);
    el["summary-title"].textContent = isVictory ? "通关" : "失败";
    el["summary-title"].classList.toggle("is-failure", !isVictory);
    const metaParts = [
        `通关 ${run.cleared} / ${run.levels.length}`,
        `用字 ${run.wordsTransmitted}`,
        `提交 ${run.attempts}`,
        `字包 ${run.ownedPackIds.length}`,
        `余 ${run.bandwidth} 字`
    ];
    if (run.mode === "challenge") {
        metaParts.unshift("挑战");
    }
    el["summary-copy"].replaceChildren(document.createTextNode(metaParts.join(" · ")));
    if (isVictory && run.justUnlockedChallenge) {
        el["summary-copy"].appendChild(document.createTextNode(" · "));
        const unlockSpan = document.createElement("span");
        unlockSpan.className = "summary-unlock-note";
        unlockSpan.textContent = "已解锁挑战模式";
        el["summary-copy"].appendChild(unlockSpan);
    }

    el["summary-screen"].classList.toggle("is-compact", rows.length > 10);

    el["summary-rows"].replaceChildren();
    if (rows.length === 0) {
        const empty = document.createElement("p");
        empty.className = "summary-empty";
        empty.textContent = "本局尚未攻克关卡。";
        el["summary-rows"].appendChild(empty);
        return;
    }

    rows.forEach((entry) => {
        const isFailedRow = Boolean(entry.failed);
        const row = document.createElement("div");
        row.className = `summary-row${isFailedRow ? " is-failed" : ""}`;

        const targetWrap = document.createElement("div");
        targetWrap.className = "summary-row-target";
        const char = document.createElement("span");
        char.className = "summary-row-char";
        char.textContent = entry.target;
        const gloss = document.createElement("span");
        gloss.className = "summary-row-gloss";
        gloss.textContent = entry.gloss || "";
        targetWrap.append(char, gloss);

        const desc = document.createElement("div");
        desc.className = "summary-row-desc";
        if (entry.words.length === 0) {
            const emptyDesc = document.createElement("span");
            emptyDesc.className = "summary-desc-empty";
            emptyDesc.textContent = "—";
            desc.appendChild(emptyDesc);
        } else {
            entry.words.forEach((wordText) => {
                const tile = document.createElement("span");
                tile.className = "summary-desc-tile";
                tile.textContent = wordText;
                desc.appendChild(tile);
            });
        }

        const guessesWrap = document.createElement("div");
        guessesWrap.className = "summary-row-guesses";
        entry.guesses.forEach((guess, gIndex) => {
            const pill = document.createElement("span");
            const matchClass = isFailedRow
                ? (gIndex === entry.matchIndex ? " is-near-miss" : "")
                : (gIndex === entry.matchIndex ? " is-match" : "");
            pill.className = `summary-guess-pill${matchClass}`;
            pill.textContent = guess;
            guessesWrap.appendChild(pill);
        });

        row.append(targetWrap, desc, guessesWrap);
        el["summary-rows"].appendChild(row);
    });
}

function render() {
    document.body.dataset.screen = state.screen;
    document.body.dataset.phase = state.phase;

    const inChallengeSetup = CHALLENGE_SETUP_SET.has(state.phase);
    const showGameUi = state.screen === "game" && !inChallengeSetup;
    const showStartUi = state.screen === "start" || (state.screen === "game" && inChallengeSetup);

    el["start-screen"].hidden = !showStartUi;
    el["game-screen"].hidden = !showGameUi;
    el["summary-screen"].hidden = state.screen !== "summary";

    renderApiStatus();

    if (showStartUi) {
        renderStartScreen();
    }
    if (showGameUi) {
        renderRunHeader();
        renderTargetAndConstraints();
        renderComposer();
        updateLexiconStates();
    }
    if (state.screen === "summary") {
        renderSummaryScreen();
    }

    renderChallengeSetupOverlay();
    renderEventOverlay();
    renderResultModal();
    updateModalBodyClass();
}

async function handleSubmit() {
    if (state.phase !== "compose") return;
    if (!isApiConfigured(apiConfig)) {
        openSettingsModal("请先配置 AI 接口（填写自己的 API Key，或在 src/config.js 中填入默认免费代理地址）。");
        return;
    }

    const description = draftText();
    if (!description) return;

    dispatch({ type: "SUBMIT_STARTED" });
    try {
        const guesses = await requestGuesses(description, apiConfig, { mode: state.run?.mode || "normal" });
        dispatch({ type: "EVALUATION_RECEIVED", guesses });
    } catch (error) {
        dispatch({ type: "SUBMIT_FAILED", message: error?.message || "AI 猜词失败，请重试。" });
    }
}

/* Settings Modal */
function initSettingsSelects() {
    el["api-preset-select"].replaceChildren();
    API_PRESETS.forEach((preset) => {
        const option = document.createElement("option");
        option.value = preset.id;
        option.textContent = preset.name;
        el["api-preset-select"].appendChild(option);
    });

    el["api-reasoning-select"].replaceChildren();
    REASONING_MODES.forEach((mode) => {
        const option = document.createElement("option");
        option.value = mode.id;
        option.textContent = mode.label;
        el["api-reasoning-select"].appendChild(option);
    });
}

function syncPresetHint(presetId) {
    const preset = API_PRESETS.find((item) => item.id === presetId);
    el["api-preset-hint"].textContent = preset?.hint || "";
}

function syncSettingsFieldsVisibility(presetId) {
    const isBuiltin = presetId === "builtin";
    el["byok-fields"].hidden = isBuiltin;
    el["api-endpoint-input"].required = !isBuiltin;
    el["api-model-input"].required = !isBuiltin;
    el["api-key-input"].required = !isBuiltin;
}

function syncReasoningHint(modeId) {
    const mode = REASONING_MODES.find((item) => item.id === modeId);
    el["api-reasoning-hint"].textContent = mode?.hint || "";
}

function openSettingsModal(initialMessage = "") {
    el["api-preset-select"].value = apiConfig.preset || "custom";
    el["api-endpoint-input"].value = apiConfig.endpoint || "";
    el["api-model-input"].value = apiConfig.model || "";
    el["api-reasoning-select"].value = apiConfig.reasoningMode || "low";
    el["api-key-input"].value = apiConfig.apiKey || "";
    el["api-key-input"].type = "password";
    el["toggle-key-btn"].textContent = "显示";
    syncPresetHint(el["api-preset-select"].value);
    syncSettingsFieldsVisibility(el["api-preset-select"].value);
    syncReasoningHint(el["api-reasoning-select"].value);
    el["settings-feedback"].textContent = initialMessage;
    el["settings-feedback"].classList.remove("is-success");
    el["settings-overlay"].hidden = false;
    updateModalBodyClass();
}

function closeSettingsModal() {
    el["settings-overlay"].hidden = true;
    updateModalBodyClass();
}

function readSettingsForm() {
    return {
        preset: el["api-preset-select"].value,
        endpoint: el["api-endpoint-input"].value.trim(),
        model: el["api-model-input"].value.trim(),
        reasoningMode: el["api-reasoning-select"].value,
        apiKey: el["api-key-input"].value.trim()
    };
}

function bindEvents() {
    el["brand-btn"].addEventListener("click", () => {
        if (state.screen === "game") {
            saveGameState(state);
        }
        dispatch({ type: "RETURN_START" }, { persist: false });
    });

    el["resume-game-btn"].addEventListener("click", () => {
        const saved = loadSavedGameState();
        if (saved) {
            renderedLexiconKey = null;
            dispatch({ type: "RESTORE_STATE", state: saved });
        }
    });

    el["start-game-btn"].addEventListener("click", () => {
        openDifficultyModal();
    });

    el["close-difficulty-btn"].addEventListener("click", closeDifficultyModal);
    el["difficulty-overlay"].addEventListener("click", (event) => {
        if (event.target === el["difficulty-overlay"]) closeDifficultyModal();
    });

    el["choose-normal-btn"].addEventListener("click", () => {
        closeDifficultyModal();
        renderedLexiconKey = null;
        clearSavedGameState();
        dispatch({ type: "START_RUN", mode: "normal" });
    });

    el["choose-challenge-btn"].addEventListener("click", () => {
        if (!metaState.challengeUnlocked) return;
        closeDifficultyModal();
        dispatch({ type: "START_CHALLENGE_SETUP", fromAbandon: false }, { persist: false });
    });

    el["cancel-challenge-setup-btn"].addEventListener("click", () => {
        dispatch({ type: "CANCEL_CHALLENGE_SETUP" }, { persist: false });
    });
    el["challenge-overlay"].addEventListener("click", (event) => {
        if (event.target === el["challenge-overlay"] && state.phase === "challenge-allocate") {
            dispatch({ type: "CANCEL_CHALLENGE_SETUP" }, { persist: false });
        }
    });

    el["alloc-health-dec"].addEventListener("click", () => dispatch({ type: "ADJUST_CHALLENGE_POINTS", stat: "healthPoints", delta: -1 }, { persist: false }));
    el["alloc-health-inc"].addEventListener("click", () => dispatch({ type: "ADJUST_CHALLENGE_POINTS", stat: "healthPoints", delta: 1 }, { persist: false }));
    el["alloc-skips-dec"].addEventListener("click", () => dispatch({ type: "ADJUST_CHALLENGE_POINTS", stat: "skipPoints", delta: -1 }, { persist: false }));
    el["alloc-skips-inc"].addEventListener("click", () => dispatch({ type: "ADJUST_CHALLENGE_POINTS", stat: "skipPoints", delta: 1 }, { persist: false }));
    el["alloc-bandwidth-dec"].addEventListener("click", () => dispatch({ type: "ADJUST_CHALLENGE_POINTS", stat: "bandwidthPoints", delta: -1 }, { persist: false }));
    el["alloc-bandwidth-inc"].addEventListener("click", () => dispatch({ type: "ADJUST_CHALLENGE_POINTS", stat: "bandwidthPoints", delta: 1 }, { persist: false }));
    el["reset-challenge-points-btn"].addEventListener("click", () => dispatch({ type: "RESET_CHALLENGE_POINTS" }, { persist: false }));
    el["confirm-challenge-points-btn"].addEventListener("click", () => {
        renderedLexiconKey = null;
        clearSavedGameState();
        dispatch({ type: "CONFIRM_CHALLENGE_ALLOCATION" });
    });

    el["skip-challenge-swap-btn"].addEventListener("click", () => {
        renderedLexiconKey = null;
        dispatch({ type: "SKIP_CHALLENGE_SWAP" });
    });
    el["confirm-challenge-swap-btn"].addEventListener("click", () => {
        renderedLexiconKey = null;
        dispatch({ type: "CONFIRM_CHALLENGE_SWAP" });
    });
    el["enter-challenge-run-btn"].addEventListener("click", () => {
        renderedLexiconKey = null;
        dispatch({ type: "ENTER_CHALLENGE_RUN" });
    });
    el["enter-finale-btn"].addEventListener("click", () => {
        dispatch({ type: "ENTER_FINALE" });
    });

    el["abandon-run-btn"].addEventListener("click", () => {
        if (window.confirm("确定放弃当前进度并开启全新一局吗？")) {
            const currentMode = state.run?.mode || "normal";
            renderedLexiconKey = null;
            clearSavedGameState();
            if (currentMode === "challenge") {
                dispatch({ type: "START_CHALLENGE_SETUP", fromAbandon: true }, { persist: false });
            } else {
                dispatch({ type: "START_RUN", mode: "normal" });
            }
        }
    });

    el["clear-btn"].addEventListener("click", () => dispatch({ type: "CLEAR_DRAFT" }));
    el["skip-btn"].addEventListener("click", () => dispatch({ type: "REROLL_CONCEPT" }));
    el["submit-btn"].addEventListener("click", handleSubmit);
    el["leave-word-pack-btn"].addEventListener("click", () => dispatch({ type: "LEAVE_WORD_PACK_SHOP" }));
    el["result-action-btn"].addEventListener("click", () => {
        dispatch({
            type: "CONTINUE_RESULT",
            wasChallengeUnlocked: metaState.challengeUnlocked
        });
    });

    el["restart-game-btn"].addEventListener("click", () => {
        openDifficultyModal();
    });
    el["summary-home-btn"].addEventListener("click", () => {
        dispatch({ type: "RETURN_START" }, { persist: false });
    });

    // Share Summary Poster Modal
    const closeShareModal = () => {
        el["share-overlay"].hidden = true;
        updateModalBodyClass();
    };
    el["share-summary-btn"].addEventListener("click", async () => {
        const run = state.run;
        if (!run || state.screen !== "summary") return;
        const { isVictory, rows } = getSummaryContext(run);
        el["share-summary-btn"].disabled = true;
        try {
            currentSharePoster = await renderSummaryPoster({ run, isVictory, rows });
            el["share-preview-img"].src = currentSharePoster.dataUrl;
            const canCopy = Boolean(navigator.clipboard?.write && typeof window.ClipboardItem === "function");
            el["copy-share-btn"].hidden = !canCopy;
            el["share-feedback"].classList.remove("is-success", "is-error");
            el["share-feedback"].textContent = "移动端可长按图片保存";
            el["share-overlay"].hidden = false;
            updateModalBodyClass();
        } finally {
            el["share-summary-btn"].disabled = false;
        }
    });
    el["close-share-btn"].addEventListener("click", closeShareModal);
    el["share-overlay"].addEventListener("click", (event) => {
        if (event.target === el["share-overlay"]) closeShareModal();
    });
    el["copy-share-btn"].addEventListener("click", async () => {
        if (!currentSharePoster) return;
        try {
            const blob = await canvasToPngBlob(currentSharePoster.canvas);
            await navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]);
            el["share-feedback"].classList.remove("is-error");
            el["share-feedback"].classList.add("is-success");
            el["share-feedback"].textContent = "已复制图片到剪贴板";
        } catch {
            el["share-feedback"].classList.remove("is-success");
            el["share-feedback"].classList.add("is-error");
            el["share-feedback"].textContent = "当前浏览器不支持直接复制，请点击下载或长按保存";
        }
    });
    el["download-share-btn"].addEventListener("click", () => {
        if (!currentSharePoster) return;
        const link = document.createElement("a");
        link.href = currentSharePoster.dataUrl;
        link.download = currentSharePoster.filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        el["share-feedback"].classList.remove("is-error");
        el["share-feedback"].classList.add("is-success");
        el["share-feedback"].textContent = `已开始下载 ${currentSharePoster.filename}`;
    });

    // Settings Modal
    el["open-settings-btn"].addEventListener("click", () => openSettingsModal());
    el["banner-settings-btn"].addEventListener("click", () => openSettingsModal());
    el["close-settings-btn"].addEventListener("click", closeSettingsModal);
    el["settings-overlay"].addEventListener("click", (event) => {
        if (event.target === el["settings-overlay"]) closeSettingsModal();
    });

    el["api-preset-select"].addEventListener("change", () => {
        const presetId = el["api-preset-select"].value;
        const preset = API_PRESETS.find((item) => item.id === presetId);
        syncPresetHint(presetId);
        syncSettingsFieldsVisibility(presetId);
        if (preset && preset.id !== "custom") {
            el["api-endpoint-input"].value = preset.endpoint;
            el["api-model-input"].value = preset.model;
        }
        if (preset?.defaultReasoningMode) {
            el["api-reasoning-select"].value = preset.defaultReasoningMode;
            syncReasoningHint(preset.defaultReasoningMode);
        }
    });

    el["api-reasoning-select"].addEventListener("change", () => {
        syncReasoningHint(el["api-reasoning-select"].value);
    });

    el["toggle-key-btn"].addEventListener("click", () => {
        const isPwd = el["api-key-input"].type === "password";
        el["api-key-input"].type = isPwd ? "text" : "password";
        el["toggle-key-btn"].textContent = isPwd ? "隐藏" : "显示";
    });

    el["test-api-btn"].addEventListener("click", async () => {
        const draftConfig = readSettingsForm();
        el["settings-feedback"].classList.remove("is-success");
        el["settings-feedback"].textContent = "正在测试连接…";
        el["test-api-btn"].disabled = true;
        try {
            const res = await testApiConnection(draftConfig);
            el["settings-feedback"].classList.add("is-success");
            el["settings-feedback"].textContent = `连接成功（耗时 ${res.elapsedMs} ms，回复：${res.sample}）。`;
        } catch (error) {
            el["settings-feedback"].classList.remove("is-success");
            el["settings-feedback"].textContent = error?.message || "测试失败。";
        } finally {
            el["test-api-btn"].disabled = false;
        }
    });

    el["settings-form"].addEventListener("submit", (event) => {
        event.preventDefault();
        apiConfig = saveApiConfig(readSettingsForm());
        renderApiStatus();
        closeSettingsModal();
    });

    // Rules Modal
    const openRules = () => {
        el["rules-overlay"].hidden = false;
        updateModalBodyClass();
    };
    const closeRules = () => {
        el["rules-overlay"].hidden = true;
        updateModalBodyClass();
    };
    el["open-rules-btn"].addEventListener("click", openRules);
    el["close-rules-btn"].addEventListener("click", closeRules);
    el["rules-overlay"].addEventListener("click", (event) => {
        if (event.target === el["rules-overlay"]) closeRules();
    });

    // Keyboard shortcuts
    window.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            if (!el["settings-overlay"].hidden) closeSettingsModal();
            if (!el["share-overlay"].hidden) closeShareModal();
            if (!el["rules-overlay"].hidden) closeRules();
            if (!el["difficulty-overlay"].hidden) closeDifficultyModal();
            if (!el["challenge-overlay"].hidden && state.phase === "challenge-allocate") {
                dispatch({ type: "CANCEL_CHALLENGE_SETUP" }, { persist: false });
            }
            return;
        }
        const tag = event.target?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (
            !el["settings-overlay"].hidden
            || !el["share-overlay"].hidden
            || !el["rules-overlay"].hidden
            || !el["difficulty-overlay"].hidden
            || !el["challenge-overlay"].hidden
            || !el["result-overlay"].hidden
            || !el["event-overlay"].hidden
        ) {
            return;
        }

        if (event.key === "Backspace" && state.screen === "game" && state.phase === "compose") {
            const len = state.encounter?.draft?.length || 0;
            if (len > 0) {
                event.preventDefault();
                dispatch({ type: "REMOVE_WORD", index: len - 1 });
            }
        }
    });
}

function init() {
    cacheElements();
    initSettingsSelects();
    bindEvents();
    render();
}

init();
