/**
 * B4041 — **「反弓」必须是几何判据（凸面朝穴），不是距离比**
 *
 * 实测（2026-11-08）：秦始皇陵 / 北京 / 杭州西湖 / 广州 **4/4 地块、20/20 候选全部被判「水反弓」**，
 * 加上「明堂不纳气」（明堂未解析时 `area<=0` 恒真）⇒ 一律 `overallScore=40`「不宜立穴」，功能实质失效。
 *
 * 形法定义（《地理五诀》「反弓者，水弯而背穴」）：
 *   · 水**凹面**朝穴 = 环抱（吉）；· 水**凸面**朝穴 = 反弓（凶）；· 近似直水 = 不判反弓。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { detectWaterShape } from '../../src/engine/fengshui/yin/water_method';

const SRC = fs.readFileSync('src/engine/fengshui/yin/water_method.ts', 'utf8');

/** 造一条南北向、向 +经度方向弯出的水（弯曲深度 ≈ 弦长的 12%） */
function bowWater(outwardLngOffset: number, lat0 = 30, lng0 = 120): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 20; i += 1) {
    const t = i / 20;
    const sag = Math.sin(Math.PI * t) * outwardLngOffset; // 中段外弯
    pts.push([lat0 - 0.004 + t * 0.008, lng0 + sag]);
  }
  return pts;
}

describe('B4041 水形（反弓）几何判据', () => {
  /**
   * B4057 符号纠正后（同侧 = 凹面朝穴 = 环抱）：
   * 水沿南北走、中段向 +lng（东）弯出 ⇒ **凹面朝东**。
   *   · 穴在东侧 ⇒ 穴在弯内 ⇒ 凹面朝穴 ⇒ **环抱**（水抱穴）；
   *   · 穴在西侧 ⇒ 穴在弯外 ⇒ 凸面朝穴 ⇒ **反弓**。
   * （B4041b 当时把这两条写反了，靠 `b1227` 的物理构造对拍才抓出来。）
   */
  it('锁1（凹面朝穴 ⇒ 环抱）：水向东弯出，穴在东侧（弯内）', () => {
    const water = bowWater(0.0025); // ≈250m 弯曲
    const xue: [number, number] = [30, 120.0035];
    const r = detectWaterShape(water, xue);
    expect(r.shape).toBe('环抱');
    expect(r.scoreAdjustment).toBeGreaterThan(0);
  });

  it('锁2（凸面朝穴 ⇒ 反弓）：同一弯曲，穴放在弯曲**外侧**（西侧）', () => {
    const water = bowWater(0.0025);
    const xue: [number, number] = [30, 119.9985];
    const r = detectWaterShape(water, xue);
    expect(r.shape).toBe('反弓');
    // 罚分强度按 ratio 分档（severe −30 / 一般 −15）⇒ 只断方向，不钉具体档位
    expect(r.scoreAdjustment).toBeLessThan(0);
  });

  it('锁3（近似直水 ⇒ 不判反弓）：弯曲深度 < 弦长 5%', () => {
    const straight: [number, number][] = Array.from({ length: 21 }, (_, i) => [30 - 0.004 + (i / 20) * 0.008, 120] as [number, number]);
    const r = detectWaterShape(straight, [30, 120.02]);
    expect(r.shape).not.toBe('反弓');
  });

  it('锁4（源码契约）：反弓分支要求几何"凸面朝穴"（waterBacksXue）', () => {
    expect(SRC).toContain('waterBacksXue');
    // 结构：几何为主（waterBacksXue 分支独立判反弓），ratio 只在分支内调强度
    expect(SRC).toContain('} else if (waterBacksXue) {');
    expect(SRC).toContain('const severe = ratio >= REVERSE_THRESHOLD || ratio <= EMBRACE_THRESHOLD;');
    // 反证：不许再有"只看 ratio 就判反弓"的分支
    expect(SRC).not.toContain("} else if (ratio >= REVERSE_THRESHOLD) {\n    // 反弓无情");
  });

  it('锁6（闭合环不判反弓）：环形水体轮廓 首尾接近 ⇒ 按面状水处理，不判反弓', () => {
    // 造一个闭合环（首尾几乎重合，周长远大于首尾距）
    const ring: [number, number][] = [];
    for (let i = 0; i <= 40; i += 1) {
      const a = (i / 40) * Math.PI * 2;
      ring.push([30 + Math.sin(a) * 0.002, 120 + Math.cos(a) * 0.002]);
    }
    ring[40] = [...ring[0]] as [number, number];
    const r = detectWaterShape(ring, [30, 120.02]); // 穴在环外
    expect(r.shape).not.toBe('反弓');
    expect(r.scoreAdjustment).toBe(0);
    expect(r.description).toContain('面状水体');
  });

  it('锁5（明堂未解析不判破败）：collectVetoReasons 要求 mtResolved', () => {
    const ps = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
    expect(ps).toContain('mtResolved');
    expect(ps).toContain('if (mtResolved && ((mt!.area ?? 0) <= 0 || (mt!.openness ?? 0) < 15))');
  });
});
