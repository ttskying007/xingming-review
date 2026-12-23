/**
 * B4365 —— B4364（尾迹按跨度补偿）的**截图证据**
 *
 * 数字只能证明"发出去的粒子变多了"（1372→3430），不能证明"看上去不稀"。
 * 本探针把 3D 画布单独截一张（不含左侧工具条），人可以直接看：
 * `docs/evidence/_tmp_b4365_trails_秦始皇陵.png`（实测 815KB，20.1km，particles 3430）。
 *
 * 判据（会自己红）：
 *  - `pageErrors` 非空 ⇒ exit 1；
 *  - `particles <= 0` ⇒ exit 1（尾迹层没画出来）；
 *  - 截图 < 20KB ⇒ exit 1（多半截到了空白页/纯色）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SCRIPT = 'scripts/probe_b4365_trails_shot.mjs';
const SRC = fs.readFileSync(SCRIPT, 'utf8');

describe('B4365 尾迹截图证据', () => {
  it('① 脚本：产出 png + 同名 json，字段覆盖"跨度/倍率/粒子/对象"，并带三条自红判据', () => {
    expect(SRC).toContain('_tmp_b4365_trails_');
    expect(SRC).toContain('flowTrailSpanKm');
    expect(SRC).toContain('flowTrailDensityMul');
    expect(SRC).toContain('flowTrailParticles');
    // 三条自红判据
    expect(SRC).toMatch(/pageErrors\.length > 0/);
    expect(SRC).toMatch(/evidence\.particles > 0/);
    expect(SRC).toMatch(/evidence\.bytes < 20000/);
    // 只截 3D 画布（否则密度对比会被左侧工具条污染）
    expect(SRC).toContain('renderer?.domElement');
    // B4367：范围档位开关（5km/10km/20km/40km），且必须在选名墓**之前**点击
    expect(SRC).toContain("'--range'");
    expect(SRC).toContain('边长约${RANGE}');
  });

  /**
   * B4367：证据现在有**两档**（默认 20km / `--range 5km`）。两档都要自洽：
   *  - 默认：spanKm>19、densityMul=2.5、particles>1000；
   *  - 5km：spanKm≈5、densityMul=2.5（**在 5km 就触顶**，如实记录）、particles>1000、水系路径随范围变小。
   */
  it('② 证据（若已生成）：两档都自洽（20km / 5km），截图 >20KB，pageErrors 为空', () => {
    const dir = 'docs/evidence';
    if (!fs.existsSync(dir)) return;
    const files = fs.readdirSync(dir).filter((f) => /^_tmp_b4365_trails_.*\.json$/.test(f));
    if (files.length === 0) return;    // 首次未跑探针时跳过
    for (const f of files) {
      const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      expect(j.pageErrors).toEqual([]);
      expect(j.bytes).toBeGreaterThan(20000);
      expect(fs.existsSync(j.screenshot)).toBe(true);
      expect(j.particles).toBeGreaterThan(1000);
      if (String(j.range).includes('5km')) {
        expect(j.spanKm).toBeGreaterThan(4.5);
        expect(j.spanKm).toBeLessThan(5.5);
        expect(j.densityMul).toBe(2.5);          // 补偿在 5km 处饱和（诚实记录）
      } else {
        expect(j.spanKm).toBeGreaterThan(19);
        expect(j.densityMul).toBe(2.5);
      }
    }
  });

  it('③ 反证：脚本里"截图太小也判失败"（否则一张空白图会被当成证据）', () => {
    expect(SRC).toMatch(/bytes < 20000/);
    expect(SRC).toContain('process.exit(bad ? 1 : 0)');
  });
});
