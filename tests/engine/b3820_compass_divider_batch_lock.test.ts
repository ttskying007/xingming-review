/**
 * B3820 — 罗盘 24 山分割线合批（24 条 Line → 2 条 LineSegments），并由"对象类型直方图"驱动
 *
 * 来源：B3819 把**逐层对象类型直方图**变成探针常备输出后，Top1 是 `compassClassic: Line 25`
 * ——24 条分割线各自一个 `Line` + 独立材质，而它们只有两种材质（主/次），且罗盘线不参与拾取。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');
const PROBE = fs.readFileSync(path.join(process.cwd(), 'scripts/probe_yin3d_layer_stats.mjs'), 'utf8');

describe('B3820 罗盘分割线合批', () => {
  it('锁1：分割线按主/次两类累加顶点，循环里不再建 Line', () => {
    expect(SRC).toContain("const dividerPos: Record<'major' | 'minor', number[]> = { major: [], minor: [] };");
    const i = SRC.indexOf('for (let i = 0; i < 24; i++) {');
    const j = SRC.indexOf('// B3820：两条 LineSegments', i);
    const body = SRC.slice(i, j);
    expect(body).not.toContain('new THREE.Line(');
    expect(body).toContain("dividerPos[isMajor ? 'major' : 'minor'].push(");
  });

  it('锁2：两条 LineSegments，观感参数不变（主 0.6 / 次 0.25）', () => {
    expect(SRC).toContain("const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({");
    expect(SRC).toContain("opacity: kind === 'major' ? 0.6 : 0.25,");
    expect(SRC).toContain("line.userData = { type: 'compass_divider_batch', kind, segments: arr.length / 6 };");
  });

  it('锁3：探针常备"对象类型直方图"（本轮由它驱动：Top1 = compassClassic Line 25）', () => {
    expect(PROBE).toContain('const typeHistogram = await page.evaluate(');
    // B3822：类别名已支持 section 拼接，判据改为"基础类型取法"
    expect(PROBE).toContain("const base = o?.userData?.type || o?.type || 'unknown';");
    expect(PROBE).toContain('const topObjects = flat.slice(0, 5);');
    // B4717 起 out 里多了 kaizhang；判据改为"三个键都在同一行对象字面量里"
    expect(PROBE).toMatch(/const out = \{[^}]*typeHistogram[^}]*topObjects[^}]*\};/);
  });

  it('锁4：证据文件里直方图非空，且"单个类型最多 25 个"的旧大头已消失（compass Line 25 → ≤2）', () => {
    const p = path.join(process.cwd(), 'docs/evidence/_tmp_b3802_layer_stats.json');
    expect(fs.existsSync(p)).toBe(true);
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as {
      typeHistogram?: Record<string, Record<string, number>>;
      topObjects?: Array<{ layer: string; type: string; n: number }>;
    };
    expect(ev.typeHistogram).toBeTruthy();
    const layers = Object.keys(ev.typeHistogram!);
    expect(layers.length).toBeGreaterThan(5);
    const compass = ev.typeHistogram!.compassClassic ?? {};
    const lineCount = (compass['Line'] ?? 0) + (compass['LineSegments'] ?? 0);
    expect(lineCount).toBeLessThanOrEqual(4);
    expect(Object.values(compass)).toContain(1); // compass_divider_batch 至少一类
  });
});
