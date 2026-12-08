import { getWordPack } from "./words.js";

const COLORS = {
    bg: "#f6f4ef",
    surface: "#fcfbf8",
    ink: "#1c1a18",
    inkSoft: "#5f5a52",
    inkFaint: "#928c82",
    border: "#dad4c8",
    vermilion: "#b83b2e",
    vermilionSoft: "#f6e7e4",
    failedRowBg: "rgba(184, 59, 46, 0.045)",
    jade: "#2b6750"
};

const FONT_SERIF = '"Noto Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif';
const FONT_EN_SERIF = 'Georgia, "Times New Roman", "Noto Serif SC", serif';
const FONT_SANS = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';

const WIDTH = 920;
const PAD_X = 52;
const PAD_TOP = 54;
const PAD_BOTTOM = 40;
const INNER_W = WIDTH - PAD_X * 2; // 816

const TARGET_COL_W = 158;
const COL_GAP = 14;
const GUESS_COL_W = 326;
const DESC_COL_W = INNER_W - TARGET_COL_W - GUESS_COL_W - COL_GAP * 2; // 304

const TILE_SIZE = 32;
const TILE_GAP = 5;
const TILES_PER_LINE = Math.max(1, Math.floor((DESC_COL_W + TILE_GAP) / (TILE_SIZE + TILE_GAP)));

const GUESS_GAP = 6;
const GUESS_H = 34;
const GUESS_W = (GUESS_COL_W - GUESS_GAP * 4) / 5;

function measureRowHeight(entry) {
    const count = entry.words?.length || 0;
    const lines = Math.max(1, Math.ceil(count / TILES_PER_LINE));
    const descHeight = lines * TILE_SIZE + (lines - 1) * TILE_GAP;
    return Math.max(GUESS_H, descHeight) + 18;
}

function drawEllipsisText(ctx, text, x, y, maxWidth) {
    if (!text) return;
    if (ctx.measureText(text).width <= maxWidth) {
        ctx.fillText(text, x, y);
        return;
    }
    let trimmed = text;
    while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
        trimmed = trimmed.slice(0, -1);
    }
    ctx.fillText(`${trimmed}…`, x, y);
}

export function buildSummarySubtitle(run, isVictory) {
    const modeLabel = run.mode === "challenge"
        ? "挑战"
        : (run.mode === "host" ? (run.sandboxRestricted ? "演练" : "沙盒") : "普通");
    const line1 = [
        modeLabel,
        `通关 ${run.cleared} / ${run.levels.length}`,
        `生命 ${run.health}`,
        `换题 ${run.skips}`,
        `配额余 ${run.bandwidth} 字`
    ].join(" · ");

    const wrongCount = Number.isFinite(run.wrongGuesses)
        ? run.wrongGuesses
        : Math.max(0, (run.attempts || 0) - (run.cleared || 0));
    const rerollCount = run.replaced || 0;
    const packNames = (run.ownedPackIds || [])
        .map((id) => getWordPack(id)?.name)
        .filter(Boolean);
    const packsLabel = packNames.length > 0 ? `字包：${packNames.join(" ")}` : "字包：无";
    const line2 = [
        `猜错 ${wrongCount} 次`,
        `换题 ${rerollCount} 次`,
        `用字 ${run.wordsTransmitted}`,
        packsLabel
    ].join(" · ");

    return {
        line1,
        line2,
        showUnlock: Boolean(isVictory && run.justUnlockedChallenge)
    };
}

function wrapCenterText(ctx, text, maxWidth) {
    if (!text) return [];
    if (ctx.measureText(text).width <= maxWidth) return [text];
    const lines = [];
    let current = "";
    for (const ch of text) {
        const next = current + ch;
        if (current && ctx.measureText(next).width > maxWidth) {
            lines.push(current);
            current = ch;
        } else {
            current = next;
        }
    }
    if (current) lines.push(current);
    return lines;
}

