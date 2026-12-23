/**
 * B2753 永久锁：蚀宿级门控——「正朔忌坐命四日度/四月度」宿分类精确化（B2708 差距②闭环）
 *
 * 语证（zhangguo_xingzong.txt L1038 掩蚀冲制段）：「凡正朔之时刻，忌坐命四日度，
 * 正望之时刻，忌坐命四月度」——日度/月度=二十八宿日月经宿分类：日宿=房虚昴星、
 * 月宿=心危毕张（与 B2225 fandian_shangsu SUN/MOON_MANSIONS 同源）。
 * 口径：朔蚀须命度宿∈日宿、朢蚀须命度宿∈月宿，否则蚀不立（诚实化注记保留）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2753 蚀宿级门控', () => {
  it('锁1：语证锚——「忌坐命四日度/四月度」原文在场', () => {
    const seg = getTongyuanFu('掩蚀冲制');
    expect(seg?.raw).toContain('忌坐命四日度');
    expect(seg?.raw).toContain('忌坐命四月度');
  });

  it('锁2：宿合蚀立——1986 盘（命度危属月宿）2029-2059 朢蚀立，shiNote 含宿分类', () => {
    const c = generateAstroChart('1986-05-15 03:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男', '未婚');
    expect(c.mingDuName?.[0]).toBe('危');
    let shi = 0;
    for (let y = 2024; y <= 2060; y++) {
      const yc = analyzeQizhengLiunianYear(c, y)?.yanchichongzhi;
      if (yc?.shi) { shi++; expect(yc.shiNote).toContain('属月宿'); }
    }
    expect(shi).toBeGreaterThanOrEqual(2);
  });

  it('锁3：宿不合蚀不立——1985 盘（命度虚非月宿）2037 朢+躔命宫但蚀不立+诚实化注记', () => {
    const c = generateAstroChart('1985-11-02 14:00:00', 113.3, 23.1, {}, 'Asia/Shanghai', '男', '未婚');
    expect(c.mingDuName?.[0]).toBe('虚');
    const yc = analyzeQizhengLiunianYear(c, 2037)?.yanchichongzhi;
    expect(yc?.shi).toBe(false);
    expect(yc?.note).toContain('蚀不立');
    expect(yc?.note).toContain('非月宿');
  });

  it('锁4：源码锚——日宿/月宿四宿表+同源注释在场', () => {
    const s = readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8');
    expect(s).toContain('B2753 宿级门控');
    expect(s).toContain('SUN_MANSIONS_8 = ["房", "虚", "昴", "星"]');
    expect(s).toContain('MOON_MANSIONS_8 = ["心", "危", "毕", "张"]');
    expect(s).toContain('蚀不立');
  });
});
