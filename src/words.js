const createWord = (id, text, categoryId) => Object.freeze({ id, text, categoryId });

export const WORD_CATEGORIES = Object.freeze([
    {
        id: "people-things",
        name: "人物与事物",
        words: ["我", "你", "人", "体", "物", "事", "类", "部"]
    },
    {
        id: "identity",
        name: "指示与同一",
        words: ["此", "彼", "同", "另"]
    },
    {
        id: "quantity",
        name: "数量",
        words: ["一", "二", "全", "多", "少"]
    },
    {
        id: "quality",
        name: "性质",
        words: ["好", "坏", "大", "小"]
    },
    {
        id: "mind-feelings",
        name: "心智与感知",
        words: ["想", "知", "欲", "感", "看", "听"]
    },
    {
        id: "speech",
        name: "言语",
        words: ["说", "字", "真"]
    },
    {
        id: "action",
        name: "动作",
        words: ["做", "变", "动", "触"]
    },
    {
        id: "existence",
        name: "存在",
        words: ["是", "有", "生", "死"]
    },
    {
        id: "time",
        name: "时间",
        words: ["时", "现", "前", "后", "久", "瞬"]
    },
    {
        id: "space",
        name: "空间",
        words: ["处", "上", "下", "内", "远", "近", "旁"]
    },
    {
        id: "logic",
        name: "逻辑与虚词",
        words: ["不", "或", "可", "因", "若", "很", "更", "像", "在"]
    },
    {
        id: "punctuation",
        name: "标点",
        words: ["。"]
    }
].map((category) => Object.freeze({
    id: category.id,
    name: category.name,
    words: Object.freeze(
        category.words.map((char, index) => createWord(`base-${category.id}-${index}`, char, category.id))
    )
})));

const createWordPack = (id, name, chars) => Object.freeze({
    id,
    name,
    words: Object.freeze(
        chars.map((char, index) => createWord(`pack-${id}-${index}`, char, `pack-${id}`))
    )
});

export const WORD_PACK_CATALOG = Object.freeze([
    createWordPack("wuxing", "五行", ["金", "木", "水", "火", "土"]),
    createWordPack("tiandi", "天地", ["天", "地", "日", "月", "风", "光"]),
    createWordPack("hanshu", "寒暑", ["冷", "热", "干", "湿"]),
    createWordPack("caizhi", "材质", ["石", "铁", "纸", "布", "丝", "毛"]),
    createWordPack("wutai", "物态", ["固", "液", "气", "态"]),
    createWordPack("shuimo", "水墨", ["黑", "白", "灰"]),
    createWordPack("hongcai", "虹彩", ["红", "绿", "蓝", "品", "黄", "青"]),
    createWordPack("shengse", "声色", ["声", "色", "味", "形", "香", "质"]),
    createWordPack("qiguan", "器官", ["眼", "耳", "鼻", "口", "肢", "肤"]),
    createWordPack("zhouye", "昼夜", ["年", "早", "晚", "昼", "夜"]),
    createWordPack("xingdu", "形度", ["方", "圆", "长", "短", "高", "低"]),
    createWordPack("jihe", "几何", ["点", "线", "面", "角"]),
    createWordPack("chugan", "触感", ["硬", "软", "滑", "锐", "凹", "凸"]),
    createWordPack("wuxing-prop", "物性", ["轻", "重", "快", "慢", "明", "暗"]),
    createWordPack("shuzi", "数字", ["零", "半", "四", "六", "八"]),
    createWordPack("suanshu", "算术", ["加", "减", "乘", "除", "等"]),
    createWordPack("danwei", "单位", ["米", "克", "秒", "安", "开", "摩", "坎"]),
    createWordPack("qiju", "起居", ["吃", "穿", "住", "行", "睡"]),
    createWordPack("shili", "施力", ["推", "拉", "切", "打", "拿", "指"]),
    createWordPack("xingdong", "行动", ["走", "奔", "跳", "飞", "游", "爬"]),
    createWordPack("wanglai", "往来", ["来", "去", "入", "出", "启", "关"]),
    createWordPack("xinxu", "心绪", ["喜", "怒", "哀", "爱", "恨"]),
    createWordPack("xiangqi", "象棋", ["将", "士", "相", "车", "马", "炮", "卒"]),
    createWordPack("guojia", "国家", ["中", "外", "美", "法", "德", "意"]),
    createWordPack("dingxiang", "丁香", ["语", "图", "文", "艺", "码"]),
    createWordPack("daici", "代词", ["他", "其", "们", "莫", "何", "谁"]),
    createWordPack("xuci", "虚词", ["之", "与", "从", "向", "被", "无"]),
    createWordPack("kouyu", "口语", ["靠", "把", "让", "着", "了", "过"]),
    createWordPack("wenyan", "文言", ["以", "所", "者", "也", "而", "为"]),
    createWordPack("quyu", "取予", ["授", "受", "得", "失"])
]);

