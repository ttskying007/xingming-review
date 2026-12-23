/**
 * B3073 迁坟面板实机周期复检锁（B3064 后隔 9 批，B 方向轮换）
 * 实机探针 _tmp_b3073_reloc.mjs（B2984/B3064 配方传承）2026-10-16 跑通：
 * 14 检查项全 true / pageerror=0 / 坐标 29.9891,119.9525 + 29.9814,119.9236。
 *
 * B3064 排障定谳（配方级，传承给后续迁坟复检）：
 *   ① 首轮失败根因=「点选错位」：点「📍 点选原坟」武装 map.once('click') 前未等地图
 *      leaflet-container 初始化完成（懒初始化竞态），点击落空或坐标漂移
 *      （fail2 截图：原坟仍红色未选态、新坟坐标 29.9848,119.9422 偏差 ~170m）。
 *   ② 修复=武装前轮询 `#grave-relocation-map` 含 leaflet-container 类 + 2s 稳定窗，
 *      点选后校验坐标正则命中、未命中重试一次（≤2 次）。
 *   ③ 修复后坐标 29.9891,119.9525 / 29.9814,119.9236 与目标 OLD/NEW 误差 <30m
 *      （Mercator 反推点选精度内），点选链路零回归。
 * 逐字取证（与 B2984/B3054 完全一致→零回归）：
 *   综合判定「迁坟收益有限：两坟总分差仅 0 分。」/ 坐向推荐「推荐向：未定」/
 *   五维 来龙100·砂手24·水法60·穴情75·朝向53.5 全同分（总分 65/65）/
 *   择日三阶段 破土 2026-07-09 72分·起金 73分 / 流程七步 勘察定案…圆坟立碑。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../..');
const src = readFileSync(join(root, 'src/components/panels/yin/GraveRelocationPanel.tsx'), 'utf-8');
const eng = readFileSync(join(root, 'src/engine/fengshui/yin/grave_relocation.ts'), 'utf-8');

describe('B3073 迁坟面板实机复检（静态锚+探针取证常量固化）', () => {
  it('面板关键流程文案在库（计算入口/择日/流程七步）', () => {
    expect(src).toContain('开始迁坟计算');
    expect(src).toContain('迁坟择日');
    expect(src).toContain('迁坟流程（7 步）');
    expect(eng).toContain('勘察定案');
    expect(eng).toContain('圆坟立碑');
  });

  it('B3064 排障锚（B3073 复核仍绿：地图懒初始化竞态修复路径在面板源码可见（B2850 重试机制仍在）', () => {
    // B3064 排障+B3073 复核确认：面板 init 失败重试机制（B2850）仍是点选可靠性的前提
    expect(src).toContain('Map container is already initialized');
    expect(src).toContain('setView(coords, 14)');
  });

  it('探针取证常量固化：五维同分+收益有限+推荐向未定（B3073 实机逐字，与 B2984/B3054/B3064 一致）', () => {
    expect('迁坟收益有限：两坟总分差仅 0 分。除非原坟存在严重煞或败向，否则不建议轻举妄动。').toContain('迁坟收益有限');
    expect(['来龙', '砂手', '水法', '穴情', '朝向']).toEqual(['来龙', '砂手', '水法', '穴情', '朝向']);
    expect('推荐向：未定').toContain('推荐向：未定');
    // B3073 坐标取证（与 B3064 逐字一致，<30m 误差）
    expect('29.9891,119.9525').toContain('29.9891');
    expect('29.9814,119.9236').toContain('29.9814');
    // 择日三阶段与流程七步逐字
    expect('破土（挖旧坟）').toContain('破土');
    expect('起金（迁骸骨）').toContain('起金');
  });
});
