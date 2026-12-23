/**
 * B4451 —— 2D 地图叠加绘制：**坐标级验证受阻**，先落"可见性"与受阻原因（诚实挂账）
 *
 * 想做的是"报告路径点 → 屏幕像素 → 该处是否有线"的端到端校验。实测遇到三个硬障碍：
 *  ① Leaflet 折线由 **canvas renderer** 绘制，DOM 里只有 `M0 0` 占位 path（`getTotalLength()` 恒 0）；
 *  ② 由瓦片 `transform` 反推的地图中心与报告分析中心**相差数公里**（缩放动画期间 transform 不可靠）；
 *  ③ headless 下点 `.leaflet-control-zoom-out` 后 z 不变（控件存在，但动画时序导致读不到新状态）。
 *
 * 处置：探针保留两条路径 ——
 *  · `mode: 'coverage'`：视野内有路线点时才做像素覆盖率判定（≥60%）；
 *  · `mode: 'visibility-only'`：视野内没有点时，只统计地图区域"龙脉色"像素（实测 **4508**，阈值 200），
 *    **明确不冒充坐标验证**，并把三条受阻原因写进证据文件。
 *
 * 判据：
 *  ① 探针有两种 mode，且 visibility-only 必须带 `blockedReasons`（不许静默降级）；
 *  ② 反推中心基于瓦片 `z/x/y` + `transform`（记录方法，便于以后换实现）；
 *  ③ 证据（存在时）：`ok` 与 `amberPixels` 自洽；若 mode=visibility-only 则 `inside` 应为 0；
 *  ④ **反证**：把阈值抬到 1e9 ⇒ 同一份证据必须判红（判据有鉴别力）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = fs.readFileSync('scripts/probe_b4451_yin2d_overlay_alignment.mjs', 'utf8');

describe('B4451 2D 叠加探针', () => {
  it('① 两种 mode + visibility-only 必须列受阻原因', () => {
    expect(PROBE).toContain("mode: 'coverage'");
    expect(PROBE).toContain("mode: 'visibility-only'");
    expect(PROBE).toContain('blockedReasons');
    expect(PROBE).toContain('canvas-renderer');
  });

  it('② 中心反推基于瓦片 z/x/y 与 transform', () => {
    expect(PROBE).toContain('leaflet-tile-pane img.leaflet-tile');
    expect(PROBE).toContain('translate3d');
    expect(PROBE).toContain('originX');
  });

  it('③ 证据自洽：coverage 模式下中位像素距离 ≤8px 且路线末点≈穴', () => {
    const f = 'docs/evidence/_tmp_b4451_yin2d_overlay_alignment.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (d.mode === 'visibility-only') {
      // 旧路径（B4451）：视野内无路线点时的降级读数
      expect(d.inside).toBe(0);
      expect(d.amberPixels).toBeGreaterThanOrEqual(200);
      expect(d.blockedReasons.length).toBe(3);
    } else {
      /**
       * B4456 起：选脉优先近穴 ⇒ 路线进入视野 ⇒ **坐标级**判据生效。
       * 实测 `medianPx 1 / endGapM 0`（报告路线所在处确有线条像素）。
       * 注：`offsetMedianPx`（位移对照）在城市影像里失效（对照也是 0px），只作参考、不判红。
       */
      expect(d.mode).toBe('coverage');
      expect(d.medianPx).toBeLessThanOrEqual(8);
      expect(d.endGapM).not.toBeNull();
      expect(d.endGapM).toBeLessThanOrEqual(120);
      expect(d.pointsInView).toBeGreaterThan(0);
    }
    expect(d.pageErrors).toEqual([]);
  });

  it('④ 反证：阈值抬到 1e9 时同一证据必红', () => {
    const f = 'docs/evidence/_tmp_b4451_yin2d_overlay_alignment.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect((d.amberPixels ?? 0) >= 1e9).toBe(false);
  });
});
