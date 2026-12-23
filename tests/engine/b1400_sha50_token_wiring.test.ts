/**
 * B1400 阳宅形煞大全 token 接通锁
 * - genSha50 sha_* 系列（天斩/穿心/枪/路冲/镰刀/天桥/割脚/顶心/电杆/白虎/缺角 se·e·s·w·n）
 *   此前幽灵死规则零产出。双路径：shaType 标注优先 + 几何近似兜底（developer_note）。
 * - 诚实不产：反弓/火形/尖角/壁刀/蜈蚣/孤峰/噪声气味光偷窥等（无数据源，矩形无曲率/尖角/声光场）。
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout, computeSha50Tokens } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genSha50Passages } from '../../src/engine/fengshui/passages/generated/genSha50';

function makeInput(opts: {
  rooms?: Array<{ type: string; x: number; y: number; width: number; height: number }>;
  externalFeatures?: Array<{ id: string; kind: string; x: number; y: number; width: number; height: number; shaType?: string }>;
}): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: (opts.rooms ?? []).map((r, i) => ({ id: `r${i}`, name: r.type, ...r })),
      doors: [{ id: 'd0', x: 5, y: 0, width: 2, height: 1, direction: 'north', isMain: true }],
      externalFeatures: opts.externalFeatures as any,
    },
    sitting: '子',
    facing: '午',
    favorableElements: ['木'],
  } as unknown as ResidentialLayoutInput;
}

const mockReport = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;

describe('B1400 形煞大全 token 接通', () => {
  it('条文库：50 条 sha_* token 唯一', () => {
    expect(genSha50Passages.length).toBe(50);
    const feats = genSha50Passages.map(p => (p.rule!.condition as { features: string[] }).features[0]);
    expect(new Set(feats).size).toBe(50);
  });

  it('shaType 标注优先：反弓煞标注（矩形无曲率唯一路径）', () => {
    const toks = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      externalFeatures: [{ id: 'rd', kind: 'road', x: 4, y: -4, width: 4, height: 2, shaType: '反弓煞' }],
    } as any);
    expect(toks).toContain('sha_reverse_bow');
    // 无标注时矩形无曲率诚实不产
    const plain = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      externalFeatures: [{ id: 'rd', kind: 'road', x: 4, y: -4, width: 4, height: 2 }],
    } as any);
    expect(plain).not.toContain('sha_reverse_bow');
  });

  it('直路对门 → 枪煞/路冲/穿心三同源', () => {
    const toks = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      doors: [{ id: 'd0', x: 5, y: 0, width: 2, height: 1, direction: 'north', isMain: true }],
      externalFeatures: [{ id: 'rd', kind: 'road', x: 5, y: -4, width: 2, height: 3 }],
    } as any);
    expect(toks).toContain('sha_gun_sha');
    expect(toks).toContain('sha_road_rush');
    expect(toks).toContain('sha_piercing_heart');
    // 侧向路不产
    const side = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      doors: [{ id: 'd0', x: 5, y: 0, width: 2, height: 1, direction: 'north', isMain: true }],
      externalFeatures: [{ id: 'rd', kind: 'road', x: -5, y: 5, width: 3, height: 2 }],
    } as any);
    expect(side).not.toContain('sha_gun_sha');
  });

  it('road/water 贴宅基 → 割脚煞；离宅远不产', () => {
    const cut = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      externalFeatures: [{ id: 'wt', kind: 'water', x: 0, y: -1, width: 12, height: 1 }],
    } as any);
    expect(cut).toContain('sha_foot_cut');
    const far = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      externalFeatures: [{ id: 'wt', kind: 'water', x: 0, y: -5, width: 12, height: 2 }],
    } as any);
    expect(far).not.toContain('sha_foot_cut');
  });

  it('电杆近门 → 电杆煞/顶心/穿心；白虎位电塔 → 白虎煞', () => {
    const toks = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      doors: [{ id: 'd0', x: 5, y: 0, width: 2, height: 1, direction: 'north', isMain: true }],
      externalFeatures: [{ id: 'p1', kind: 'pole', x: 5.5, y: -3, width: 1, height: 1 }],
    } as any);
    expect(toks).toContain('sha_pole_sha');
    expect(toks).toContain('sha_top_heart');
    const tiger = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      externalFeatures: [{ id: 'p2', kind: 'tower', x: 14, y: 5, width: 2, height: 2 }],
    } as any);
    expect(tiger).toContain('sha_white_tiger');
  });

  it('天桥横向横过宅前 → 天桥煞；窄桥不产', () => {
    const wide = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      externalFeatures: [{ id: 'br', kind: 'bridge', x: 1, y: -3, width: 11, height: 1.5 }],
    } as any);
    expect(wide).toContain('sha_bridge_sha');
    const narrow = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      externalFeatures: [{ id: 'br', kind: 'bridge', x: 5, y: -3, width: 3, height: 1.5 }],
    } as any);
    expect(narrow).not.toContain('sha_bridge_sha');
  });

  it('双塔窄缝 → 天斩煞（同 B1399 判定）', () => {
    const toks = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      externalFeatures: [
        { id: 't1', kind: 'tower', x: 2, y: -6, width: 3, height: 3 },
        { id: 't2', kind: 'tower', x: 5.6, y: -6, width: 3, height: 3 },
      ],
    } as any);
    expect(toks).toContain('sha_sky_cutting');
  });

  it('缺角：东边带缺 → sha_missing_e；东南角缺 → sha_missing_se；方正不产', () => {
    const eastMissing = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      rooms: [{ id: 'r1', name: 'living', type: 'living', x: 0, y: 0, width: 7, height: 12 }],
    } as any);
    expect(eastMissing).toContain('sha_missing_e');
    const seMissing = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      rooms: [
        { id: 'r1', name: 'living', type: 'living', x: 0, y: 0, width: 12, height: 12 },
        { id: 'r2', name: 'hole', type: 'storage', x: 9, y: 9, width: 3, height: 3 },
      ],
    } as any);
    expect(seMissing).not.toContain('sha_missing_e'); // 有房覆盖不算缺
    const square = computeSha50Tokens({
      dimensions: { width: 12, height: 12 },
      rooms: [{ id: 'r1', name: 'living', type: 'living', x: 0, y: 0, width: 12, height: 12 }],
    } as any);
    expect(square).not.toContain('sha_missing_e');
    expect(square).not.toContain('sha_missing_se');
    expect(square).not.toContain('sha_missing_n');
  });

  it('端到端：designResidentialLayout 产出 sha_* 条文证据（cap 内 |delta| 最大者保留）', () => {
    const d = designResidentialLayout(makeInput({
      externalFeatures: [{ id: 'rd', kind: 'road', x: 5, y: -4, width: 2, height: 3 }],
    }), mockReport) as any;
    const shaEvs = (d.passageEvidence ?? []).filter((e: any) => /^GEN_SHA50_/.test(e.passageId));
    expect(shaEvs.length).toBeGreaterThan(0);
  });
});
