/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 知识库识别通用接口（C2）
 *
 * 从批命 App 的 knowledgeService.identifyKnowledge（远程档案识别，fetch 调
 * /api/knowledge/identify）中抽取的「识别/检索」通用契约：输入自由文本 →
 * 返回命中的知识条目列表。主应用先行落地「轻量 JSON 内置知识」本地实现
 * （buildKnowledgeContext），qmind 知识库为二期选项（届时替换识别函数，
 * 保持接口与条目结构不变）。
 *
 * 内置知识条目全部为可验证的通用命理常识（五行/十神/四化/神煞/流派概念等），
 * 不编造古籍条文、不包含任何预测性断言，仅作为 AI 回答的常识锚点。
 */

/** 内置知识条目（轻量 JSON 内置知识：keywords 触发 + snippet 直入提示词） */
export interface KnowledgeEntry {
  id: string;
  /** 知识维度（神煞/五行/十神/四化/流派/风水概念…） */
  dimension: string;
  /** 触发关键词（中文原文，直接 contains 匹配；长词优先） */
  keywords: string[];
  /** 知识摘要（≤120 字，直接进入【知识库上下文】） */
  snippet: string;
}

export interface KnowledgeMatch {
  entry: KnowledgeEntry;
  matchedKeyword: string;
  /** 简单启发置信度：命中词越长越高（词长/4 封顶 1.0），供排序与筛选 */
  confidence: number;
}

export type KnowledgeIndex = readonly KnowledgeEntry[];

/** 内置知识索引（可扩展：追加条目即自动参与识别） */
export const BUILTIN_KNOWLEDGE: KnowledgeIndex = [
  {
    id: "wuxing-xiangke",
    dimension: "五行",
    keywords: ["五行相克", "相克", "木克土", "土克水", "水克火", "火克金", "金克木"],
    snippet: "五行相克：木克土、土克水、水克火、火克金、金克木；相生：木生火、火生土、土生金、金生水、水生木。",
  },
  {
    id: "wuxing-xiangsheng",
    dimension: "五行",
    keywords: ["五行相生", "相生", "木生火", "火生土", "土生金", "金生水", "水生木"],
    snippet: "五行相生：木生火、火生土、土生金、金生水、水生木；相克：木克土、土克水、水克火、火克金、金克木。",
  },
  {
    id: "shishen",
    dimension: "十神",
    keywords: ["十神", "正官", "偏官", "七杀", "正印", "偏印", "食神", "伤官", "比肩", "劫财", "正财", "偏财"],
    snippet: "十神由日主与其他干支五行生克关系推出：生我者印（正印/偏印）、我生者食伤、克我者官杀、我克者财、同我者比劫。",
  },
  {
    id: "ziwei-sihua",
    dimension: "四化",
    keywords: ["四化", "化禄", "化权", "化科", "化忌"],
    snippet: "紫微四化：化禄主财禄顺遂、化权主掌权决断、化科主名声贵人、化忌主该宫位事务有压力波折，是论吉凶的枢纽。",
  },
  {
    id: "shensha-tianyi",
    dimension: "神煞",
    keywords: ["天乙贵人", "贵人"],
    snippet: "天乙贵人：命理最吉之神，主逢凶化吉、多得贵人扶助；其方位与年日干相关（甲戊庚牛羊、乙己鼠猴乡等）。",
  },
  {
    id: "shensha-taohua",
    dimension: "神煞",
    keywords: ["桃花", "咸池"],
    snippet: "桃花（咸池）：主异性缘与魅力，命带桃花之人社交活跃；落宫于年支三合局的沐浴位（申子辰在酉等）。",
  },
  {
    id: "shensha-yima",
    dimension: "神煞",
    keywords: ["驿马"],
    snippet: "驿马：主动迁变之煞，主远行、变动、奔波；命中带驿马之人多走动频繁，宜从事与出行、外贸相关领域。",
  },
  {
    id: "shier-changsheng",
    dimension: "十二长生",
    keywords: ["十二长生", "长生", "帝旺", "墓库", "沐浴", "冠带", "临官", "衰", "病", "死", "绝", "胎", "养"],
    snippet: "十二长生以日干对地支论气机盛衰：长生、沐浴、冠带、临官、帝旺为旺进；衰、病、死、墓、绝、胎、养为退藏。",
  },
  {
    id: "tiangan-he",
    dimension: "天干",
    keywords: ["天干五合", "五合", "甲己合", "乙庚合", "丙辛合", "丁壬合", "戊癸合"],
    snippet: "天干五合：甲己合土、乙庚合金、丙辛合水、丁壬合木、戊癸合火；合化与否取决于月令与地支旺衰。",
  },
  {
    id: "dizhi-chong",
    dimension: "地支",
    keywords: ["六冲", "六合", "子午冲", "丑未冲", "寅申冲", "卯酉冲", "辰戌冲", "巳亥冲", "子丑合", "寅亥合", "卯戌合", "辰酉合", "巳申合", "午未合"],
    snippet: "地支六冲：子午、丑未、寅申、卯酉、辰戌、巳亥，主变动冲突；六合：子丑、寅亥、卯戌、辰酉、巳申、午未，主和合。",
  },
  {
    id: "xuankong-feixing",
    dimension: "风水概念",
    keywords: ["玄空", "飞星", "当运", "旺山旺向", "山星", "向星", "运星", "三元九运"],
    snippet: "玄空飞星以三元九运立极，运星入中宫后飞布八方；山星主丁、向星主财，旺山旺向为吉局，双星会向等为特殊格局。",
  },
  {
    id: "bazhai",
    dimension: "风水概念",
    keywords: ["八宅", "东四命", "西四命", "东四宅", "西四宅", "生气", "延年", "天医", "伏位", "绝命", "五鬼", "六煞", "祸害"],
    snippet: "八宅法按宅主命卦分东西四命：东四命宜居东四宅（坎离震巽），西四命宜居西四宅（乾坤艮兑）；四吉位生气/延年/天医/伏位。",
  },
  {
    id: "daliuyao",
    dimension: "大六爻",
    keywords: ["六爻", "纳甲", "世爻", "应爻", "用神", "动爻", "变爻", "六亲"],
    snippet: "六爻以摇卦得卦，配纳甲装六亲六神：用神（所占之事）旺相得动爻生扶则吉，休囚受克则凶；世爻为己、应爻为对方。",
  },
];