export const WORDS_BY_ID = new Map([
    ...WORD_CATEGORIES.flatMap((category) => category.words.map((word) => [word.id, word])),
    ...WORD_PACK_CATALOG.flatMap((pack) => pack.words.map((word) => [word.id, word]))
]);

export const NORMAL_TARGET_GROUPS = Object.freeze([
    {
        name: "存在、变化、度与物理态",
        pairs: [
            ["伪", "fake"], ["空", "empty"], ["满", "full"], ["缺", "lack"],
            ["停", "stop"], ["静", "quiet"], ["噪", "noise"], ["聚", "gather"],
            ["散", "scatter"], ["碎", "shatter"], ["增", "increase"], ["缩", "shrink"],
            ["逆", "reverse"], ["旧", "old"], ["新", "new"], ["始", "start"],
            ["终", "end"], ["厚", "thick"], ["薄", "thin"], ["深", "deep"],
            ["浅", "shallow"], ["宽", "wide"], ["窄", "narrow"], ["弯", "curved"],
            ["浮", "float"], ["沉", "sink"], ["旋", "spin"], ["燃", "burn"],
            ["熄", "extinguish"], ["纯", "pure"], ["杂", "mixed"], ["脆", "fragile"],
            ["腐", "rot"], ["枯", "wither"], ["稳", "stable"], ["险", "danger"],
            ["乱", "chaos"], ["透", "transparent"], ["融", "melt"], ["凝", "solidify"],
            ["臭", "stink"], ["最", "most"], ["各", "every"], ["球", "sphere"],
            ["翻", "flip"], ["夹", "clamp"], ["迁", "migrate"], ["传", "spread"],
            ["耗", "consume"], ["续", "continue"], ["复", "repeat"], ["隔", "separate"],
            ["牵", "involve"], ["距", "distance"], ["竣", "conclude"], ["离", "depart"]
        ]
    },
    {
        name: "体态、感知与生理",
        pairs: [
            ["老", "elderly"], ["童", "child"], ["盲", "blind"], ["聋", "deaf"],
            ["哑", "mute"], ["痛", "pain"], ["病", "illness"], ["伤", "wound"],
            ["痒", "itch"], ["疤", "scar"], ["醒", "awake"], ["饥", "hunger"],
            ["饱", "satiated"], ["醉", "drunk"], ["疯", "mad"], ["梦", "dream"],
            ["影", "shadow"], ["药", "medicine"], ["毒", "poison"], ["血", "blood"],
            ["泪", "tear"], ["汗", "sweat"], ["骨", "bone"], ["牙", "tooth"],
            ["心", "heart"], ["脑", "brain"], ["孕", "pregnant"], ["麻", "numb"]
        ]
    },
    {
        name: "心智、情志与言语",
        pairs: [
            ["问", "ask"], ["答", "answer"], ["忘", "forget"], ["忆", "remember"],
            ["学", "learn"], ["教", "teach"], ["猜", "guess"], ["疑", "doubt"],
            ["误", "mistake"], ["惧", "fear"], ["笑", "laugh"], ["哭", "cry"],
            ["悟", "epiphany"], ["愚", "foolish"], ["智", "wisdom"], ["诚", "honest"],
            ["忠", "loyal"], ["惰", "lazy"], ["贪", "greed"], ["傲", "arrogant"],
            ["羞", "shy"], ["妒", "envy"], ["耐", "patience"], ["悔", "regret"],
            ["秘", "secret"], ["谜", "riddle"], ["誓", "oath"], ["咒", "curse"],
            ["祝", "bless"], ["谢", "thank"], ["歉", "apology"], ["赞", "praise"],
            ["辱", "insult"], ["劝", "persuade"], ["辩", "debate"], ["译", "translate"],
            ["悖", "paradox"], ["吻", "kiss"], ["仿", "imitate"], ["替", "replace"],
            ["悼", "mourn"], ["词", "word"], ["读", "read"], ["谋", "scheme"],
            ["炫", "flaunt"], ["私", "selfish"], ["注", "annotate"], ["评", "review"],
            ["志", "ambition"]
        ]
    },
    {
        name: "人伦、角色与行为",
        pairs: [
            ["孤", "lonely"], ["群", "crowd"], ["友", "friend"], ["敌", "enemy"],
            ["祖", "ancestor"], ["嗣", "heir"], ["王", "king"], ["臣", "minister"],
            ["师", "teacher"], ["徒", "apprentice"], ["医", "doctor"], ["匠", "craftsman"],
            ["农", "farmer"], ["商", "merchant"], ["猎", "hunt"], ["僧", "monk"],
            ["巫", "witch"], ["谍", "spy"], ["囚", "prisoner"], ["丐", "beggar"],
            ["媒", "matchmaker"], ["助", "help"], ["救", "rescue"], ["杀", "kill"],
            ["藏", "hide"], ["寻", "search"], ["弃", "abandon"], ["窃", "steal"],
            ["夺", "seize"], ["骗", "deceive"], ["赠", "gift"], ["逃", "escape"],
            ["逐", "chase"], ["酿", "brew"], ["织", "weave"], ["铸", "forge"],
            ["补", "mend"], ["贫", "poor"], ["富", "rich"], ["忙", "busy"],
            ["闲", "idle"], ["烹", "cook"], ["驶", "drive"], ["演", "perform"],
            ["拒", "refuse"], ["家", "family"], ["邻", "neighbor"], ["客", "guest"],
            ["主", "host"], ["令", "command"], ["拖", "procrastinate"], ["竞", "compete"],
            ["托", "entrust"]
        ]
    },
    {
        name: "制度、交易、文化与玄理",
        pairs: [
            ["神", "god"], ["鬼", "ghost"], ["坟", "grave"], ["塔", "tower"],
            ["狱", "prison"], ["婚", "wedding"], ["葬", "funeral"], ["战", "war"],
            ["胜", "victory"], ["败", "defeat"], ["罪", "crime"], ["罚", "punish"],
            ["审", "trial"], ["赦", "pardon"], ["禁", "ban"], ["叛", "betray"],
            ["盟", "alliance"], ["赌", "gamble"], ["债", "debt"], ["税", "tax"],
            ["币", "currency"], ["价", "price"], ["雇", "hire"], ["租", "rent"],
            ["贿", "bribe"], ["赎", "ransom"], ["捐", "donate"], ["赔", "compensate"],
            ["权", "power"], ["祭", "ritual"], ["宴", "banquet"], ["名", "name"],
            ["幸", "luck"], ["厄", "misfortune"], ["界", "boundary"], ["痕", "trace"],
            ["源", "origin"], ["卜", "divination"], ["歌", "song"], ["书", "book"],
            ["琴", "qin"], ["棋", "chess"], ["函", "letter"], ["率", "ratio"],
            ["季", "season"], ["历", "calendar"], ["龄", "age"], ["军", "army"],
            ["史", "history"], ["世", "world"], ["国", "country"], ["违", "violate"],
            ["路", "way"]
        ]
    },
    {
        name: "自然、地理与建材",
        pairs: [
            ["雨", "rain"], ["雪", "snow"], ["冰", "ice"], ["雾", "fog"],
            ["雷", "thunder"], ["云", "cloud"], ["虹", "rainbow"], ["瀑", "waterfall"],
            ["泉", "fount"], ["浪", "wave"], ["山", "mountain"], ["海", "ocean"],
            ["河", "river"], ["岛", "island"], ["洞", "cave"], ["林", "forest"],
            ["崖", "cliff"], ["谷", "valley"], ["漠", "desert"], ["旱", "drought"],
            ["涝", "flood"], ["震", "earthquake"], ["砼", "concrete"], ["烟", "smoke"],
            ["锈", "rust"], ["霞", "afterglow"], ["银", "silver"], ["沫", "foam"],
            ["景", "scenery"], ["野", "wild"]
        ]
    },
    {
        name: "植物与生物部件",
        pairs: [
            ["花", "flower"], ["根", "root"], ["叶", "leaf"], ["藤", "vine"],
            ["草", "grass"], ["核", "core"], ["刺", "thorn"], ["壳", "shell"],
            ["巢", "nest"], ["翼", "wing"], ["果", "fruit"]
        ]
    },
    {
        name: "建筑、器物、服饰与饮食",
        pairs: [
            ["桥", "bridge"], ["梯", "ladder"], ["井", "well"], ["门", "door"],
            ["窗", "window"], ["墙", "wall"], ["屋", "house"], ["床", "bed"],
            ["桌", "table"], ["灯", "lamp"], ["伞", "umbrella"], ["镜", "mirror"],
            ["锁", "lock"], ["钥", "key"], ["铃", "bell"], ["剑", "sword"],
            ["箭", "arrow"], ["盾", "shield"], ["网", "net"], ["绳", "rope"],
            ["针", "needle"], ["尺", "ruler"], ["骰", "dice"], ["船", "ship"],
            ["帆", "sail"], ["轮", "wheel"], ["箱", "box"], ["衣", "clothes"],
            ["鞋", "shoe"], ["巾", "towel"], ["帽", "hat"], ["瓶", "bottle"],
            ["碗", "bowl"], ["锅", "pot"], ["扇", "fan"], ["枕", "pillow"],
            ["烛", "candle"], ["墨", "ink"], ["笔", "pen"], ["印", "stamp"],
            ["旗", "flag"], ["鼓", "drum"], ["汤", "soup"], ["肉", "meat"],
            ["蛋", "egg"], ["奶", "milk"], ["酒", "alcohol"], ["盐", "salt"],
            ["糖", "sugar"]
        ]
    },
    {
        name: "动物",
        pairs: [
            ["龙", "dragon"], ["鱼", "fish"], ["鸟", "bird"], ["蛇", "snake"],
            ["龟", "turtle"], ["蚁", "ant"], ["蝶", "butterfly"], ["蛛", "spider"],
            ["鲸", "whale"], ["羊", "sheep"], ["虎", "tiger"], ["蟹", "crab"]
        ]
    }
]);

