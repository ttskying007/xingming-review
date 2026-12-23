/**
 * G51 家具五行归类 — 引擎纯函数单测（node 环境）
 *
 * 覆盖：材质五行映射、关键字兜底、催动目标匹配（含貔貅双目标）、
 * 九宫定位、宫位五行、生克关系与方向性详情、单条归类集成、五行分组。
 */

import { describe, expect, it } from 'vitest';
import {
  FIVE_ELEMENTS,
  MATERIAL_WUXING,
  PALACE_WUXING,
  resolveFurnitureElement,
  furnitureGoals,
  palaceFromPoint,
  wuxingRelation,
  relationDetail,
  classifyFurniture,
  groupFurnitureByWuxing,
} from '../../src/engine/fengshui/yang/furniture_wuxing';

describe('材质五行映射', () => {
  it('覆盖 ResidentialEditor 全部内置材质', () => {
    expect(MATERIAL_WUXING.wood_oak).toBe('木');
    expect(MATERIAL_WUXING.wood_maple).toBe('木');
    expect(MATERIAL_WUXING.wood_pine).toBe('木');
    expect(MATERIAL_WUXING.metal_silver).toBe('金');
    expect(MATERIAL_WUXING.water_blue).toBe('水');
  });

  it('未知材质按关键字兜底', () => {
    expect(resolveFurnitureElement('wood_custom', 'desk')).toBe('木');
    expect(resolveFurnitureElement('metal_custom', 'safe')).toBe('金');
    expect(resolveFurnitureElement('water_tank', 'aquarium')).toBe('水');
    expect(resolveFurnitureElement('fire_red', 'lamp')).toBe('火');
    expect(resolveFurnitureElement('stone_slab', 'table')).toBe('土');
  });

  it('材质未知时按 kind 兜底，全未知缺省土', () => {
    expect(resolveFurnitureElement('', 'plant')).toBe('木');
    expect(resolveFurnitureElement('', 'safe')).toBe('金');
    expect(resolveFurnitureElement('', 'stove')).toBe('火');
    expect(resolveFurnitureElement('', 'chair')).toBe('土');
    expect(resolveFurnitureElement('zzz_unknown', 'zzz')).toBe('土');
  });
});

describe('催动目标匹配', () => {
  it('财类家具', () => {
    expect(furnitureGoals('发财树', 'plant')).toEqual(['财']);
    expect(furnitureGoals('保险柜', 'safe')).toEqual(['财']);
    expect(furnitureGoals('流水景观', 'water_feature')).toEqual(['财']);
  });

  it('貔貅同时催财与官（合并去重）', () => {
    expect(furnitureGoals('铜貔貅', 'remedy')).toEqual(['财', '官']);
  });

  it('文昌类与健康类', () => {
    expect(furnitureGoals('书桌', 'desk')).toEqual(['文昌']);
    expect(furnitureGoals('书架', 'bookshelf')).toEqual(['文昌']);
    expect(furnitureGoals('双人床', 'bed')).toEqual(['健康']);
  });

  it('人缘类与无目标家具', () => {
    expect(furnitureGoals('三人沙发', 'sofa')).toEqual(['人缘']);
    expect(furnitureGoals('餐椅', 'chair')).toEqual([]);
  });
});

describe('九宫定位与宫位五行', () => {
  it('palaceFromPoint 四角与中宫', () => {
    expect(palaceFromPoint(300, 250, 0, 0)).toBe('西北');
    expect(palaceFromPoint(300, 250, 299, 0)).toBe('东北');
    expect(palaceFromPoint(300, 250, 0, 249)).toBe('西南');
    expect(palaceFromPoint(300, 250, 299, 249)).toBe('东南');
    expect(palaceFromPoint(300, 250, 150, 125)).toBe('中');
  });

  it('palaceFromPoint 越界坐标收敛到边格', () => {
    expect(palaceFromPoint(300, 250, -50, 300)).toBe('西南');
    expect(palaceFromPoint(300, 250, 9999, -10)).toBe('东北');
  });

  it('宫位五行（八卦方位）', () => {
    expect(PALACE_WUXING['北']).toBe('水');
    expect(PALACE_WUXING['南']).toBe('火');
    expect(PALACE_WUXING['东']).toBe('木');
    expect(PALACE_WUXING['西']).toBe('金');
    expect(PALACE_WUXING['东南']).toBe('木');
    expect(PALACE_WUXING['西南']).toBe('土');
    expect(PALACE_WUXING['东北']).toBe('土');
    expect(PALACE_WUXING['西北']).toBe('金');
    expect(PALACE_WUXING['中']).toBe('土');
  });
});

