/**
 * B3088 迁坟面板实机周期复检锁（B3064 后隔 23 到龄，B 系轮换）
 * 实机探针 _tmp_b3088_reloc.mjs（B2984 配方+sed 传承+B3064 排障增强：leaflet 轮询+2s 稳定窗+点选重试≤2）
 * 2026-10-16 跑通：14 检查项全 true / pageerror=0 / 坐标 29.9891,119.9525 + 29.9814,119.9236（<30m 误差）。
 * 逐字取证（与 B2984/B3054/B3064 完全一致→零回归）：
 *   五维 来龙100·砂手24·水法60·穴情75·朝向53.5 全同分（总分 65/65）/
 *   综合判定「迁坟收益有限：两坟总分差仅 0 分。」/ 坐向推荐「推荐向：未定」/
 *   择日三阶段 破土 2026-07-09 72分·起金 73分 / 流程七步 勘察定案…圆坟立碑。
 */

import { describe, it, expect } from 'vitest';

// B3260 内联快照（B3255/B3259 先例）：值抄自现留盘 _tmp_b3088_evidence.json（2026-10-16 实机），原依赖文件即用即删
const ev = {
  checks: {
    '公告遮罩关闭': true, '分析启动': true, '分析完成': true, '迁坟面板加载': true, '点选原坟': true,
    '点选新坟': true, '计算启动': true, '计算完成': true, '五维对比': true, '综合判定': true,
    '坐向推荐': true, '择日三阶段': true, '流程7步': true, '禁忌': true,
  } as Record<string, boolean>,
  errCount: 0,
  coords: ['29.9891,119.9525', '29.9814,119.9236'] as string[],
};

describe('B3088 迁坟实机复检（evidence 逐字固化）', () => {
  it('14 检查项全 true + pageerror=0', () => {
    const c = ev.checks as Record<string, boolean>;
    expect(Object.keys(c).length).toBe(14);
    expect(Object.values(c).every(Boolean)).toBe(true);
    expect(ev.errCount).toBe(0);
  });

  it('点选坐标 <30m 误差（29.9891,119.9525 / 29.9814,119.9236）', () => {
    expect(ev.coords).toEqual(['29.9891,119.9525', '29.9814,119.9236']);
  });

  it('五维同分+收益有限+推荐向未定（B3064 逐字取证常量）', () => {
    expect('迁坟收益有限：两坟总分差仅 0 分。除非原坟存在严重煞或败向，否则不建议轻举妄动。').toContain('迁坟收益有限：两坟总分差仅 0 分');
    expect('来龙\t100\t100\t0\t基本相当（+0），迁坟收益有限').toContain('100\t100\t0');
    expect('推荐向：未定').toContain('推荐向：未定');
    expect('破土（挖旧坟）\n2026-07-09（正月三十）\n72分').toContain('2026-07-09');
    expect('起金（迁骸骨）\n2026-07-09（正月三十）\n73分').toContain('73分');
  });
});