const NORMAL_TARGET_PAIRS = NORMAL_TARGET_GROUPS.flatMap((group) => group.pairs);

const CHALLENGE_EXTRA_PAIRS = [
    // 由普通池移入挑战 (11)
    ["耕", "plow"], ["秃", "bald"], ["梳", "comb"], ["猫", "cat"],
    ["鼠", "mouse"], ["茶", "tea"], ["竹", "bamboo"], ["蜜", "honey"],
    ["玉", "jade"], ["蜂", "bee"], ["诗", "poem"],

    // 抽象品性、心智与情感言语 (47)
    ["迷", "lost"], ["盼", "expect"], ["惊", "startle"], ["惯", "habit"],
    ["偶", "coincidence"], ["必", "inevitable"], ["凡", "ordinary"], ["奇", "strange"],
    ["巧", "deft"], ["拙", "clumsy"], ["谦", "humble"], ["吝", "stingy"],
    ["奢", "lavish"], ["躁", "impatient"], ["慈", "merciful"], ["狠", "ruthless"],
    ["勇", "brave"], ["怯", "timid"], ["勤", "diligent"], ["雅", "elegant"],
    ["俗", "vulgar"], ["敬", "respect"], ["悯", "pity"], ["讽", "irony"],
    ["瞒", "conceal"], ["诬", "slander"], ["默", "silent"], ["叹", "sigh"],
    ["惜", "cherish"], ["谐", "harmony"], ["兼", "dual"], ["圣", "sacred"],
    ["庆", "celebrate"], ["促", "urge"], ["迎", "welcome"], ["遵", "obey"],
    ["瘾", "addiction"], ["详", "detailed"], ["略", "brief"], ["难", "difficult"],
    ["易", "easy"], ["解", "solve"], ["妙", "subtle"], ["选", "choose"],
    ["冤", "wronged"], ["喻", "metaphor"], ["试", "attempt"],

    // 数理、秩序、制度与角色 (29)
    ["倍", "multiple"], ["均", "average"], ["余", "remainder"], ["序", "order"],
    ["寸", "inch"], ["缘", "destiny"], ["兆", "omen"], ["忌", "taboo"],
    ["礼", "etiquette"], ["契", "contract"], ["证", "proof"], ["账", "ledger"],
    ["押", "pawn"], ["赏", "bounty"], ["廉", "incorrupt"], ["阵", "formation"],
    ["城", "city"], ["疆", "frontier"], ["侠", "hero"], ["奴", "slave"],
    ["官", "official"], ["辈", "generation"], ["仅", "only"], ["侣", "partner"],
    ["级", "tier"], ["限", "limit"], ["例", "example"], ["量", "measure"],
    ["控", "control"],

    // 物理态、几何、质感、时空与元素 (45)
    ["直", "straight"], ["斜", "slant"], ["扁", "flat"], ["齐", "aligned"],
    ["密", "dense"], ["疏", "sparse"], ["叠", "stack"], ["折", "fold"],
    ["绕", "coil"], ["堵", "block"], ["漏", "leak"], ["溢", "overflow"],
    ["黏", "sticky"], ["浓", "intense"], ["淡", "bland"], ["浊", "turbid"],
    ["暖", "warm"], ["闪", "flash"], ["频", "frequent"], ["罕", "rare"],
    ["兴", "thrive"], ["衰", "decline"], ["格", "grid"], ["遍", "everywhere"],
    ["净", "clean"], ["艳", "vivid"], ["腻", "cloyed"], ["春", "spring"],
    ["夏", "summer"], ["秋", "autumn"], ["冬", "winter"], ["磁", "magnet"],
    ["铜", "bronze"], ["汞", "mercury"], ["氢", "hydrogen"], ["氧", "oxygen"],
    ["炸", "explode"], ["胀", "swell"], ["酸", "sour"], ["甜", "sweet"],
    ["辣", "spicy"], ["苦", "bitter"], ["超", "surpass"], ["悬", "suspend"],
    ["嵌", "embed"],

    // 体态、生理与动作 (42)
    ["胖", "fat"], ["瘦", "lean"], ["晕", "dizzy"], ["疲", "weary"],
    ["脉", "pulse"], ["舌", "tongue"], ["腰", "waist"], ["眨", "blink"],
    ["嗅", "sniff"], ["窒", "suffocate"], ["颤", "shiver"], ["洗", "wash"],
    ["晒", "bask"], ["缝", "sew"], ["绑", "tie"], ["吹", "blow"],
    ["吸", "inhale"], ["咬", "bite"], ["跪", "kneel"], ["染", "dye"],
    ["检", "examine"], ["陷", "trap"], ["滚", "roll"], ["扮", "disguise"],
    ["压", "press"], ["旅", "travel"], ["返", "return"], ["潜", "dive"],
    ["跌", "fall"], ["结", "knot"], ["储", "store"], ["磨", "grind"],
    ["页", "page"], ["邀", "invite"], ["访", "visit"], ["建", "build"],
    ["毁", "destroy"], ["召", "summon"], ["抱", "embrace"], ["驰", "gallop"],
    ["铭", "engrave"], ["挤", "squeeze"],

    // 自然、材质、场所、器物与动植物 (26)
    ["霜", "frost"], ["星", "star"], ["电", "electricity"], ["潮", "tide"],
    ["湖", "lake"], ["岸", "shore"], ["尘", "dust"], ["炭", "charcoal"],
    ["油", "oil"], ["珠", "pearl"], ["瓷", "porcelain"], ["市", "market"],
    ["港", "harbor"], ["碑", "stele"], ["刀", "knife"], ["秤", "scale"],
    ["钟", "clock"], ["锚", "anchor"], ["笼", "cage"], ["萤", "firefly"],
    ["莲", "lotus"], ["苔", "moss"], ["刊", "journal"], ["键", "button"],
    ["屏", "screen"], ["器", "machine"]
];