describe('五行生克关系', () => {
  it('相生（生环内）', () => {
    expect(wuxingRelation('木', '火')).toBe('相生'); // 木生火
    expect(wuxingRelation('火', '木')).toBe('相生'); // 火得木生（逆向仍相生）
    expect(wuxingRelation('金', '水')).toBe('相生');
  });

  it('相克（克环内）', () => {
    expect(wuxingRelation('金', '木')).toBe('相克'); // 金克木
    expect(wuxingRelation('水', '火')).toBe('相克');
  });

  it('比和（同气）', () => {
    expect(wuxingRelation('土', '土')).toBe('比和');
    expect(wuxingRelation('木', '木')).toBe('比和');
  });

  it('方向性详情（家具 vs 宫位视角）', () => {
    expect(relationDetail('木', '火')).toBe('木生火（家具生宫位，吉）');
    expect(relationDetail('火', '木')).toBe('木生火（宫位生家具，吉）');
    expect(relationDetail('金', '木')).toBe('金克木（家具克宫位，耗气）');
    expect(relationDetail('木', '金')).toBe('金克木（宫位克家具，受制）');
    expect(relationDetail('土', '土')).toBe('土与土比和同气');
  });
});

describe('单条归类与分组', () => {
  it('classifyFurniture 集成：木家具落西北金宫 → 相克', () => {
    const e = classifyFurniture(
      { id: 'f1', name: '书桌', kind: 'desk', materialId: 'wood_maple', x: 10, y: 10 },
      300, 250,
    );
    expect(e.element).toBe('木');
    expect(e.goals).toEqual(['文昌']);
    expect(e.palace).toBe('西北');
    expect(e.palaceElement).toBe('金');
    expect(e.relation).toBe('相克');
    expect(e.detail).toContain('宫位克家具');
  });

  it('classifyFurniture 集成：金属家具落北方水宫 → 相生', () => {
    const e = classifyFurniture(
      { id: 'f2', name: '保险柜', kind: 'safe', materialId: 'metal_silver', x: 150, y: 10 },
      300, 250,
    );
    expect(e.element).toBe('金');
    expect(e.goals).toEqual(['财']);
    expect(e.palace).toBe('北');
    expect(e.palaceElement).toBe('水');
    expect(e.relation).toBe('相生');
  });

  it('groupFurnitureByWuxing 固定组序与计数', () => {
    const entries = [
      classifyFurniture({ id: 'a', name: '床', kind: 'bed', materialId: 'wood_pine', x: 150, y: 125 }, 300, 250),
      classifyFurniture({ id: 'b', name: '发财树', kind: 'plant', materialId: 'wood_oak', x: 10, y: 10 }, 300, 250),
      classifyFurniture({ id: 'c', name: '保险柜', kind: 'safe', materialId: 'metal_silver', x: 290, y: 240 }, 300, 250),
    ];
    const groups = groupFurnitureByWuxing(entries);
    expect(groups.map(g => g.element)).toEqual(FIVE_ELEMENTS);
    expect(groups[0].items.map(i => i.id)).toEqual(['c']); // 金
    expect(groups[1].items.map(i => i.id)).toEqual(['a', 'b']); // 木（组内保持原序）
    expect(groups[2].items).toEqual([]); // 水
    expect(groups[3].items).toEqual([]); // 火
    expect(groups[4].items).toEqual([]); // 土
  });
});
