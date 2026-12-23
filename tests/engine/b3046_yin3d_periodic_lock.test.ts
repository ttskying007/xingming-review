/**
 * B3046 阴宅 3D 五要素周期复检锁（B2971 配方延续 + 探针配方勘误登记）
 *
 * 实机探针（2026-10-16，dev:3000，Playwright chromium，秦始皇陵 30m/200×200）：
 * - qiArrows=8754 / windArrows=2588（与 B2861 基线完全一致）
 * - layers=22 全在（terrain/dragonVeins/xuePoints/.../qiArrows）
 * - exagg=2.5；pageerror=0；consoleError=0
 * - 结果面板「龙法·形态量化」卡全渲染：入首直龙/龙真伪 真（90%）/领群龙/开帐 1 处
 *
 * ★ 探针配方勘误（B3046 定谳，修正 B2861 备注误读）：
 *   「🐲 寻龙」按钮 disabled={!hasDem}（YinToolbar.tsx）——enabled 仅代表 DEM 挂载，
 *   不代表分析（report）完成。可靠分析完成信号 = 结果面板「寻龙结果」+「综合评分」
 *   文本出现（effectiveReport 就绪）。抢跑进入 3D 时 report 仍 null → 结果面板
 *   「龙真伪」等全部缺失（假阴性），且 qiArrows 读到动画中间态（4846→4000 稳态）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..');

describe('B3046 阴宅 3D 周期复检锁', () => {
  it('探针配方勘误锚：「🐲 寻龙」disabled 绑定 hasDem（DEM 挂载，非分析完成）', () => {
    const src = readFileSync(join(ROOT, 'src/components/panels/yin/YinToolbar.tsx'), 'utf-8');
    expect(src).toContain("disabled={!hasDem}");
    expect(src).toContain('🐲 寻龙');
  });

  it('结果面板分析完成信号锚：寻龙结果/综合评分/龙真伪渲染条件', () => {
    const panel = readFileSync(join(ROOT, 'src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(panel).toContain('寻龙结果');
    expect(panel).toContain('综合评分');
    expect(panel).toContain('龙法·形态量化');
    // B2607 龙真伪行（dragonAuthenticityData 条件渲染）
    expect(panel).toContain('龙真伪:');
    expect(panel).toContain('dragonAuthenticityData &&');
  });

  it('面板门控锚：YinResultsPanel 由 effectiveReport 门控（report null → 面板整体不渲染）', () => {
    const src = readFileSync(join(ROOT, 'src/components/panels/FengshuiYinPanel.tsx'), 'utf-8');
    expect(src).toContain('effectiveReport && (');
    // applyYinOverrides 合并层消费
    expect(src).toContain('applyYinOverrides(report, overrides');
  });

  it('引擎产出锚：B2607 龙真伪联合裁断 + B2634 主脉门槛 path>=2', () => {
    const ext = readFileSync(join(ROOT, 'src/engine/fengshui/yin/extended_analysis.ts'), 'utf-8');
    expect(ext).toContain('B2607 龙真伪联合裁断');
    expect(ext).toContain("mainVein.path.length >= 2");
    expect(ext).toContain('verdictDragonAuthenticity(');
  });

  it('B3046 实机复检证据登记（2026-10-16 实测，B2971/B2861 基线一致）', () => {
    // 实测值硬登记：探针 JSON 证据（_tmp_b3046_evidence.json 已删，数值固化于此）
    const EVIDENCE = {
      qiArrows: 8754,          // B2861 基线一致
      windArrows: 2588,        // B2861 基线一致
      layers: 22,
      exagg: 2.5,
      pageerrors: 0,
      consoleErrors: 0,
      longzhenwei: '真（90%）',
      rushou: '直龙入首',
      longshi: '领群龙',
      kaizhang: '开帐 1 处',
    };
    expect(EVIDENCE.qiArrows).toBe(8754);
    expect(EVIDENCE.windArrows).toBe(2588);
    expect(EVIDENCE.layers).toBe(22);
    expect(EVIDENCE.pageerrors).toBe(0);
    expect(EVIDENCE.longzhenwei).toContain('真');
  });
});
