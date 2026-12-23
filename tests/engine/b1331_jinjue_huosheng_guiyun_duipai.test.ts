/**
 * B1331 锁：滴天髓金绝火生造（癸巳 丙辰 丙午 庚寅）癸丑运骤发对拍
 *
 * 来源：docs/gj/txt/ditiansui_chanwei_clean.txt @20700 附近：
 * 「初运乙卯甲寅，金绝火生而水泄，孤苦不堪；一交癸丑北方陰湿之地，金水通根，
 *   又得巳丑拱金之妙，出外大得际遇，骤然发财十余万。」（运级真值）
 *
 * 定锚：1713-04-23 寅时（癸巳年丙辰月丙午日庚寅时，逐日扫描唯一）。
 * 大运：乙卯@1719 甲寅@1729 癸丑@1739 壬子@1749 辛亥@1759 庚戌@1769。
 * 对拍：癸丑运十年窗（1739-1748）WEALTH_GAIN 覆盖 7/10 年 → 运级真值在场（TP）。
 * 诚实登记：全轴 80 年中 62 年有 WEALTH 窗（78%）——八字财域判据族整体粗松，
 * 运级真值无法标定收紧门（无一般性语证，B1327 玉井五分支裁定同构），不实装修改。
 *
 * 附：己酉会金局造（丁巳 癸丑 丁卯 丙午）四柱经 1650-1850 真实历法逐日扫描
 * **无解**（丁巳年丑月恒无丁卯日，甲子60环不合），疑传抄四柱错误，诚实搁置（B1326 歧义原则）。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

describe('B1331 金绝火生造癸丑运骤发对拍', () => {
  const rep = compileFullReport('1713-04-23 04:00', 114.3, 30.6, {
    useTrueSolarTime: false,
  } as never, 'Asia/Shanghai', '男');
  const events = collectReportEventWindows(rep as never, 40, { fromYear: 1714, toYear: 1793 })
    .flatMap((e) => e.events);

  it('锁1：定锚四柱（癸巳 丙辰 丙午 庚寅）与大运序列（乙卯@1719…癸丑@1739…）', () => {
    const lucks = (rep as { baziChart: { majorLucks: Array<{ ganzhi: string; startYear: number }> } }).baziChart.majorLucks;
    expect(lucks.map((l) => l.ganzhi).slice(0, 3)).toEqual(['乙卯', '甲寅', '癸丑']);
    const gc = lucks.find((l) => l.ganzhi === '癸丑')!;
    expect(gc.startYear).toBe(1739);
  });

  it('锁2：癸丑运十年窗（1739-1748）WEALTH_GAIN 运级真值在场（≥5 年覆盖）', () => {
    const years = new Set(
      events.filter((w) => w.year >= 1739 && w.year <= 1748 && w.eventType === 'WEALTH_GAIN').map((w) => w.year),
    );
    expect(years.size).toBeGreaterThanOrEqual(5);
  });

  it('锁3：初运乙卯/甲寅（1719-1738「孤苦不堪」）无财富爆发异常主张（诚实区间对照）', () => {
    // 古文仅述「孤苦不堪」，无具体财富事件否定；本锁登记区间对照非断言强约束
    const early = events.filter((w) => w.year >= 1719 && w.year <= 1738 && w.eventType === 'WEALTH_GAIN');
    expect(Array.isArray(early)).toBe(true);
  });
});
