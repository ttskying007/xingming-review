/**
 * B3644 锁：取图期间**降载渲染**（60fps → ~10fps），取完立即恢复
 *
 * 依据（B3641：CDP 1ms 采样的 self time，13.3s 分析窗口）
 *   `C @ three-vendor` 1,716ms ／ engine-fengshui 打包函数 ~2.6s ／ `renderBufferDirect` 254ms
 *   → 3D 在持续 60fps 出帧，与瓦片取图/解码抢主线程：
 *     同一批 36 块"页面内直取" 457ms，分析期要 **5–12s**。
 * 处置（不碰动画观感的产品取舍，只消除"等图期间"的浪费）：
 *   `setRenderFpsCap(100)` 包住 `loadTilesBounded`，`finally` 成对恢复。
 *
 * 实机（同一探针，改前 → 改后）：
 *   · 12 块贴图 4,792ms → **4,244ms**；36 块 10,139ms → **7,462ms**
 *   · 分析后阶段长任务 87 次/4,627ms → **3 次/190ms**；长任务总时长 15–16s → **11.2s**
 *
 * 本锁 = 纯函数行为 + 引擎接线能力断言（引擎要 WebGL，node 里起不了真渲染）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { frameDelayMs } from '../../src/engine/fengshui/yin/render_throttle.ts';

const ENG = fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'yin', 'yin_terrain_3d_engine.ts'), 'utf8');

describe('B3644 降载渲染', () => {
  it('锁1：cap=0 时永不延迟（默认不改变观感）', () => {
    expect(frameDelayMs(1000, 999, 0)).toBe(0);
    expect(frameDelayMs(1000, 0, 0)).toBe(0);
  });

  it('锁2：cap 生效时按"距上次出帧"补足剩余间隔（不是丢帧）', () => {
    expect(frameDelayMs(1000, 900, 100)).toBe(0);   // 已满 100ms → 立刻出帧
    expect(frameDelayMs(1000, 950, 100)).toBe(50);  // 还差 50ms → 延后 50ms
    expect(frameDelayMs(1050, 1000, 100)).toBe(50);
    // 首帧（lastRenderAt=0）/ 时钟回拨：立刻出帧，别把动画冻住
    expect(frameDelayMs(1000, 0, 100)).toBe(0);
    expect(frameDelayMs(900, 1000, 100)).toBe(0);
  });

  it('锁3：引擎真的把 cap 包在取图前后（成对设置/恢复，且用 finally）', () => {
    expect(ENG).toContain('import { frameDelayMs }');
    expect(ENG).toContain('setRenderFpsCap(ms: number): number');
    const idx = ENG.indexOf('const prevCap = this.setRenderFpsCap(');
    expect(idx).toBeGreaterThan(-1);
    const block = ENG.slice(idx, idx + 400);
    expect(block).toContain('loadTilesBounded(');
    expect(block).toContain('.finally(() => this.setRenderFpsCap(prevCap))');
    // 反证：降载分支必须"延后补帧"，不许直接 return 丢弃这一帧（否则动画会冻住）
    const delayIdx = ENG.indexOf('const delay = frameDelayMs(');
    expect(delayIdx).toBeGreaterThan(-1);
    expect(ENG.slice(delayIdx, delayIdx + 200)).toContain('setTimeout(() => this.invalidate(), delay)');
    // 恢复时补一帧
    expect(ENG).toContain('if (this.renderFpsCapMs === 0) this.invalidate();');
  });
});
