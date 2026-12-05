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

export async function renderSummaryPoster({ run, isVictory, rows }) {
    if (document.fonts?.ready) {
        try {
            await document.fonts.ready;
        } catch {
            // Proceed with fallback fonts
        }
    }

    const rowHeights = rows.length > 0 ? rows.map(measureRowHeight) : [56];
    const headerHeight = 104;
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
    ctx.fillText(titleText, WIDTH / 2, PAD_TOP + 24);

    // Subtitle stats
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
    const subtitleBase = metaParts.join(" · ");
    const showUnlock = Boolean(isVictory && run.justUnlockedChallenge);

    ctx.font = `400 15px ${FONT_SANS}`;
    const subtitleY = PAD_TOP + 68;
    if (showUnlock) {
        const prefix = `${subtitleBase} · `;
        const unlock = "已解锁挑战模式";
        const prefixW = ctx.measureText(prefix).width;
        ctx.font = `600 15px ${FONT_SANS}`;
        const unlockW = ctx.measureText(unlock).width;
        const startX = (WIDTH - (prefixW + unlockW)) / 2;

        ctx.textAlign = "left";
        ctx.font = `400 15px ${FONT_SANS}`;
        ctx.fillStyle = COLORS.inkSoft;
        ctx.fillText(prefix, startX, subtitleY);
        ctx.font = `600 15px ${FONT_SANS}`;
        ctx.fillStyle = COLORS.jade;
        ctx.fillText(unlock, startX + prefixW, subtitleY);
    } else {
        ctx.fillStyle = COLORS.inkSoft;
        ctx.fillText(subtitleBase, WIDTH / 2, subtitleY);
    }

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

    const modeTag = run.mode === "challenge" ? "挑战" : "普通";
    const statusTag = isVictory ? "通关" : `第${run.levelIndex + 1}关`;
    const filename = `简而言之-${modeTag}-${statusTag}.png`;

    return {
        canvas,
        dataUrl: canvas.toDataURL("image/png"),
        filename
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