export async function renderSummaryPoster({ run, isVictory, rows }) {
    if (document.fonts?.ready) {
        try {
            await document.fonts.ready;
        } catch {
            // Proceed with fallback fonts
        }
    }

    const { line1, line2, showUnlock } = buildSummarySubtitle(run, isVictory);
    const measureCanvas = document.createElement("canvas");
    const mctx = measureCanvas.getContext("2d");
    mctx.font = `400 14px ${FONT_SANS}`;
    const line2Wrapped = wrapCenterText(mctx, line2, INNER_W);
    const extraLine2H = Math.max(0, line2Wrapped.length - 1) * 20;

    const rowHeights = rows.length > 0 ? rows.map(measureRowHeight) : [56];
    const headerHeight = 122 + extraLine2H;
    const tableHeight = rowHeights.reduce((sum, h) => sum + h, 0);
    const footerHeight = 44;
    const totalHeight = PAD_TOP + headerHeight + tableHeight + footerHeight + PAD_BOTTOM;

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(WIDTH * scale);
    canvas.height = Math.round(totalHeight * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    // Paper background
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, WIDTH, totalHeight);

    // Outer subtle hairline frame
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(16.5, 16.5, WIDTH - 33, totalHeight - 33);

    // Title
    const titleText = isVictory ? "通关" : "失败";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isVictory ? COLORS.ink : COLORS.vermilion;
    ctx.font = `700 46px ${FONT_SERIF}`;
    ctx.fillText(titleText, WIDTH / 2, PAD_TOP + 22);

    // Subtitle Line 1: mode + progress + final stats (+ optional unlock badge)
    const line1Y = PAD_TOP + 66;
    ctx.font = `400 15px ${FONT_SANS}`;
    if (showUnlock) {
        const prefix = `${line1} · `;
        const unlock = "已解锁挑战模式";
        const prefixW = ctx.measureText(prefix).width;
        ctx.font = `600 15px ${FONT_SANS}`;
        const unlockW = ctx.measureText(unlock).width;
        const startX = (WIDTH - (prefixW + unlockW)) / 2;

        ctx.textAlign = "left";
        ctx.font = `400 15px ${FONT_SANS}`;
        ctx.fillStyle = COLORS.inkSoft;
        ctx.fillText(prefix, startX, line1Y);
        ctx.font = `600 15px ${FONT_SANS}`;
        ctx.fillStyle = COLORS.jade;
        ctx.fillText(unlock, startX + prefixW, line1Y);
    } else {
        ctx.fillStyle = COLORS.inkSoft;
        ctx.fillText(line1, WIDTH / 2, line1Y);
    }

    // Subtitle Line 2: words used + acquired word pack names
    ctx.textAlign = "center";
    ctx.font = `400 14px ${FONT_SANS}`;
    ctx.fillStyle = COLORS.inkFaint;
    line2Wrapped.forEach((seg, idx) => {
        ctx.fillText(seg, WIDTH / 2, PAD_TOP + 92 + idx * 20);
    });

    // Table top rule
    let cursorY = PAD_TOP + headerHeight;
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, Math.floor(cursorY) + 0.5);
    ctx.lineTo(WIDTH - PAD_X, Math.floor(cursorY) + 0.5);
    ctx.stroke();

    if (rows.length === 0) {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = COLORS.inkFaint;
        ctx.font = `400 14px ${FONT_SANS}`;
        ctx.fillText("本局尚未攻克关卡。", WIDTH / 2, cursorY + 28);
        cursorY += 56;
    } else {
        const targetX = PAD_X + 4;
        const descX = PAD_X + TARGET_COL_W + COL_GAP;
        const guessX = descX + DESC_COL_W + COL_GAP;

        rows.forEach((entry, index) => {
            const rowH = rowHeights[index];
            const isFailed = Boolean(entry.failed);
            const midY = cursorY + rowH / 2;

            if (isFailed) {
                ctx.fillStyle = COLORS.failedRowBg;
                ctx.fillRect(PAD_X, cursorY, INNER_W, rowH);
            }

            // Column 1: Target char + English gloss
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillStyle = isFailed ? COLORS.vermilion : COLORS.ink;
            ctx.font = `700 30px ${FONT_SERIF}`;
            ctx.fillText(entry.target, targetX, midY);

            if (entry.gloss) {
                const charW = ctx.measureText(entry.target).width;
                ctx.fillStyle = COLORS.inkFaint;
                ctx.font = `italic 400 15px ${FONT_EN_SERIF}`;
                const glossX = targetX + charW + 8;
                const maxGlossW = Math.max(20, TARGET_COL_W - (charW + 14));
                drawEllipsisText(ctx, entry.gloss, glossX, midY + 3, maxGlossW);
            }

            // Column 2: Description tiles
            const words = entry.words || [];
            if (words.length === 0) {
                ctx.textAlign = "left";
                ctx.textBaseline = "middle";
                ctx.fillStyle = COLORS.inkFaint;
                ctx.font = `400 18px ${FONT_SERIF}`;
                ctx.fillText("—", descX, midY);
            } else {
                const lines = Math.ceil(words.length / TILES_PER_LINE);
                const blockH = lines * TILE_SIZE + (lines - 1) * TILE_GAP;
                const startY = cursorY + (rowH - blockH) / 2;

                words.forEach((wordText, wIdx) => {
                    const col = wIdx % TILES_PER_LINE;
                    const line = Math.floor(wIdx / TILES_PER_LINE);
                    const tx = descX + col * (TILE_SIZE + TILE_GAP);
                    const ty = startY + line * (TILE_SIZE + TILE_GAP);

                    ctx.fillStyle = COLORS.surface;
                    ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
                    ctx.strokeStyle = COLORS.border;
                    ctx.lineWidth = 1;
                    ctx.strokeRect(tx + 0.5, ty + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);

                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillStyle = COLORS.ink;
                    ctx.font = `500 18px ${FONT_SERIF}`;
                    ctx.fillText(wordText, tx + TILE_SIZE / 2, ty + TILE_SIZE / 2 + 1);
                });
            }

            // Column 3: 5 AI guess pills
            const pillY = cursorY + (rowH - GUESS_H) / 2;
            (entry.guesses || []).slice(0, 5).forEach((guess, gIdx) => {
                const gx = guessX + gIdx * (GUESS_W + GUESS_GAP);
                const isMatch = !isFailed && gIdx === entry.matchIndex;
                const isNearMiss = isFailed && gIdx === entry.matchIndex;

                if (isMatch) {
                    ctx.fillStyle = COLORS.jade;
                    ctx.fillRect(gx, pillY, GUESS_W, GUESS_H);
                    ctx.strokeStyle = COLORS.jade;
                } else if (isNearMiss) {
                    ctx.fillStyle = COLORS.vermilionSoft;
                    ctx.fillRect(gx, pillY, GUESS_W, GUESS_H);
                    ctx.strokeStyle = COLORS.vermilion;
                } else {
                    ctx.fillStyle = COLORS.surface;
                    ctx.fillRect(gx, pillY, GUESS_W, GUESS_H);
                    ctx.strokeStyle = COLORS.border;
                }
                ctx.lineWidth = 1;
                ctx.strokeRect(gx + 0.5, pillY + 0.5, GUESS_W - 1, GUESS_H - 1);

                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                if (isMatch) {
                    ctx.fillStyle = COLORS.bg;
                    ctx.font = `700 18px ${FONT_SERIF}`;
                } else if (isNearMiss) {
                    ctx.fillStyle = COLORS.vermilion;
                    ctx.font = `700 18px ${FONT_SERIF}`;
                } else {
                    ctx.fillStyle = COLORS.inkSoft;
                    ctx.font = `400 18px ${FONT_SERIF}`;
                }
                ctx.fillText(guess, gx + GUESS_W / 2, pillY + GUESS_H / 2 + 1);
            });

            // Row bottom hairline
            cursorY += rowH;
            ctx.strokeStyle = COLORS.border;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(PAD_X, Math.floor(cursorY) + 0.5);
            ctx.lineTo(WIDTH - PAD_X, Math.floor(cursorY) + 0.5);
            ctx.stroke();
        });
    }

    // Footer brand signature
    const footerY = cursorY + footerHeight / 2 + 8;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `500 12px ${FONT_EN_SERIF}`;
    ctx.fillText("简而言之  ·  MINIMAL CHINESE", WIDTH / 2, footerY);

    const modeTag = run.mode === "challenge"
        ? "挑战"
        : (run.mode === "host" ? (run.sandboxRestricted ? "演练" : "沙盒") : "普通");
    const statusTag = isVictory ? "通关" : `第${run.levelIndex + 1}关`;
    const filename = `简而言之-${modeTag}-${statusTag}.png`;

    return {
        canvas,
        dataUrl: canvas.toDataURL("image/png"),
        filename
    };
}

