import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3340 — 阴宅 3D 五要素实机复检（B3315 后周期回归）证据锁
 *
 * 实机证据：docs/_b3340_evidence.json + docs/_b3340_yin3d.png
 * 探针（可复用）：scripts/probe_yin3d_3d_recheck.mjs
 *  配方要点（MEMORY.md B2861 修正版 + B3060 增量）：
 *   - 历史名墓下拉须 `button[role="combobox"]` + hasText 过滤（第一个 combobox 是城市选择器）
 *   - 🐲 寻龙 disabled 绑定 hasDem（DEM 挂载）→ 等 enabled 再点
 *   - qi 首读瞬态（早期 4000 平台态）→ 轮询至 >8000 稳态
 *   - 道路图层键名 roads（非 road）
 *
 * 基线（与 B3315 逐字一致）：qi 8754 / wind 2588 / exag 2.5 / 四层速度 1 / 22 层 / 0 pageerror
 * 龙真伪：真（90%）· 入首直龙（85%）· 裁断 真
 */

const EV = JSON.parse(readFileSync(join(__dirname, '../../docs/_b3340_evidence.json'), 'utf8'));
const PROBE = readFileSync(join(__dirname, '../../scripts/probe_yin3d_3d_recheck.mjs'), 'utf8');

describe('B3340 阴宅 3D 五要素实机复检（证据锁）', () => {
  it('锁1：五要素数值与 B3315 基线逐字一致（qi/wind/exag/四层速度）', () => {
    expect(EV.debug.qiArrowCount).toBe(8754);
    expect(EV.debug.windArrowCount).toBe(2588);
    expect(EV.debug.exaggeration).toBe(2.5);
    expect(EV.speedFields).toEqual({ water: 1, qi: 1, wind: 1, dragon: 1 });
  });

  it('锁2：22 个图层齐备且水系可见', () => {
    expect(EV.debug.layerKeys.length).toBe(22);
    for (const k of ['terrain', 'dragonVeins', 'xuePoints', 'water', 'roads', 'windField', 'qiArrows']) {
      expect(EV.debug.layerKeys).toContain(k);
    }
    expect(EV.debug.waterVisible).toBe(true);
  });

  it('锁3：龙真伪角标真（90%）·入首直龙（85%）·裁断 真；零 pageerror', () => {
    const lines = EV.dragonLines.join('\n');
    expect(lines).toContain('真（90%）');
    expect(lines).toContain('入首直龙');
    expect(lines).toContain('裁断：真');
    expect(EV.pageerrorCount).toBe(0);
  });

  it('锁4：探针配方锚点仍在（防配方回退，B3060/B2861 教训）', () => {
    expect(PROBE).toContain("hasText: '选择历史名墓'");
    expect(PROBE).toContain('isEnabled()');
    expect(PROBE).toContain('qi > 8000');
    expect(PROBE).toContain("xmsy_license_token");
  });
});
