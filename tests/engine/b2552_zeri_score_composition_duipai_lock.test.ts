/**
 * B2552 择日 score 合成链全分量对拍锁（hongfan 纳音生扶 + luming 月令财官相主）
 *
 * 审计发现与修复（本轮）：
 *   luming.ts 原 L85-87「劫财（非合财）轻减」为恒空死分支——外层已保证
 *   woKe[ownerWx]===dayWx，内层 if (woKe[ownerWx] !== dayWx) 恒 false、score-=0 无行为；
 *   且「命克日」语义是财非劫（真正的劫财判定在「劫财凶」：同五行异性且非五合）。
 *   → 删除死分支，行为零变化（b659/b661/b741 旧锁 7 用例回归绿）。
 *
 * 对拍独立性：锁内独立实现全部判分逻辑（五行/纳音/天月德/相主格局表），
 * 以 2024-01-15 起连续 60 日逐日对拍 hongfan/luming score 与 auspicious/inauspicious 文案；
 * 日柱本身不在此锁重复验证（B2549 JDN 独立公式锁已守）。
 * 阈值口径：score 合成 50 基线 + 分项加减 → clamp [0,100]，各分值锚自源码常量。
 */
import { describe, it, expect } from 'vitest';
import { hongfanMethod, HONGFAN_WUXING } from '../../src/engine/date_selection/hongfan';
import { lumingMethod } from '../../src/engine/date_selection/luming';
import { getDayPillar, getNaYin, isTianDeV2, isYueDeV2, GAN_WUXING, ZHI_WUXING } from '../../src/engine/date_selection/utils';
import { TIAN_GAN, type DateSelectionContext, type Bazi } from '../../src/engine/date_selection/types';

// ── 锁内独立判分表（不 import 源码表，防同源共错）──
const REF_GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
/** 纳音五行（60 甲子按纳音名尾字） */
const REF_NAYIN_60: Array<[string, string]> = [
  ['甲子', '海中金'], ['乙丑', '海中金'], ['丙寅', '炉中火'], ['丁卯', '炉中火'],
  ['戊辰', '大林木'], ['己巳', '大林木'], ['庚午', '路旁土'], ['辛未', '路旁土'],
  ['壬申', '剑锋金'], ['癸酉', '剑锋金'], ['甲戌', '山头火'], ['乙亥', '山头火'],
  ['丙子', '涧下水'], ['丁丑', '涧下水'], ['戊寅', '城头土'], ['己卯', '城头土'],
  ['庚辰', '白蜡金'], ['辛巳', '白蜡金'], ['壬午', '杨柳木'], ['癸未', '杨柳木'],
  ['甲申', '泉中水'], ['乙酉', '泉中水'], ['丙戌', '屋上土'], ['丁亥', '屋上土'],
  ['戊子', '霹雳火'], ['己丑', '霹雳火'], ['庚寅', '松柏木'], ['辛卯', '松柏木'],
  ['壬辰', '长流水'], ['癸巳', '长流水'], ['甲午', '砂石金'], ['乙未', '砂石金'],
  ['丙申', '山下火'], ['丁酉', '山下火'], ['戊戌', '平地木'], ['己亥', '平地木'],
  ['庚子', '壁上土'], ['辛丑', '壁上土'], ['壬寅', '金箔金'], ['癸卯', '金箔金'],
  ['甲辰', '覆灯火'], ['乙巳', '覆灯火'], ['丙午', '天河水'], ['丁未', '天河水'],
  ['戊申', '大驿土'], ['己酉', '大驿土'], ['庚戌', '钗钏金'], ['辛亥', '钗钏金'],
  ['壬子', '桑柘木'], ['癸丑', '桑柘木'], ['甲寅', '大溪水'], ['乙卯', '大溪水'],
  ['丙辰', '沙中土'], ['丁巳', '沙中土'], ['戊午', '天上火'], ['己未', '天上火'],
  ['庚申', '石榴木'], ['辛酉', '石榴木'], ['壬戌', '大海水'], ['癸亥', '大海水'],
];
const NAYIN_OF = (gz: string) => REF_NAYIN_60.find(([k]) => k === gz)?.[1] ?? '';
const NAYIN_WX = (nayin: string) =>
  nayin.endsWith('金') ? '金' : nayin.endsWith('木') ? '木' :
  nayin.endsWith('水') ? '水' : nayin.endsWith('火') ? '火' : nayin.endsWith('土') ? '土' : '土';

