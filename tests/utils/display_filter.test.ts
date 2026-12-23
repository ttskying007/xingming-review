/**
 * 显示过滤纯函数测试（深度设计 M2）
 * 覆盖：相关性评分、密度截断（minScore / 链节点强制保留 / pinned 保留 / top N%）
 */

import { describe, it, expect } from 'vitest';
import { computeRelevance, applyDensity, type DisplayFeature } from '../../src/utils/display_filter';

const XUE = { lat: 39.05, lng: 116.05 };

function feat(id: string, partial: Partial<DisplayFeature>): DisplayFeature {
  return { id, kind: 'node', score: 50, ...partial };
}

describe('computeRelevance 相关性评分', () => {
  it('链节点按角色权重（结穴最高）', () => {
    expect(computeRelevance({ score: 50, chainRole: 'xue' })).toBe(100);
    expect(computeRelevance({ score: 50, chainRole: 'taizu' })).toBe(90);
    expect(computeRelevance({ score: 50, chainRole: 'guoxia' })).toBe(96);
  });

  it('距离近 + 高分 → 高相关；远 + 低分 → 低相关', () => {
    const near = computeRelevance({ score: 80, distanceToXue: 100 });
    const far = computeRelevance({ score: 30, distanceToXue: 5000 });
    expect(near).toBeGreaterThan(far);
    expect(near).toBeGreaterThanOrEqual(70);
    expect(far).toBeLessThanOrEqual(30);
  });

  it('无距离/无链角色 → 兜底估算（不抛错）', () => {
    const r = computeRelevance({ score: 60 });
    expect(typeof r).toBe('number');
    expect(r).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThanOrEqual(100);
  });
});

describe('applyDensity 密度截断', () => {
  const features: DisplayFeature[] = [
    feat('chain_xue', { chainRole: 'xue', score: 90 }),
    feat('gorge_a', { kind: 'gorge', score: 85 }),
    feat('gorge_b', { kind: 'gorge', score: 70 }),
    feat('gorge_c', { kind: 'gorge', score: 40 }),
    feat('gorge_d', { kind: 'gorge', score: 20 }),
    feat('indep', { kind: 'independent', score: 60, relevanceScore: 10 }),
  ];

  it('density=100 → 全显（除低于 minScore 者）', () => {
    const out = applyDensity(features, 100, 30, XUE);
    // score<30 的 gorge_d 被过滤；其余保留
    expect(out.map(f => f.id)).not.toContain('gorge_d');
    expect(out.length).toBe(5);
  });

  it('density=50 → 保留链节点 + 高分 top 50%', () => {
    const out = applyDensity(features, 50, 30, XUE);
    // 链节点 chain_xue 强制保留
    expect(out.some(f => f.id === 'chain_xue')).toBe(true);
    // 候选（gorge_a 85, gorge_b 70, gorge_c 40, indep rel=10）取 top 2 → a+b
    expect(out.some(f => f.id === 'gorge_a')).toBe(true);
    expect(out.some(f => f.id === 'gorge_b')).toBe(true);
    // 低相关独立点被截断
    expect(out.some(f => f.id === 'indep')).toBe(false);
    expect(out.some(f => f.id === 'gorge_c')).toBe(false);
  });

  it('density=0 → 仅链节点/pinned 保留', () => {
    const out = applyDensity(features, 0, 30, XUE);
    expect(out.map(f => f.id)).toEqual(['chain_xue']);
  });

  it('pinned 要素永不被截断（即使低分）', () => {
    const withPin = features.map(f => f.id === 'gorge_d' ? { ...f, pinned: true } : f);
    const out = applyDensity(withPin, 0, 30, XUE);
    expect(out.some(f => f.id === 'gorge_d')).toBe(true);
  });

  it('保持原输入顺序（渲染稳定）', () => {
    const out = applyDensity(features, 100, 30, XUE);
    const ids = out.map(f => f.id);
    expect(ids).toEqual(['chain_xue', 'gorge_a', 'gorge_b', 'gorge_c', 'indep']);
  });

  it('链节点即使 score < minScore 也保留（相关性优先）', () => {
    const weak = applyDensity([feat('low_chain', { chainRole: 'fumu', score: 10 })], 100, 50, XUE);
    expect(weak.map(f => f.id)).toEqual(['low_chain']);
  });

  it('边界：density=1 → round(2*0.01)=0 个候选（无链节点则空；密度极低符合直觉）', () => {
    const out = applyDensity([feat('a', { score: 90 }), feat('b', { score: 80 })], 1, 0, XUE);
    expect(out.length).toBe(0);
    // 有链节点时仍保留链节点
    const withChain = applyDensity([feat('c', { chainRole: 'xue', score: 95 }), feat('d', { score: 80 })], 1, 0, XUE);
    expect(withChain.length).toBe(1);
    expect(withChain[0].id).toBe('c');
  });

  it('边界：空数组 → 空结果（不抛错）', () => {
    expect(applyDensity([], 100, 0, XUE)).toEqual([]);
    expect(applyDensity([], 0, 50, XUE)).toEqual([]);
  });

  it('边界：全 pinned → 全部保留（无视密度）', () => {
    const all = [
      feat('p1', { score: 10, pinned: true }),
      feat('p2', { score: 5, pinned: true }),
    ];
    const out = applyDensity(all, 0, 50, XUE);
    expect(out.length).toBe(2);
  });

  it('边界：score 恰好 = minScore → 保留（>= 判定）', () => {
    const out = applyDensity([feat('edge', { score: 30 })], 100, 30, XUE);
    expect(out.length).toBe(1);
  });

  it('边界：无 xue 参数（旧数据）→ 仍可过滤（相关性兜底估算）', () => {
    const out = applyDensity([feat('a', { score: 80 }), feat('b', { score: 20 })], 50, 0, undefined);
    expect(out.length).toBeGreaterThanOrEqual(1);
  });
});
