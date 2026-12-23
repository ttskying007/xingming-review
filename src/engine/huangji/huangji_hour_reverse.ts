/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世 · 六亲反推时辰模块
 *
 * 已知出生年月日与六亲属相，枚举 12 个时辰候选（邵雍起卦法逐时推本命卦），
 * 用六亲推断模块的候选属相与已知属相比对，按命中数 + 置信度综合评分。
 */

import { deriveNatalGua, DIZHI_TO_ZODIAC } from './huangji_utils.ts';
import { analyzeHuangjiLiuqin, type LiuqinRelation } from './huangji_liuqin.ts';

// ═══════════════════════════════════════════
// 常量与类型声明
// ═══════════════════════════════════════════

const DIZHI_12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 六亲 key 归一化：英文 key / 中文关系名 → LiuqinRelation */
const KINSHIP_KEY_TO_RELATION: Record<string, LiuqinRelation> = {
  father: '父亲',
  mother: '母亲',
  spouse: '配偶',
  children: '子女',
  sibling: '兄弟',
  父亲: '父亲',
  母亲: '母亲',
  配偶: '配偶',
  子女: '子女',
  兄弟: '兄弟',
};

/** 单个时辰候选 */
export interface HuangjiHourCandidate {
  /** 时辰地支 */
  hourZhi: string;
  /** 对应钟点（子时取 23 点） */
  hour: number;
  /** 本命卦名 */
  natalGua: string;
  /** 六亲比对命中数 */
  hitCount: number;
  /** 命中明细（关系 + 候选属相文本） */
  hits: { relation: LiuqinRelation; zodiacText: string }[];
  /** 综合评分（每条命中 +100，另加整体置信度 0-100 微调；满分约 600） */
  score: number;
}

/** 皇极六亲反推时辰结果 */
export interface HuangjiHourReverseResult {
  candidates: HuangjiHourCandidate[];
  /** 按评分降序（并列按时辰序）排序 */
  ranked: HuangjiHourCandidate[];
}

/** 反推输入 */
export interface HuangjiHourReverseInput {
  year: number;
  month: number;
  day: number;
  /** 已知六亲属相（key 支持 father/mother/spouse/children/sibling 或中文关系名） */
  knownKinship?: Record<string, string>;
}

// ═══════════════════════════════════════════
// 属相文本归一化
// ═══════════════════════════════════════════

/**
 * 属相文本 → 地支集合
 *
 * 支持 "属虎" / "虎" / "寅" / "寅虎"（zodiacText 格式）等常见写法，
 * 返回空集合表示无法识别。
 */
function normalizeToDizhi(zodiac: string): Set<string> {
  const raw = zodiac.replace(/^属/, '').trim();
  if (!raw) return new Set();
  if (DIZHI_12.includes(raw)) return new Set([raw]);
  const first = raw.charAt(0);
  if (DIZHI_12.includes(first)) return new Set([first]);
  const matched = Object.entries(DIZHI_TO_ZODIAC)
    .filter(([, z]) => z === raw)
    .map(([d]) => d);
  return new Set(matched);
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 六亲反推时辰（皇极经世）
 *
 * 12 个时辰候选（子时取 23 点），每个候选以邵雍起卦法推本命卦，
 * 再经六亲推断模块得到各亲属相候选（地支列表），与已知属相比对：
 * 每条命中 +100 分，另加整体置信度（0-100 换算）作为微调分。
 *
 * @param input 出生年月日与已知六亲属相
 * @returns 12 时辰候选与排序结果
 */
export function reverseHuangjiHour(input: HuangjiHourReverseInput): HuangjiHourReverseResult {
  const { year, month, day, knownKinship } = input;
  const candidates: HuangjiHourCandidate[] = DIZHI_12.map((hourZhi, idx) => {
    const hour = idx === 0 ? 23 : idx * 2 - 1;
    try {
      const gua = deriveNatalGua({ year, month, day, hour });
      const liuqin = analyzeHuangjiLiuqin(gua);
      const hits = liuqin.liuqin
        .filter(item => {
          if (!item.zodiacCandidates?.length) return false;
          return Object.entries(knownKinship ?? {}).some(([key, val]) => {
            const relation = KINSHIP_KEY_TO_RELATION[key];
            if (!relation || relation !== item.relation) return false;
            const dz = normalizeToDizhi(val);
            return dz.size > 0 && item.zodiacCandidates!.some(d => dz.has(d));
          });
        })
        .map(item => ({
          relation: item.relation,
          zodiacText: item.zodiacText ?? item.zodiacCandidates!.join('、'),
        }));
      const score = hits.length * 100 + Math.round(liuqin.overallConfidence * 100);
      return { hourZhi, hour, natalGua: gua.name, hitCount: hits.length, hits, score };
    } catch {
      // 个别时辰卦象推断异常时保留空命中，避免整个反推中断
      return { hourZhi, hour, natalGua: '', hitCount: 0, hits: [], score: 0 };
    }
  });
  const ranked = [...candidates].sort(
    (a, b) => b.score - a.score || DIZHI_12.indexOf(a.hourZhi) - DIZHI_12.indexOf(b.hourZhi),
  );
  return { candidates, ranked };
}
