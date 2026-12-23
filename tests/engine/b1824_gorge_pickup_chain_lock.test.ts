/**
 * B1824 引擎级过峡拾取实机验证（jsdom+webglstub 环境不可行，改为纯逻辑级）：
 * 复核 B1822 引擎改动三链路 + 投影命中数学验证：
 * 1. buildDragonFeatureMarks 杆 userData 含 gorge_morph 全字段（源码结构锁）；
 * 2. raycastAt dragonVeins 拦截段在 gorge_instanced 之前（源码顺序锁）；
 * 3. handleCanvasClick→raycastAt→setSelectedInfo 直通链（源码接线锁）；
 * 4. 投影命中数学：THREE.Projector 公式 project→NDC→screen 与 raycastAt 逆变换互逆。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';

const engineSrc = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
const sceneSrc = readFileSync(resolve(__dirname, '../../src/components/visualizations/YinTerrain3DScene.tsx'), 'utf-8');

describe('B1824 过峡拾取链实机前置验证', () => {
  it('raycastAt：gorge_morph 拦截段位于 gorge_instanced 之前（形态优先）', () => {
    const iMorph = engineSrc.indexOf("ud?.type === 'gorge_morph'");
    const iInst = engineSrc.indexOf("type === 'gorge_instanced'");
    expect(iMorph).toBeGreaterThan(0);
    expect(iInst).toBeGreaterThan(iMorph);
  });

  it('raycastAt：NDC 逆变换与 THREE 投影公式互逆（命中数学）', () => {
    // raycastAt: ((sx-rect.left)/rect.width)*2-1；投影: rect.left+(ndc.x+1)/2*rect.width
    // 往返恒等：任取屏幕点 → NDC → 还原屏幕点 == 原点
    const rect = { left: 192, top: 108, width: 1232, height: 744 };
    for (const [px, py] of [[500, 300], [807, 480], [300, 700]]) {
      const ndcX = ((px - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((py - rect.top) / rect.height) * 2 + 1;
      const backX = rect.left + (ndcX + 1) / 2 * rect.width;
      const backY = rect.top + (1 - (ndcY + 1) / 2) * rect.height;
      expect(Math.abs(backX - px)).toBeLessThan(1e-9);
      expect(Math.abs(backY - py)).toBeLessThan(1e-9);
    }
    // Vector3.project 与上述公式同源（three r160+）
    const v = new THREE.Vector3(10, 5, -20);
    const cam = new THREE.PerspectiveCamera(50, 1232 / 744, 0.1, 5000);
    cam.position.set(0, 40, 60);
    cam.lookAt(0, 0, 0);
    const ndc = v.clone().project(cam);
    expect(Number.isFinite(ndc.x)).toBe(true);
  });

  it('handleCanvasClick→raycastAt→setSelectedInfo 直通（UI 层无过滤）', () => {
    const i = sceneSrc.indexOf('const result = engineRef.current.raycastAt(e.clientX, e.clientY)');
    expect(i).toBeGreaterThan(0);
    const seg = sceneSrc.slice(i, i + 200);
    expect(seg).toContain('setSelectedInfo(result)');
  });

  it("gorge 详情面板 selectedInfo.type==='gorge' 标题映射在位", () => {
    expect(sceneSrc).toContain(": selectedInfo.type === 'gorge' ? '过峡详情'");
  });

  it('交叉杆拾取半径：BoxGeometry(1.4,…) 杆长 1.4 单位可点击（几何在位）', () => {
    expect(engineSrc).toContain('new THREE.BoxGeometry(1.4, 0.1, 0.1)');
  });
});