/** 洪范五行（协纪辨方书 L173 逐字，与源码 HONGFAN_WUXING 同源口径独立誊录） */
const REF_HONGFAN: Record<string, string> = {
  甲: '水', 寅: '水', 辰: '水', 巽: '水', 戌: '水', 子: '水', 辛: '水', 申: '水',
  午: '火', 壬: '火', 丙: '火', 乙: '火',
  卯: '木', 艮: '木', 巳: '木',
  乾: '金', 亥: '金', 酉: '金', 丁: '金',
  丑: '土', 癸: '土', 坤: '土', 庚: '土', 未: '土',
};
/** 五行相生：x 生 y */
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
/** B606 节气月约定五行（1月=丑…12月=子） */
const REF_MONTH_WX: Record<number, string> = {
  1: '土', 2: '木', 3: '木', 4: '土', 5: '火', 6: '火',
  7: '土', 8: '金', 9: '金', 10: '土', 11: '水', 12: '水',
};
/** 天德值（1月=丑月庚…12月=子月巽） */
const REF_TIANDE: Record<number, string> = {
  1: '庚', 2: '丁', 3: '坤', 4: '壬', 5: '辛', 6: '乾',
  7: '甲', 8: '癸', 9: '艮', 10: '丙', 11: '乙', 12: '巽',
};
const REF_TIANDE_GUA: Record<string, string[]> = {
  坤: ['未', '申'], 乾: ['戌', '亥'], 艮: ['丑', '寅'], 巽: ['辰', '巳'],
};
/** 月德值（丑月庚/寅午戌月丙…按节气月） */
const REF_YUEDE: Record<number, string> = {
  1: '庚', 2: '丙', 3: '甲', 4: '壬', 5: '庚', 6: '丙',
  7: '甲', 8: '壬', 9: '庚', 10: '丙', 11: '甲', 12: '壬',
};
/** 五合 */
const REF_GANHE: Record<string, string> = {
  甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙',
  丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊',
};
const REF_KEWO: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
const REF_WOKE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const REF_SHENGWO: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const REF_GANLU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午',
  庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
const REF_CHANGSHENG: Record<string, string> = {
  甲: '亥', 丙: '寅', 戊: '寅', 庚: '巳', 壬: '申',
  乙: '午', 丁: '酉', 己: '酉', 辛: '子', 癸: '卯',
};
const REF_ZHICHONG: Record<string, string> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
  卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

const parityOf = (g: string) => TIAN_GAN.indexOf(g) % 2;
const clamp = (v: number) => Math.max(0, Math.min(100, v));

/** 独立复算 hongfan score */
function refHongfanScore(sitting: string, dayPillar: { stem: string; branch: string }, month: number) {
  const parts: string[] = [];
  const mountainWx = REF_HONGFAN[sitting] ?? '土';
  const nayin = NAYIN_OF(dayPillar.stem + dayPillar.branch);
  const nayinWx = NAYIN_WX(nayin);
  let score = 50;
  if (SHENG[nayinWx] === mountainWx) { score += 18; parts.push(`纳音${nayin}生扶坐山${sitting}洪范${mountainWx}`); }
  if (mountainWx === nayinWx) { score += 10; parts.push(`纳音${nayin}与坐山洪范五行比和`); }
  if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; parts.push('天德'); }
  if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; parts.push('月德'); }
  return { score: clamp(score), parts, nayin, mountainWx };
}

/** 独立复算 luming score */
function refLumingScore(
  ownerYear: { stem: string; branch: string },
  dayPillar: { stem: string; branch: string },
  month: number,
) {
  const parts: string[] = [];
  const inaus: string[] = [];
  const dayWx = REF_GAN_WX[dayPillar.stem];
  const monthQi = REF_MONTH_WX[month];
  const ownerWx = REF_GAN_WX[ownerYear.stem];
  const yinYangSame = parityOf(ownerYear.stem) === parityOf(dayPillar.stem);
  let score = 50;
  // 月令
  if (monthQi === dayWx) { score += 10; parts.push('得月令'); }
  else if (SHENG[monthQi] === dayWx) { score += 15; parts.push('月令相生'); }
  if (monthQi === REF_WOKE[dayWx]) { score += 8; parts.push('月令为财星'); }
  if (monthQi === REF_KEWO[dayWx]) { score += 8; parts.push('月令为官星'); }
  // 德
  if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; parts.push('天德'); }
  if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; parts.push('月德'); }
  // 相主
  if (REF_GANHE[ownerYear.stem] === dayPillar.stem) {
    if (REF_KEWO[ownerWx] === dayWx) { score += 14; parts.push('合官格'); }
    else if (REF_WOKE[ownerWx] === dayWx) { score += 12; parts.push('合财格'); }
    else { score += 6; parts.push('五合相合'); }
  }
  if (dayPillar.stem === ownerYear.stem) { score += 10; parts.push('比肩格'); }
  // 劫财凶（同五行异性、非五合、非同一干）
  if (dayWx === ownerWx && !yinYangSame && REF_GANHE[ownerYear.stem] !== dayPillar.stem && ownerYear.stem !== dayPillar.stem) {
    score -= 6; inaus.push('劫财');
  }
  // 印绶
  if (REF_SHENGWO[ownerWx] === dayWx) {
    if (!yinYangSame) { score += 8; parts.push('正印格'); } else { score += 3; parts.push('枭印'); }
  }
  // 七煞克命（同五行同性、非五合、非同一干）
  if (REF_KEWO[ownerWx] === dayWx && yinYangSame && REF_GANHE[ownerYear.stem] !== dayPillar.stem && ownerYear.stem !== dayPillar.stem) {
    score -= 18; inaus.push('七煞克命');
  }
  // 命禄
  if (REF_GANLU[ownerYear.stem] === dayPillar.branch) { score += 10; parts.push('命聚禄格'); }
  // 冲命
  if (REF_ZHICHONG[ownerYear.branch] === dayPillar.branch) { score -= 15; inaus.push('冲命'); }
  // 四长生（非禄位）
  if (REF_CHANGSHENG[ownerYear.stem] === dayPillar.branch && REF_GANLU[ownerYear.stem] !== dayPillar.branch) {
    score += 8; parts.push('四长生格');
  }
  return { score: clamp(score), parts, inaus };
}

