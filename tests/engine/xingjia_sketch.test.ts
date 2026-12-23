/**
 * xingjia_sketch 形峦线稿生成器测试
 * 覆盖：主脉/支脉/砂脉路径生成 / 穴位标记 / 来去水 / 曜星 / 来龙标注 /
 * 标注避让 / 双风格预设 / Douglas-Peucker 简化 / 边界推算
 */
import { describe, it, expect } from 'vitest';
import {
  buildXingjiaSketch,
  simplifyPolyline,
  sketchPathLength,
  sketchLabelColor,
} from '../../src/engine/fengshui/yin/xingjia_sketch';
import type { DragonVeinTree, XuePoint } from '../../src/engine/fengshui/types';

/** 构造测试龙脉树（主脉 5 点 + 1 支脉 + 1 砂脉） */
function makeVeinTree(): DragonVeinTree {
  const main: DragonVeinTree['main'] = {
    path: [
      [30.0, 120.0], [30.001, 120.002], [30.003, 120.003], [30.005, 120.004], [30.007, 120.005],
    ],
    level: 'main',
    strength: 0.92,
    veinType: '山龙',
    sinuosity: 1.3,
  };
  const branch = {
    path: [[30.005, 120.004], [30.006, 120.006], [30.008, 120.007]],
    level: 'branch' as const,
    strength: 0.6,
  };
  const sand = {
    path: [[30.001, 120.002], [30.002, 120.0], [30.003, 119.998]],
    level: 'sand' as const,
    strength: 0.4,
  };
  return {
    main,
    branches: [branch],
    sands: [sand],
    relationships: [
      { parent: 0, child: 1, type: 'branch' },
      { parent: 0, child: 2, type: 'sand' },
    ],
  };
}

/** 构造测试穴位 */
function makeXue(): XuePoint {
  return {
    coordinates: [30.007, 120.005],
    score: 88,
    scores: { dragon: 90, sand: 85, water: 80, xue: 92, facing: 87 },
    features: {} as XuePoint['features'],
    notes: '',
    xueType: '正穴',
    xueShape: '乳穴',
    xueShapeConfidence: 0.85,
  };
}

