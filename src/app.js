import { verifyDevPasscode } from "./config.js";
import {
    CHALLENGE_POINT_BUDGET,
    CHALLENGE_SETUP_PHASES,
    CHALLENGE_SWAP_PLAYER_COUNT,
    INITIAL_STATE,
    PRACTICE_AI_RATE_LIMIT,
    canAffordWordPack,
    checkPracticeAiRateLimit,
    clearSavedGameState,
    gameReducer,
    getBandwidthCost,
    getPenaltyPreview,
    getSwappableBaseWordIds,
    getWordPackCost,
    loadMetaState,
    loadPracticeAiTimestamps,
    loadSavedGameState,
    recordPracticeAiTimestamp,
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
    CHALLENGE_LEVEL_CATALOG,
    LEVEL_CATALOG,
    PENALTY_CATALOG,
    REWARD_CATALOG,
    WORD_CATEGORIES,
    WORD_PACK_CATALOG,
    WORDS_BY_ID,
    getUnlockedPackWords,
    getWordPack
} from "./words.js";
import {
    buildSummarySubtitle,
    canvasToPngBlob,
    renderHostSnapshotPoster,
    renderResultPoster,
    renderShopOfferPoster,
    renderSummaryPoster
} from "./share-image.js";

let state = INITIAL_STATE;
let metaState = loadMetaState();
let apiConfig = loadApiConfig();
let draggedDraftIndex = null;
let renderedLexiconKey = null;
let currentSharePoster = null;
let currentResultSharePayload = null;
let hostConcealTarget = false;
let activeHostTab = "target";

const EVENT_PHASES = new Set(["reward", "word-pack-shop", "penalty", "word-loss", "finale-intro"]);
const CHALLENGE_SETUP_SET = new Set(CHALLENGE_SETUP_PHASES);
const el = {};

