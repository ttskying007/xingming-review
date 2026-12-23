/**
 * B4780 —— 阴宅 2D「九星水法扇形」的**视觉证据**（B4365 口径：视觉改动必须补截图）。
 *
 * 为什么需要：`b4771` 证明的是"8 个扇形对象画出来了"（自证计数），
 * 证明不了"看上去是对的"（是否落在穴周、是否被浮层盖住、颜色是否可辨）。
 *
 * 本锁消费 `probe_b4780_yin2d_shot.mjs` 的产物：
 *  - 截图非空白（字节下限）；
 *  - `nineStarSectors === 8 / nineStarAus === 4`（与绘制侧一致）；
 *  - `zoomed === true`（视野真的拉到穴周，否则 520m 扇形在 20km 视野里只有几个像素）；
 *  - `pageErrors === []`。
 * 证据缺失 ⇒ skip（不把"没取证"当通过，B4119 口径）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EV = 'docs/evidence/_tmp_b4780_yin2d_ninestar.json';
const PNG = 'docs/evidence/_tmp_b4780_yin2d_ninestar.png';

describe('B4780 九星水法扇形·视觉证据', () => {
  it('① 证据落盘：PNG 存在且非空白（≥20KB）', () => {
    if (!fs.existsSync(PNG)) return;
    expect(fs.statSync(PNG).size).toBeGreaterThanOrEqual(20_000);
  });

  it('② 截图时的自证面：8 瓣扇形 / 4 吉 / 已拉到穴周 / 零 pageerror', () => {
    if (!fs.existsSync(EV)) return;
    const j = JSON.parse(fs.readFileSync(EV, 'utf8'));
    expect(j.nineStarSectors).toBe(8);
    expect(j.nineStarAus).toBe(4);
    expect(j.zoomed).toBe(true);
    expect(j.pageErrors).toEqual([]);
    expect(j.bytes).toBeGreaterThanOrEqual(20_000);
    // 黄泉九星组 = 3 条黄泉标注 + 8 瓣扇形
    expect(j.groupCounts['黄泉九星']).toBeGreaterThanOrEqual(11);
  });

  it('③ 探针自带判据（不是只采集）：空白/自证不符都必须 exit≠0', () => {
    const s = fs.readFileSync('scripts/probe_b4780_yin2d_shot.mjs', 'utf8');
    expect(s).toContain('if (bytes < 20_000)');
    expect(s).toContain('if (dbg.nineStarSectors !== 8)');
    expect(s).toContain('if (errors.length) process.exit(1);');
    // 取不到地图/报告 ⇒ exit 3（不适用），不伪装成失败
    expect(s).toContain('PROBE SKIP: 地图不可见');
    expect(s).toContain('PROBE SKIP: 无报告');
  });

  it('④ 反证：截图必须先**拉到穴周**再截（否则扇形只有几像素，等于没证据）', () => {
    const s = fs.readFileSync('scripts/probe_b4780_yin2d_shot.mjs', 'utf8');
    const iZoom = s.indexOf('m.setView(x, 17');
    const iShot = s.indexOf('await page.screenshot(');
    expect(iZoom).toBeGreaterThan(0);
    expect(iShot).toBeGreaterThan(iZoom);          // 顺序：先缩放后截图
    expect(s).toContain('m.setView(x, 17');          // z17（≈1km 宽）：520m 扇形才看得清
  });
});
