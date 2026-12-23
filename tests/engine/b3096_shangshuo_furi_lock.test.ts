/**
 * B3096 择日域对拍锁：上朔+复日实装（zr_xj_016/zr_xj_018/zr_xj_024《协纪辨方书》）
 *
 * 语证（docs/gj/txt/xieji_bianfang.txt）：
 * · 上朔：堪舆经曰「上朔日忌宴会嫁娶远行上官」；历例曰「阳年以年干加寅顺数至亥，阴年以年干
 *   加丑顺数至巳」；日神按年取干支表（甲年癸亥/乙年己巳/…/癸年丁巳）→ 简式=阳年(干+9)亥、
 *   阴年(干+4)巳，与表逐字互验一致。
 * · 复日：天宝历曰「复日者为魁罡所系之辰也其日忌为凶事利为吉事」；历例逐月干表（正七月甲庚、
 *   二八月乙辛…）=曹震圭「本建之辰与所遇之干同」同构；协纪按「存其名不害于义」→ 不扣分纯特征。
 *
 * 实装：zhengwuxing.isShangShuo（−6 分 inauspicious「上朔日」）/ isFuRi（零扣分「复日」+注记）
 * → FATAL_STARS 补上朔/复日 → zr_xj_016/zr_xj_018/zr_xj_024 触达。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { isShangShuo, isFuRi, zhengwuxingMethod } from '../../src/engine/date_selection/zhengwuxing';
import { extractZeriFeatures, evaluateZeriClassics } from '../../src/engine/date_selection/zeri_classic_link';
import type { DateSelectionContext } from '../../src/engine/date_selection/types';

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHIS = '子丑寅卯辰巳午未申酉戌亥';
function dp(y: number, m: number, d: number) {
  // 与 utils.getDayPillar 同源（getGanzhiDayIndex JDN 基准）
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { getGanzhiDayIndex } = require('../../src/engine/bazi/ganzhi') as typeof import('../../src/engine/bazi/ganzhi');
  const seq = getGanzhiDayIndex(y, m, d, 12);
  return { stem: GANS[seq % 10], branch: ZHIS[seq % 12] };
}

describe('B3096 上朔+复日实装', () => {
  it('isShangShuo 阳年癸亥/阴年己巳正判（2024 甲辰→癸亥；2025 乙巳→己巳）', () => {
    expect(isShangShuo(2024, { stem: '癸', branch: '亥' })).toBe(true);
    expect(isShangShuo(2025, { stem: '己', branch: '巳' })).toBe(true);
    // 反例：癸亥非甲年上朔、己巳非乙年上朔、干支错配
    expect(isShangShuo(2025, { stem: '癸', branch: '亥' })).toBe(false);
    expect(isShangShuo(2024, { stem: '己', branch: '巳' })).toBe(false);
    expect(isShangShuo(2024, { stem: '癸', branch: '巳' })).toBe(false);
    // 日神表逐字：庚年己亥（2030 庚戌阳年）、辛年乙巳（2021 辛丑阴年）
    expect(isShangShuo(2030, { stem: '己', branch: '亥' })).toBe(true);
    expect(isShangShuo(2021, { stem: '乙', branch: '巳' })).toBe(true);
  });

  it('isFuRi 历例逐月干表（建寅甲日/建子癸日/建丑己日=复；建寅乙日=非）', () => {
    expect(isFuRi('甲', '寅')).toBe(true);
    expect(isFuRi('癸', '子')).toBe(true);
    expect(isFuRi('己', '丑')).toBe(true);
    expect(isFuRi('庚', '申')).toBe(true);
    expect(isFuRi('乙', '寅')).toBe(false); // 二月乙/八月辛各对本月，建寅乙日非复
    expect(isFuRi('甲', '卯')).toBe(false);
  });

  it('正五行全链：2024-06-28 甲辰年癸亥日=上朔日 −6 分入 inauspicious；2026-02-09 建寅甲寅日=复日零扣分+注记', () => {
    const ctx = {
      ownerBazi: {
        year: { stem: '甲', branch: '辰' }, month: { stem: '庚', branch: '午' },
        day: { stem: '癸', branch: '亥' }, hour: { stem: '壬', branch: '子' },
      },
      sitting: '子' as const, facing: '午' as const, eventType: '安葬' as const,
      yearRange: [2024, 2024] as [number, number], monthRange: [1, 12] as [number, number],
    } as unknown as DateSelectionContext;
    const cand = zhengwuxingMethod.score(ctx, 2024, 6, 28);
    expect(cand.inauspiciousFactors).toContain('上朔日');
    // 复日：2026-02-09 甲寅日建寅
    const ctx2 = { ...ctx, yearRange: [2026, 2026] as [number, number] } as unknown as DateSelectionContext;
    const cand2 = zhengwuxingMethod.score(ctx2, 2026, 2, 9);
    expect(cand2.inauspiciousFactors).toContain('复日');
    expect(cand2.overallAnalysis).toContain('存名不害于义');
  });

  it('语料语证：zr_xj_016/zr_xj_018/zr_xj_024 条文在桶', () => {
    const t = readFileSync('src/engine/classics/zeri_passages.ts', 'utf-8');
    expect(t).toContain('上朔日者，阴阳俱尽之日');
    expect(t).toContain('斩草破土须避重丧、复日');
    expect(t).toContain('重丧、复日忌破土安葬');
  });

  it('特征面→引文链：上朔日触发 zr_xj_016；复日触发 zr_xj_018/zr_xj_024（纯引文零分）', () => {
    const mk = (inausp: string[]) => ({
      date: '2024-06-28', score: 50, auspiciousFactors: [],
      inauspiciousFactors: inausp, overallAnalysis: '',
    });
    const f1 = evaluateZeriClassics(mk(['上朔日']) as never);
    expect(f1.evidences.some((e) => e.passageId === 'zr_xj_016')).toBe(true);
    const f2 = evaluateZeriClassics(mk(['复日']) as never);
    expect(f2.evidences.some((e) => e.passageId === 'zr_xj_018')).toBe(true);
    expect(f2.evidences.some((e) => e.passageId === 'zr_xj_024')).toBe(true);
    // 复日纯引文零分调整（协纪按存名不忌）
    const fuEvs = f2.evidences.filter((e) => e.passageId === 'zr_xj_018' || e.passageId === 'zr_xj_024');
    for (const e of fuEvs) expect(e.scoreDelta).toBe(0);
    // 上朔−6 分走规则（若 zr_xj_016 带 rule）；不带则纯引文——只断言触达
    expect(extractZeriFeatures(mk(['上朔日']) as never)).toContain('上朔');
  });
});
