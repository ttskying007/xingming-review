// B1848 热力图模式落锁：QiFieldSimView heatmap 图层 + 连续径向热力渲染 + 浅底
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const SRC = readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf-8');

describe('B1848 阳宅气场·热力图模式（对标用户目标图「阳宅1」）', () => {
  it('图层开关：heatmap 加入 layers 状态且默认 false（CFD 语言不变）', () => {
    expect(SRC).toContain('heatmap: false');
    expect(SRC).toContain('<Toggle k="heatmap" label="热力图"');
  });

  it('浅底切换：#f2f1ec（热力图模式）vs #0a0a18（CFD 默认）', () => {
    expect(SRC).toContain("ctx.fillStyle = layers.heatmap ? '#f2f1ec' : '#0a0a18'");
    expect(SRC).toContain("background: layers.heatmap ? '#f2f1ec' : '#0a0a18'");
  });

  it('连续径向热力渲染：径向渐变叠加半径 1.6 格 + 高饱和回调落锁', () => {
    expect(SRC).toContain('layers.heatmap');
    expect(SRC).toContain('createRadialGradient');
    expect(SRC).toContain('Math.max(6, cw * 1.6)');
    expect(SRC).toContain('const a0 = Math.min(0.62, v * 0.95)');
    // 绿→黄→红色带（低绿高红）
    expect(SRC).toContain('(t - 0.35) / 0.65');
  });

  it('热力图模式禁用粒子/箭头/拖尾层（对标目标图纯热力形态）', () => {
    expect(SRC).toContain("if (!layers.heatmap && layers.pheromone && frame) {");
    expect(SRC).toContain("if (!layers.heatmap && layers.water) {");
    expect(SRC).toContain("if (!layers.heatmap && layers.speed && frame) {");
    expect(SRC).toContain("if (!layers.heatmap && layers.particles && frame && playing) {");
    expect(SRC).toContain('if (layers.heatmap) return; // B1848：热力图模式跳过 CFD 像素块');
  });

  it('B1846 既有参数不回退（门限/alpha/平滑）', () => {
    expect(SRC).toContain('if (p <= 0.02 && s <= 0.03) continue;');
    expect(SRC).toContain('ctx.imageSmoothingEnabled = true');
    expect(SRC).toContain("ctx.imageSmoothingQuality = 'high'");
  });
});
