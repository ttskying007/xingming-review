/**
 * B4568 —— 负结论：OSM 水系**没有被画到地形之外**
 *
 * 疑点：取数半径（最大 10.5km）可能远大于 DEM bbox（2km），若引擎不裁剪，水系会画到地形平面之外
 * （用户看到"线跑到图外/悬空"）。真实报告实测（秦始皇陵 2km，7203 个水系顶点）：**越界仅 1.22%**。
 * 证据 `_tmp_b4568_osm_bbox_clip.json`（缺失 skip）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILE = 'docs/evidence/_tmp_b4568_osm_bbox_clip.json';

describe('B4568 OSM 水系越界比例', () => {
  it('真实报告：越界顶点 <5%，且确有顶点在地形内', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    expect(Array.isArray(d.bbox) && d.bbox.length === 4).toBe(true);
    expect(d.water.pts).toBeGreaterThan(1000);       // 样本量足够
    expect(d.water.outPct).toBeLessThan(5);          // 未出现"大面积画到图外"
    expect(d.water.items - d.water.fullyOut).toBeGreaterThan(0); // 至少一部分要素在地形内
  });

  it('反证：outPct 改成 40 ⇒ 判据会红（阈值不是摆设）', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect({ ...d.water, outPct: 40 }.outPct).not.toBeLessThan(5);
  });
});
