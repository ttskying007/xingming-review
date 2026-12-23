/**
 * remedy_placement_engine 摆件趋吉避凶规划引擎测试（W4c）
 *
 * 核心断言：
 * 1. 鱼缸不落五鬼方（且避绝命/太岁/岁破/三煞/五黄/正南/正西）
 * 2. 八卦镜只挂外煞方
 * 3. 祖先牌位高度 ≥150cm
 * 4. 文昌塔落四绿/文昌位
 * 5. 五黄位必给化解
 * 6. 鲁班尺尺寸吉（所有方案主尺寸落财/义/官/本）
 * 7. 同宫冲突自动降级并给替代位
 */
import { describe, it, expect, vi } from 'vitest';

// 全量回归时并发转译争用会使首个动态 import 超 30s，放宽至 90s
vi.setConfig({ testTimeout: 90000 });

// ── 测试户型：600x500 像素，坐北朝南，大门在南 ──
const floorPlan = {
  id: 'fp_test',
  name: '测试宅',
  rooms: [
    { id: 'r1', name: '客厅', type: 'living', x: 0, y: 0, width: 300, height: 250 },
    { id: 'r2', name: '主卧', type: 'bedroom', x: 300, y: 0, width: 300, height: 250 },
    { id: 'r3', name: '厨房', type: 'kitchen', x: 0, y: 250, width: 300, height: 250 },
    { id: 'r4', name: '书房', type: 'study', x: 300, y: 250, width: 300, height: 250 },
  ],
  doors: [{ x: 280, y: 480, width: 40, height: 20, direction: 'south', isMain: true }],
  dimensions: { width: 600, height: 500 },
  orientation: 0,
} as any;

async function buildRealInputs() {
  const { calculateBazhai } = await import('../../src/engine/fengshui/yang/bazhai_residential');
  const { calculateZibaiOverlay } = await import('../../src/engine/fengshui/yang/zibai_overlay');
  const { analyzeLiunianShenshaByYear } = await import('../../src/engine/fengshui/yang/liunian_shensha');
  // 坐子向午（坎宅），1990 年男命，2025 流年
  const bazhai = calculateBazhai('子', 1990, 'male');
  const zibai = calculateZibaiOverlay('子', 2025, 1);
  const liunian = analyzeLiunianShenshaByYear(2025, '子', '午');
  return { bazhai, zibai, liunian };
}