describe('buildXingjiaSketch 线稿生成', () => {
  it('主脉/支脉/砂脉全部生成线稿路径（手绘风默认）', () => {
    const layer = buildXingjiaSketch({ veinTree: makeVeinTree(), xue: makeXue() });
    expect(layer.stylePreset).toBe('hand-drawn');
    expect(layer.paths.length).toBeGreaterThanOrEqual(3);
    const dragon = layer.paths.find(p => p.role === 'dragon');
    expect(dragon).toBeDefined();
    expect(dragon!.points.length).toBeGreaterThanOrEqual(2);
    expect(dragon!.style.opacity).toBe(0.6); // 手绘风半透明
    expect(layer.paths.some(p => p.role === 'branch')).toBe(true);
    // 砂脉 strength=0.4 < 45 → 按分层规则不绘制（新语义：弱砂不占图面）
    expect(layer.paths.some(p => p.role === 'sand')).toBe(false);
  });

  it('主脉用 dragonChain 关键节点骨架线（太祖/少祖/父母/入首/结穴）——点数远少于全路径', () => {
    const chain = [
      { key: 'taizu', label: '太祖', pos: [30.00, 120.00] as [number, number] },
      { key: 'bohuan', label: '剥换1', pos: [30.002, 120.002] as [number, number] },
      { key: 'shaozu', label: '少祖', pos: [30.003, 120.003] as [number, number] },
      { key: 'guoxia', label: '过峡1', pos: [30.004, 120.0035] as [number, number] },
      { key: 'bohuan', label: '剥换2', pos: [30.005, 120.004] as [number, number] },
      { key: 'fumu', label: '父母山', pos: [30.006, 120.0045] as [number, number] },
      { key: 'rushou', label: '入首', pos: [30.0065, 120.0048] as [number, number] },
      { key: 'xue', label: '结穴', pos: [30.007, 120.005] as [number, number] },
    ];
    const layer = buildXingjiaSketch({ veinTree: makeVeinTree(), xue: makeXue(), dragonChain: chain });
    const dragon = layer.paths.find(p => p.role === 'dragon');
    expect(dragon).toBeDefined();
    // 关键角色过滤：taizu/shaozu/fumu/rushou/xue = 5 点（剥换/过峡被过滤）
    expect(dragon!.points.length).toBe(5);
    // 骨架线端点正确（太祖→结穴）
    expect(dragon!.points[0]).toEqual([30.00, 120.00]);
    expect(dragon!.points[dragon!.points.length - 1]).toEqual([30.007, 120.005]);
  });

  it('砂脉距离筛选（半径*0.5 外不绘制）——强度 0-100 尺度通过、距离不通过', () => {
    // 构造远离穴位的砂脉：距穴 > 750m（radius=1500m 的 0.5 倍）；强度 80（0-100 尺度，通过强度门槛）
    const farSand = { path: [[30.01, 120.02], [30.012, 120.022]], level: 'sand' as const, strength: 80 };
    const tree = { ...makeVeinTree(), sands: [farSand] };
    const layer = buildXingjiaSketch({ veinTree: tree, xue: makeXue() });
    // 强度 80 ≥ 45 但距穴 > 750m → 因距离被筛
    expect(layer.paths.some(p => p.role === 'sand')).toBe(false);
    // 强度低（<45）砂脉即使近距离也不画
    const weakSand = { path: [[30.001, 120.002], [30.002, 120.0]], level: 'sand' as const, strength: 30 };
    const layer2 = buildXingjiaSketch({ veinTree: { ...makeVeinTree(), sands: [weakSand] }, xue: makeXue() });
    expect(layer2.paths.some(p => p.role === 'sand')).toBe(false);
    // 强度高且近距离砂脉 → 绘制
    const nearStrongSand = { path: [[30.006, 120.003], [30.0065, 120.004]], level: 'sand' as const, strength: 80 };
    const layer3 = buildXingjiaSketch({ veinTree: { ...makeVeinTree(), sands: [nearStrongSand] }, xue: makeXue() });
    expect(layer3.paths.some(p => p.role === 'sand')).toBe(true);
  });

  it('支脉整体在半径（穴→父母山距离）外不绘制；父母山驱动半径收窄', () => {
    const farBranch = { path: [[30.02, 120.03], [30.022, 120.032]], level: 'branch' as const, strength: 70 };
    const tree = { ...makeVeinTree(), branches: [farBranch] };
    const layer = buildXingjiaSketch({ veinTree: tree, xue: makeXue() });
    expect(layer.paths.some(p => p.role === 'branch')).toBe(false);
    // 有父母山时半径取穴→父母山距离（~440m）：距穴 ~1.3km 的支脉在半径外 → 不画
    const midBranch = { path: [[30.015, 120.015], [30.016, 120.016]], level: 'branch' as const, strength: 70 };
    const layer2 = buildXingjiaSketch({ veinTree: { ...makeVeinTree(), branches: [midBranch] }, xue: makeXue(), parentMountain: [30.01, 120.008] });
    expect(layer2.paths.some(p => p.role === 'branch')).toBe(false);
    // 无父母山（fallback 1500m）时同支脉在半径内 → 画
    const layer3 = buildXingjiaSketch({ veinTree: { ...makeVeinTree(), branches: [midBranch] }, xue: makeXue() });
    expect(layer3.paths.some(p => p.role === 'branch')).toBe(true);
  });

  it('矢量风预设：不透明度 0.9 + 龙脉色朱红', () => {
    const layer = buildXingjiaSketch({ veinTree: makeVeinTree(), xue: makeXue(), stylePreset: 'vector' });
    expect(layer.stylePreset).toBe('vector');
    const dragon = layer.paths.find(p => p.role === 'dragon');
    expect(dragon!.style.color).toBe('#dc2626'); // 矢量风龙脉朱红
    expect(dragon!.style.opacity).toBe(0.9);
  });

  it('穴位标记：主穴红 + 穴文字标注 + 辅穴黄', () => {
    const xue = makeXue();
    const candidate: XuePoint[] = [{ ...xue, coordinates: [30.006, 120.006] }];
    const layer = buildXingjiaSketch({ veinTree: makeVeinTree(), xue, candidateXues: candidate });
    const mainMark = layer.marks.find(m => m.kind === 'xue');
    expect(mainMark).toBeDefined();
    expect(mainMark!.color).toBe('#ef4444');
    expect(mainMark!.label).toContain('乳穴');
    const alt = layer.marks.find(m => m.kind === 'xue-alt');
    expect(alt).toBeDefined();
    expect(alt!.color).toBe('#f59e0b');
    expect(layer.labels.some(l => l.text.includes('穴'))).toBe(true);
  });

  it('来水/去水标记与文字（青色）', () => {
    const layer = buildXingjiaSketch({
      veinTree: makeVeinTree(),
      xue: makeXue(),
      waterEntry: { direction: '来水', distance: 100, flowType: '曲', path: [[30.005, 120.004], [30.006, 120.003]] },
      waterExit: { direction: '去水', distance: 80, flowType: '直', path: [[30.007, 120.005], [30.009, 120.006]] },
    });
    expect(layer.marks.some(m => m.kind === 'water-in' && m.label === '来水')).toBe(true);
    expect(layer.marks.some(m => m.kind === 'water-out' && m.label === '去水')).toBe(true);
    expect(layer.labels.some(l => l.text === '来水' && l.color === 'cyan')).toBe(true);
    expect(layer.paths.some(p => p.role === 'water')).toBe(true);
  });

  it('水口标记（关锁）', () => {
    const layer = buildXingjiaSketch({
      veinTree: makeVeinTree(),
      xue: makeXue(),
      waterGate: { position: [30.009, 120.006], isLocked: true },
    });
    const gate = layer.marks.find(m => m.kind === 'water-out' && m.label?.includes('水口'));
    expect(gate).toBeDefined();
  });

  it('曜星标记（黄色✦）', () => {
    const layer = buildXingjiaSketch({
      veinTree: makeVeinTree(),
      xue: makeXue(),
      yaoStars: [{ position: [30.002, 120.0], name: '曜星' }],
    });
    const yao = layer.marks.find(m => m.kind === 'yao');
    expect(yao).toBeDefined();
    expect(yao!.symbol).toBe('✦');
    expect(yao!.color).toBe('#fbbf24');
    expect(layer.labels.some(l => l.text === '曜星')).toBe(true);
  });

  it('来龙标注：位于主脉远离穴位端 + 方向箭头', () => {
    const layer = buildXingjiaSketch({ veinTree: makeVeinTree(), xue: makeXue() });
    expect(layer.labels.some(l => l.text === '来龙')).toBe(true);
    expect(layer.paths.some(p => p.label === '来龙方向')).toBe(true);
  });

  it('四象方位标注（青龙/白虎/朱雀/玄武）', () => {
    const layer = buildXingjiaSketch({
      veinTree: makeVeinTree(),
      xue: makeXue(),
      fourSymbols: {
        qinglong: { height: 10, distance: 200, shape: '山', score: 0.9, notes: '', direction: 80 },
        baihu: { height: 9, distance: 180, shape: '山', score: 0.8, notes: '', direction: 280 },
        zhuque: { height: 5, distance: 150, shape: '案', score: 0.7, notes: '', direction: 180 },
        xuanwu: { height: 15, distance: 220, shape: '祖山', score: 0.95, notes: '', direction: 0 },
      },
    });
    expect(layer.labels.some(l => l.text === '青龙')).toBe(true);
    expect(layer.labels.some(l => l.text === '白虎')).toBe(true);
    expect(layer.labels.some(l => l.text === '朱雀')).toBe(true);
    expect(layer.labels.some(l => l.text === '玄武')).toBe(true);
  });

  it('边界推算（含外扩留白）', () => {
    const layer = buildXingjiaSketch({ veinTree: makeVeinTree(), xue: makeXue() });
    expect(layer.bounds).toBeDefined();
    const [[minLat, minLng], [maxLat, maxLng]] = layer.bounds!;
    expect(minLat).toBeLessThan(30.0);
    expect(maxLat).toBeGreaterThan(30.008);
  });

  it('空输入不崩溃（返回空层）', () => {
    const layer = buildXingjiaSketch({});
    expect(layer.paths).toEqual([]);
    expect(layer.marks).toEqual([]);
    expect(layer.labels).toEqual([]);
  });
});