export async function renderHostSnapshotPoster({
    run,
    draftChars = [],
    latestGuesses = [],
    lexiconGroups = [],
    disabledWordIds = []
}) {
    if (document.fonts?.ready) {
        try {
            await document.fonts.ready;
        } catch {
            // Proceed with fallback fonts
        }
    }

    const snapW = 920;
    const padX = 48;
    const innerW = snapW - padX * 2; // 824

    // Measure clue box height
    const clueX = padX + 156;
    const clueW = innerW - 156; // 668
    const cluePad = 16;
    const clueTile = 42;
    const clueGap = 7;
    const clueCols = Math.max(1, Math.floor((clueW - cluePad * 2 + clueGap) / (clueTile + clueGap)));
    const clueLines = Math.max(1, Math.ceil(draftChars.length / clueCols));
    const clueBoxH = Math.max(114, cluePad * 2 + clueLines * clueTile + (clueLines - 1) * clueGap);

    // Measure constraints height
    const pills = [];
    if (run.constraints.disabledWordIds.length > 0) pills.push(`失语 · 禁 ${run.constraints.disabledWordIds.length} 字`);
    if (run.constraints.maxWordUses) pills.push(`去重 · 至多 ${run.constraints.maxWordUses} 次`);
    if (run.constraints.maxGuessRank < 5) {
        pills.push(run.constraints.maxGuessRank === 1 ? "准心 · 首猜命中" : `准心 · 前 ${run.constraints.maxGuessRank} 猜`);
    }
    const leftBlockH = 114 + 12 + Math.max(1, pills.length) * 26;
    const rightBlockH = clueBoxH + 34;
    const encounterH = Math.max(leftBlockH, rightBlockH);

    // Layout full lexicon in 4 balanced newspaper columns (6 tiles/row of 28px)
    const lexCols = 4;
    const colW = innerW / lexCols; // 206
    const lexTile = 28;
    const lexGap = 4;
    const lexPerRow = 6;
    const groupPadTop = 9;
    const groupPadBottom = 10;
    const groupTitleH = 20;

    const measuredGroups = lexiconGroups.map((group) => {
        const rows = Math.max(1, Math.ceil(group.words.length / lexPerRow));
        const tilesH = rows * lexTile + (rows - 1) * lexGap;
        const height = groupPadTop + groupTitleH + tilesH + groupPadBottom;
        return { ...group, height };
    });

    // Greedy sequential column balancing (keeps base categories in reading order across 4 columns)
    const totalGroupH = measuredGroups.reduce((sum, g) => sum + g.height, 0);
    const targetColH = totalGroupH / lexCols;
    const columns = Array.from({ length: lexCols }, () => ({ items: [], height: 0 }));
    let colIdx = 0;
    measuredGroups.forEach((group, idx) => {
        const remainingGroups = measuredGroups.length - idx;
        const remainingCols = lexCols - colIdx;
        if (
            colIdx < lexCols - 1
            && columns[colIdx].items.length > 0
            && (
                columns[colIdx].height + group.height * 0.6 > targetColH
                || remainingGroups === remainingCols
            )
        ) {
            colIdx += 1;
        }
        columns[colIdx].items.push(group);
        columns[colIdx].height += group.height;
    });
    const lexGridH = Math.max(80, ...columns.map((c) => c.height));

    const disabledSet = new Set(disabledWordIds);
    const totalWords = lexiconGroups.reduce((sum, g) => sum + g.words.length, 0);
    const activeWords = Math.max(0, totalWords - disabledSet.size);

    const headerH = 106;
    const lexHeaderH = 34;
    const footerH = 44;
    const totalH = 38 + headerH + 18 + encounterH + 22 + lexHeaderH + lexGridH + footerH + 22;

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(snapW * scale);
    canvas.height = Math.round(totalH * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    // Paper background + crisp outer hairline
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, snapW, totalH);
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(16.5, 16.5, snapW - 33, totalH - 33);

    // Header: Level + Stats
    const y = 44;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 22px ${FONT_SERIF}`;
    ctx.fillText(`${run.sandboxRestricted ? "演练" : "沙盒"} · 第 ${String(run.levelIndex + 1).padStart(2, "0")} / ${run.levels.length} 关`, padX, y + 20);

    const stats = [
        { label: "配额", value: `${run.bandwidth} 字`, low: run.bandwidth <= 12 },
        { label: "换题", value: String(run.skips), low: run.skips === 0 },
        { label: "生命", value: String(run.health), low: run.health <= 1 }
    ];
    let statRightX = snapW - padX;
    stats.forEach((item) => {
        ctx.textAlign = "right";
        ctx.font = `400 11px ${FONT_SANS}`;
        ctx.fillStyle = COLORS.inkFaint;
        ctx.fillText(item.label, statRightX, y + 2);
        ctx.font = `700 22px ${FONT_SERIF}`;
        ctx.fillStyle = item.low ? COLORS.vermilion : COLORS.ink;
        ctx.fillText(item.value, statRightX, y + 26);
        statRightX -= Math.max(66, ctx.measureText(item.value).width + 26);
    });

    // Progress bar
    const progY = y + 46;
    const totalSteps = run.progress.length;
    const stepGap = totalSteps > 10 ? 5 : 8;
    const stepW = (innerW - stepGap * (totalSteps - 1)) / totalSteps;
    run.progress.forEach((status, idx) => {
        const sx = padX + idx * (stepW + stepGap);
        const isCurrent = idx === run.levelIndex && status === "pending";
        ctx.fillStyle = status === "cleared"
            ? COLORS.jade
            : status === "failed"
                ? COLORS.vermilion
                : isCurrent
                    ? COLORS.ink
                    : COLORS.border;
        ctx.fillRect(sx, progY, stepW, 3);

        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.font = `${isCurrent || status !== "pending" ? 700 : 400} 11px monospace`;
        ctx.fillStyle = status === "cleared"
            ? COLORS.jade
            : status === "failed"
                ? COLORS.vermilion
                : isCurrent
                    ? COLORS.ink
                    : COLORS.inkFaint;
        ctx.fillText(String(idx + 1).padStart(2, "0"), sx, progY + 8);
    });

    // Encounter Row
    const encY = 38 + headerH + 14;

    // Left: Concealed Target Tile (STRICTLY HIDDEN)
    const tileSize = 114;
    ctx.fillStyle = COLORS.surface;
    ctx.fillRect(padX, encY, tileSize, tileSize);
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padX + 0.75, encY + 0.75, tileSize - 1.5, tileSize - 1.5);
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "rgba(28, 26, 24, 0.18)";
    ctx.lineWidth = 1;
    ctx.strokeRect(padX + 5.5, encY + 5.5, tileSize - 11, tileSize - 11);
    ctx.restore();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `700 48px ${FONT_SERIF}`;
    ctx.fillText("？", padX + tileSize / 2, encY + tileSize / 2 - 6);
    ctx.font = `italic 400 13px ${FONT_EN_SERIF}`;
    ctx.fillText("hidden", padX + tileSize / 2, encY + tileSize - 18);

    // Constraints under concealed tile
    let pillY = encY + tileSize + 14;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    if (pills.length === 0) {
        ctx.font = `400 12px ${FONT_SANS}`;
        ctx.fillStyle = COLORS.inkSoft;
        ctx.fillText("无约束 · Top 5", padX, pillY + 8);
    } else {
        pills.forEach((text) => {
            ctx.fillStyle = COLORS.vermilionSoft;
            ctx.fillRect(padX, pillY, 136, 22);
            ctx.fillStyle = COLORS.vermilion;
            ctx.fillRect(padX, pillY, 2, 22);
            ctx.font = `500 11px ${FONT_SANS}`;
            ctx.fillStyle = "#82251c";
            ctx.fillText(text, padX + 8, pillY + 11);
            pillY += 26;
        });
    }

    // Right: Current Clue Box
    ctx.fillStyle = COLORS.surface;
    ctx.fillRect(clueX, encY, clueW, clueBoxH);
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(clueX + 0.5, encY + 0.5, clueW - 1, clueBoxH - 1);

    if (draftChars.length === 0) {
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.font = `400 14px ${FONT_SANS}`;
        ctx.fillStyle = COLORS.inkFaint;
        ctx.fillText("当前尚未拼句……", clueX + cluePad, encY + cluePad);
    } else {
        draftChars.forEach((ch, idx) => {
            const col = idx % clueCols;
            const line = Math.floor(idx / clueCols);
            const tx = clueX + cluePad + col * (clueTile + clueGap);
            const ty = encY + cluePad + line * (clueTile + clueGap);

            ctx.fillStyle = COLORS.bg;
            ctx.fillRect(tx, ty, clueTile, clueTile);
            ctx.strokeStyle = COLORS.ink;
            ctx.lineWidth = 1;
            ctx.strokeRect(tx + 0.5, ty + 0.5, clueTile - 1, clueTile - 1);

            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = COLORS.ink;
            ctx.font = `500 21px ${FONT_SERIF}`;
            ctx.fillText(ch, tx + clueTile / 2, ty + clueTile / 2 + 1);
        });
    }

    // Clue footer: word count + latest guesses
    const clueFootY = encY + clueBoxH + 18;
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(clueX, clueFootY - 10, 38, 20);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.bg;
    ctx.font = `500 11px ${FONT_SANS}`;
    ctx.fillText("字数", clueX + 19, clueFootY);

    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 15px monospace`;
    ctx.fillText(String(draftChars.length), clueX + 46, clueFootY);

    if (latestGuesses.length > 0) {
        const lgX = clueX + 92;
        ctx.font = `400 12px ${FONT_SANS}`;
        ctx.fillStyle = COLORS.inkFaint;
        ctx.fillText("上次猜测", lgX, clueFootY);
        latestGuesses.slice(0, 5).forEach((g, idx) => {
            const gx = lgX + 58 + idx * 28;
            ctx.fillStyle = COLORS.surface;
            ctx.fillRect(gx, clueFootY - 12, 24, 24);
            ctx.strokeStyle = COLORS.border;
            ctx.lineWidth = 1;
            ctx.strokeRect(gx + 0.5, clueFootY - 11.5, 23, 23);
            ctx.textAlign = "center";
            ctx.fillStyle = COLORS.ink;
            ctx.font = `700 14px ${FONT_SERIF}`;
            ctx.fillText(g, gx + 12, clueFootY + 1);
        });
    }

    // Full Vocabulary Grid Section (Base 12 categories + Unlocked Packs + Disabled strikethrough)
    const lexSecY = encY + encounterH + 18;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, Math.floor(lexSecY) + 0.5);
    ctx.lineTo(snapW - padX, Math.floor(lexSecY) + 0.5);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 14px ${FONT_SERIF}`;
    ctx.fillText("可用字库", padX, lexSecY + 18);

    ctx.textAlign = "right";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `400 11px monospace`;
    ctx.fillText(`可用 ${activeWords} / ${totalWords} 字`, snapW - padX, lexSecY + 18);

    const gridTopY = lexSecY + lexHeaderH;
    ctx.fillStyle = COLORS.surface;
    ctx.fillRect(padX, gridTopY, innerW, lexGridH);

    // Top & bottom borders of word bank
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, Math.floor(gridTopY) + 0.5);
    ctx.lineTo(snapW - padX, Math.floor(gridTopY) + 0.5);
    ctx.moveTo(padX, Math.floor(gridTopY + lexGridH) + 0.5);
    ctx.lineTo(snapW - padX, Math.floor(gridTopY + lexGridH) + 0.5);
    ctx.stroke();

    // Render each column
    columns.forEach((col, cIdx) => {
        const colX = padX + cIdx * colW;
        let gy = gridTopY;

        col.items.forEach((group) => {
            if (group.isPack) {
                ctx.fillStyle = "rgba(43, 103, 80, 0.04)";
                ctx.fillRect(colX + 0.5, gy, colW - 1, group.height);
            }

            // Group title
            const padInner = 9;
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillStyle = group.isPack ? COLORS.jade : COLORS.inkSoft;
            ctx.font = `600 11px ${FONT_SANS}`;
            ctx.fillText(group.name, colX + padInner, gy + groupPadTop + 6);

            if (group.isPack) {
                const tagW = 28;
                const tagX = colX + colW - padInner - tagW;
                const tagY = gy + groupPadTop - 1;
                ctx.fillStyle = "#e6f1ec";
                ctx.fillRect(tagX, tagY, tagW, 14);
                ctx.textAlign = "center";
                ctx.fillStyle = COLORS.jade;
                ctx.font = `500 9px ${FONT_SANS}`;
                ctx.fillText("字包", tagX + tagW / 2, tagY + 7.5);
            }

            // Tiles
            const tilesStartY = gy + groupPadTop + groupTitleH;
            group.words.forEach((word, wIdx) => {
                const tc = wIdx % lexPerRow;
                const tr = Math.floor(wIdx / lexPerRow);
                const tx = colX + padInner + tc * (lexTile + lexGap);
                const ty = tilesStartY + tr * (lexTile + lexGap);
                const isDisabled = disabledSet.has(word.id);

                if (isDisabled) {
                    ctx.fillStyle = "#ece8df";
                    ctx.fillRect(tx, ty, lexTile, lexTile);
                    ctx.save();
                    ctx.setLineDash([2, 2]);
                    ctx.strokeStyle = "#d3cec3";
                    ctx.lineWidth = 1;
                    ctx.strokeRect(tx + 0.5, ty + 0.5, lexTile - 1, lexTile - 1);
                    ctx.restore();

                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillStyle = "#b5afa4";
                    ctx.font = `500 15px ${FONT_SERIF}`;
                    ctx.fillText(word.text, tx + lexTile / 2, ty + lexTile / 2 + 1);

                    // Strikethrough line
                    ctx.strokeStyle = "#9e978c";
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(tx + 5, ty + lexTile / 2 + 0.5);
                    ctx.lineTo(tx + lexTile - 5, ty + lexTile / 2 + 0.5);
                    ctx.stroke();
                } else {
                    ctx.fillStyle = COLORS.bg;
                    ctx.fillRect(tx, ty, lexTile, lexTile);
                    ctx.strokeStyle = "#cfc9bc";
                    ctx.lineWidth = 1;
                    ctx.strokeRect(tx + 0.5, ty + 0.5, lexTile - 1, lexTile - 1);

                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillStyle = COLORS.ink;
                    ctx.font = `500 15px ${FONT_SERIF}`;
                    ctx.fillText(word.text, tx + lexTile / 2, ty + lexTile / 2 + 1);
                }
            });

            gy += group.height;
            ctx.strokeStyle = group.isPack ? "#b7d5c8" : COLORS.border;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(colX, Math.floor(gy) + 0.5);
            ctx.lineTo(colX + colW, Math.floor(gy) + 0.5);
            ctx.stroke();
        });

        // Vertical column divider
        if (cIdx > 0) {
            ctx.strokeStyle = COLORS.border;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(Math.floor(colX) + 0.5, gridTopY);
            ctx.lineTo(Math.floor(colX) + 0.5, gridTopY + lexGridH);
            ctx.stroke();
        }
    });

    // Footer
    const footerY = totalH - 34;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `500 12px ${FONT_EN_SERIF}`;
    ctx.fillText("简而言之  ·  MINIMAL CHINESE  ·  沙盒状态卡", snapW / 2, footerY);

    const filename = `简而言之-状态-第${run.levelIndex + 1}关.png`;
    return {
        canvas,
        dataUrl: canvas.toDataURL("image/png"),
        filename
    };
}

export async function renderShopOfferPoster({ run, offers = [] }) {
    if (document.fonts?.ready) {
        try {
            await document.fonts.ready;
        } catch {
            // Proceed with fallback fonts
        }
    }

    const w = 820;
    const padX = 44;
    const innerW = w - padX * 2; // 732
    const cardGap = 14;
    const cardW = (innerW - cardGap * 2) / 3; // ~234.6
    const tileS = 32;
    const tileGap = 6;
    const tilesPerRow = 5;

    const cardHeights = offers.map((item) => {
        const rows = Math.max(1, Math.ceil((item.pack?.words?.length || 0) / tilesPerRow));
        return 62 + rows * tileS + (rows - 1) * tileGap + 20;
    });
    const cardH = Math.max(134, ...cardHeights);
    const totalH = 44 + 86 + cardH + 64;

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(totalH * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, totalH);
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(16.5, 16.5, w - 33, totalH - 33);

    // Header
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `400 12px ${FONT_SANS}`;
    ctx.fillText(`第 ${run.levelIndex + 1} 关休整 · 二之三`, w / 2, 48);

    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 30px ${FONT_SERIF}`;
    ctx.fillText("交易", w / 2, 78);

    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = `400 13px ${FONT_SANS}`;
    ctx.fillText(`当前资源：生命 ${run.health}  ·  换题 ${run.skips}  ·  配额 ${run.bandwidth} 字`, w / 2, 110);

    // 3 Pack cards
    const cardsY = 136;
    offers.forEach((offer, idx) => {
        const cx = padX + idx * (cardW + cardGap);
        ctx.save();
        if (!offer.affordable) ctx.globalAlpha = 0.48;

        ctx.fillStyle = COLORS.surface;
        ctx.fillRect(cx, cardsY, cardW, cardH);
        ctx.strokeStyle = offer.affordable ? COLORS.ink : COLORS.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 0.5, cardsY + 0.5, cardW - 1, cardH - 1);

        // Pack name
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = COLORS.ink;
        ctx.font = `700 20px ${FONT_SERIF}`;
        ctx.fillText(offer.pack.name, cx + 16, cardsY + 28);

        // Cost badge
        ctx.font = `700 12px ${FONT_SANS}`;
        const badgeW = Math.ceil(ctx.measureText(offer.costLabel).width) + 16;
        const badgeX = cx + cardW - 16 - badgeW;
        const badgeY = cardsY + 17;
        ctx.fillStyle = offer.affordable ? COLORS.vermilion : "#ece8df";
        ctx.fillRect(badgeX, badgeY, badgeW, 22);
        ctx.textAlign = "center";
        ctx.fillStyle = offer.affordable ? COLORS.bg : COLORS.inkFaint;
        ctx.fillText(offer.costLabel, badgeX + badgeW / 2, badgeY + 11.5);

        // Preview tiles
        offer.pack.words.forEach((word, wIdx) => {
            const tc = wIdx % tilesPerRow;
            const tr = Math.floor(wIdx / tilesPerRow);
            const tx = cx + 16 + tc * (tileS + tileGap);
            const ty = cardsY + 56 + tr * (tileS + tileGap);

            ctx.fillStyle = COLORS.bg;
            ctx.fillRect(tx, ty, tileS, tileS);
            ctx.strokeStyle = COLORS.border;
            ctx.lineWidth = 1;
            ctx.strokeRect(tx + 0.5, ty + 0.5, tileS - 1, tileS - 1);

            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = COLORS.ink;
            ctx.font = `500 17px ${FONT_SERIF}`;
            ctx.fillText(word.text, tx + tileS / 2, ty + tileS / 2 + 1);
        });

        ctx.restore();
    });

    // Footer
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `500 12px ${FONT_EN_SERIF}`;
    ctx.fillText("简而言之  ·  MINIMAL CHINESE  ·  交易选项", w / 2, totalH - 30);

    return {
        canvas,
        dataUrl: canvas.toDataURL("image/png"),
        filename: `简而言之-交易-第${run.levelIndex + 1}关.png`
    };
}

