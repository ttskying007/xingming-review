/**
 * B1384 命方吉凶 token 接通锁（含生成数据修正）
 * - genMingDir mingdir_{命卦}_{二十四山序}（GEN_MINGDIR_001-096 96 条八宅明镜命方五行论）此前幽灵死规则零产出
 * - 数据修正（18 条）：① 巽方 idx10 8 条文本内部矛盾（首句「巽方」后半句「在火方」，五行关系词与 delta 双错）；
 *   ② 10 条「生我被误标克我」（土命×火方 4、金命×土方 4、火命×木方 2）。本轮按命卦×二十四山五行
 *   全量校正 96 条：关系词/后半句五行词/delta（比和+4、我生泄气+5、生我+6、我克-5、克我-3）三重对齐
 * - 接通：宅主命卦 × 主卧八方位 → 同宫干维山代位（支山子午卯酉不在 genMingDir 域内，developer_note 简化）
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genMingDirPassages } from '../../src/engine/fengshui/passages/generated/genMingDir';

const MING_NAMES = ['一白水命', '二黑土命', '三碧木命', '四绿木命', '六白金命', '七赤金命', '八白土命', '九紫火命'];

function makeInput(dir?: string, owner?: { birthYear: number; gender: 'male' | 'female' }): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: dir ? [{ id: 'r0', name: 'bedroom', type: 'bedroom', x: 1, y: 1, width: 4, height: 3, direction: dir }] : [],
      doors: [],
    },
    sitting: '子',
    facing: '午',
    favorableElements: ['木'],
    ...(owner ? { ownerBirthYear: owner.birthYear, ownerGender: owner.gender } : {}),
  } as unknown as ResidentialLayoutInput;
}

const mockReport = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;

function evidenceFor(input: ResidentialLayoutInput): Array<{ passageId: string; scoreDelta: number }> {
  const d = designResidentialLayout(input, mockReport) as unknown as { passageEvidence: Array<{ passageId: string; scoreDelta: number }> };
  return d.passageEvidence ?? [];
}

describe('B1384 genMingDir 数据矩阵修正', () => {
  it('96 条按命卦×二十四山五行全对齐（关系词/五行词/delta）', () => {
    const MG_WX = ['水', '土', '木', '木', '金', '金', '土', '火'];
    const M24 = '壬子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥';
    const M24_WX = ['水', '水', '水', '土', '土', '木', '木', '木', '木', '土', '木', '火', '火', '火', '火', '土', '土', '金', '金', '金', '金', '土', '金', '水'];
    // B1545 钳位 |Δ|≤4 且 c≤0.75：原 {4,5,6,-5,-3} 钳至 {4,4,4,-4,-3}（B1555 演化登记）
    const REL = { '比和': 4, '我生泄气': 4, '生我': 4, '我克': -4, '克我': -3 } as Record<string, number>;
    const TXT_REL: Record<string, string> = { '比和': '比和方', '我生泄气': '我生泄气方', '生我': '生我吉方', '我克': '我克耗力方', '克我': '克我凶方' };
    const cyc = ['水', '木', '火', '土', '金'];
    expect(genMingDirPassages.length).toBe(96);
    for (const p of genMingDirPassages) {
      const f = (p.rule!.condition as { type: string; features: string[] }).features[0];
      const di = Number(f.split('_')[2]);
      const mi = Number(f.split('_')[1]);
      const dw = M24_WX[di];
      const mw = MG_WX[mi];
      let exp: string;
      if (mw === dw) exp = '比和';
      else {
        const i = cyc.indexOf(mw);
        const j = cyc.indexOf(dw);
        exp = (j - i + 5) % 5 === 1 ? '我生泄气' : (i - j + 5) % 5 === 1 ? '生我' : (j - i + 5) % 5 === 2 ? '我克' : '克我';
      }
      expect(p.rule!.effect.scoreDelta, `${p.id} (${MING_NAMES[mi]}×${M24[di]}) delta`).toBe(REL[exp]);
      expect(p.text, `${p.id} 关系词`).toContain(`为${TXT_REL[exp]}`);
      expect(p.text, `${p.id} 五行词`).toContain(`命在${dw}方`);
    }
  });
});

describe('B1384 命方吉凶 token 接通', () => {
  it('1972 男（坎水命）主卧正北（壬方水）→ mingdir_0_0 比和 +4（×0.75=3）', () => {
    const evs = evidenceFor(makeInput('正北', { birthYear: 1972, gender: 'male' }));
    const hit = evs.find(e => e.passageId === 'GEN_MINGDIR_001');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeCloseTo(3, 5); // B1545 钳位 4×0.75，B1555 演化
  });

  it('1972 男（坎水命）主卧正南（丙方火）→ mingdir_0_12 我克耗力 -4（×0.75=-3）', () => {
    const evs = evidenceFor(makeInput('正南', { birthYear: 1972, gender: 'male' }));
    const hit = evs.find(e => e.passageId === 'GEN_MINGDIR_007');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeCloseTo(-3, 5); // B1545 钳位 -4×0.75，B1555 演化
  });

  it('修正后生我条：1972 男（坎水命）主卧西北（乾方金）→ GEN_MINGDIR_001-096 生我吉 +4', () => {
    const evs = evidenceFor(makeInput('西北', { birthYear: 1972, gender: 'male' }));
    // 乾=22 → 坎水命×乾金=生我吉，B1545 钳位后 4×0.75=3（原 +6×0.85=5.1，B1555 演化）
    const hit = evs.find(e => e.scoreDelta === 3 && /GEN_MINGDIR_012/.test(e.passageId));
    expect(hit).toBeDefined();
  });

  it('无主卧/ownerBirthYear 缺省不产 mingdir token（负对照）', () => {
    expect(evidenceFor(makeInput(undefined, { birthYear: 1972, gender: 'male' })).find(e => e.passageId.startsWith('GEN_MINGDIR_'))).toBeUndefined();
    expect(evidenceFor(makeInput('正北')).find(e => e.passageId.startsWith('GEN_MINGDIR_'))).toBeUndefined();
  });
});
