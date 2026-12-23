/**
 * 邵子神数·干支十年总断大运法  B1209
 *
 * 权威基准：《陈抟神数秘旨》（马川）卷二「（二）干支十年总断大运法」，
 * 源文本 docs/gj/txt/chentuan_shenzhi_mizhi_v2_马川.pdf提取.txt L1229-1450（附表27/28）。
 *
 * 链路（书例：辛卯 戊戌 丁亥 己酉 阳男，八步大运 丁酉 丙申 乙未 甲午 癸巳 壬辰 辛卯 庚寅）：
 *  1. 复用「（一）干支五年分断大运法」（shaozi_dayun_ganzhi.ts）已求出的大运天干四象/地支四象；
 *  2. 大运干支整体查「附表28 六十甲子大运声音表」→ 声音 → 96 气数表 → 气数；
 *  3. 干四象（行）×支四象（列）查「附表27 四象卦位表(二)」（分男命/女命两栏）→ 卦名 → 64 卦数表 → 卦数
 *     （卦数 = 内卦先天数×100 + 外卦先天数，与 getShaoziGuaShu 同口径）；
 *  4. 条文数 = 气数 + 卦数。
 *
 * 书例黄金锚点（男命）：丁酉 10020+606=10626 / 丙申 9020+406=9426 / 乙未 8010+606=8616 /
 * 甲午 7010+103=7113 / 癸巳 6050+103=6153 / 壬辰 5050+606=5656 / 辛卯 4040+303=4343 / 庚寅 3040+606=3646。
 */
import { getQishuValue } from './shaozi_qishu_table';
import { getShaoziGuaShu, HEXAGRAM_LOOKUP } from './shaozi_engine';
import type { DayunGanzhiOutput } from './shaozi_dayun_ganzhi';

/** 附表27 四象卦位表(二)：天四象(干，行) × 地四象(支，列: 水/火/土/石) → 卦名 */
export const BT27_COLS = ['水', '火', '土', '石'] as const;
export const BT27_SIXIANG_GUA2: Record<'male' | 'female', Record<string, string[]>> = {
  // 男命（源文 L1336-1357；书例 8 项逐位互证：星×石=坎/月×石=屯/日×火=坎/辰×石=大有/辰×土=离/日×石=坎）
  male: {
    日: ['睽', '坎', '井', '坎'],
    月: ['离', '大有', '离', '屯'],
    星: ['井', '坎', '睽', '坎'],
    辰: ['离', '屯', '离', '大有'],
  },
  // 女命（源文 L1358-1380）
  female: {
    日: ['比', '损', '比', '损'],
    月: ['大畜', '蹇', '大畜', '蹇'],
    星: ['比', '损', '比', '损'],
    辰: ['大畜', '蹇', '大畜', '蹇'],
  },
};

/** 附表28 六十甲子大运声音表（60 项全表；繁体 鬥/從/蔔 归一为 斗/从/卜，与 96 气数表键一致） */
export const BT28_60SOUND: Record<string, string> = {
  甲子: '明', 丙子: '知', 戊子: '刁', 庚子: '清', 壬子: '喻',
  乙丑: '可', 丁丑: '端', 己丑: '古', 辛丑: '晓', 癸丑: '良',
  丙寅: '多', 戊寅: '见', 庚寅: '从', 壬寅: '卜', 甲寅: '黑',
  丁卯: '宫', 己卯: '向', 辛卯: '心', 癸卯: '思', 乙卯: '介',
  戊辰: '坎', 庚辰: '精', 壬辰: '日', 甲辰: '来', 丙辰: '乃',
  己巳: '丹', 辛巳: '邪', 癸巳: '旦', 乙巳: '滂', 丁巳: '莹',
  庚午: '审', 壬午: '百', 甲午: '花', 丙午: '定', 戊午: '退',
  辛未: '床', 癸未: '影', 乙未: '斗', 丁未: '土', 己未: '群',
  壬申: '宝', 甲申: '元', 丙申: '澄', 戊申: '香', 庚申: '照',
  癸酉: '匣', 乙酉: '葵', 丁酉: '艮', 己酉: '黄', 辛酉: '去',
  甲戌: '龙', 丙戌: '凡', 戊戌: '口', 庚戌: '穿', 壬戌: '化',
  乙亥: '尾', 丁亥: '文', 己亥: '离', 辛亥: '禅', 癸亥: '平',
};

export interface DayunDecadeResult {
  /** 大运干支（如 丁酉） */
  dayun: string;
  /** 附表28 声音 */
  sound: string;
  /** 96 气数表气数 */
  qiShu: number;
  /** 干四象（来自五年分断法干爻配入，如 丁→星） */
  ganSixiang: string;
  /** 支四象（来自五年分断法支爻配入，如 酉→石） */
  zhiSixiang: string;
  /** 附表27 查得卦名 */
  guaName: string;
  /** 64 卦数（内×100+外） */
  guaShu: number;
  /** 条文数 = 气数 + 卦数 */
  clauseNo: number;
}

/**
 * 干支十年总断大运法：基于五年分断产出（DayunGanzhiOutput）派生。
 * 前置：prev.results 非空（五年分断法已算出各运干/支四象）。四象缺失（如未配入）时该运诚实跳过。
 */
export function calcDayunDecadeClauses(
  prev: DayunGanzhiOutput,
  gender: 'male' | 'female',
): DayunDecadeResult[] {
  const table = BT27_SIXIANG_GUA2[gender] ?? BT27_SIXIANG_GUA2.male;
  const out: DayunDecadeResult[] = [];
  for (const r of prev.results ?? []) {
    const ganSixiang = r.gan?.sixiang;
    const zhiSixiang = r.zhi?.sixiang;
    if (!ganSixiang || !zhiSixiang) continue; // 四象缺失：诚实跳过（不臆造）
    const row = table[ganSixiang];
    const col = BT27_COLS.indexOf(zhiSixiang as (typeof BT27_COLS)[number]);
    if (!row || col < 0) continue;
    const guaName = row[col];
    const hex = HEXAGRAM_LOOKUP[guaName];
    if (!hex) continue;
    const guaShu = getShaoziGuaShu(hex.upper, hex.lower);
    const sound = BT28_60SOUND[r.dayun];
    if (!sound) continue;
    const qiShu = getQishuValue(sound);
    if (qiShu == null) continue;
    out.push({
      dayun: r.dayun, sound, qiShu, ganSixiang, zhiSixiang, guaName, guaShu,
      clauseNo: qiShu + guaShu,
    });
  }
  return out;
}
