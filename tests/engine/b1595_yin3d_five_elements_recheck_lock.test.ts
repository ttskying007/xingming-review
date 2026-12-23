/**
 * B1595 永久锁：阴宅 3D 五要素逐项复验（方向 B 硬性验收轮）
 *
 * 逐项取证（源码参数对照目标 spec）：
 * ①向量场：色 0xf0f8ff 微青白（B1595 由 0xffffff 对齐 spec 字面）、opacity 0.72
 *   ∈[0.65,0.85]、循环 qiLoop=3.2（B1343 提档锁）、穴周减速 aXueSlow（B1342）、
 *   密度除数 42→典型 6000~12000（B1343 三轮）、组织性权重场 B1229；
 * ②水系/道路：osmFlowDroplets 独立图层 + 流动飞线；
 * ③垂直夸张带（B1343 注：上限 2.4→2.5 spec 带）；
 * ④风向场：windArrowCount 青色独立图层（B1230）+ 风口 argmax 标记（B1159）；
 * ⑤动画面板：逐图层速度/开关（B1570 锁）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ENG = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');

describe('B1595 阴宅 3D 五要素复验锁', () => {
  it('锁1 要素①：气场箭头微青白 #f0f8ff + 半透明（B2454：B1846 迭代 0.72→0.8 仍带内）', () => {
    expect(ENG).toContain('color: 0xf0f8ff');
    expect(ENG).toContain('opacity: 0.8, // B1846');
  });

  it('锁2 要素①：循环行程/穴周减速/密度组织性参数在场（既有锁链沿用）', () => {
    expect(ENG).toContain('qiLoop = 3.2');       // B1343 循环行程
    expect(ENG).toContain('aXueSlow');           // B1342 穴周减速
    expect(ENG).toContain('aPhase');             // 逐实例相位错峰
    expect(ENG).toContain('/ 100');              // B1633 同步：B1343 除数 42→100（密度实测算术审计，count≈D² 恒 1764 未达 4000 底线已修正）
    expect(ENG).toContain('veinNearest');        // B1229 组织性权重场
  });

  it('锁3 要素②④⑤：水系流动/风场独立图层/逐图层动画面板参数在场', () => {
    expect(ENG).toContain('osmFlowDroplets');    // ② OSM 水系流动飞线
    expect(ENG).toContain('windArrowCount');     // ④ 风场青色箭头独立图层
    expect(ENG).toContain('wind_gap_marker');    // ④ 风口 argmax 标记（B1159）
    expect(ENG).toContain("'qiArrows'");         // ⑤ 逐图层开关注册
    expect(ENG).toContain('renderOrder = 3');    // 箭头场渲染序（地形→…→箭头）
  });
});
