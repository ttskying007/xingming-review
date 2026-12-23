/**
 * B2779 永久锁：七政流年通元赋注记链 UI 直注第二梯队补挂（⑥数据完整性·前端显示遗漏补齐）
 *
 * 背景：B2751 已补挂第一梯队 8 字段，但 B2715 文武两班君臣庆会/B2716 守一空一/
 * B2718 四余变格/B2721-2726（天地清宁/群北/八卦/贵福无伤/三元斗柄/甲吉宫凶/
 * 十恶记凶/杀会凶）/B2727 天狗华盖八形/B2728 杀重四角/B2729 妇人纲领/
 * B2730 天元总束/B2778 四耗侵凌——引擎 analyzeQizhengLiunianYear 产出
 * （return 透出）而 QizhengLiunianPanel 流年详情零渲染出口。
 * 修复：siyuanLiunian 直注块后补挂 16 个条件直注块（selected.xxx.note）；
 * sihaoQinling 按八座空陷分级配色（rose 加重/amber），tianyuanZongshu 恒注
 * 灰斜体（总束语义）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2779 七政流年注记链 UI 第二梯队补挂', () => {
  const s = readFileSync('src/components/visualizations/QizhengLiunianPanel.tsx', 'utf-8');

  it('锁1：16 注记直注块齐备（B2715-B2730 系 + B2778）', () => {
    const fields = [
      'wenwuJunchen', 'shouyiJusan', 'siyuBianGe', 'tiandiQingning',
      'qunbeiZhongnan', 'baguaGe', 'guiFuWuShang', 'sanyuanDouBing',
      'jiaJiGongXiong', 'shiEJiXiong', 'shaHuiXiong', 'tiangouHuagai',
      'shaZhongSijiao', 'fuRenGangLing', 'sihaoQinling', 'tianyuanZongshu',
    ];
    for (const f of fields) {
      expect(s, `field=${f}`).toContain(`selected.${f} &&`);
      expect(s, `field=${f}.note`).toContain(`selected.${f}.note`);
    }
  });

  it('锁2：补挂位置锚——紧随第一梯队 siyuanLiunian 直注块（同一详情容器）', () => {
    const syIdx = s.indexOf('selected.siyuanLiunian.note');
    const wwIdx = s.indexOf('selected.wenwuJunchen.note');
    expect(syIdx).toBeGreaterThan(0);
    expect(wwIdx).toBeGreaterThan(syIdx);
    expect(wwIdx - syIdx).toBeLessThan(600); // 中隔 B2779 注释块
  });

  it('锁3：sihaoQinling 八座空陷分级配色 + tianyuanZongshu 总束恒注样式', () => {
    expect(s).toContain('selected.sihaoQinling.ge.includes("八座空陷")');
    expect(s).toContain('text-slate-400 italic">{selected.tianyuanZongshu.note}');
  });

  it('锁4b：B2780 火罗计孛守四强直注块（三级配色：独立至贵/混处交战/守四强）', () => {
    expect(s).toContain('selected.huoLuoJiBeiSiQiang &&');
    expect(s).toContain('selected.huoLuoJiBeiSiQiang.note');
    expect(s).toContain('ge.includes("独立至贵")');
  });

  it('锁4：注释锚——B2779 补挂说明在场（前端同步性登记）', () => {
    expect(s).toContain('B2779：通元赋流年注记链直注第二梯队补挂');
    expect(s).toContain('前端零渲染出口');
  });
});