const toLevelEntry = ([concept, gloss]) => Object.freeze({
    id: concept,
    concept,
    gloss,
    acceptedAnswers: Object.freeze([concept])
});

export const LEVEL_CATALOG = Object.freeze(NORMAL_TARGET_PAIRS.map(toLevelEntry));
export const CHALLENGE_EXTRA_CATALOG = Object.freeze(CHALLENGE_EXTRA_PAIRS.map(toLevelEntry));
export const CHALLENGE_LEVEL_CATALOG = Object.freeze([
    ...LEVEL_CATALOG,
    ...CHALLENGE_EXTRA_CATALOG
]);

export const TARGET_POOL_SET = new Set(LEVEL_CATALOG.map((level) => level.concept));
export const CHALLENGE_TARGET_POOL_SET = new Set(CHALLENGE_LEVEL_CATALOG.map((level) => level.concept));

// Deterministic pseudo-shuffled pool string for stable LLM prompt caching without semantic clustering
function buildPromptPoolText(catalog, initialSeed = 20261205) {
    const chars = catalog.map((level) => level.concept);
    let seed = initialSeed;
    for (let i = chars.length - 1; i > 0; i -= 1) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join(" ");
}

export const PROMPT_TARGET_POOL_TEXT = buildPromptPoolText(LEVEL_CATALOG, 20261205);
export const CHALLENGE_PROMPT_TARGET_POOL_TEXT = buildPromptPoolText(CHALLENGE_LEVEL_CATALOG, 20261206);

