/**
 * B2752 永久锁：蚀中救应实装（B2708 差距①闭环）
 *
 * 语证（zhangguo_xingzong.txt L1038 掩蚀冲制段）：「若日月前后三日度内，引从夹辅，
 * 及三方对宫有吉星扶助者，反主富贵，不可概以蚀论为不祥也。」
 * 口径：蚀成立（朔太阳躔命宫/朢太阴躔命宫，宫级近似）时查蚀宫三方对宫（本宫+三合+对冲）
 * 恩/用/体吉星扶助——有则蚀注追加反主富贵救应句。宫级近似（原文三日度内引从夹辅为
 * 度级几何，登记差异）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2752 蚀中救应', () => {
  it('锁1：语证锚——救应原文在场（B2705 落表段）', () => {
    const seg = getTongyuanFu('掩蚀冲制');
    expect(seg?.raw).toContain('引从夹辅');
    expect(seg?.raw).toContain('三方对宫有吉星扶助者');
    expect(seg?.raw).toContain('反主富贵');
    expect(seg?.raw).toContain('不可概以蚀论为不祥');
  });

  it('锁2：锚盘蚀+救应命中——1986-05-15 北京盘（命度危=月宿）2029-2059 朢蚀立+吉星救应反主富贵（B2753 宿级门控后新锚）', () => {
    const c = generateAstroChart('1986-05-15 03:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男', '未婚');
    expect(c.mingDuName?.[0]).toBe('危'); // 月宿四宿之一
    let shi = 0, rescue = 0;
    for (let y = 2024; y <= 2060; y++) {
      const yc = analyzeQizhengLiunianYear(c, y)?.yanchichongzhi;
      if (!yc?.shi) continue;
      shi++;
      expect(yc.shiNote).toContain('属月宿'); // B2753 宿级门控文本
      if (yc.shiNote.includes('反主富贵') && yc.shiNote.includes('救应注')) {
        rescue++;
        expect(yc.shiNote).toContain('吉星扶助');
      }
    }
    expect(shi).toBeGreaterThanOrEqual(2);
    expect(rescue).toBeGreaterThanOrEqual(2);
  });

  it('锁3：源码锚——救应块在场且语料句齐备', () => {
    const s = readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8');
    expect(s).toContain('B2752 蚀中救应');
    expect(s).toContain('反主富贵，不可概以蚀论为不祥（救应注）');
    expect(s).toContain('rescueZones');
  });
});
