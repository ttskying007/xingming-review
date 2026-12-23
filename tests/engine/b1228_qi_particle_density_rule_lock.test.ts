/**
 * B1228 永久锁：寻龙视图龙气粒子密度形法调制。
 * 用户反馈：粒子密度十分平均，未按规则/转向计算。
 * 根因：buildQiParticles 每条脉固定 60 粒等距撒放（t=j/60），密度与
 * 弧长/脉级/转折完全无关；updateQiParticles 匀速推进无转向驻留。
 * 修复（形法口径）：
 *  ① 长度权重：干龙长远气盛 → 弧长∝粒子数；
 *  ② 脉级权重：主脉 1.0 / 支脉 0.55（气随脉级递减）；
 *  ③ 转折加密：过峡/束咽/转向处「气聚转折」→ 按 1+3×转角率 权重 CDF 非均匀撒放；
 *  ④ 转向减速：行气至转折驻留 → 速度×(1-0.6×转角率)。
 * 总规模不变（60×脉数预算重分配），防性能回退。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8')
  .replace(/\r\n/g, '\n');

describe('B1228 龙气粒子密度形法调制锁', () => {
  it('① 旧均匀撒放已废除：不再按 j/particlesPerPath 等距取点', () => {
    expect(SRC).not.toContain('const t = j / particlesPerPath;');
  });

  it('② 长度+脉级权重：curveLength × (main 1.0 / branch 0.55)', () => {
    expect(SRC).toContain('this.qiPathMeta.push({ level: vein.level, curveLength: curve.getLength() });');
    expect(SRC).toContain("(meta?.level === 'main' ? 1.0 : 0.55)");
  });

  it('③ 转折加密：转角率权重 1+3×(θ/π) + CDF 反演非均匀采样', () => {
    expect(SRC).toContain('tw[j] = 1 + 3 * (theta / Math.PI);');
    expect(SRC).toContain('const cdf = new Float32Array(tw.length);');
    expect(SRC).toContain('const target = ((j + 0.5) / quota) * totalW;');
  });

  it('④ 转向减速驻留：速度×(1-0.6×转角率)', () => {
    expect(SRC).toContain('const localSpeed = speed * (1 - 0.6 * turn);');
  });

  it('⑤ 配额制元数据管线：counts/offsets 与 qiPaths 同步、清理点同步', () => {
    expect(SRC).toContain('private qiPathCounts: number[] = [];');
    expect(SRC).toContain('private qiPathOffsets: number[] = [];');
    // dispose/清理处同步（防重建后旧配额错位）
    expect(SRC).toContain('this.qiPathMeta = [];');
    expect(SRC).match(/this\.qiPaths = \[\];\n    this\.qiPathMeta = \[\];\n    this\.qiPathCounts = \[\];\n    this\.qiPathOffsets = \[\];/);
  });

  it('⑥ 兜底一致性：update 端 counts 长度不匹配时回退均匀 60（防御重建竞态）', () => {
    expect(SRC).toContain('? this.qiPathCounts : this.qiPaths.map(() => 60)');
  });
});