export function getTargetPool(mode = "normal") {
    if (mode === "challenge" || mode === "host") {
        return {
            mode,
            catalog: CHALLENGE_LEVEL_CATALOG,
            poolSet: CHALLENGE_TARGET_POOL_SET,
            promptText: CHALLENGE_PROMPT_TARGET_POOL_TEXT
        };
    }
    return {
        mode: "normal",
        catalog: LEVEL_CATALOG,
        poolSet: TARGET_POOL_SET,
        promptText: PROMPT_TARGET_POOL_TEXT
    };
}

export const REWARD_CATALOG = Object.freeze([
    {
        id: "health-1",
        type: "resource",
        resource: "health",
        amount: 1,
        label: "生命 +1",
        bonusLabel: "生命 +2"
    },
    {
        id: "skip-1",
        type: "resource",
        resource: "skips",
        amount: 1,
        label: "换题 +1",
        bonusLabel: "换题 +2"
    },
    {
        id: "bandwidth-15",
        type: "resource",
        resource: "bandwidth",
        amount: 15,
        label: "配额 +15 字",
        bonusLabel: "配额 +30 字"
    }
]);

export const PENALTY_CATALOG = Object.freeze([
    {
        id: "lexicon-loss",
        name: "失语"
    },
    {
        id: "repetition-cap",
        name: "去重"
    },
    {
        id: "signal-precision",
        name: "准心"
    }
]);