describe('simplifyPolyline Douglas-Peucker 简化', () => {
  it('直线仅保留端点', () => {
    const pts: [number, number][] = [[30.0, 120.0], [30.001, 120.001], [30.002, 120.002], [30.003, 120.003]];
    const out = simplifyPolyline(pts, 20);
    expect(out.length).toBe(2);
  });

  it('弯曲保留拐点（容差小）', () => {
    const pts: [number, number][] = [[30.0, 120.0], [30.001, 120.0], [30.001, 120.003], [30.002, 120.003]];
    const out = simplifyPolyline(pts, 1);
    expect(out.length).toBeGreaterThanOrEqual(3);
  });

  it('≤2 点原样返回', () => {
    const pts: [number, number][] = [[30.0, 120.0]];
    expect(simplifyPolyline(pts)).toEqual(pts);
  });

  it('简化后总长 ≤ 原始总长（单调性）', () => {
    const pts: [number, number][] = [
      [30.0, 120.0], [30.001, 120.001], [30.002, 120.0005], [30.003, 120.002], [30.004, 120.003],
    ];
    const out = simplifyPolyline(pts, 5);
    expect(sketchPathLength(out)).toBeLessThanOrEqual(sketchPathLength(pts));
    expect(sketchPathLength(out)).toBeGreaterThan(0);
  });
});

