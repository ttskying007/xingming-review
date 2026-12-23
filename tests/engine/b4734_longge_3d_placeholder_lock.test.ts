/**
 * B4734 —— 3D 龙格"未定"也要有图形（与 2D B4731 对齐）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const E3 = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

describe('B4734 3D 龙格未定占位', () => {
  it('① 未定分支画灰环 + 标签，并计数', () => {
    const s = fs.readFileSync(E3, 'utf8');
    expect(s).toContain('B4734');
    expect(s).toContain("'龙格·未定（枝脚样本不足）'");
    expect(s).toContain("type = 'longge_unresolved'");
    expect(s).toContain('layerCounters.longgeUnresolvedMarks');
  });

  it('② 判定必须挂在 buildDragonDeepFeatures 里（主重建链，增量/首次都走）', () => {
    const s = fs.readFileSync(E3, 'utf8');
    // 用**行号**比较（char offset 与"多少行"不是一回事）
    const lines = s.split(String.fromCharCode(10));
    const iLine = lines.findIndex((l) => l.includes('B4734'));
    let fnLine = -1;
    for (let k = iLine; k >= 0; k -= 1) if (lines[k].includes('private buildDragonFeatureMarks')) { fnLine = k; break; }
    expect(iLine).toBeGreaterThan(0);
    expect(fnLine).toBeGreaterThan(0);
    expect(iLine - fnLine).toBeLessThan(600);
  });

  it('③ 自证白名单收录（巡检能看到）', () => {
    const s = fs.readFileSync('server/routes/ops_selfcheck.ts', 'utf8');
    expect(s).toContain("'longgeUnresolvedMarks'");
  });
});
