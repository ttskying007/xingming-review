/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数 — 人命数生成声音表
 *
 * 附表7 人命数生辰声音表：农历月序奇偶(单/双月) × 农历日(1-30) → 声音字母
 * （与时辰无关；对照例B：六月=双月、十四日 → "照" → 气数 9040）
 *
 * 声音字母用于查"96气数表"得出气数值，再与"64卦数表"得出的卦数相加，
 * 得到人命数对应的条文序数。
 *
 * 已校验样本点（《陈抟神数秘旨》附表7 + 交付包 shaizi.js v2）：
 *   - 6月(双月) 14日 → 声音字母"照"（权威气数 9040，序号 76）
 *   - 1月(单月) 14日 → 声音字母"从"（气数 3040）
 */

import { getAllSoundChars, getAuthoritativeSoundIndex } from "./shaozi_qishu_table.ts";

// ======================== 类型定义 ========================

export interface SoundEntry {
  /** 单月/双月 */
  monthType: 'odd' | 'even';
  /** 日期 1-30 */
  day: number;
  /** 时辰 0-11（子=0 … 亥=11） */
  hour: number;
  /** 声音字母 */
  soundChar: string;
  /** 声音字母在96气数表中的序号 (1-96) */
  soundIndex: number;
}

// ======================== 附表7 声音表 ========================

/**
 * 附表7 人命数生辰声音表（农历日→声音字母，按月序数奇偶分单双月）
 * 数据来源：《陈抟神数秘旨》附表7 + 交付包 shaizi.js v2
 */
const SZ_DAY_SOUND: Record<'odd' | 'even', Record<number, string>> = {
  // 单月（1,3,5,7,9,11 月）
  odd: {
    1: '明', 2: '知', 3: '刁', 4: '清', 5: '喻', 6: '可', 7: '端', 8: '古', 9: '晓', 10: '良',
    11: '黑', 12: '多', 13: '见', 14: '从', 15: '卜', 16: '介', 17: '宫', 18: '向', 19: '心', 20: '思',
    21: '来', 22: '乃', 23: '坎', 24: '精', 25: '日', 26: '滂', 27: '莹', 28: '丹', 29: '邪', 30: '旦',
  },
  // 双月（2,4,6,8,10,12 月）
  even: {
    1: '花', 2: '定', 3: '退', 4: '审', 5: '百', 6: '斗', 7: '土', 8: '群', 9: '床', 10: '影',
    11: '元', 12: '澄', 13: '香', 14: '照', 15: '宝', 16: '葵', 17: '艮', 18: '黄', 19: '去', 20: '匣',
    21: '龙', 22: '凡', 23: '口', 24: '穿', 25: '化', 26: '尾', 27: '文', 28: '离', 29: '禅', 30: '平',
  },
};

/** 96个声音字母数组（按序号排列，用于覆盖率报告） */
const SOUND_CHARS: string[] = getAllSoundChars();

// ======================== 查找函数 ========================

/**
 * 根据农历出生日期查询声音字母（附表7 直查，与时辰无关）
 * @param month 农历月份 1-12
 * @param day 农历日期 1-30
 * @param hourIdx 时辰索引 0-11（附表7 不使用，保留参数以兼容旧签名）
 * @param isLeap 是否闰月（B597：交付包 shaizi.js v2 变更第 3 条「renMing 加双月判断：
 *              闰月按月序奇偶（闰月=双）分晧新旧版本」——闰月一律按双月表查）
 * @returns 声音字母
 */
export function getSoundChar(month: number, day: number, hourIdx: number, isLeap = false): string {
  void hourIdx; // 附表7 与时辰无关
  const parity = (!isLeap && month % 2 === 1) ? 'odd' : 'even';
  return SZ_DAY_SOUND[parity][day] ?? SZ_DAY_SOUND[parity][1];
}

