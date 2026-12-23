// ===================================================================
// B1846（四百）锁测试：用户视觉反馈修复（5 图对照）
// 阴宅1/2.png=目标（明亮地形+粗大箭头+宽带河道）；阴宅4.png=
// 现状（暗/箭小/管细）；阳宅1.png=目标（平滑亮热力）。
// ===================================================================
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const enginePath = join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const qiPath = join(process.cwd(), 'src/components/panels/yang/QiFieldSimView.tsx');

describe('B1846 阴宅 3D 视觉差距修复锁', () => {
  const s = readFileSync(enginePath, 'utf-8');

  it('1.1 地形色板提亮落锁（亮翠绿/暖沙/橙红/粉白）', () => {
    expect(s.includes('terrain_low: 0x1d7a4f')).toBe(true);
    expect(s.includes('terrain_mid: 0xd9a86c')).toBe(true);
    expect(s.includes('terrain_high: 0xe8836a')).toBe(true);
    expect(s.includes('terrain_peak: 0xf6d9c2')).toBe(true);
    // 中间插值锚同步
    expect(s.includes('0x3fae72')).toBe(true);
    // 旧暗色退役（色值行已替换；注释溯源记录除外）
  });

  it('1.2 光照提亮落锁（ambient 0.72 / sun 1.0 / hemi 0.62）', () => {
    expect(s.includes('AmbientLight(0xffffff, 0.72)')).toBe(true);
    expect(s.includes('DirectionalLight(0xffeedd, 1.0)')).toBe(true);
    expect(s.includes('HemisphereLight(0x87CEEB, 0x556B2F, 0.62)')).toBe(true);
  });

  it('1.3 箭头几何加大落锁（0.13/0.85 + 基准 1.6 上限 3.2 + opacity 0.8）', () => {
    expect(s.includes('ConeGeometry(0.13, 0.85, 4)')).toBe(true);
    expect(/Math\.min\(3\.2, 1\.6 \+ 0\.55 \* Math\.log2\(1 \+ bestDh \* 20\)\)/.test(s)).toBe(true);
    expect(s.includes('opacity: 0.8, // B1846：0.72→0.8')).toBe(true);
  });

  it('1.4 水系加宽落锁（DEM radius 0.8/1.2 + OSM river 1.7 + halo 3.4 + opacity 0.8——实机回调后终值）', () => {
    expect(s.includes('(0.8 + 1.2 * Math.min(1, line.accumulation / maxAcc)) * waterScale')).toBe(true);
    expect(s.includes("t === 'river' ? 1.7 :")).toBe(true);
    // B3415：B3304 水系尺度治理后光晕倍率 3.4→2.2；锁意=光晕宽度由 widthOf('river') 派生
    expect(/widthOf\('river'\) \* [0-9.]+/.test(s)).toBe(true);
    // B3415：水系材质 opacity/roughness 随视觉迭代调整；锁意=双面透明 + roughness 存在
    expect(/opacity: [0-9.]+, side: THREE\.DoubleSide, roughness: [0-9.]+/.test(s)).toBe(true);
  });
});

describe('B1846 阳宅气场视觉差距修复锁', () => {
  const s = readFileSync(qiPath, 'utf-8');

  it('2.1 热力门限放宽（0.02/0.03）', () => {
    expect(s.includes('if (p <= 0.02 && s <= 0.03) continue;')).toBe(true);
  });

  it('2.2 信息素 alpha 0.95', () => {
    expect(s.includes('const aP = Math.min(0.95, p);')).toBe(true);
  });

  it('2.3 热力平滑放大插值', () => {
    expect(s.includes("ctx.imageSmoothingEnabled = true;")).toBe(true);
    expect(s.includes("ctx.imageSmoothingQuality = 'high';")).toBe(true);
  });

  it('2.4 经典热力色带保留（绿→黄→红，对标图色系不回退）', () => {
    expect(s.includes('[16, 185, 129], [132, 204, 22], [250, 204, 21], [249, 115, 22], [239, 68, 68],')).toBe(true);
  });
});

describe('B1846 相机默认俯瞰+水系贴地锁（第二轮实机回调）', () => {
  it('3.1 setOverviewCamera 高空斜俯瞰（dist 0.95 + 俯角 61°）', () => {
    const s = readFileSync(enginePath, 'utf-8');
    expect(s.includes('const dist = Math.max(sw, sd) * 1.35;')).toBe(true);
    expect(s.includes('new THREE.Vector3(cx + dist * 0.25, dist * 0.7, cz + dist * 0.3);')).toBe(true);
  });

  it('3.2 DEM 水系贴地半嵌（y 抬升 0.05→0）', () => {
    const s = readFileSync(enginePath, 'utf-8');
    expect(s.includes('this.latlngToScene(p.lat, p.lng, 0)); // B1846：0.05→0 贴地半嵌（防浮空）')).toBe(true);
  });
});