export async function renderTargetPoolPoster({
    title = "目标字池总表",
    subtitle = "普通模式 · 共 341 字",
    groups = []
}) {
    if (document.fonts?.ready) {
        try {
            await document.fonts.ready;
        } catch {
            // Proceed with fallback fonts
        }
    }

    const w = 1040;
    const padX = 52;
    const innerW = w - padX * 2; // 936
    const tileS = 40;
    const tileGap = 7;
    const cols = Math.floor((innerW + tileGap) / (tileS + tileGap)); // 20 per row!
    const groupTitleH = 30;
    const groupBottomGap = 20;

    const measured = groups.map((group) => {
        const chars = group.pairs.map((p) => p[0]);
        const rows = Math.max(1, Math.ceil(chars.length / cols));
        const gridH = rows * tileS + (rows - 1) * tileGap;
        return { name: group.name, chars, rows, height: groupTitleH + gridH + groupBottomGap };
    });

    const headerH = 112;
    const bodyH = measured.reduce((sum, g) => sum + g.height, 0);
    const footerH = 44;
    const totalH = 42 + headerH + bodyH + footerH + 22;

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(totalH * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    // Paper background & outer border
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, totalH);
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(18.5, 18.5, w - 37, totalH - 37);

    // Title & subtitle
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 42px ${FONT_SERIF}`;
    ctx.fillText(title, w / 2, 74);

    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = `400 15px ${FONT_SANS}`;
    ctx.fillText(subtitle, w / 2, 114);

    // Top rule
    let y = 42 + headerH;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, Math.floor(y) + 0.5);
    ctx.lineTo(w - padX, Math.floor(y) + 0.5);
    ctx.stroke();

    y += 16;
    const actualGridW = cols * tileS + (cols - 1) * tileGap;
    const startX = padX + (innerW - actualGridW) / 2;

    measured.forEach((group, gIdx) => {
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = COLORS.ink;
        ctx.font = `700 15px ${FONT_SERIF}`;
        ctx.fillText(group.name, startX, y + 10);

        ctx.textAlign = "right";
        ctx.fillStyle = COLORS.inkFaint;
        ctx.font = `400 12px monospace`;
        ctx.fillText(`${group.chars.length} 字`, startX + actualGridW, y + 10);

        const tilesTop = y + groupTitleH;
        group.chars.forEach((ch, idx) => {
            const c = idx % cols;
            const r = Math.floor(idx / cols);
            const tx = startX + c * (tileS + tileGap);
            const ty = tilesTop + r * (tileS + tileGap);

            ctx.fillStyle = COLORS.surface;
            ctx.fillRect(tx, ty, tileS, tileS);
            ctx.strokeStyle = COLORS.border;
            ctx.lineWidth = 1;
            ctx.strokeRect(tx + 0.5, ty + 0.5, tileS - 1, tileS - 1);

            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = COLORS.ink;
            ctx.font = `500 21px ${FONT_SERIF}`;
            ctx.fillText(ch, tx + tileS / 2, ty + tileS / 2 + 1);
        });

        y += group.height;
        if (gIdx < measured.length - 1) {
            ctx.strokeStyle = COLORS.border;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(startX, Math.floor(y - 10) + 0.5);
            ctx.lineTo(startX + actualGridW, Math.floor(y - 10) + 0.5);
            ctx.stroke();
        }
    });

    // Footer
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `500 13px ${FONT_EN_SERIF}`;
    ctx.fillText("简而言之  ·  MINIMAL CHINESE  ·  目标字池", w / 2, totalH - 34);

    return {
        canvas,
        dataUrl: canvas.toDataURL("image/png"),
        filename: "简而言之-目标字池-341字.png"
    };
}

export async function renderLexiconPoster({
    title = "基础字库与汉字包总表",
    categories = [],
    packs = []
}) {
    if (document.fonts?.ready) {
        try {
            await document.fonts.ready;
        } catch {
            // Proceed with fallback fonts
        }
    }

    const baseTotal = categories.reduce((sum, cat) => sum + (cat.words?.length || 0), 0);
    const packTotal = packs.reduce((sum, pack) => sum + (pack.words?.length || 0), 0);
    const grandTotal = baseTotal + packTotal;
    const subtitle = `基础字库 ${categories.length} 类 ${baseTotal} 字 · 汉字包 ${packs.length} 组 ${packTotal} 字 · 共 ${grandTotal} 字`;

    const w = 1120;
    const padX = 52;
    const innerW = w - padX * 2; // 1016

    // Section 1: Base lexicon (2 columns x ceil(N/2) rows, all categories fit in 1 tile row)
    const baseCols = 2;
    const baseColGap = 16;
    const baseRowGap = 10;
    const baseCardW = (innerW - baseColGap * (baseCols - 1)) / baseCols; // 500
    const baseCardPadX = 16;
    const baseTileS = 42;
    const baseTileGap = 7;
    const basePerRow = Math.max(1, Math.floor((baseCardW - baseCardPadX * 2 + baseTileGap) / (baseTileS + baseTileGap))); // 9
    const baseMaxTileRows = Math.max(1, ...categories.map((cat) => Math.ceil((cat.words?.length || 0) / basePerRow)));
    const baseCardH = 12 + 24 + baseMaxTileRows * baseTileS + (baseMaxTileRows - 1) * baseTileGap + 14; // 92
    const baseRows = Math.max(1, Math.ceil(categories.length / baseCols));
    const baseGridH = baseRows * baseCardH + (baseRows - 1) * baseRowGap;

    // Section 2: Word packs (3 columns x ceil(M/3) rows, up to 7 tiles fit in 1 tile row)
    const packCols = 3;
    const packColGap = 14;
    const packRowGap = 10;
    const packCardW = (innerW - packColGap * (packCols - 1)) / packCols; // 329.33
    const packCardPadX = 14;
    const packTileS = 37;
    const packTileGap = 6;
    const packPerRow = Math.max(1, Math.floor((packCardW - packCardPadX * 2 + packTileGap) / (packTileS + packTileGap))); // 7
    const packMaxTileRows = Math.max(1, ...packs.map((pack) => Math.ceil((pack.words?.length || 0) / packPerRow)));
    const packCardH = 12 + 24 + packMaxTileRows * packTileS + (packMaxTileRows - 1) * packTileGap + 14; // 87
    const packRows = Math.max(1, Math.ceil(packs.length / packCols));
    const packGridH = packRows * packCardH + (packRows - 1) * packRowGap;

    const headerTop = 42;
    const headerH = 104;
    const secHeadH = 38;
    const secGap = 28;
    const footerH = 54;
    const totalH = headerTop + headerH + 14 + secHeadH + baseGridH + secGap + secHeadH + packGridH + footerH;

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(totalH * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    // Xuan-paper background & outer hairline frame
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, totalH);
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(18.5, 18.5, w - 37, totalH - 37);

    // Header
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 40px ${FONT_SERIF}`;
    ctx.fillText(title, w / 2, 74);

    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = `400 15px ${FONT_SANS}`;
    ctx.fillText(subtitle, w / 2, 114);

    // Top rule
    let y = headerTop + headerH;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, Math.floor(y) + 0.5);
    ctx.lineTo(w - padX, Math.floor(y) + 0.5);
    ctx.stroke();

    // Section 1: Base Lexicon
    y += 14;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 18px ${FONT_SERIF}`;
    ctx.fillText("基础字库", padX, y + 16);

    ctx.textAlign = "right";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `400 12px monospace`;
    ctx.fillText(`${categories.length} 类 · ${baseTotal} 字`, w - padX, y + 16);

    y += secHeadH;
    categories.forEach((cat, idx) => {
        const col = idx % baseCols;
        const row = Math.floor(idx / baseCols);
        const cx = padX + col * (baseCardW + baseColGap);
        const cy = y + row * (baseCardH + baseRowGap);

        ctx.fillStyle = COLORS.surface;
        ctx.fillRect(cx, cy, baseCardW, baseCardH);
        ctx.strokeStyle = COLORS.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 0.5, cy + 0.5, baseCardW - 1, baseCardH - 1);

        // Category name & count
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = COLORS.inkSoft;
        ctx.font = `600 13px ${FONT_SANS}`;
        ctx.fillText(cat.name, cx + baseCardPadX, cy + 20);

        ctx.textAlign = "right";
        ctx.fillStyle = COLORS.inkFaint;
        ctx.font = `400 11px monospace`;
        ctx.fillText(`${cat.words.length} 字`, cx + baseCardW - baseCardPadX, cy + 20);

        // Tiles
        const tileTop = cy + 36;
        cat.words.forEach((word, wIdx) => {
            const tc = wIdx % basePerRow;
            const tr = Math.floor(wIdx / basePerRow);
            const tx = cx + baseCardPadX + tc * (baseTileS + baseTileGap);
            const ty = tileTop + tr * (baseTileS + baseTileGap);

            ctx.fillStyle = COLORS.bg;
            ctx.fillRect(tx, ty, baseTileS, baseTileS);
            ctx.strokeStyle = "#cfc9bc";
            ctx.lineWidth = 1;
            ctx.strokeRect(tx + 0.5, ty + 0.5, baseTileS - 1, baseTileS - 1);

            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = COLORS.ink;
            ctx.font = `500 22px ${FONT_SERIF}`;
            ctx.fillText(word.text, tx + baseTileS / 2, ty + baseTileS / 2 + 1);
        });
    });

    y += baseGridH + secGap;

    // Divider between sections
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, Math.floor(y - secGap / 2) + 0.5);
    ctx.lineTo(w - padX, Math.floor(y - secGap / 2) + 0.5);
    ctx.stroke();

    // Section 2: Word Packs
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.jade;
    ctx.font = `700 18px ${FONT_SERIF}`;
    ctx.fillText("扩展汉字包", padX, y + 16);

    ctx.textAlign = "right";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `400 12px monospace`;
    ctx.fillText(`${packs.length} 组 · ${packTotal} 字`, w - padX, y + 16);

    y += secHeadH;
    packs.forEach((pack, idx) => {
        const col = idx % packCols;
        const row = Math.floor(idx / packCols);
        const cx = padX + col * (packCardW + packColGap);
        const cy = y + row * (packCardH + packRowGap);

        ctx.fillStyle = COLORS.surface;
        ctx.fillRect(cx, cy, packCardW, packCardH);
        // Subtle jade accent strip on left edge
        ctx.fillStyle = "rgba(43, 103, 80, 0.045)";
        ctx.fillRect(cx + 1, cy + 1, packCardW - 2, packCardH - 2);
        ctx.strokeStyle = "#c7dcd3";
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 0.5, cy + 0.5, packCardW - 1, packCardH - 1);
        ctx.fillStyle = COLORS.jade;
        ctx.fillRect(cx, cy, 3, packCardH);

        // Pack name & count
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = COLORS.jade;
        ctx.font = `700 14px ${FONT_SERIF}`;
        ctx.fillText(pack.name, cx + packCardPadX, cy + 20);

        ctx.textAlign = "right";
        ctx.fillStyle = COLORS.inkFaint;
        ctx.font = `400 11px monospace`;
        ctx.fillText(`${pack.words.length} 字`, cx + packCardW - packCardPadX, cy + 20);

        // Tiles
        const tileTop = cy + 36;
        pack.words.forEach((word, wIdx) => {
            const tc = wIdx % packPerRow;
            const tr = Math.floor(wIdx / packPerRow);
            const tx = cx + packCardPadX + tc * (packTileS + packTileGap);
            const ty = tileTop + tr * (packTileS + packTileGap);

            ctx.fillStyle = COLORS.bg;
            ctx.fillRect(tx, ty, packTileS, packTileS);
            ctx.strokeStyle = "#cfc9bc";
            ctx.lineWidth = 1;
            ctx.strokeRect(tx + 0.5, ty + 0.5, packTileS - 1, packTileS - 1);

            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = COLORS.ink;
            ctx.font = `500 20px ${FONT_SERIF}`;
            ctx.fillText(word.text, tx + packTileS / 2, ty + packTileS / 2 + 1);
        });
    });

    // If last pack row has 1 trailing empty cell, draw a balanced summary colophon box
    const trailingSlots = packRows * packCols - packs.length;
    if (trailingSlots === 1) {
        const idx = packs.length;
        const col = idx % packCols;
        const row = Math.floor(idx / packCols);
        const cx = padX + col * (packCardW + packColGap);
        const cy = y + row * (packCardH + packRowGap);

        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = COLORS.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 0.5, cy + 0.5, packCardW - 1, packCardH - 1);
        ctx.restore();

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = COLORS.inkSoft;
        ctx.font = `500 13px ${FONT_SERIF}`;
        ctx.fillText("道中交易可购入汉字包", cx + packCardW / 2, cy + packCardH / 2 - 11);

        ctx.fillStyle = COLORS.inkFaint;
        ctx.font = `400 12px monospace`;
        ctx.fillText(`基础 ${baseTotal} + 字包 ${packTotal} = ${grandTotal} 字`, cx + packCardW / 2, cy + packCardH / 2 + 12);
    }

    // Footer
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `500 13px ${FONT_EN_SERIF}`;
    ctx.fillText("简而言之  ·  MINIMAL CHINESE  ·  描述字库总表", w / 2, totalH - 30);

    return {
        canvas,
        dataUrl: canvas.toDataURL("image/png"),
        filename: `简而言之-基础字库与汉字包-${grandTotal}字.png`
    };
}

export async function renderResultPoster({
    run,
    level,
    draftChars = [],
    result,
    revealAnswer = true
}) {
    if (document.fonts?.ready) {
        try {
            await document.fonts.ready;
        } catch {
            // Proceed with fallback fonts
        }
    }

    const isSuccess = result.status === "success";
    const showAnswer = Boolean(!isSuccess && !result.matchedGuess && revealAnswer && level?.concept);

    const w = 680;
    const padX = 48;
    const innerW = w - padX * 2; // 584

    // Clue tiles layout
    const clueTile = 34;
    const clueGap = 6;
    const clueCols = Math.max(1, Math.floor((innerW + clueGap) / (clueTile + clueGap)));
    const clueLines = draftChars.length > 0 ? Math.ceil(draftChars.length / clueCols) : 0;
    const clueH = clueLines > 0 ? clueLines * clueTile + (clueLines - 1) * clueGap + 24 : 0;

    const headerH = 88;
    const guessesH = 92;
    const answerH = showAnswer ? 66 : 0;
    const footerH = 44;
    const totalH = 38 + headerH + clueH + 14 + guessesH + answerH + footerH + 18;

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(totalH * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, totalH);
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(16.5, 16.5, w - 33, totalH - 33);

    // Header
    const modePrefix = run.mode === "challenge"
        ? "挑战 · "
        : (run.mode === "host" ? (run.sandboxRestricted ? "演练 · " : "沙盒 · ") : "");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `400 12px ${FONT_SANS}`;
    ctx.fillText(
        `${modePrefix}第 ${String(run.levelIndex + 1).padStart(2, "0")} / ${run.levels.length} 关 · 猜测结果`,
        w / 2,
        52
    );

    ctx.fillStyle = isSuccess ? COLORS.jade : COLORS.vermilion;
    ctx.font = `700 38px ${FONT_SERIF}`;
    ctx.fillText(isSuccess ? "猜中" : "未中", w / 2, 92);

    let y = 38 + headerH;

    // Clue tiles centered
    if (draftChars.length > 0) {
        y += 6;
        for (let line = 0; line < clueLines; line += 1) {
            const slice = draftChars.slice(line * clueCols, (line + 1) * clueCols);
            const rowW = slice.length * clueTile + (slice.length - 1) * clueGap;
            const startX = (w - rowW) / 2;
            slice.forEach((ch, idx) => {
                const tx = startX + idx * (clueTile + clueGap);
                const ty = y + line * (clueTile + clueGap);
                ctx.fillStyle = COLORS.surface;
                ctx.fillRect(tx, ty, clueTile, clueTile);
                ctx.strokeStyle = COLORS.border;
                ctx.lineWidth = 1;
                ctx.strokeRect(tx + 0.5, ty + 0.5, clueTile - 1, clueTile - 1);

                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillStyle = COLORS.ink;
                ctx.font = `500 18px ${FONT_SERIF}`;
                ctx.fillText(ch, tx + clueTile / 2, ty + clueTile / 2 + 1);
            });
        }
        y += clueLines * clueTile + (clueLines - 1) * clueGap + 18;
    }

    // 5 Guess Slots
    y += 12;
    const slotW = 86;
    const slotH = 78;
    const slotGap = 12;
    const slotsW = slotW * 5 + slotGap * 4;
    const slotStartX = (w - slotsW) / 2;

    (result.guesses || []).slice(0, 5).forEach((guess, idx) => {
        const sx = slotStartX + idx * (slotW + slotGap);
        const inWindow = idx < (result.maxGuessRank || 5);
        const isMatch = isSuccess && guess === result.matchedGuess;
        const isNearMiss = !isSuccess && Boolean(result.matchedGuess) && guess === result.matchedGuess;

        ctx.save();
        if (!inWindow && !isMatch && !isNearMiss) ctx.globalAlpha = 0.48;

        if (isMatch) {
            ctx.fillStyle = "#e6f1ec";
            ctx.fillRect(sx, y, slotW, slotH);
            ctx.strokeStyle = COLORS.jade;
        } else if (isNearMiss) {
            ctx.fillStyle = COLORS.vermilionSoft;
            ctx.fillRect(sx, y, slotW, slotH);
            ctx.strokeStyle = COLORS.vermilion;
        } else {
            ctx.fillStyle = COLORS.surface;
            ctx.fillRect(sx, y, slotW, slotH);
            ctx.strokeStyle = COLORS.border;
        }

        if (!inWindow) ctx.setLineDash([3, 3]);
        ctx.lineWidth = isMatch || isNearMiss ? 1.5 : 1;
        ctx.strokeRect(sx + 0.5, y + 0.5, slotW - 1, slotH - 1);
        ctx.setLineDash([]);

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = COLORS.inkFaint;
        ctx.font = `400 11px monospace`;
        ctx.fillText(`#${idx + 1}`, sx + slotW / 2, y + 18);

        ctx.fillStyle = isMatch ? COLORS.jade : (isNearMiss ? COLORS.vermilion : COLORS.ink);
        ctx.font = `700 32px ${FONT_SERIF}`;
        ctx.fillText(guess, sx + slotW / 2, y + 50);
        ctx.restore();
    });

    y += guessesH;

    // Correct answer row when target is not in guesses
    if (showAnswer) {
        const ansY = y + 26;
        const label = "正确答案";
        const gloss = level.gloss || "";
        ctx.font = `500 13px ${FONT_SANS}`;
        const labelW = ctx.measureText(label).width;
        const tileS = 38;
        ctx.font = `italic 400 15px ${FONT_EN_SERIF}`;
        const glossW = gloss ? ctx.measureText(gloss).width + 10 : 0;
        const groupW = labelW + 12 + tileS + glossW;
        const gx = (w - groupW) / 2;

        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = COLORS.inkSoft;
        ctx.font = `500 13px ${FONT_SANS}`;
        ctx.fillText(label, gx, ansY);

        const tx = gx + labelW + 12;
        const ty = ansY - tileS / 2;
        ctx.fillStyle = COLORS.surface;
        ctx.fillRect(tx, ty, tileS, tileS);
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx + 0.75, ty + 0.75, tileS - 1.5, tileS - 1.5);

        ctx.textAlign = "center";
        ctx.fillStyle = COLORS.ink;
        ctx.font = `700 23px ${FONT_SERIF}`;
        ctx.fillText(level.concept, tx + tileS / 2, ansY + 1);

        if (gloss) {
            ctx.textAlign = "left";
            ctx.fillStyle = COLORS.inkFaint;
            ctx.font = `italic 400 15px ${FONT_EN_SERIF}`;
            ctx.fillText(gloss, tx + tileS + 10, ansY + 2);
        }
    }

    // Footer
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `500 12px ${FONT_EN_SERIF}`;
    ctx.fillText("简而言之  ·  MINIMAL CHINESE", w / 2, totalH - 30);

    return {
        canvas,
        dataUrl: canvas.toDataURL("image/png"),
        filename: `简而言之-第${run.levelIndex + 1}关-${isSuccess ? "猜中" : "未中"}.png`
    };
}

export function canvasToPngBlob(canvas) {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error("无法导出 PNG 图片。"));
        }, "image/png");
    });
}