describe('remedy_placement_engine 摆件规划引擎', () => {
  it('真实引擎输入：产出非空方案且全部含理由/条文/宫位坐标', async () => {
    const { planRemedyPlacements } = await import('../../src/engine/fengshui/yang/remedy_placement_engine');
    const { bazhai, zibai, liunian } = await buildRealInputs();
    const result = planRemedyPlacements({ floorPlan, bazhai, zibai, liunian });

    expect(result.plans.length).toBeGreaterThan(3);
    for (const p of result.plans) {
      expect(p.reason.length).toBeGreaterThan(4);
      expect(p.citations.length).toBeGreaterThan(0);
      expect(p.targetPalace).toBeTruthy();
      expect(p.position.x).toBeGreaterThanOrEqual(0);
      expect(p.position.x).toBeLessThanOrEqual(floorPlan.dimensions.width);
      expect(p.position.y).toBeGreaterThanOrEqual(0);
      expect(p.position.y).toBeLessThanOrEqual(floorPlan.dimensions.height);
      expect(p.heightCm).toBeGreaterThanOrEqual(0);
    }
  });

  it('鱼缸不落五鬼/绝命方，且避流年凶方与正南正西', async () => {
    const { planRemedyPlacements } = await import('../../src/engine/fengshui/yang/remedy_placement_engine');
    const { bazhai, zibai, liunian } = await buildRealInputs();
    const result = planRemedyPlacements({ floorPlan, bazhai, zibai, liunian });

    const forbidden = new Set<string>(['南', '西']);
    for (const pos of bazhai.positions) {
      if (pos.starName === '五鬼' || pos.starName === '绝命') forbidden.add(pos.direction);
    }
    const aquarium = result.plans.filter(p => p.item.startsWith('鱼缸'));
    for (const p of aquarium) {
      expect(forbidden.has(p.targetPalace)).toBe(false);
    }
  });

  it('八卦镜只挂外煞方（每面镜方位与煞方一致）', async () => {
    const { planRemedyPlacements, degreeToDir8 } = await import('../../src/engine/fengshui/yang/remedy_placement_engine');
    const { bazhai, zibai, liunian } = await buildRealInputs();
    const externalSha = [
      {
        type: 'sky_cut', name: '天斩煞', direction: 90, distance: 50,
        severity: 'high', score: -25, description: '两楼夹缝正对', remedy: '八卦镜',
      },
      {
        type: 'sharp_corner', name: '尖角煞', direction: 315, distance: 30,
        severity: 'medium', score: -12, description: 'building corner', remedy: '八卦镜',
      },
    ] as any[];
    const result = planRemedyPlacements({ floorPlan, bazhai, zibai, liunian, externalSha });

    const mirrors = result.plans.filter(p => p.item === '八卦镜');
    expect(mirrors.length).toBe(externalSha.length);
    const shaDirs = new Set(externalSha.map(s => degreeToDir8(s.direction)));
    for (const m of mirrors) {
      expect(shaDirs.has(m.targetPalace)).toBe(true);
      expect(m.priority).toBe('required');
      expect(m.taboos.join()).toContain('只对外不对内');
    }
    // 无外煞时不产生八卦镜
    const noSha = planRemedyPlacements({ floorPlan, bazhai, zibai, liunian });
    expect(noSha.plans.some(p => p.item === '八卦镜')).toBe(false);
  });

  it('路冲煞用水影壁化解（terms_form 条文）', async () => {
    const { planRemedyPlacements } = await import('../../src/engine/fengshui/yang/remedy_placement_engine');
    const { bazhai, zibai, liunian } = await buildRealInputs();
    const externalSha = [{
      type: 'road_rush', name: '路冲煞', direction: 180, distance: 20,
      severity: 'high', score: -30, description: '道路直冲大门', remedy: '影壁',
    }] as any[];
    const result = planRemedyPlacements({ floorPlan, bazhai, zibai, liunian, externalSha });
    const screen = result.plans.find(p => p.item === '水影壁');
    expect(screen).toBeTruthy();
    expect(screen!.citations).toContain('terms_form:sha_luchong');
  });

  it('祖先牌位高度 ≥150cm 且住宅模式才生成', async () => {
    const { planRemedyPlacements } = await import('../../src/engine/fengshui/yang/remedy_placement_engine');
    const { bazhai, zibai, liunian } = await buildRealInputs();
    const home = planRemedyPlacements({ floorPlan, bazhai, zibai, liunian, residential: true });
    const tablet = home.plans.find(p => p.item === '祖先牌位');
    expect(tablet).toBeTruthy();
    expect(tablet!.heightCm).toBeGreaterThanOrEqual(150);
    expect(tablet!.taboos.join()).toContain('横梁');

    const shop = planRemedyPlacements({ floorPlan, bazhai, zibai, liunian, residential: false });
    expect(shop.plans.some(p => p.item === '祖先牌位')).toBe(false);
  });

  it('文昌塔落四绿文昌位', async () => {
    const { planRemedyPlacements } = await import('../../src/engine/fengshui/yang/remedy_placement_engine');
    const { bazhai, zibai, liunian } = await buildRealInputs();
    const result = planRemedyPlacements({ floorPlan, bazhai, zibai, liunian });

    const tower = result.plans.find(p => p.item.startsWith('文昌塔'));
    expect(tower).toBeTruthy();
    // 期望方位 = 紫白流年四绿飞临宫位
    const fourGreen = zibai.palaces.find(p => p.yearStar === 4 && p.palaceName !== '中宫');
    const m = fourGreen?.palaceName.match(/\(([^)]+)\)/);
    if (m) {
      expect(tower!.targetPalace).toBe(m[1]);
    }
    expect(tower!.purpose).toBe('催文昌');
    expect(tower!.heightCm).toBeGreaterThanOrEqual(90);
    expect(tower!.heightCm).toBeLessThanOrEqual(120);
  });

  it('五黄位必给化解（六帝铜钱，required）', async () => {
    const { planRemedyPlacements } = await import('../../src/engine/fengshui/yang/remedy_placement_engine');
    const { bazhai, zibai, liunian } = await buildRealInputs();
    const result = planRemedyPlacements({ floorPlan, bazhai, zibai, liunian });

    const coins = result.plans.find(p => p.purpose === '化五黄');
    expect(coins).toBeTruthy();
    expect(coins!.item).toBe('六帝铜钱');
    expect(coins!.priority).toBe('required');
    // 方位与流年五黄一致（liunian.wuhuang.direction 为八方位）
    expect(coins!.targetPalace).toBe(liunian.wuhuang.direction);
  });

  it('所有方案主尺寸均为鲁班尺吉格（财/义/官/本）', async () => {
    const { planRemedyPlacements } = await import('../../src/engine/fengshui/yang/remedy_placement_engine');
    const { checkLubanDimension } = await import('../../src/engine/fengshui/yang/shop_layout_engine');
    const { bazhai, zibai, liunian } = await buildRealInputs();
    const externalSha = [{
      type: 'sky_cut', name: '天斩煞', direction: 45, distance: 50,
      severity: 'high', score: -25, description: '', remedy: '八卦镜',
    }] as any[];
    const result = planRemedyPlacements({ floorPlan, bazhai, zibai, liunian, externalSha });

    for (const p of result.plans) {
      expect(p.luban.auspicious, `${p.item} 高度 ${p.sizeCm.height}cm 落${p.luban.name}格`).toBe(true);
      expect(checkLubanDimension(p.sizeCm.height).auspicious).toBe(true);
    }
  });

  it('同宫冲突自动降级并给替代位（鱼缸×红地毯）', async () => {
    const { planRemedyPlacements } = await import('../../src/engine/fengshui/yang/remedy_placement_engine');
    // 合成输入：生气=东南（鱼缸首选），三碧也飞东南（红地毯必落东南）→ 同宫水火相冲
    const bazhai = {
      houseGua: '坎', personalGua: '坎', houseType: '东四宅', personalType: '东四命', isMatched: true,
      positions: [
        { direction: '北', starName: '伏位', isAuspicious: true, score: 15, description: '', suitableFor: [], avoidFor: [] },
        { direction: '东北', starName: '六煞', isAuspicious: false, score: -25, description: '', suitableFor: [], avoidFor: [] },
        { direction: '东', starName: '五鬼', isAuspicious: false, score: -35, description: '', suitableFor: [], avoidFor: [] },
        { direction: '东南', starName: '生气', isAuspicious: true, score: 40, description: '', suitableFor: [], avoidFor: [] },
        { direction: '南', starName: '延年', isAuspicious: true, score: 35, description: '', suitableFor: [], avoidFor: [] },
        { direction: '西南', starName: '祸害', isAuspicious: false, score: -15, description: '', suitableFor: [], avoidFor: [] },
        { direction: '西', starName: '绝命', isAuspicious: false, score: -40, description: '', suitableFor: [], avoidFor: [] },
        { direction: '西北', starName: '天医', isAuspicious: true, score: 30, description: '', suitableFor: [], avoidFor: [] },
      ],
    } as any;
    const zibai = {
      period: 9, periodStar: 9, bestDirection: '', worstDirection: '', overallScore: 60,
      palaces: [
        { palaceId: 4, palaceName: '巽(东南)', mountainStar: 1, facingStar: 9, yearStar: 3, monthStar: 1, combinedScore: 50, assessment: '', isTimely: false, recommendations: [] },
      ],
    } as any;
    const result = planRemedyPlacements({ floorPlan, bazhai, zibai });

    const carpet = result.plans.find(p => p.item === '红色地毯');
    const aquarium = result.plans.find(p => p.item.startsWith('鱼缸'));
    expect(carpet).toBeTruthy();
    expect(aquarium).toBeTruthy();
    // 冲突对中必有一方降级，且两者最终不同宫
    const downgraded = [carpet!, aquarium!].filter(p => p.downgraded);
    expect(downgraded.length).toBeGreaterThanOrEqual(1);
    expect(downgraded[0].priority).toBe('optional');
    expect(downgraded[0].warnings.join() + downgraded[0].reason).toContain('冲');
    expect(carpet!.targetPalace).not.toBe(aquarium!.targetPalace);
  });

  it('家具碰撞退让 + 镜对门警示', async () => {
    const { planRemedyPlacements } = await import('../../src/engine/fengshui/yang/remedy_placement_engine');
    const { bazhai, zibai, liunian } = await buildRealInputs();
    const planWithFurniture = {
      ...floorPlan,
      furniture: [
        // 覆盖整个北侧带的巨型柜（吞掉北向建议位），触发退让
        { id: 'f1', kind: 'wardrobe', x: 0, y: 0, width: 600, height: 80 },
        // 正对南大门的镜子
        { id: 'f2', kind: 'mirror', x: 280, y: 200, width: 40, height: 10, label: '玄关镜' },
      ],
    };
    const result = planRemedyPlacements({ floorPlan: planWithFurniture, bazhai, zibai, liunian });

    // 北向方案（若有）应被退让并带警示
    const northPlans = result.plans.filter(p => p.warnings.some(w => w.includes('重叠')));
    for (const p of northPlans) {
      expect(p.position.y).toBeGreaterThan(80);
    }
    // 镜对门警示
    expect(result.furnitureWarnings.some(w => w.includes('镜') && w.includes('门'))).toBe(true);
  });

  it('门店模式：shopPositions 财位方向优先用于鱼缸', async () => {
    const { planRemedyPlacements } = await import('../../src/engine/fengshui/yang/remedy_placement_engine');
    const { bazhai, zibai, liunian } = await buildRealInputs();
    const shopPositions = [{
      kind: 'wealth', direction: '东', mountain: '卯', auspicious: true,
      label: '财位', suggestion: '收银台', worldX: 500, worldY: 250, weight: 8,
    }] as any[];
    // 坎宅五鬼在东 → 东被禁，鱼缸应降级换位而非落东
    const result = planRemedyPlacements({ floorPlan, bazhai, zibai, liunian, shopPositions, residential: false });
    const aquarium = result.plans.find(p => p.item.startsWith('鱼缸'));
    if (aquarium) {
      expect(aquarium.targetPalace).not.toBe('东');
    }
  });
});