describe('sketchLabelColor 双风格文字色', () => {
  it('手绘风黄色 = 浅黄（#fde68a）', () => {
    expect(sketchLabelColor('yellow', 'hand-drawn')).toBe('#fde68a');
  });
  it('矢量风黄色 = 琥珀（#f59e0b）', () => {
    expect(sketchLabelColor('yellow', 'vector')).toBe('#f59e0b');
  });
  it('手绘风白色', () => {
    expect(sketchLabelColor('white', 'hand-drawn')).toBe('#f8fafc');
  });
});

describe('sketchToAnnotations 转换（2D/3D 共用渲染器）', () => {
  it('路径/标记/文字全部转 MapAnnotation（手绘风样式保留）', async () => {
    const { sketchToAnnotations } = await import('../../src/engine/fengshui/yin/xingjia_sketch.ts');
    const layer = buildXingjiaSketch({ veinTree: makeVeinTree(), xue: makeXue() });
    const annos = sketchToAnnotations(layer);
    // 主脉/支脉/砂脉 3 条 + 来龙方向 1 条 = 至少 4 路径
    const paths = annos.filter(a => a.geometry.kind === 'polyline');
    expect(paths.length).toBeGreaterThanOrEqual(3);
    const dragon = paths.find(a => a.label === '主脉')!;
    expect(dragon.style.opacity).toBe(0.6); // 手绘风
    expect(dragon.category).toBe('dragon');
    // 穴位标记
    const xue = annos.find(a => a.label?.includes('穴'));
    expect(xue).toBeDefined();
    expect(xue!.geometry.kind).toBe('point');
    expect(xue!.priority).toBe(10);
    // 文字标注（来龙/穴）
    const labels = annos.filter(a => a.geometry.kind === 'label');
    expect(labels.some(l => l.label === '来龙')).toBe(true);
  });

  it('矢量风转换：颜色/不透明度不同', async () => {
    const { sketchToAnnotations } = await import('../../src/engine/fengshui/yin/xingjia_sketch.ts');
    const layer = buildXingjiaSketch({ veinTree: makeVeinTree(), xue: makeXue(), stylePreset: 'vector' });
    const annos = sketchToAnnotations(layer);
    const dragon = annos.find(a => a.geometry.kind === 'polyline' && a.label === '主脉')!;
    expect(dragon.style.opacity).toBe(0.9);
    expect(dragon.style.color).toBe('#dc2626');
  });

  it('空层转换返回空数组', async () => {
    const { sketchToAnnotations } = await import('../../src/engine/fengshui/yin/xingjia_sketch.ts');
    const layer = buildXingjiaSketch({});
    expect(sketchToAnnotations(layer)).toEqual([]);
  });
});

