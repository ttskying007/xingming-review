/**
 * B1202 永久锁：阳宅室内热力密度场对标用户参考图1——
 * 信息素驻留层由青白热色改为经典热力色带（低=绿→黄→橙→高=红）。
 * 功能底座（半拉格朗日流体+黏菌信息素+气口+采光/九宫）R2b 已有，本批只收敛视觉色带。
 */
import { describe, it, expect } from 'vitest';

const SRC = require('fs').readFileSync(
  'src/components/panels/yang/QiFieldSimView.tsx', 'utf-8',
).replace(/\r\n/g, '\n');

describe('B1202 源码锁（信息素经典热力色带）', () => {
  it('① densityHeatColor 色带：绿→黄绿→黄→橙→红 4 段插值', () => {
    expect(SRC).toContain('const DENSITY_STOPS: Array<[number, number, number]> = [');
    expect(SRC).toContain('[16, 185, 129], [132, 204, 22], [250, 204, 21], [249, 115, 22], [239, 68, 68],');
    expect(SRC).toContain('function densityHeatColor(v: number)');
  });

  it('② 信息素主层渲染接入 densityHeatColor（替换旧青白 (200,255,235) 直插）', () => {
    expect(SRC).toContain('const [hr, hg, hb] = densityHeatColor(p);');
    expect(SRC).not.toContain('r += (200 - r) * aP;');
  });

  it('③ 对标登记注释（诚实化：色带对标参考图1）', () => {
    expect(SRC).toContain('B1202 信息素密度经典热力色带（用户参考图1 对标）');
  });
});