/** 内置知识上限（防止单条上下文膨胀） */
const DEFAULT_MAX_ENTRIES = 6;
/** 每条摘要截断长度（字符） */
const SNIPPET_CAP = 120;

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max)}…`;
}

/**
 * 本地关键字识别：对输入文本做关键词 contains 匹配。
 * 同一条目多词命中取最长词；按置信度降序返回。
 */
export function identifyKnowledgeLocal(
  text: string,
  index: KnowledgeIndex = BUILTIN_KNOWLEDGE,
): KnowledgeMatch[] {
  if (!text) return [];
  const matches: KnowledgeMatch[] = [];
  for (const entry of index) {
    let bestKw = "";
    for (const kw of entry.keywords) {
      if (text.includes(kw) && kw.length > bestKw.length) bestKw = kw;
    }
    if (!bestKw) continue;
    matches.push({
      entry,
      matchedKeyword: bestKw,
      confidence: Math.min(1, bestKw.length / 4),
    });
  }
  return matches.sort((a, b) => b.confidence - a.confidence);
}

/**
 * 构建【知识库上下文】段（供 /api/chat 注入 buildSystemPrompt）。
 * 无命中返回 undefined（不注入，保持原提示词体积）；命中则输出
 * 「关键词 → 知识摘要」列表，条目数受 maxEntries 限制。
 */
export function buildKnowledgeContext(
  text: string,
  opts: { index?: KnowledgeIndex; maxEntries?: number } = {},
): string | undefined {
  const matches = identifyKnowledgeLocal(text, opts.index);
  if (!matches.length) return undefined;
  const cap = opts.maxEntries ?? DEFAULT_MAX_ENTRIES;
  const lines = matches.slice(0, cap).map(
    (m) => `· ${m.matchedKeyword}：${truncate(m.entry.snippet, SNIPPET_CAP)}`,
  );
  return [
    "以下为内置知识库命中条目（常识锚点，回答时优先引用，但与命盘数据冲突时以命盘数据为准）：",
    ...lines,
  ].join("\n");
}
