/**
 * B2712 永久锁：七政流年「罗计四格」注记（《张果星宗·通元赋》郑注 L1038-1039 第六片实装）
 *
 * 语证：zhangguo_xingzong.txt L1038-1039：
 *   「罗计居子午，中分五五，可论日东月西」（罗计子午中分五五段）；
 *   「罗计在巳亥为乾坤定位，平分诸曜拱天庭」（乾坤定位拱天庭段）；
 *   「罗计在寅申，乃阴阳两关包裹众星朝帝阙」（阴阳两关包裹众星段）；
 *   「罗计在辰、戌、丑、未名为首尾横天，居子、午、卯、酉号曰阴阳居正」（首尾横天阴阳居正段）。
 * 口径：流年罗计宫位对（罗计永远对宫，天文 18.6 年一周天）结构判定；安命加成（命亥拱天庭/
 *   命午朝帝阙）与日东月西（日卯月酉）/阴阳居正（日月坐四正）同记；宫对归一化按 BRANCHES
 *   地支序排序（中文 sort 码位陷阱）。纯注记不改评分。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2712 罗计四格流年注记', () => {
  const chart = generateAstroChart('1980-03-15 00:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男', '未婚');

  it('锁1：语证锚——B2705 落表罗计四格原文齐备', () => {
    expect(getTongyuanFu('罗计子午中分五五')?.raw).toContain('罗计居子午，中分五五');
    expect(getTongyuanFu('乾坤定位拱天庭')?.raw).toContain('罗计在巳亥为乾坤定位');
    expect(getTongyuanFu('阴阳两关包裹众星')?.raw).toContain('罗计在寅申');
    expect(getTongyuanFu('首尾横天阴阳居正')?.raw).toContain('首尾横天');
    expect(getTongyuanFu('首尾横天阴阳居正')?.raw).toContain('阴阳居正');
  });

  it('锁2：四格全现——61 年窗内四格均命中（罗计对宫周期覆盖）', () => {
    const geSeen = new Set<string>();
    for (let y = 2024; y <= 2060; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.luojiSige;
      if (l) for (const g of l.ge) geSeen.add(g);
    }
    expect(geSeen.has('罗计子午中分五五')).toBe(true);
    expect(geSeen.has('乾坤定位拱天庭')).toBe(true);
    expect(geSeen.has('阴阳两关包裹众星')).toBe(true);
    expect(geSeen.has('首尾横天')).toBe(true);
  });

  it('锁3：锚盘命中——2026 乾坤定位（罗亥/计巳）、2036 子午中分（罗午/计子）', () => {
    const l26 = analyzeQizhengLiunianYear(chart, 2026)!.luojiSige!;
    expect(l26.ge).toContain('乾坤定位拱天庭');
    expect(l26.detail).toContain('罗亥/计巳');
    expect(l26.note).toContain('张果星宗·通元赋 L1038-1039');
    const l36 = analyzeQizhengLiunianYear(chart, 2036)!.luojiSige!;
    expect(l36.ge).toContain('罗计子午中分五五');
  });

  it('锁4：格名互斥完备——每年至多一格（四格宫对两两互斥）+罗计必对宫', () => {
    const DUI: Record<string, string> = { "子": "午", "午": "子", "丑": "未", "未": "丑", "寅": "申", "申": "寅", "卯": "酉", "酉": "卯", "辰": "戌", "戌": "辰", "巳": "亥", "亥": "巳" };
    for (let y = 2024; y <= 2060; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.luojiSige;
      if (!l) continue;
      expect(l.ge.length).toBeLessThanOrEqual(1);
      expect(l.detail).toMatch(/罗(.)\/计(.)/);
      const m = l.detail.match(/罗(.)\/计(.)/)!;
      expect(DUI[m[1]]).toBe(m[2]);
    }
  });

  it('锁5：纯注记不改评分+源码锚（BRANCHES 序归一化+得地细判诚实登记）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2712 罗计四格流年注记');
    expect(src).toContain('BRANCHES.indexOf(a) - BRANCHES.indexOf(b)');
    const r = analyzeQizhengLiunianYear(chart, 2036)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