/**
 * 根据农历出生日期查询声音字母的序号 (1-96)
 * @param month 农历月份 1-12
 * @param day 农历日期 1-30
 * @param hourIdx 时辰索引 0-11（附表7 不使用）
 * @returns 序号 1-96
 */
export function getSoundIndex(month: number, day: number, hourIdx: number): number {
  const soundChar = getSoundChar(month, day, hourIdx);
  return getAuthoritativeSoundIndex(soundChar) ?? 1;
}

/**
 * 获取完整的声音条目
 * @param month 农历月份 1-12
 * @param day 农历日期 1-30
 * @param hourIdx 时辰索引 0-11（附表7 不使用）
 */
export function getSoundEntry(
  month: number,
  day: number,
  hourIdx: number,
): SoundEntry {
  const soundChar = getSoundChar(month, day, hourIdx);
  const soundIndex = getAuthoritativeSoundIndex(soundChar) ?? 1;
  return {
    monthType: month % 2 === 1 ? 'odd' : 'even',
    day,
    hour: hourIdx,
    soundChar,
    soundIndex,
  };
}

/**
 * 根据地支名称获取时辰索引
 * @param hourZhi 时辰地支（子、丑、寅…亥）
 * @returns 时辰索引 0-11，无效返回 0
 */
export function getHourIndex(hourZhi: string): number {
  const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const idx = DIZHI.indexOf(hourZhi);
  return idx >= 0 ? idx : 0;
}

// ======================== 完整声音表（惰性生成） ========================

/**
 * 生成完整的声音查找表（30日 × 12时辰 × 2月类型 = 720条目）
 * 主要用于调试和校验，正常使用时直接调用 getSoundChar 即可
 */
export function generateFullSoundTable(): SoundEntry[] {
  const table: SoundEntry[] = [];

  // 单月 (用月份1代表)
  for (let day = 1; day <= 30; day++) {
    for (let hour = 0; hour < 12; hour++) {
      table.push(getSoundEntry(1, day, hour));
    }
  }

  // 双月 (用月份2代表)
  for (let day = 1; day <= 30; day++) {
    for (let hour = 0; hour < 12; hour++) {
      table.push(getSoundEntry(2, day, hour));
    }
  }

  return table;
}

// ======================== 校验函数 ========================

/**
 * 验证已知样本：6月(双月) 14日 → 声音字母"照"（气数 9040）
 * 数据来源：《陈抟神数秘旨》附表7（对照例B 六月十四 → 照）
 */
/**
 * 用已知样本自检五音表（审计/测试用）。
 *
 * @unwired 已知未接线（B4850）：同上（自检工具，不进运行时）。
 */
export function verifyKnownSample(): {
  passed: boolean;
  details: string;
} {
  // 验证：6月(双月) 14日 → "照"；1月(单月) 14日 → "从"
  const sound_jun14 = getSoundChar(6, 14, 0);
  const sound_jan14 = getSoundChar(1, 14, 0);
  const passed = sound_jun14 === '照' && sound_jan14 === '从';
  return {
    passed,
    details: passed
      ? '6月14日(双月)→"照"、1月14日(单月)→"从" ✓'
      : `6月14日声音="${sound_jun14}"（预期"照"），1月14日声音="${sound_jan14}"（预期"从"）`,
  };
}

/**
 * 获取所有声音字母及其对应的查找路径
 * 用于验证96个声音字母是否都能在表中被覆盖
 */
export function getCoverageReport(): {
  total: number;
  covered: number;
  uncovered: string[];
} {
  const seen = new Set<string>();
  for (let m = 1; m <= 12; m++) {
    for (let d = 1; d <= 30; d++) {
      for (let h = 0; h < 12; h++) {
        seen.add(getSoundChar(m, d, h));
      }
    }
  }
  const uncovered = SOUND_CHARS.filter(c => !seen.has(c));
  return {
    total: SOUND_CHARS.length,
    covered: seen.size,
    uncovered,
  };
}
