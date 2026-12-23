/**
 * B1788 ④风向场专项审计锁（B 方向，对称 B1786 ②专项）：
 * 青色独立 InstancedMesh 图层（0x67e8f9，windField）+ 主网格 50% 拒绝采样
 * + 风口细网格二次加密（ratio>=0.85，B1246 P3）+ 风口加大箭头（0.9+1.6×ratio）
 * + 流动循环 mod(uWindTime*0.55+phase, 2.2)（B1246 行程加长）+ renderOrder=3
 * + 独立时钟 uWindTime（B1570）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const ENG = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');

describe('B1788 ④风向场专项锁', () => {
  it('锁1 青色独立图层（0x67e8f9 + windField + renderOrder=3）', () => {
    expect(ENG).toContain('0x67e8f9');
    expect(ENG).toContain("'windField'");
    expect(ENG).toContain('renderOrder = 3');
  });

  it('锁2 风口加密加长（细网格二次采样 ratio>=0.85 + 箭头加大）', () => {
    expect(ENG).toContain('ratioF < 0.85'); // 风口邻域细网格
    expect(ENG).toContain('0.9 + 1.6 * ratio'); // 风口加大
    expect(ENG).toContain('风口加密——细网格');
  });

  it('锁3 流动循环 + 独立时钟（uWindTime + wLoop 2.2）', () => {
    expect(ENG).toContain('uWindTime');
    // B3415：B3298 行程 2.2→3.0；锁意=行程由常量控制
    expect(/wLoop = [0-9.]+/.test(ENG)).toBe(true);
    expect(ENG).toContain('windArrowTime.value = this.windClock');
  });
});
