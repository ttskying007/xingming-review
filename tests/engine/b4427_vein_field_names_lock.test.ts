/**
 * B4427 —— 探针读的字段名**必须在投影里**（本仓第 5、6 次栽在同一处）
 *
 * 现场：新探针 `probe_b4427_tomb_vein_distance.mjs` 第一版读
 * `vein.meanElevationPercentile`（分位列**全 0.000**）与 `vein.isMain`（主脉永不显示）。
 * `dumpKeys` 一看：`details.dragonVeins[]` 的实际键是
 * `path/level/strength/ridgeContinuity/sinuosity/pathFidelity/turnPoints/strengthGrade/veinType/
 *  gorges/gorgeWidthRatio/kaizhangAngle/pathLength/lengthMeters` —— **两个字段都不存在**。
 *
 * 教训：字段名猜错不会报错，只会静默给出 0 / false（比崩掉更难发现）。
 *
 * 判据：
 *  ① 探针源码里**不许**出现 `meanElevationPercentile` / `isMain` 这两个不存在的键；
 *  ② 探针实际读取的键（`level` / `strength` / `lengthMeters` / `path`）**必须**在引擎投影里；
 *  ③ 证据文件里每行都有 `nearestVeinM` 与 `nearestVeinLevel`（不是 undefined）；
 *  ④ **反证**：投影清单本身必须非空且含 `path`（否则本锁会"因为什么都没读到"而通过）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE_RAW = fs.readFileSync('scripts/probe_b4427_tomb_vein_distance.mjs', 'utf8');
const ENGINE = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
/** 剥注释：注释里记录"曾经读错哪个字段"是好事，判据只看**代码行**（B3905/B4098 同族） */
const stripComments = (src: string) => src
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .split(String.fromCharCode(10)).map((l) => l.replace(/(^|\s)\/\/.*$/, '$1')).join(String.fromCharCode(10));
const PROBE = stripComments(PROBE_RAW);
/**
 * 龙脉投影块：B4070 起是「展开 + 黑名单」（`...rest`），字段名来自 `DragonVein` **接口**，
 * 所以"字段在不在"要查 `types.ts` 的接口，而不是投影里的列举行。
 */
const TYPES = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');
const ifStart = TYPES.indexOf('export interface DragonVein {');
const IFACE = ifStart >= 0 ? TYPES.slice(ifStart, TYPES.indexOf('}', ifStart) + 1) : '';

describe('B4427 龙脉投影字段名', () => {
  it('① 探针不许引用不存在的字段', () => {
    expect(PROBE).not.toContain('meanElevationPercentile');
    expect(PROBE).not.toContain('isMain');
  });

  it('② 探针读取的键必须在 `DragonVein` 接口里（投影是 ...rest 展开）', () => {
    expect(IFACE.length).toBeGreaterThan(100);
    // 接口字段（投影 ...rest 原样透出）
    for (const key of ['level', 'strength', 'path']) {
      expect(IFACE, `接口缺 ${key}`).toContain(key);
      expect(PROBE, `探针没读 ${key}`).toContain(key);
    }
    // `lengthMeters` 不在接口里，是**投影里现算**的（B1586 米制脉长）—— 要单独查投影
    expect(PROBE).toContain('lengthMeters');
    expect(ENGINE).toContain('lengthMeters: Math.round(pathLengthMeters(');
  });

  it('④ 反证：投影必须用 `...rest` 展开且只排除 pathFull（白名单会再次漏字段）', () => {
    const at = ENGINE.indexOf('const { pathFull: _pathFull, ...rest } = v;');
    expect(at).toBeGreaterThan(-1);
    const block = ENGINE.slice(at, at + 900);
    expect(block).toContain('...rest');
    expect(block).toContain('path: v.path');
    expect(block).toContain('lengthMeters');
  });

  it('③ 证据（若存在）每行都带最近龙脉距离与层级', () => {
    const f = 'docs/evidence/_tmp_b4427_tomb_vein_distance.json';
    if (!fs.existsSync(f)) return; // 证据未生成时本项不判（有 ②④ 兜底）
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(Array.isArray(d.rows)).toBe(true);
    expect(d.rows.length).toBeGreaterThan(0);
    for (const r of d.rows) {
      expect(typeof r.nearestVeinM).toBe('number');
      expect(['main', 'branch', 'sand']).toContain(r.nearestVeinLevel);
    }
  });
});
