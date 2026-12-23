/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字·神头禄十二柱神祇定性（B283）
 *
 * 语料锚：《三命通会》卷一三十纳音段（sanming_tonghui.txt @22171-22179）：
 * 「况神头禄各有神以主之，左右运动于六合之中，盈缩于吉凶之变也。己丑土为天乙贵人，
 * 己未土为太常福神解百煞之凶……辛酉为太阴之神怀肃杀之气……然更各以亲疏休旺
 * 定遇者之情性祸福」。
 *
 * 体系说明：十二位即六十甲子中干支一气之柱（甲寅乙卯丙午丁巳戊辰戊戌己丑己未
 * 庚申辛酉壬子癸亥）；原文「己丑土」之「土」指干支气（己土丑土真土），非纳音
 * （己丑纳音霹雳火）——表内 nayin 字段以引擎 NAYIN_MAP 为准防混淆（B279 校勘律）。
 * 解释型数据不计分（红线 5）；「各以亲疏休旺定遇者之情性祸福」——休旺/宫位依赖
 * 明示于 note，不臆造四柱简化判定。
 *
 * 与 B280 NAYIN_FULUN_NOTES「十二纳音神祇定性」摘要条同源呼应。
 */

export interface ShenTouLu {
  jiazi: string;       // 干支一气柱
  qizhi: string;       // 干支气（原文如「己丑土」）
  shen: string;        // 神祇（天乙贵人/太常/勾陈/天空/螣蛇/朱雀/青龙/六合/天后/玄武/白虎/太阴）
  dingxing: string;    // 定性原文
  note?: string;       // 主事/依赖注记
  sourceAt: string;    // 语料锚
}

export const SHENTOU_LU: ShenTouLu[] = [
  {
    jiazi: '己丑', qizhi: '己丑土', shen: '天乙贵人',
    dingxing: '己丑土为天乙贵人',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
  {
    jiazi: '己未', qizhi: '己未土', shen: '太常',
    dingxing: '己未土为太常福神，解百煞之凶',
    note: '若得之当用为横财之喜',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
  {
    jiazi: '戊辰', qizhi: '戊辰土', shen: '勾陈',
    dingxing: '戊辰为勾陈',
    note: '土之神多迁改（与戊戌连读）',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
  {
    jiazi: '戊戌', qizhi: '戊戌土', shen: '天空',
    dingxing: '戊戌为天空',
    note: '土之神多迁改，居帅外藩出镇边防有不常矣',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
  {
    jiazi: '丁巳', qizhi: '丁巳火', shen: '螣蛇',
    dingxing: '丁巳为螣蛇之神，凶以凶用吉以吉承',
    note: '多荧惑之忧，有滑稽之性',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
  {
    jiazi: '丙午', qizhi: '丙午火', shen: '朱雀',
    dingxing: '丙午为朱雀之神，应阳明之体',
    note: '文词藻丽',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
  {
    jiazi: '甲寅', qizhi: '甲寅木', shen: '青龙',
    dingxing: '甲寅为青龙之神，博施济众',
    note: '得四方之利',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
  {
    jiazi: '乙卯', qizhi: '乙卯木', shen: '六合',
    dingxing: '乙卯为六合之神，主发生荣华',
    note: '和弱顺党',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
  {
    jiazi: '壬子', qizhi: '壬子水', shen: '天后',
    dingxing: '壬子为天后之神，主阴骘天德',
    note: '容美多权',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
  {
    jiazi: '癸亥', qizhi: '癸亥水', shen: '玄武',
    dingxing: '癸亥为玄武之神，乃阴阳终极，有潜伏之气，从下如流',
    note: '虽有大智非轩昂超达之士，顺则安平逆则奸宄',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
  {
    jiazi: '庚申', qizhi: '庚申金', shen: '白虎',
    dingxing: '庚申为白虎之神，利于武而不利于文',
    note: '有抱道孤骞之性，善中严外色厉内荏，有仁义好幽僻',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
  {
    jiazi: '辛酉', qizhi: '辛酉金', shen: '太阴',
    dingxing: '辛酉为太阴之神，怀肃杀之气，有清白之风',
    note: '为文章利口不世之才',
    sourceAt: 'sanming_tonghui.txt@22171',
  },
];

/** 总纲与尾注（原文直录） */
export const SHENTOU_LU_ZONGGANG = {
  gang: '神头禄各有神以主之，左右运动于六合之中，盈缩于吉凶之变也',
  zhensha: '己丑己未是贵神守忠贞。此四真土有万物始终之道，非大人君子孰能备此徳',
  wei: '然更各以亲疏休旺定遇者之情性祸福',
  sourceAt: 'sanming_tonghui.txt@22171',
};

/** 按柱查询神祇定性 */
export function getShenTouLu(jiazi: string): ShenTouLu | null {
  return SHENTOU_LU.find((r) => r.jiazi === jiazi) ?? null;
}

/** 按神祇名反查 */
export function getShenTouLuByShen(shen: string): ShenTouLu | null {
  return SHENTOU_LU.find((r) => r.shen === shen) ?? null;
}
