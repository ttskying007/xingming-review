/**
 * B1383 命宅配合 token 接通锁（含生成数据矩阵修正）
 * - genMingZhai ming_{命卦}_{宅卦}（GEN_MINGZHAI_001-064 64 条八宅明镜命宅配合）此前幽灵死规则零产出
 * - 数据修正：原矩阵 32 条吉凶块错误——house 序 [坎坤震巽乾兑艮离] 中坤(1)被误判东四半区：
 *   坎命(东四)配坤宅(西四)文本却写「相配吉」+6，违反八宅东西四原理；本轮按文本卦名修正
 *   scoreDelta/文本吉凶句/keywords/recommendation 四处对齐（32 吉/32 凶）
 * - 接通：宅主命卦 × sitting 首字宅卦 → ming_{m}_{h}
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genMingZhaiPassages } from '../../src/engine/fengshui/passages/generated/genMingZhai';

function makeInput(sitting: string, owner: { birthYear: number; gender: 'male' | 'female' }): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: [],
      doors: [],
    },
    sitting,
    facing: '午',
    favorableElements: ['木'],
    ownerBirthYear: owner.birthYear,
    ownerGender: owner.gender,
  } as unknown as ResidentialLayoutInput;
}

const mockReport = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;

function evidenceFor(input: ResidentialLayoutInput): Array<{ passageId: string; scoreDelta: number }> {
  const d = designResidentialLayout(input, mockReport) as unknown as { passageEvidence: Array<{ passageId: string; scoreDelta: number }> };
  return d.passageEvidence ?? [];
}

describe('B1383 genMingZhai 数据矩阵修正', () => {
  it('64 条吉凶按东西四原理对齐：东四命(坎震巽离)配东四宅吉、西四命配西四宅吉', () => {
    const MING = ['坎', '坤', '震', '巽', '乾', '兑', '艮', '离'];
    const EAST4 = new Set(['坎', '震', '巽', '离']);
    expect(genMingZhaiPassages.length).toBe(64);
    for (const p of genMingZhaiPassages) {
      const f = (p.rule!.condition as { type: string; features: string[] }).features[0];
      const mi = Number(f.split('_')[1]);
      const hi = Number(f.split('_')[3]);
      const matched = EAST4.has(MING[mi]) === EAST4.has(MING[hi]);
      const d = p.rule!.effect.scoreDelta;
      if (matched) expect(d, `${p.id} 应吉`).toBeGreaterThan(0);
      else expect(d, `${p.id} 应凶`).toBeLessThan(0);
      // 文本吉凶句与 delta 同步
      if (matched) expect(p.text).toContain('相配吉');
      else expect(p.text).toContain('不配凶');
    }
  });
});

describe('B1383 命宅配合 token 接通', () => {
  it('1972 男（坎命东四）子山（坎宅东四）→ GEN_MINGZHAI_001 相配（+6）', () => {
    const evs = evidenceFor(makeInput('子', { birthYear: 1972, gender: 'male' }));
    const hit = evs.find(e => e.passageId === 'GEN_MINGZHAI_001');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeCloseTo(3, 5); // B1545 钳位：4×0.75（原 6×0.85=5.1，B1555 演化登记）
  });

  it('1985 男（乾命西四）子山（坎宅东四）→ GEN_MINGZHAI_033 不配（-5）', () => {
    const evs = evidenceFor(makeInput('子', { birthYear: 1985, gender: 'male' }));
    const hit = evs.find(e => e.passageId === 'GEN_MINGZHAI_033');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeCloseTo(-3, 5); // B1545 钳位：-4×0.75（原 -5×0.8=-4，B1555 演化登记）
  });

  it('「X山Y向」格式坐山取首字：子山午向同坎宅', () => {
    const evs = evidenceFor(makeInput('子山午向', { birthYear: 1972, gender: 'male' }));
    expect(evs.find(e => e.passageId === 'GEN_MINGZHAI_001')).toBeDefined();
  });

  it('未知坐山字不产 ming token（诚实缺省，负对照）', () => {
    const evs = evidenceFor(makeInput('∅山∅向', { birthYear: 1972, gender: 'male' }));
    expect(evs.find(e => e.passageId.startsWith('GEN_MINGZHAI_'))).toBeUndefined();
  });
});
