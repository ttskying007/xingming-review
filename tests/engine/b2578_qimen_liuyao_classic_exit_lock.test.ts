/**
 * B2578 锁：奇门/六爻古籍链路特征与旺衰出口（差集扫描第 13 轮）
 *
 * 差集发现：
 * - QimenPanel：QimenClassicResult.features（extractQimenFeatures 盘面格局特征）零消费
 *   （evidences/netAdjustment 已有 ClassicEvidenceSection）。
 * - LiuyaoPanel：LiuyaoClassicResult.features 零消费；WangshuaiAnalysis.curve（六爻旺衰
 *   曲线 0-100）与 classicAdjustment（Phase C 黄金策/增删卜易证据链）零消费。
 * - TrigramInfo.element/nature/code、HexagramMeta.palace 族=枚举辅助字段（面板经卦名/宫位
 *   名称间接消费），语义不适用；WangshuaiAnalysis.yingqi/summary 已消费。
 *
 * 修复：奇门古籍依据块头 features chips；六爻 features chips + 旺衰曲线迷你柱 +
 * classicAdjustment ClassicEvidenceSection 复用。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2578 奇门/六爻出口锁', () => {
  it('奇门 features chips 出口', () => {
    const src = read('src/components/panels/QimenPanel.tsx');
    expect(src).toContain('B2578');
    expect(src).toContain('classicResult.features.map');
  });

  it('六爻 features chips + 旺衰曲线 + classicAdjustment 证据链出口', () => {
    const src = read('src/components/panels/LiuyaoPanel.tsx');
    expect(src).toContain('B2578');
    expect(src).toContain('classicResult.features.map');
    expect(src).toContain('analysis.curve.map');
    expect(src).toContain('analysis.classicAdjustment.evidences');
  });

  it('引擎字段存续不回退', () => {
    const q = read('src/engine/qimen/qimen_classic_link.ts');
    expect(q).toContain('features: string[]');
    const l = read('src/engine/liuyao/liuyao_wangshuai.ts');
    expect(l).toContain('curve: number[]');
    expect(l).toContain('classicAdjustment');
  });
});
