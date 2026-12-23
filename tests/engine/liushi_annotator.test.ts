import { describe, it, expect } from 'vitest';
import { annotateLiushi, LIUSHI_LABELS } from '../../src/engine/fengshui/yang/liushi_annotator';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

// ═══════════════════════════════════════
// 户型 fixture：400x400，orientation=0
// 门在下缘中央、厨房左上、主卧右上、卫生间右下
// ═══════════════════════════════════════

function makePlan(overrides: Partial<FloorPlan> = {}): FloorPlan {
  return {
    id: 'test-plan',
    name: '测试户型',
    dimensions: { width: 400, height: 400 },
    orientation: 0,
    rooms: [
      { id: 'r-kitchen', name: '厨房', type: 'kitchen', x: 0, y: 0, width: 100, height: 100 },
      { id: 'r-master', name: '主卧', type: 'bedroom', x: 300, y: 0, width: 100, height: 100 },
      { id: 'r-bath', name: '卫生间', type: 'bathroom', x: 300, y: 300, width: 100, height: 100 },
    ],
    doors: [
      { x: 190, y: 370, width: 20, height: 20, direction: 'north', isMain: true },
    ],
    ...overrides,
  };
}

describe('annotateLiushi 六事三要标注', () => {
  it('门/灶/床/厕齐备时逐项产出，方向映射正确', () => {
    const r = annotateLiushi(makePlan(), { sitting: '子' });
    const keys = r.items.map(i => i.key);
    expect(keys).toContain('door');
    expect(keys).toContain('stove');
    expect(keys).toContain('bed');
    expect(keys).toContain('toilet');

    // 户型局部坐标 → 八方位（中心 (200,200)，对角线点恰为 45° 整倍数）
    expect(r.items.find(i => i.key === 'door')!.direction).toBe('北');
    expect(r.items.find(i => i.key === 'stove')!.direction).toBe('西南');
    expect(r.items.find(i => i.key === 'bed')!.direction).toBe('东南');
    expect(r.items.find(i => i.key === 'toilet')!.direction).toBe('东北');
  });

  it('坎宅（坐子）：门伏位、灶压绝命、床得生气、厕压五鬼皆得宜（B502 歌诀正表）', () => {
    const r = annotateLiushi(makePlan(), { sitting: '子' });
    // 歌诀坎行正表：北伏位、西南(坤)绝命、东南生气、东北(艮)五鬼（B502 修譲前锚定旧错表）
    expect(r.items.find(i => i.key === 'door')!.star).toBe('伏位');
    expect(r.items.find(i => i.key === 'door')!.auspicious).toBe(true);
    expect(r.items.find(i => i.key === 'stove')!.star).toBe('绝命');
    expect(r.items.find(i => i.key === 'stove')!.auspicious).toBe(true); // 灶宜压凶
    expect(r.items.find(i => i.key === 'bed')!.star).toBe('生气');
    expect(r.items.find(i => i.key === 'bed')!.auspicious).toBe(true);
    expect(r.items.find(i => i.key === 'toilet')!.star).toBe('五鬼');
    expect(r.items.find(i => i.key === 'toilet')!.auspicious).toBe(true); // 厕宜压凶
  });

  it('三要齐备时产出 sanyao：门主同组（坎巽同东四）、灶压凶方', () => {
    const r = annotateLiushi(makePlan(), { sitting: '子' });
    expect(r.sanyao).not.toBeNull();
    expect(r.sanyao!.doorGua).toBe('坎');
    expect(r.sanyao!.masterGua).toBe('巽');
    expect(r.sanyao!.stoveGua).toBe('坤');
    expect(r.sanyao!.doorMasterSameGroup).toBe(true);
    expect(r.sanyao!.stoveOnBadStar).toBe(true);
    expect(r.sanyao!.score).toBeGreaterThanOrEqual(0);
    expect(r.sanyao!.score).toBeLessThanOrEqual(100);
    expect(r.sanyao!.notes.length).toBeGreaterThan(0);
  });

  it('缺灶（无厨房无灶台）时 sanyao 为 null 且给出补充提示', () => {
    const plan = makePlan({
      rooms: [
        { id: 'r-master', name: '主卧', type: 'bedroom', x: 300, y: 0, width: 100, height: 100 },
      ],
    });
    const r = annotateLiushi(plan, { sitting: '子' });
    expect(r.sanyao).toBeNull();
    expect(r.conclusions.some(c => c.includes('未齐备'))).toBe(true);
  });

  it('annotations 挂 liushi_* termId，position 为 [y,x] 局部像素坐标且 id 唯一', () => {
    const r = annotateLiushi(makePlan(), { sitting: '子' });
    expect(r.annotations.length).toBe(r.items.length);
    const ids = new Set(r.annotations.map(a => a.id));
    expect(ids.size).toBe(r.annotations.length);
    for (const [idx, a] of r.annotations.entries()) {
      const item = r.items[idx];
      expect(a.termId).toBe(`liushi_${item.key}`);
      expect(a.category).toBe('liushi');
      expect(a.geometry.kind).toBe('point');
      const pos = (a.geometry as { kind: 'point'; position: [number, number] }).position;
      expect(pos[0]).toBe(item.position.y);
      expect(pos[1]).toBe(item.position.x);
      expect(a.label).toContain(LIUSHI_LABELS[item.key].slice(0, 1));
    }
  });

  it('灶台家具优先于厨房中心；鱼缸产出井位；副门计为路', () => {
    const plan = makePlan({
      doors: [
        { x: 190, y: 370, width: 20, height: 20, direction: 'north', isMain: true },
        { x: 0, y: 190, width: 20, height: 20, direction: 'west' },
      ],
      furniture: [
        { id: 'f-stove', kind: 'stove', x: 340, y: 190, width: 20, height: 20 },
        { id: 'f-aqua', kind: 'aquarium', x: 40, y: 190, width: 20, height: 20 },
      ],
    });
    const r = annotateLiushi(plan, { sitting: '子' });
    // 灶台在正右方（东），覆盖厨房中心（西南）
    expect(r.items.find(i => i.key === 'stove')!.direction).toBe('东');
    expect(r.items.some(i => i.key === 'well')).toBe(true);
    expect(r.items.some(i => i.key === 'road')).toBe(true);
  });

  it('命主信息影响宅命相配结论', () => {
    const withYear = annotateLiushi(makePlan(), { sitting: '子', birthYear: 1990, gender: 'male' });
    expect(withYear.conclusions[0]).toContain('宅命');
    const withoutYear = annotateLiushi(makePlan(), { sitting: '子' });
    expect(withoutYear.conclusions[0]).not.toContain('宅命');
  });
});
