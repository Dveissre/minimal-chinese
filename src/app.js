import {
    INITIAL_STATE,
    canAffordWordPack,
    clearSavedGameState,
    gameReducer,
    getBandwidthCost,
    getPenaltyPreview,
    getWordPackCost,
    loadSavedGameState,
    saveGameState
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

let state = INITIAL_STATE;
let apiConfig = loadApiConfig();
let draggedDraftIndex = null;
let renderedLexiconKey = null;

const EVENT_PHASES = new Set(["reward", "word-pack-shop", "penalty", "word-loss"]);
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
        "summary-screen",
        "summary-title",
        "summary-copy",
        "summary-home-btn",
        "restart-game-btn",
        "summary-rows",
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
    if (persist) {
        if (state.screen === "game") {
            saveGameState(state);
        } else if (state.screen === "summary") {
            clearSavedGameState();
        }
    }
    render();
    if (prevPhase !== "result" && state.phase === "result") {
        el["result-panel"].focus();
    } else if (!EVENT_PHASES.has(prevPhase) && EVENT_PHASES.has(state.phase)) {
        el["event-modal-card"].focus();
    }
}

function updateModalBodyClass() {
    const anyOpen = !el["result-overlay"].hidden
        || !el["event-overlay"].hidden
        || !el["settings-overlay"].hidden
        || !el["rules-overlay"].hidden;
    document.body.classList.toggle("modal-open", anyOpen);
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
        const levelNum = (saved.run?.levelIndex || 0) + 1;
        el["resume-game-btn"].textContent = `继续对局（第 ${levelNum} / ${saved.run.levels.length} 关）`;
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

    el["level-label"].textContent = `第 ${String(levelNumber).padStart(2, "0")} / ${run.levels.length} 关`;
    el["health-value"].textContent = String(run.health);
    el["health-value"].classList.toggle("is-low", run.health <= 1);
    el["skips-value"].textContent = String(run.skips);
    el["skips-value"].classList.toggle("is-low", run.skips === 0);
    el["bandwidth-value"].textContent = `${run.bandwidth} 字`;
    el["bandwidth-value"].classList.toggle("is-low", run.bandwidth <= 12);

    el["run-progress"].replaceChildren();
    run.progress.forEach((status, index) => {
        const li = document.createElement("li");
        li.className = `progress-step progress-${status}`;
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
        el["result-action-btn"].textContent = state.run.levelIndex >= state.run.levels.length - 1
            ? "查看通关战绩"
            : "进入过关休整";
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

function renderSummaryScreen() {
    const run = state.run;
    if (!run || state.screen !== "summary") return;

    const isVictory = state.phase === "complete";
    el["summary-title"].textContent = isVictory ? "通关" : "失败";
    el["summary-title"].classList.toggle("is-failure", !isVictory);
    const metaParts = [
        `通关 ${run.cleared} / ${run.levels.length}`,
        `用字 ${run.wordsTransmitted}`,
        `提交 ${run.attempts}`,
        `字包 ${run.ownedPackIds.length}`,
        `余 ${run.bandwidth} 字`
    ];
    el["summary-copy"].textContent = metaParts.join(" · ");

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

    el["start-screen"].hidden = state.screen !== "start";
    el["game-screen"].hidden = state.screen !== "game";
    el["summary-screen"].hidden = state.screen !== "summary";

    renderApiStatus();

    if (state.screen === "start") {
        renderStartScreen();
    } else if (state.screen === "game") {
        renderRunHeader();
        renderTargetAndConstraints();
        renderComposer();
        updateLexiconStates();
    } else if (state.screen === "summary") {
        renderSummaryScreen();
    }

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
        const guesses = await requestGuesses(description, apiConfig);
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
        renderedLexiconKey = null;
        clearSavedGameState();
        dispatch({ type: "START_RUN" });
    });

    el["abandon-run-btn"].addEventListener("click", () => {
        if (window.confirm("确定放弃当前进度并开启全新一局吗？")) {
            renderedLexiconKey = null;
            clearSavedGameState();
            dispatch({ type: "START_RUN" });
        }
    });

    el["clear-btn"].addEventListener("click", () => dispatch({ type: "CLEAR_DRAFT" }));
    el["skip-btn"].addEventListener("click", () => dispatch({ type: "REROLL_CONCEPT" }));
    el["submit-btn"].addEventListener("click", handleSubmit);
    el["leave-word-pack-btn"].addEventListener("click", () => dispatch({ type: "LEAVE_WORD_PACK_SHOP" }));
    el["result-action-btn"].addEventListener("click", () => dispatch({ type: "CONTINUE_RESULT" }));

    el["restart-game-btn"].addEventListener("click", () => {
        renderedLexiconKey = null;
        clearSavedGameState();
        dispatch({ type: "START_RUN" });
    });
    el["summary-home-btn"].addEventListener("click", () => {
        dispatch({ type: "RETURN_START" }, { persist: false });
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
            if (!el["rules-overlay"].hidden) closeRules();
            return;
        }
        const tag = event.target?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (
            !el["settings-overlay"].hidden
            || !el["rules-overlay"].hidden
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
