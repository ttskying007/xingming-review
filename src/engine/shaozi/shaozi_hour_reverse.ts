/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数 · 六亲反推时辰模块
 *
 * 已知出生日期（年月日柱）与六亲属相，枚举 12 个时辰候选，
 * 逐一时辰排盘，取六亲类条文命中数作为排序依据，推测真实时辰。
 */

import { calculateShaozi, KINSHIP_CONFIG, type ShaoziBirthData } from './shaozi_engine.ts';

// ═══════════════════════════════════════════
// 五鼠遁起时干
// ═══════════════════════════════════════════

/** 五鼠遁：日干 → 子时天干索引（0-9） */
export const WUZHI_START: Record<string, number> = {
  甲: 0, 己: 0,
  乙: 2, 庚: 2,
  丙: 4, 辛: 4,
  丁: 6, 壬: 6,
  戊: 8, 癸: 8,
};

const TIANGAN_10 = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const DIZHI_12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

/** 单个时辰候选 */
export interface HourReverseCandidate {
  hourGan: string;
  hourZhi: string;
  /** 六亲条文命中条数 */
  hitCount: number;
  /** 命中条文（六亲类，含条文 ID 与正文） */
  hits: { id: number; text: string }[];
  /** 邵子排盘引擎总分（5-100 区间，非命中条文分合计；仅作并列次要排序键） */
  score: number;
}

/** 邵子六亲反推时辰结果 */
export interface ShaoziHourReverseResult {
  candidates: HourReverseCandidate[];
  /** 按命中数降序（并列按时辰序）排序 */
  ranked: HourReverseCandidate[];
}

// ═══════════════════════════════════════════
// 六亲条文 ID 区间（与 KINSHIP_CONFIG 保持一致）
// ═══════════════════════════════════════════

const KINSHIP_RANGES: Array<[number, number]> = Object.values(KINSHIP_CONFIG).map(c => c.idRange);

/**
 * 六亲反推时辰（邵子神数）
 *
 * 以已知日柱为基准，五鼠遁生成 12 个时辰干支候选，逐一时辰调用
 * calculateShaozi 排盘，统计六亲条文区间（father/mother/spouse/
 * children/sibling/friend 的 idRange）命中数，供前端按 hitCount
 * 降序展示"最可能时辰"。
 *
 * @param base 出生数据（不含时柱；knownKinship 可传入已知六亲生肖辅助排序）
 * @returns 12 时辰候选与排序结果
 */
export function reverseShaoziHour(
  base: Omit<ShaoziBirthData, 'hourGan' | 'hourZhi'>,
): ShaoziHourReverseResult {
  const candidates: HourReverseCandidate[] = DIZHI_12.map((hourZhi, zhiIdx) => {
    // B3987：日干缺五子遁表 ⇒ 报错（旧写法兜 0=甲：十二时辰的时干全按甲日起）
    const wuzhiStart = WUZHI_START[base.dayGan];
    if (wuzhiStart === undefined) {
      throw new Error(`时辰反推失败：日干「${String(base.dayGan)}」不在五子遁表内`);
    }
    const hourGan = TIANGAN_10[(wuzhiStart + zhiIdx) % 10];
    let hits: HourReverseCandidate['hits'] = [];
    let score = 0;
    try {
      const result = calculateShaozi({ ...base, hourGan, hourZhi });
      score = result.score ?? 0;
      hits = (result.clauses ?? [])
        .filter(c => KINSHIP_RANGES.some(([min, max]) => c.id >= min && c.id <= max))
        .map(c => ({ id: c.id, text: c.clause }));
    } catch {
      // 个别时辰排盘异常时保留空命中，避免整个反推中断
    }
    return { hourGan, hourZhi, hitCount: hits.length, hits, score };
  });
  const ranked = [...candidates].sort(
    (a, b) => b.hitCount - a.hitCount
      || b.score - a.score
      || DIZHI_12.indexOf(a.hourZhi) - DIZHI_12.indexOf(b.hourZhi),
  );
  return { candidates, ranked };
}