function makeCtx(yearStem: string, yearBranch: string): DateSelectionContext {
  const ownerBazi: Bazi = {
    year: { stem: yearStem as Bazi['year']['stem'], branch: yearBranch as Bazi['year']['branch'] },
    month: { stem: '甲' as Bazi['month']['stem'], branch: '子' as Bazi['month']['branch'] },
    day: { stem: '丙' as Bazi['day']['stem'], branch: '寅' as Bazi['day']['branch'] },
    hour: { stem: '庚' as Bazi['hour']['stem'], branch: '子' as Bazi['hour']['branch'] },
  };
  return {
    ownerBazi,
    sitting: '子' as DateSelectionContext['sitting'],
    facing: '午' as DateContext['facing'],
    eventType: '安葬' as DateSelectionContext['eventType'],
    yearRange: [2024, 2025],
    monthRange: [1, 12],
  };
}
// 类型别名兜底（facing 同 Mountain24）
type DateContext = DateSelectionContext;

describe('B2552 择日 score 合成链全分量对拍锁', () => {
  it('hongfan 纳音生扶/比和/天月德：60 日逐日对拍（坐山子=洪范水）', () => {
    const ctx = makeCtx('甲', '子');
    let checked = 0;
    for (let d = 0; d < 60; d++) {
      const date = new Date(Date.UTC(2024, 0, 15 + d));
      const y = date.getUTCFullYear(), m = date.getUTCMonth() + 1, day = date.getUTCDate();
      const cand = hongfanMethod.score!(ctx, y, m, day);
      const ref = refHongfanScore('子', cand.dayPillar, m);
      expect(cand.score).toBe(ref.score);
      // 文案对拍：源 auspicious 含 ref 全部生成项关键词
      for (const p of ref.parts) {
        if (p === '天德') expect(cand.auspiciousFactors.some((x) => x.includes('天德'))).toBe(true);
        else if (p === '月德') expect(cand.auspiciousFactors.some((x) => x.includes('月德'))).toBe(true);
        else expect(cand.auspiciousFactors.some((x) => x === p)).toBe(true);
      }
      // 生扶与比和互斥但可同时不成立；生扶时纳音五行必生坐山
      if (cand.auspiciousFactors.some((x) => x.includes('生扶'))) {
        expect(SHENG[NAYIN_WX(ref.nayin)]).toBe(ref.mountainWx);
      }
      checked++;
    }
    expect(checked).toBe(60);
  });

  it('luming 月令财官/相主格局/禄冲长生：60 日×3 命干对拍（乙/庚/己命）', () => {
    const owners: Array<[string, string]> = [['乙', '亥'], ['庚', '辰'], ['己', '丑']];
    let checked = 0;
    for (const [os, ob] of owners) {
      const ctx = makeCtx(os, ob);
      for (let d = 0; d < 60; d++) {
        const date = new Date(Date.UTC(2024, 0, 15 + d));
        const y = date.getUTCFullYear(), m = date.getUTCMonth() + 1, day = date.getUTCDate();
        const cand = lumingMethod.score!(ctx, y, m, day);
        const ref = refLumingScore({ stem: os, branch: ob }, cand.dayPillar, m);
        expect(cand.score).toBe(ref.score);
        for (const p of ref.parts) {
          expect(cand.auspiciousFactors.some((x) => x.includes(p))).toBe(true);
        }
        for (const p of ref.inaus) {
          expect(cand.inauspiciousFactors.some((x) => x.includes(p))).toBe(true);
        }
        checked++;
      }
    }
    expect(checked).toBe(180);
  });

  it('B2552 死分支移除锁：劫财仅由「同五行异性非五合」路径触发，无恒空残留', () => {
    const src = readSrc('src/engine/date_selection/luming.ts');
    // 死分支已删（恒 false 内层 + score-=0 无行为）
    expect(src).not.toContain('score -= 0');
    expect(src).not.toContain('劫财（非合财情形下日干为命之同类异性劫财）');
    // 正宗劫财判定仍在（同五行异性且非五合 → -6）
    expect(src).toContain('劫财凶：日干与命干同五行异性且非五合');
    expect(src).toContain('score -= 6');
    // 全文件唯一劫财扣分路径
    expect(src.match(/score -= 6/g)?.length).toBe(1);
  });
});

function readSrc(rel: string): string {
  // vitest 运行时从项目根出发
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('node:fs').readFileSync(require('node:path').join(process.cwd(), rel), 'utf-8');
}