function cacheElements() {
    [
        "brand-btn",
        "header-dev-panel-btn",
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
        "host-toolbar",
        "host-copy-target-btn",
        "host-conceal-btn",
        "host-snapshot-btn",
        "open-host-panel-btn",
        "health-value",
        "skips-value",
        "bandwidth-value",
        "run-progress",
        "encounter-section",
        "target-tile",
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
        "host-verify-ai-btn",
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
        "host-shop-snapshot-btn",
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
        "difficulty-grid",
        "close-difficulty-btn",
        "choose-normal-btn",
        "choose-challenge-btn",
        "choose-host-btn",
        "host-mode-note",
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
        "share-title",
        "close-share-btn",
        "share-preview-img",
        "share-reveal-wrap",
        "share-reveal-answer",
        "share-feedback",
        "copy-share-btn",
        "download-share-btn",
        "host-judge-overlay",
        "close-host-judge-btn",
        "host-judge-form",
        "host-judge-clue",
        "host-judge-target-note",
        "host-guess-0",
        "host-guess-1",
        "host-guess-2",
        "host-guess-3",
        "host-guess-4",
        "host-waive-bandwidth",
        "host-judge-ai-btn",
        "host-judge-verify-ai-btn",
        "host-judge-hit-btn",
        "host-judge-submit-btn",
        "host-panel-overlay",
        "close-host-panel-btn",
        "host-tab-target",
        "host-tab-stats",
        "host-tab-packs",
        "host-tab-disabled",
        "host-pane-target",
        "host-pane-stats",
        "host-pane-packs",
        "host-pane-disabled",
        "host-pool-select",
        "host-target-search",
        "host-random-target-btn",
        "host-panel-copy-target-btn",
        "host-custom-char",
        "host-custom-gloss",
        "host-set-custom-btn",
        "host-target-grid",
        "host-stat-health",
        "host-stat-skips",
        "host-stat-bandwidth",
        "host-stat-levels",
        "host-constraint-repeat",
        "host-constraint-rank",
        "host-apply-stats-btn",
        "host-skip-level-btn",
        "host-finish-run-btn",
        "host-packs-grid",
        "host-disabled-summary",
        "host-clear-disabled-btn",
        "host-disabled-grid",
        "result-overlay",
        "result-panel",
        "result-subtitle",
        "result-title",
        "result-detail",
        "result-guesses",
        "result-snapshot-btn",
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
        "close-rules-btn",
        "rules-tiles",
        "rules-dev-trigger",
        "rules-dev-status",
        "dev-auth-overlay",
        "close-dev-auth-btn",
        "dev-auth-form",
        "dev-passcode-input",
        "dev-auth-feedback",
        "cancel-dev-auth-btn",
        "confirm-dev-auth-btn"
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
    const enrichedAction = action?.type?.startsWith("HOST_")
        ? { ...action, devMode: Boolean(metaState.devMode) }
        : action;
    state = gameReducer(state, enrichedAction);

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
        || !el["host-judge-overlay"].hidden
        || !el["host-panel-overlay"].hidden
        || !el["rules-overlay"].hidden
        || !el["dev-auth-overlay"].hidden;
    document.body.classList.toggle("modal-open", anyOpen);
}

function isRestrictedSandbox(run = state.run) {
    return Boolean(run?.mode === "host" && (run.sandboxRestricted || !metaState.devMode));
}

function openDifficultyModal() {
    const unlocked = Boolean(metaState.challengeUnlocked);
    const devMode = Boolean(metaState.devMode);
    const canSandbox = devMode || Boolean(metaState.practiceMode);
    el["choose-challenge-btn"].disabled = !unlocked;
    el["challenge-lock-note"].hidden = unlocked;
    el["choose-host-btn"].hidden = !canSandbox;
    el["host-mode-note"].hidden = !canSandbox || devMode;
    el["difficulty-grid"].classList.toggle("choice-grid-3", canSandbox);
    el["difficulty-grid"].classList.toggle("choice-grid-2", !canSandbox);
    el["difficulty-modal-card"].classList.toggle("has-dev-mode", canSandbox);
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
        const isHost = saved.run?.mode === "host";
        const isMidSwap = saved.phase === "challenge-swap-pick" || saved.phase === "challenge-swap-reveal";
        const levelNum = (saved.run?.levelIndex || 0) + 1;
        if (isMidSwap) {
            el["resume-game-btn"].textContent = "继续对局（挑战 · 取舍）";
        } else if (isChallenge) {
            el["resume-game-btn"].textContent = `继续对局（挑战 · 第 ${levelNum} / ${saved.run.levels.length} 关）`;
        } else if (isHost) {
            const label = saved.run.sandboxRestricted ? "演练" : "沙盒";
            el["resume-game-btn"].textContent = `继续对局（${label} · 第 ${levelNum} / ${saved.run.levels.length} 关）`;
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
    const isHost = run.mode === "host";
    const isFinale = isChallenge && run.levelIndex >= 10;
    const hostPrefix = isRestrictedSandbox(run) ? "演练 · " : "沙盒 · ";
    const modePrefix = isChallenge ? (isFinale ? "挑战 · 终局 · " : "挑战 · ") : (isHost ? hostPrefix : "");

    el["level-label"].textContent = `${modePrefix}第 ${String(levelNumber).padStart(2, "0")} / ${run.levels.length} 关`;
    el["host-toolbar"].hidden = !isHost;
    el["host-conceal-btn"].textContent = hostConcealTarget ? "显示目标" : "遮挡目标";
    el["health-value"].textContent = String(run.health);
    el["health-value"].classList.toggle("is-low", run.health <= 1);
    el["skips-value"].textContent = String(run.skips);
    el["skips-value"].classList.toggle("is-low", run.skips === 0);
    el["bandwidth-value"].textContent = `${run.bandwidth} 字`;
    el["bandwidth-value"].classList.toggle("is-low", run.bandwidth <= 12);

    el["run-progress"].classList.toggle("is-challenge", run.levels.length > 10);
    el["run-progress"].style.gridTemplateColumns = `repeat(${run.levels.length}, 1fr)`;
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

    const isHost = run.mode === "host";
    const conceal = isHost && hostConcealTarget;
    el["target-tile"].classList.toggle("is-host-clickable", isHost);
    el["target-tile"].classList.toggle("is-concealed", conceal);
    el["target-tile"].title = isHost ? "点击切换遮挡/显示目标字" : "";

    if (conceal) {
        el["target-concept"].textContent = "？";
        el["target-gloss"].textContent = "hidden";
        el["target-gloss"].hidden = false;
    } else {
        el["target-concept"].textContent = level.concept;
        if (level.gloss) {
            el["target-gloss"].textContent = level.gloss;
            el["target-gloss"].hidden = false;
        } else {
            el["target-gloss"].textContent = "";
            el["target-gloss"].hidden = true;
        }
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
    const isHost = run.mode === "host";
    const allowManualJudge = isHost && !isRestrictedSandbox(run);
    el["host-verify-ai-btn"].hidden = !isHost;
    el["host-verify-ai-btn"].disabled = isEvaluating || draft.length === 0;
    el["host-verify-ai-btn"].textContent = isEvaluating ? "验证中…" : "仅验证 AI";
    const submitLabel = el["submit-btn"].querySelector(".btn-label");
    if (submitLabel) {
        submitLabel.textContent = allowManualJudge ? "录入猜测" : "发送给 AI";
    }
    el["submit-btn"].disabled = allowManualJudge
        ? isEvaluating
        : (isEvaluating || draft.length === 0 || draft.length > run.bandwidth);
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
    el["host-shop-snapshot-btn"].hidden = run.mode !== "host";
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

    if (result.previewOnly) {
        el["result-detail"].hidden = false;
        if (isSuccess) {
            el["result-detail"].textContent = "仅 AI 验证：已命中，未扣除资源且不推进流程。";
        } else {
            const nearMissNote = result.matchedGuess
                ? `（虽落在第 ${result.guesses.indexOf(result.matchedGuess) + 1} 位，但超出当前 Top ${result.maxGuessRank} 窗口）`
                : "";
            el["result-detail"].textContent = `仅 AI 验证：未命中，未扣除资源且不推进流程。${nearMissNote}`;
        }
        el["result-action-btn"].textContent = "返回";
    } else if (isSuccess) {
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
    const { line1, line2, showUnlock } = buildSummarySubtitle(run, isVictory);
    const row1El = document.createElement("span");
    row1El.className = "summary-copy-line";
    row1El.appendChild(document.createTextNode(line1));
    if (showUnlock) {
        row1El.appendChild(document.createTextNode(" · "));
        const unlockSpan = document.createElement("span");
        unlockSpan.className = "summary-unlock-note";
        unlockSpan.textContent = "已解锁挑战模式";
        row1El.appendChild(unlockSpan);
    }
    const row2El = document.createElement("span");
    row2El.className = "summary-copy-line is-secondary";
    row2El.textContent = line2;
    el["summary-copy"].replaceChildren(row1El, row2El);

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
    el["header-dev-panel-btn"].hidden = !(
        showGameUi
        && state.run
        && state.run.mode !== "host"
        && metaState.devMode
    );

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
    if (!el["host-panel-overlay"].hidden) {
        renderHostPanelContent();
    }
    updateModalBodyClass();
}

async function submitToAi({ previewOnly = false } = {}) {
    if (state.phase !== "compose") return;
    if (!isApiConfigured(apiConfig)) {
        openSettingsModal("请先配置 AI 接口（填写自己的 API Key，或在 src/config.js 中填入默认免费代理地址）。");
        return;
    }

    const description = draftText();
    if (!description) return;

    if (isRestrictedSandbox(state.run)) {
        const rate = checkPracticeAiRateLimit(loadPracticeAiTimestamps());
        if (!rate.allowed) {
            dispatch(
                {
                    type: "SET_ERROR",
                    message: `演练模式 AI 请求限制为 ${PRACTICE_AI_RATE_LIMIT} 次/分钟，请 ${rate.retryAfterSec} 秒后再试。`
                },
                { persist: false }
            );
            return;
        }
        recordPracticeAiTimestamp();
    }

    const aiMode = state.run?.hostPoolMode
        || (state.run?.mode === "challenge" ? "challenge" : "normal");
    const usePreview = Boolean(previewOnly && state.run?.mode === "host");
    dispatch({ type: "SUBMIT_STARTED", previewOnly: usePreview });
    try {
        const guesses = await requestGuesses(description, apiConfig, { mode: aiMode });
        dispatch({ type: "EVALUATION_RECEIVED", guesses, previewOnly: usePreview });
    } catch (error) {
        dispatch({ type: "SUBMIT_FAILED", message: error?.message || "AI 猜词失败，请重试。" });
    }
}

async function handleSubmit() {
    if (state.phase !== "compose") return;
    if (state.run?.mode === "host" && !isRestrictedSandbox(state.run)) {
        openHostJudgeModal();
        return;
    }
    await submitToAi();
}

/* Host Mode Modals */
function hostGuessInputs() {
    return [
        el["host-guess-0"],
        el["host-guess-1"],
        el["host-guess-2"],
        el["host-guess-3"],
        el["host-guess-4"]
    ];
}

function openHostJudgeModal() {
    const run = state.run;
    const level = currentLevel();
    if (!run || !level || run.mode !== "host" || isRestrictedSandbox(run)) return;

    const clue = draftText();
    el["host-judge-clue"].textContent = clue ? `${clue}（${state.encounter.draft.length} 字）` : "（空）";
    el["host-judge-target-note"].textContent = hostConcealTarget
        ? "目标已遮挡"
        : `目标：${level.concept}${level.gloss ? ` (${level.gloss})` : ""}`;
    hostGuessInputs().forEach((input) => {
        input.value = "";
    });
    el["host-waive-bandwidth"].checked = false;
    const canCallAi = isApiConfigured(apiConfig) && Boolean(clue);
    el["host-judge-ai-btn"].hidden = !canCallAi;
    el["host-judge-verify-ai-btn"].hidden = !canCallAi;
    el["host-judge-overlay"].hidden = false;
    updateModalBodyClass();
    el["host-guess-0"].focus();
}

function closeHostJudgeModal() {
    el["host-judge-overlay"].hidden = true;
    updateModalBodyClass();
}

function canUseControlPanel() {
    return Boolean(state.run && (state.run.mode === "host" || metaState.devMode));
}

function openHostPanel(tab = activeHostTab) {
    if (!canUseControlPanel()) return;
    activeHostTab = tab;
    el["host-panel-overlay"].hidden = false;
    renderHostPanelContent();
    updateModalBodyClass();
}

function closeHostPanel() {
    el["host-panel-overlay"].hidden = true;
    updateModalBodyClass();
}

function renderHostPanelContent() {
    const run = state.run;
    if (!run || !canUseControlPanel()) return;

    const tabs = ["target", "stats", "packs", "disabled"];
    tabs.forEach((tab) => {
        el[`host-tab-${tab}`].classList.toggle("is-active", activeHostTab === tab);
        el[`host-pane-${tab}`].hidden = activeHostTab !== tab;
    });

    if (activeHostTab === "target") {
        el["host-pool-select"].value = run.hostPoolMode || (run.mode === "challenge" ? "challenge" : "normal");
        renderHostTargetGrid();
    } else if (activeHostTab === "stats") {
        el["host-stat-health"].value = String(run.health);
        el["host-stat-skips"].value = String(run.skips);
        el["host-stat-bandwidth"].value = String(run.bandwidth);
        el["host-stat-levels"].value = String(run.levels.length);
        el["host-stat-levels"].min = String(Math.max(1, run.cleared + 1));
        el["host-constraint-repeat"].value = run.constraints.maxWordUses ? String(run.constraints.maxWordUses) : "";
        el["host-constraint-rank"].value = String(run.constraints.maxGuessRank || 5);
    } else if (activeHostTab === "packs") {
        const owned = new Set(run.ownedPackIds);
        el["host-packs-grid"].replaceChildren();
        WORD_PACK_CATALOG.forEach((pack) => {
            const isOwned = owned.has(pack.id);
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `host-pack-card${isOwned ? " is-owned" : ""}`;
            const head = document.createElement("div");
            head.className = "host-pack-head";
            const nameSpan = document.createElement("span");
            nameSpan.textContent = pack.name;
            const statusSpan = document.createElement("span");
            statusSpan.textContent = isOwned ? "已启用" : "+";
            head.append(nameSpan, statusSpan);
            const chars = document.createElement("div");
            chars.className = "host-pack-chars";
            chars.textContent = pack.words.map((w) => w.text).join("");
            btn.append(head, chars);
            btn.addEventListener("click", () => {
                renderedLexiconKey = null;
                dispatch({ type: "HOST_TOGGLE_PACK", packId: pack.id });
            });
            el["host-packs-grid"].appendChild(btn);
        });
    } else if (activeHostTab === "disabled") {
        const disabledSet = new Set(run.constraints.disabledWordIds);
        el["host-disabled-summary"].textContent = `当前已禁用 ${disabledSet.size} 字（点击下方单字切换禁用状态）`;
        el["host-disabled-grid"].replaceChildren();
        const allAvailable = [
            ...WORD_CATEGORIES.flatMap((c) => c.words),
            ...getUnlockedPackWords(run.ownedPackIds)
        ];
        allAvailable.forEach((word) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `host-disabled-tile${disabledSet.has(word.id) ? " is-disabled" : ""}`;
            btn.textContent = word.text;
            btn.addEventListener("click", () => {
                dispatch({ type: "HOST_SET_CONSTRAINTS", toggleDisabledWordId: word.id });
            });
            el["host-disabled-grid"].appendChild(btn);
        });
    }
}

function renderHostTargetGrid() {
    const query = el["host-target-search"].value.trim().toLowerCase();
    const currentConcept = currentLevel()?.concept || "";
    const activePool = state.run?.hostPoolMode || (state.run?.mode === "challenge" ? "challenge" : "normal");
    const catalog = activePool === "challenge"
        ? CHALLENGE_LEVEL_CATALOG
        : LEVEL_CATALOG;
    const filtered = catalog.filter((item) => {
        if (!query) return true;
        return item.concept.includes(query) || item.gloss.toLowerCase().includes(query);
    });
    el["host-target-grid"].replaceChildren();
    filtered.forEach((item) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `host-target-item${item.concept === currentConcept ? " is-current" : ""}`;
        const ch = document.createElement("span");
        ch.className = "host-target-item-char";
        ch.textContent = item.concept;
        const gl = document.createElement("span");
        gl.className = "host-target-item-gloss";
        gl.textContent = item.gloss;
        btn.append(ch, gl);
        btn.addEventListener("click", () => {
            dispatch({ type: "HOST_SET_TARGET", concept: item.concept, gloss: item.gloss });
            closeHostPanel();
        });
        el["host-target-grid"].appendChild(btn);
    });
}

function openSharePosterModal(poster, title, { showRevealToggle = false, revealChecked = true } = {}) {
    currentSharePoster = poster;
    el["share-title"].textContent = title;
    el["share-preview-img"].src = poster.dataUrl;
    el["share-reveal-wrap"].hidden = !showRevealToggle;
    el["share-reveal-answer"].checked = Boolean(revealChecked);
    const canCopy = Boolean(navigator.clipboard?.write && typeof window.ClipboardItem === "function");
    el["copy-share-btn"].hidden = !canCopy;
    el["share-feedback"].classList.remove("is-success", "is-error");
    el["share-feedback"].textContent = "移动端可长按图片保存";
    el["share-overlay"].hidden = false;
    updateModalBodyClass();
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
        hostConcealTarget = false;
        renderedLexiconKey = null;
        clearSavedGameState();
        dispatch({ type: "START_RUN", mode: "normal" });
    });

    el["choose-challenge-btn"].addEventListener("click", () => {
        if (!metaState.challengeUnlocked) return;
        closeDifficultyModal();
        hostConcealTarget = false;
        dispatch({ type: "START_CHALLENGE_SETUP", fromAbandon: false }, { persist: false });
    });

    el["choose-host-btn"].addEventListener("click", () => {
        if (!metaState.devMode && !metaState.practiceMode) return;
        closeDifficultyModal();
        hostConcealTarget = false;
        renderedLexiconKey = null;
        clearSavedGameState();
        dispatch({
            type: "START_RUN",
            mode: "host",
            sandboxRestricted: !metaState.devMode
        });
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
            hostConcealTarget = false;
            renderedLexiconKey = null;
            clearSavedGameState();
            if (currentMode === "challenge") {
                dispatch({ type: "START_CHALLENGE_SETUP", fromAbandon: true }, { persist: false });
            } else {
                dispatch({
                    type: "START_RUN",
                    mode: currentMode,
                    sandboxRestricted: currentMode === "host" && !metaState.devMode
                });
            }
        }
    });

    // Host toolbar & target conceal
    const toggleHostConceal = () => {
        if (state.run?.mode !== "host") return;
        hostConcealTarget = !hostConcealTarget;
        renderRunHeader();
        renderTargetAndConstraints();
    };
    el["host-conceal-btn"].addEventListener("click", toggleHostConceal);
    el["target-tile"].addEventListener("click", toggleHostConceal);

    const copyHostTargetText = async (triggerBtn) => {
        const run = state.run;
        const level = currentLevel();
        if (!run || !level || run.mode !== "host") return;
        const num = String(run.levelIndex + 1).padStart(2, "0");
        const glossPart = level.gloss ? `（${level.gloss}）` : "";
        const text = `【第 ${num} 关目标字】${level.concept}${glossPart}`;
        const prevLabel = triggerBtn.textContent;
        try {
            await navigator.clipboard.writeText(text);
            triggerBtn.textContent = "已复制";
        } catch {
            window.prompt("复制下方目标字私聊给描述位：", text);
            return;
        }
        setTimeout(() => {
            triggerBtn.textContent = prevLabel;
        }, 1200);
    };
    el["host-copy-target-btn"].addEventListener("click", () => copyHostTargetText(el["host-copy-target-btn"]));
    el["host-panel-copy-target-btn"].addEventListener("click", () => copyHostTargetText(el["host-panel-copy-target-btn"]));

    el["host-shop-snapshot-btn"].addEventListener("click", async () => {
        const run = state.run;
        if (!run || run.mode !== "host" || state.phase !== "word-pack-shop") return;
        const offers = (state.exchange?.offers || [])
            .map((offer) => {
                const pack = getWordPack(offer.packId);
                if (!pack) return null;
                const cost = getWordPackCost(run, offer.resource);
                return {
                    pack,
                    costLabel: formatCostLabel(offer.resource, cost),
                    affordable: canAffordWordPack(run, offer.resource)
                };
            })
            .filter(Boolean);
        el["host-shop-snapshot-btn"].disabled = true;
        try {
            const poster = await renderShopOfferPoster({ run, offers });
            openSharePosterModal(poster, "交易选项图");
        } finally {
            el["host-shop-snapshot-btn"].disabled = false;
        }
    });

    el["header-dev-panel-btn"].addEventListener("click", () => openHostPanel());
    el["open-host-panel-btn"].addEventListener("click", () => openHostPanel());
    el["host-snapshot-btn"].addEventListener("click", async () => {
        const run = state.run;
        if (!run || run.mode !== "host") return;
        el["host-snapshot-btn"].disabled = true;
        try {
            const draftChars = (state.encounter?.draft || []).map((id) => WORDS_BY_ID.get(id)?.text || "");
            const lexiconGroups = [
                ...WORD_CATEGORIES.map((category) => ({
                    name: category.name,
                    isPack: false,
                    words: category.words
                })),
                ...run.ownedPackIds
                    .map((id) => getWordPack(id))
                    .filter(Boolean)
                    .map((pack) => ({
                        name: pack.name,
                        isPack: true,
                        words: pack.words
                    }))
            ];
            const poster = await renderHostSnapshotPoster({
                run,
                draftChars,
                latestGuesses: state.encounter?.latestGuesses || [],
                lexiconGroups,
                disabledWordIds: run.constraints.disabledWordIds
            });
            openSharePosterModal(poster, "状态图（已隐藏目标字）");
        } finally {
            el["host-snapshot-btn"].disabled = false;
        }
    });

    // Host Manual Judge Modal
    el["close-host-judge-btn"].addEventListener("click", closeHostJudgeModal);
    el["host-judge-overlay"].addEventListener("click", (event) => {
        if (event.target === el["host-judge-overlay"]) closeHostJudgeModal();
    });
    const guessInputs = hostGuessInputs();
    guessInputs.forEach((input, idx) => {
        let isComposing = false;
        const commitValue = () => {
            const raw = input.value.replace(/\s+/g, "");
            if (!raw) return;
            // Do not hijack focus if user is still typing ASCII pinyin letters
            if (/^[a-zA-Z0-9']+$/u.test(raw)) return;
            const chars = Array.from(raw);
            if (chars.length > 1) {
                chars.slice(0, 5 - idx).forEach((ch, offset) => {
                    guessInputs[idx + offset].value = ch;
                });
                const nextIdx = Math.min(4, idx + chars.length);
                guessInputs[nextIdx].focus();
            } else if (chars.length === 1 && idx < 4) {
                guessInputs[idx + 1].focus();
            }
        };
        input.addEventListener("compositionstart", () => {
            isComposing = true;
        });
        input.addEventListener("compositionend", () => {
            isComposing = false;
            commitValue();
        });
        input.addEventListener("input", (event) => {
            if (isComposing || event.isComposing) return;
            commitValue();
        });
        input.addEventListener("keydown", (event) => {
            if (isComposing || event.isComposing) return;
            if (event.key === "Backspace" && !input.value && idx > 0) {
                guessInputs[idx - 1].focus();
            }
        });
    });
    el["host-judge-form"].addEventListener("submit", (event) => {
        event.preventDefault();
        const guesses = guessInputs.map((inp) => inp.value.trim());
        const waiveBandwidth = el["host-waive-bandwidth"].checked;
        closeHostJudgeModal();
        dispatch({ type: "HOST_MANUAL_EVALUATE", guesses, waiveBandwidth });
    });
    el["host-judge-hit-btn"].addEventListener("click", () => {
        const level = currentLevel();
        if (!level) return;
        const guesses = [level.concept, "×", "×", "×", "×"];
        const waiveBandwidth = el["host-waive-bandwidth"].checked;
        closeHostJudgeModal();
        dispatch({ type: "HOST_MANUAL_EVALUATE", guesses, waiveBandwidth });
    });
    el["host-judge-ai-btn"].addEventListener("click", () => {
        closeHostJudgeModal();
        submitToAi();
    });
    el["host-judge-verify-ai-btn"].addEventListener("click", () => {
        closeHostJudgeModal();
        submitToAi({ previewOnly: true });
    });
    el["host-verify-ai-btn"].addEventListener("click", () => {
        submitToAi({ previewOnly: true });
    });

    // Host Control Panel Modal
    el["close-host-panel-btn"].addEventListener("click", closeHostPanel);
    el["host-panel-overlay"].addEventListener("click", (event) => {
        if (event.target === el["host-panel-overlay"]) closeHostPanel();
    });
    ["target", "stats", "packs", "disabled"].forEach((tab) => {
        el[`host-tab-${tab}`].addEventListener("click", () => {
            activeHostTab = tab;
            renderHostPanelContent();
        });
    });
    el["host-pool-select"].addEventListener("change", () => {
        dispatch({ type: "HOST_SET_POOL_MODE", poolMode: el["host-pool-select"].value });
    });
    el["host-target-search"].addEventListener("input", renderHostTargetGrid);
    el["host-random-target-btn"].addEventListener("click", () => {
        dispatch({ type: "HOST_RANDOM_TARGET" });
    });
    el["host-set-custom-btn"].addEventListener("click", () => {
        const rawChar = Array.from(el["host-custom-char"].value.trim())[0] || "";
        if (!rawChar) return;
        const gloss = el["host-custom-gloss"].value.trim();
        el["host-custom-char"].value = "";
        el["host-custom-gloss"].value = "";
        dispatch({ type: "HOST_SET_TARGET", concept: rawChar, gloss });
        closeHostPanel();
    });
    el["host-apply-stats-btn"].addEventListener("click", () => {
        dispatch({
            type: "HOST_UPDATE_RESOURCES",
            health: el["host-stat-health"].value,
            skips: el["host-stat-skips"].value,
            bandwidth: el["host-stat-bandwidth"].value,
            levelCount: el["host-stat-levels"].value
        });
        dispatch({
            type: "HOST_SET_CONSTRAINTS",
            maxWordUses: el["host-constraint-repeat"].value ? Number(el["host-constraint-repeat"].value) : null,
            maxGuessRank: Number(el["host-constraint-rank"].value) || 5
        });
        closeHostPanel();
    });
    el["host-skip-level-btn"].addEventListener("click", () => {
        closeHostPanel();
        dispatch({ type: "HOST_SKIP_TO_NEXT" });
    });
    el["host-finish-run-btn"].addEventListener("click", () => {
        closeHostPanel();
        dispatch({ type: "HOST_FINISH_RUN" });
    });
    el["host-clear-disabled-btn"].addEventListener("click", () => {
        dispatch({ type: "HOST_SET_CONSTRAINTS", clearDisabled: true });
    });

    el["clear-btn"].addEventListener("click", () => dispatch({ type: "CLEAR_DRAFT" }));
    el["skip-btn"].addEventListener("click", () => dispatch({ type: "REROLL_CONCEPT" }));
    el["submit-btn"].addEventListener("click", handleSubmit);
    el["leave-word-pack-btn"].addEventListener("click", () => dispatch({ type: "LEAVE_WORD_PACK_SHOP" }));
    el["result-snapshot-btn"].addEventListener("click", async () => {
        const run = state.run;
        const level = currentLevel();
        const result = state.result;
        if (!run || !level || !result) return;
        const draftChars = (state.encounter?.draft || []).map((id) => WORDS_BY_ID.get(id)?.text || "");
        const canToggleAnswer = result.status !== "success" && !result.matchedGuess;
        currentResultSharePayload = { run, level, draftChars, result };
        el["result-snapshot-btn"].disabled = true;
        try {
            const poster = await renderResultPoster({
                ...currentResultSharePayload,
                revealAnswer: canToggleAnswer
            });
            openSharePosterModal(poster, "猜测结果图", {
                showRevealToggle: canToggleAnswer,
                revealChecked: true
            });
        } finally {
            el["result-snapshot-btn"].disabled = false;
        }
    });

    el["share-reveal-answer"].addEventListener("change", async () => {
        if (!currentResultSharePayload) return;
        const poster = await renderResultPoster({
            ...currentResultSharePayload,
            revealAnswer: el["share-reveal-answer"].checked
        });
        currentSharePoster = poster;
        el["share-preview-img"].src = poster.dataUrl;
    });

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
            const poster = await renderSummaryPoster({ run, isVictory, rows });
            openSharePosterModal(poster, "结算图");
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

    // Rules Modal (+ hidden triggers: "你知我知" -> Dev Mode w/ SHA-256 passcode; "我我我" -> Practice Mode restricted sandbox)
    let rulesClickHistory = "";
    const renderRulesDevStatus = (message = "") => {
        const devActive = Boolean(metaState.devMode);
        const practiceActive = Boolean(metaState.practiceMode);
        if (message) {
            el["rules-dev-status"].textContent = message;
            el["rules-dev-status"].hidden = false;
        } else if (devActive) {
            el["rules-dev-status"].textContent = "开发者模式已开启 · 完整沙盒与后台已开放";
            el["rules-dev-status"].hidden = false;
        } else if (practiceActive) {
            el["rules-dev-status"].textContent = "演练模式已开启 · 限制沙盒已开放（6次/分）";
            el["rules-dev-status"].hidden = false;
        } else {
            el["rules-dev-status"].textContent = "";
            el["rules-dev-status"].hidden = true;
        }
        el["rules-dev-status"].classList.toggle("is-active", devActive || practiceActive);
        el["rules-dev-trigger"].classList.toggle("is-dev-flash", devActive || practiceActive);
    };
    const openRules = () => {
        rulesClickHistory = "";
        renderRulesDevStatus();
        el["rules-overlay"].hidden = false;
        updateModalBodyClass();
    };
    const closeRules = () => {
        rulesClickHistory = "";
        el["rules-overlay"].hidden = true;
        updateModalBodyClass();
    };
    const openDevAuthModal = () => {
        el["dev-passcode-input"].value = "";
        el["dev-auth-feedback"].textContent = "";
        el["dev-auth-overlay"].hidden = false;
        updateModalBodyClass();
        el["dev-passcode-input"].focus();
    };
    const closeDevAuthModal = () => {
        el["dev-passcode-input"].value = "";
        el["dev-auth-feedback"].textContent = "";
        el["dev-auth-overlay"].hidden = true;
        updateModalBodyClass();
    };
    el["rules-tiles"].addEventListener("click", (event) => {
        const tile = event.target.closest(".rules-tile");
        if (!tile) return;
        const ch = tile.textContent.trim();
        if (!ch) return;
        rulesClickHistory = (rulesClickHistory + ch).slice(-8);

        if (rulesClickHistory.endsWith("你知我知")) {
            rulesClickHistory = "";
            if (metaState.devMode) {
                metaState = { ...metaState, devMode: false };
                saveMetaState(metaState);
                renderRulesDevStatus("已退出开发者模式");
                if (state.run?.mode !== "host") {
                    closeHostPanel();
                }
                closeHostJudgeModal();
                render();
            } else {
                openDevAuthModal();
            }
        } else if (rulesClickHistory.endsWith("我我我")) {
            rulesClickHistory = "";
            const nextPractice = !metaState.practiceMode;
            metaState = { ...metaState, practiceMode: nextPractice };
            saveMetaState(metaState);
            renderRulesDevStatus(
                nextPractice
                    ? "已进入演练模式 · 限制沙盒已开放（6次/分）"
                    : "已退出演练模式"
            );
            render();
        }
    });
    el["dev-auth-form"].addEventListener("submit", async (event) => {
        event.preventDefault();
        const raw = el["dev-passcode-input"].value.trim();
        if (!raw) {
            el["dev-auth-feedback"].textContent = "请输入口令";
            el["dev-passcode-input"].focus();
            return;
        }
        el["confirm-dev-auth-btn"].disabled = true;
        try {
            const ok = await verifyDevPasscode(raw);
            if (!ok) {
                el["dev-auth-feedback"].textContent = "口令错误";
                el["dev-passcode-input"].select();
                el["dev-passcode-input"].focus();
                return;
            }
            metaState = { ...metaState, devMode: true };
            saveMetaState(metaState);
            closeDevAuthModal();
            renderRulesDevStatus("已进入开发者模式 · 完整沙盒与后台已开放");
            render();
        } finally {
            el["confirm-dev-auth-btn"].disabled = false;
        }
    });
    el["close-dev-auth-btn"].addEventListener("click", closeDevAuthModal);
    el["cancel-dev-auth-btn"].addEventListener("click", closeDevAuthModal);
    el["dev-auth-overlay"].addEventListener("click", (event) => {
        if (event.target === el["dev-auth-overlay"]) closeDevAuthModal();
    });
    el["open-rules-btn"].addEventListener("click", openRules);
    el["close-rules-btn"].addEventListener("click", closeRules);
    el["rules-overlay"].addEventListener("click", (event) => {
        if (event.target === el["rules-overlay"]) closeRules();
    });

    // Keyboard shortcuts
    window.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            if (!el["dev-auth-overlay"].hidden) {
                closeDevAuthModal();
                return;
            }
            if (!el["settings-overlay"].hidden) closeSettingsModal();
            if (!el["share-overlay"].hidden) closeShareModal();
            if (!el["host-judge-overlay"].hidden) closeHostJudgeModal();
            if (!el["host-panel-overlay"].hidden) closeHostPanel();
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
            || !el["host-judge-overlay"].hidden
            || !el["host-panel-overlay"].hidden
            || !el["rules-overlay"].hidden
            || !el["dev-auth-overlay"].hidden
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