export const RUN_CONFIG = Object.freeze({
    levelCount: 10,
    challengeLevelCount: 15,
    startingHealth: 5,
    startingSkips: 5,
    startingBandwidth: 80,
    randomizeLevels: true,
    wordPackShopEnabled: true,
    wordPackBaseCosts: Object.freeze({
        health: 1,
        skips: 1,
        bandwidth: 10
    }),
    wordUseLimits: Object.freeze([3, 2, 1]),
    guessRankLimits: Object.freeze([4, 3, 2, 1])
});

export function getLevelCount(mode = "normal") {
    return mode === "challenge" ? RUN_CONFIG.challengeLevelCount : RUN_CONFIG.levelCount;
}

export function createLevelSequence({
    randomize = RUN_CONFIG.randomizeLevels,
    random = Math.random,
    mode = "normal"
} = {}) {
    const { catalog } = getTargetPool(mode);
    const levelCount = getLevelCount(mode);
    const levels = catalog.map((level) => ({ ...level }));
    if (levels.length < levelCount) {
        throw new Error(`目标字池数量不足 ${levelCount} 个。`);
    }
    if (randomize) {
        for (let index = levels.length - 1; index > 0; index -= 1) {
            const swapIndex = Math.floor(random() * (index + 1));
            [levels[index], levels[swapIndex]] = [levels[swapIndex], levels[index]];
        }
    }
    return levels.slice(0, levelCount);
}

export function createReplacementLevel(
    excludedIds,
    random = Math.random,
    excludedConcepts = [],
    mode = "normal"
) {
    const { catalog } = getTargetPool(mode);
    const excluded = new Set(excludedIds);
    const forbidden = new Set(excludedConcepts);
    const candidates = catalog.filter(
        (level) => !excluded.has(level.id) && !forbidden.has(level.concept)
    );
    if (candidates.length === 0) return null;
    const picked = candidates[Math.floor(random() * candidates.length)];
    return { ...picked };
}

export function getWordPack(packId) {
    return WORD_PACK_CATALOG.find((pack) => pack.id === packId) || null;
}

export function getUnlockedPackWords(ownedPackIds) {
    const owned = new Set(ownedPackIds);
    return WORD_PACK_CATALOG
        .filter((pack) => owned.has(pack.id))
        .flatMap((pack) => pack.words);
}

export function createWordPackOffers(ownedPackIds, random = Math.random) {
    const owned = new Set(ownedPackIds);
    const candidates = WORD_PACK_CATALOG.filter((pack) => !owned.has(pack.id));
    for (let index = candidates.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(random() * (index + 1));
        [candidates[index], candidates[swapIndex]] = [candidates[swapIndex], candidates[index]];
    }
    const resources = ["health", "skips", "bandwidth"];
    return candidates.slice(0, resources.length).map((pack, index) => ({
        packId: pack.id,
        resource: resources[index]
    }));
}
