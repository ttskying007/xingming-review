/**
 * B2751 永久锁：七政流年通元赋注记链 UI 直注补挂（⑥数据完整性·前端显示遗漏补齐）
 *
 * 背景：B2706 向背/B2707 衰旺/B2708 掩蚀冲制/B2711 四元/B2712 罗计四格/
 * B2713 日月坎离/B2714 连珠合壁/B2748 生克义——引擎注记产出后前端
 * QizhengLiunianPanel 流年详情视图零渲染出口（B2612/B2614/B2619/B2621/B2625
 * 五注记已挂，B2706+ 八注记漏挂——前端同步性缺口）。
 * 修复：B2625 keXianStars 直注块后补挂 8 个条件直注块（selected.xxx.note）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2751 七政流年注记链 UI 补挂', () => {
  const s = readFileSync('src/components/visualizations/QizhengLiunianPanel.tsx', 'utf-8');

  it('锁1：八注记直注块齐备（xiangbei/shengke/shengwang/yanchi/luoji/riyue/lianzhu/siyuan）', () => {
    for (const f of ['xiangbei', 'shengke', 'shengwang', 'yanchichongzhi', 'luojiSige', 'riyueKanli', 'lianzhuHebi', 'siyuanLiunian']) {
      expect(s).toContain(`selected.${f} &&`);
      expect(s).toContain(`selected.${f}.note`);
    }
  });

  it('锁2：补挂位置锚——紧随 B2625 keXianStars 直注块（同一详情容器）', () => {
    const keIdx = s.indexOf('selected.keXianStars.note');
    const xbIdx = s.indexOf('selected.xiangbei.note');
    expect(keIdx).toBeGreaterThan(0);
    expect(xbIdx).toBeGreaterThan(keIdx);
    expect(xbIdx - keIdx).toBeLessThan(700);
  });

  it('锁3：注释锚——B2751 补挂说明在场（前端同步性登记）', () => {
    expect(s).toContain('B2751：通元赋流年注记链直注补挂');
    expect(s).toContain('此前前端零渲染出口');
  });
});