describe('sketchViewPresets 3D 视角预设（多张截图）', () => {
  it('三种视角：总览(高远)/侧视(低平)/特写(最低)', async () => {
    const { sketchViewPresets } = await import('../../src/engine/fengshui/yin/xingjia_sketch.ts');
    const presets = sketchViewPresets([30.007, 120.005], 45);
    expect(presets.overview.altitude).toBeGreaterThan(presets.side.altitude);
    expect(presets.side.altitude).toBeGreaterThan(presets.closeup.altitude);
    expect(presets.overview.pitch).toBe(-60);
    expect(presets.side.pitch).toBe(-22); // 侧视低俯仰看山势
    expect(presets.closeup.label).toBe('穴位特写');
  });

  it('中心点默认穴位坐标；无穴位时兜底 [0,0]', async () => {
    const { sketchViewPresets } = await import('../../src/engine/fengshui/yin/xingjia_sketch.ts');
    const p1 = sketchViewPresets([30.007, 120.005], 0);
    expect(p1.overview.center).toEqual([30.007, 120.005]);
    const p2 = sketchViewPresets(null, 0);
    expect(p2.overview.center).toEqual([0, 0]);
  });

  it('来龙方向影响朝向（总览反向来龙、特写侧向来龙）', async () => {
    const { sketchViewPresets } = await import('../../src/engine/fengshui/yin/xingjia_sketch.ts');
    const presets = sketchViewPresets([30, 120], 90);
    expect(presets.overview.heading).toBe(270); // 90+180
    expect(presets.side.heading).toBe(90);
    expect(presets.closeup.heading).toBe(180); // 90+90
  });

  it('视角高度自适应：远距砂手/父母山/来水高度显著大于近距（回退基线不变）', async () => {
    const { sketchViewPresets } = await import('../../src/engine/fengshui/yin/xingjia_sketch.ts');
    // 近距砂手 500m：tan20°×500×1.3 ≈ 236 < 基线 1100 → 维持基线
    const near = sketchViewPresets([30.007, 120.005], 45, null, null, null, { qinglongDistM: 500 });
    expect(near['left-sand'].altitude).toBe(1100);
    // 远距砂手 3000m：3000×tan20°×1.3 ≈ 1419 > 基线 → 放大
    const far = sketchViewPresets([30.007, 120.005], 45, null, null, null, { qinglongDistM: 3000 });
    expect(far['left-sand'].altitude).toBeGreaterThan(1300);
    expect(far['left-sand'].altitude).toBeLessThan(1600);
    // 左右砂距离独立（白虎 3000m → 右砂放大、左砂维持基线；2000m×tan20°×1.3≈946<1100 不放大）
    const mixed = sketchViewPresets([30.007, 120.005], 45, null, null, null, { baihuDistM: 3000 });
    expect(mixed['right-sand'].altitude).toBeGreaterThan(1300);
    expect(mixed['left-sand'].altitude).toBe(1100);
    // 父母山 6000m（pitch -15，6000×tan15°×1.3 ≈ 2091）与来水 1800m（pitch -45，2340）各自自适应
    const pf = sketchViewPresets([30.007, 120.005], 45, null, null, null,
      { parentDistM: 6000, waterEntryDistM: 1800 });
    expect(pf['from-parent'].altitude).toBeGreaterThan(1500);
    expect(pf['water-entry'].altitude).toBeGreaterThan(1200);
    // 总览/卫星平面：包络半径 9000m 取景钳上限 12000（9000×tan60°×1.3 ≫ 12000）
    const wide = sketchViewPresets([30.007, 120.005], 45, null, null, null, { featureRadiusM: 9000 });
    expect(wide.overview.altitude).toBe(12000);
    expect(wide['satellite-plan'].altitude).toBe(12000);
    // 不传 features：全部基线高度（向后兼容）
    const base = sketchViewPresets([30.007, 120.005], 45);
    expect(base.overview.altitude).toBe(4000);
    expect(base['water-entry'].altitude).toBe(1200);
  });

  it('12 视角全量生成：卫星平面/左右砂/父母山/明堂朝山/来去水/四象', async () => {
    const { sketchViewPresets, SKETCH_VIEW_GROUPS, SKETCH_VIEW_PRESET_INFO } = await import('../../src/engine/fengshui/yin/xingjia_sketch.ts');
    const presets = sketchViewPresets(
      [30.007, 120.005], 45,
      { position: [30.0, 120.03] }, // 来水东
      { position: [30.01, 119.99] }, // 去水西
      [30.02, 120.01], // 父母山
    );
    expect(presets['satellite-plan'].pitch).toBe(-90);
    expect(presets['left-sand'].heading).toBe(45 + 90);
    expect(presets['right-sand'].heading).toBe((45 - 90 + 360) % 360);
    expect(presets['from-parent'].label).toBe('父母山看穴星');
    expect(presets['xue-mingtang'].label).toBe('穴星看明堂朝山');
    expect(presets['water-entry'].label).toBe('来水方向');
    expect(presets['water-exit'].label).toBe('去水方向');
    expect(presets['four-symbols'].label).toBe('四象方位');
    // 水 path 语义：来水取 path[0]（上游端指向穴）、去水取 path 末尾（下游端）
    const pPath = sketchViewPresets(
      [30.007, 120.005], 45,
      { path: [[30.0, 120.03], [30.005, 120.008]] }, // 来水：path[0]=上游东北
      { path: [[30.005, 120.002], [30.01, 119.99]] }, // 去水：path[末尾]=下游西南
      null,
    );
    // 来水 bearingTo(path[0])=(30.0,120.03) vs 穴(30.007,120.005)：朝东偏北 ≈108°（dlng 乘 cos(30°)=0.866）
    expect(pPath['water-entry'].heading).toBeCloseTo(108, 0);
    // 去水 bearingTo(path[1])=(30.01,119.99)：朝西偏南 ≈283°
    expect(pPath['water-exit'].heading).toBeCloseTo(283, 0);
    // 分组覆盖全部预设键（无遗漏、无重复）
    const allInGroups = new Set(SKETCH_VIEW_GROUPS.flatMap(g => g.presets));
    const allKeys = new Set(Object.keys(SKETCH_VIEW_PRESET_INFO));
    expect(allInGroups).toEqual(allKeys);
    expect(allInGroups.size).toBe(allKeys.size);
    for (const k of allInGroups) expect(presets[k]).toBeDefined();
    expect(presets.closeup).toBeDefined(); // 旧 3 视角兼容
  });
});

