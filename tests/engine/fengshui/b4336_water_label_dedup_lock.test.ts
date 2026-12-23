/**
 * B4336 —— **来去水标签从"每条水系一个"改成"近场 + 按走向去重 + 限条数"**
 *
 * 用户反馈：「寻龙视图中显示了太多的来去水标识，混乱」。
 * 实测（3D 自证）：`water_bearing_label` **82 个** —— 因为 B4320 把水系取数半径跟到寻龙范围后，
 * 水系从 19 条涨到 81 条，而标签是"每有一条水系就生成一个"（此前长期是 20 个）。
 *
 * 判据（本批）：
 *  ① 只标近场（`wf.distance ≤ WATER_LABEL_MAX_M`，默认 3000m）；
 *  ② 同「来水/去水 + 走向」只留最近的一条（`waterLabelSeen`）；
 *  ③ 每个 flowType 最多 `WATER_LABEL_PER_TYPE`（默认 6）条；
 *  ④ 计数器**必须在循环外**（首版插在循环内 ⇒ 每条重置 ⇒ 限流永远不生效）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B4336 来去水标签限流', () => {
  it('① 三个判据都在（近场 / 去重 / 每类限流）', () => {
    expect(SRC).toContain('WATER_LABEL_MAX_M ?? 3000');
    expect(SRC).toContain('WATER_LABEL_PER_TYPE ?? 6');
    expect(SRC).toContain('const labelKey = `${wf.flowType || \'水道\'}|${bearingLabel || \'\'}`;');
    expect(SRC).toContain('!waterLabelSeen.has(labelKey)');
    expect(SRC).toContain('perTypeCount < waterLabelPerType');
  });

  it('② 反证：计数器必须在循环外（首版插在循环内 ⇒ 限流不生效）', () => {
    const loopIdx = SRC.indexOf('for (const wf of waterFeatures) {');
    const declIdx = SRC.indexOf('const waterLabelCounts = { in: 0, out: 0 };');
    expect(loopIdx).toBeGreaterThan(0);
    expect(declIdx).toBeGreaterThan(0);
    expect(declIdx).toBeLessThan(loopIdx);            // 声明在循环之前
    // 循环体内不许再有同名声明
    const loopBody = SRC.slice(loopIdx, loopIdx + 20000);
    expect(loopBody.split('const waterLabelCounts').length - 1).toBe(0);
  });

  it('③ 标签生成条件用的是 shouldLabel（不是无条件）', () => {
    expect(SRC).toContain('if (shouldLabel && bearingLabel) {');
    expect(SRC).not.toMatch(/const bearingLabel = polylineBearingLabel[\s\S]{0,80}if \(bearingLabel\) \{/);
  });
});

describe('B4336b 自证计数', () => {
  it('④ 引擎把标签数写进 layerCounters（探针可直接读，不靠 Top5 猜）', () => {
    const SRC2 = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(SRC2).toContain('this.layerCounters.waterBearingLabels');
    expect(SRC2).toContain('...this.layerCounters,');
  });

  it('⑤ 阈值默认值必须"近场 + 少量"（3000m / 每类 6）', () => {
    expect(SRC).toContain('WATER_LABEL_MAX_M ?? 3000');
    expect(SRC).toContain('WATER_LABEL_PER_TYPE ?? 6');
  });
});