describe('半自动微调闭环（override → 线稿自动更新）', () => {
  it('微调穴位坐标后，以新坐标为中心重建线稿（派生数据跟随）', async () => {
    const { buildXingjiaSketch, sketchToAnnotations } = await import('../../src/engine/fengshui/yin/xingjia_sketch.ts');
    // 原始分析：穴在 [30.007, 120.005]
    const xue = makeXue();
    const layer1 = buildXingjiaSketch({ veinTree: makeVeinTree(), xue });
    const xueMark1 = layer1.marks.find(m => m.kind === 'xue')!;
    expect(xueMark1.position).toEqual([30.007, 120.005]);

    // 用户微调：穴位拖到 [30.008, 120.006]（模拟 yinOverrideStore xuePosition override → effectiveReport）
    const movedXue: XuePoint = { ...xue, coordinates: [30.008, 120.006] };
    const layer2 = buildXingjiaSketch({ veinTree: makeVeinTree(), xue: movedXue });
    const xueMark2 = layer2.marks.find(m => m.kind === 'xue')!;
    expect(xueMark2.position).toEqual([30.008, 120.006]);
    // 标注文字也跟随新位置
    const xueLabel2 = layer2.labels.find(l => l.text.includes('穴'));
    expect(xueLabel2!.position).toEqual([30.008, 120.006]);
    // 转换器输出同步更新（渲染端无需改动）
    const annos = sketchToAnnotations(layer2);
    const point = annos.find(a => a.geometry.kind === 'point')!;
    expect(point.geometry.kind === 'point' && point.geometry.position).toEqual([30.008, 120.006]);
  });
});
