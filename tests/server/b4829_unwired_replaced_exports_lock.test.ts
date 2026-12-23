import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/**
 * B4829 —— **「已被替代」的函数要么删、要么标 `@unwired`**（96 → 90）
 *
 * 现场：`dem_client.ts` 有 6 个零引用导出，其中 `clearDemCache` 的 docblock 写着
 * > 清空 DEM 瓦片库（**设置面板「清除本地缓存」入口调用**；含内存缓存）
 *
 * 而真相是：**B3002 起设置面板改走 `dem_cache_admin`**（零引擎依赖轻模块）：
 * ```ts
 * // src/utils/clear_cache.ts
 * import { clearGeoSpatialAdminCache, clearDemCacheAdmin } from '../engine/fengshui/dem_cache_admin';
 * await clearDemCacheAdmin();
 * ```
 * ⇒ 注释过期 + 函数成死代码（B3937「证据文档过期」的代码版）。
 *
 * 同批还有 `__clearOsmBundleHintsForTest`：`b4326` 只对源码做**字符串断言**
 * （`expect(SRC).toContain('export function __clearOsmBundleHintsForTest')`），**从未调用**
 * ⇒ 名字里的 `ForTest` 是假的（B4174 口径：钩子要么有测试用，要么不该导出）。
 */

const DEM = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
const TMP_EVID = path.join(os.tmpdir(), `b4829_unused_${process.pid}.json`);

function runUnused() {
  const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, UNUSED_EXPORT_FILE: TMP_EVID },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

describe('B4829 已被替代的导出标 @unwired', () => {
  it('① 6 个函数都标了 `@unwired` 且带批次号与原因', () => {
    const names = [
      'clearDemCache', 'getDemCacheStats', 'clearTerrainCache', 'clearTerrainCacheSync',
      'prefetchCityDEM', '__clearOsmBundleHintsForTest',
    ];
    for (const n of names) {
      const re = new RegExp(`\\/\\*\\*[\\s\\S]{0,600}?@unwired[\\s\\S]{0,400}?\\*\\/\\s*export\\s+(?:async\\s+)?function\\s+${n}\\b`);
      expect(re.test(DEM), `${n} 缺 @unwired docblock`).toBe(true);
    }
    // 原因里必须写批次号
    expect((DEM.match(/@unwired 已知未接线（B4829）/g) ?? []).length).toBeGreaterThanOrEqual(6);
  });

  it('② 过期的「设置面板调用」文案已改（不许再写成事实）', () => {
    expect(DEM).not.toContain('设置面板「清除本地缓存」入口调用；含内存缓存） */\nexport async function clearDemCache');
    // 新文案必须说明「B3002 起改走 dem_cache_admin」
    expect(DEM).toContain('B3002 起设置面板「清除本地缓存」改走 `dem_cache_admin`');
  });

  it('③ 反证：替代链真实存在（`clear_cache.ts` 用 `dem_cache_admin`）', () => {
    const cc = fs.readFileSync('src/utils/clear_cache.ts', 'utf8');
    expect(cc).toContain('clearDemCacheAdmin');
    expect(fs.existsSync('src/engine/fengshui/dem_cache_admin.ts')).toBe(true);
  });

  it('④ 反证：`__clearOsmBundleHintsForTest` 确实没被测试调用（只有字符串断言）', () => {
    const t = fs.readFileSync('tests/engine/fengshui/b4326_osm_merged_bundle_lock.test.ts', 'utf8');
    expect(t).toContain("toContain('export function __clearOsmBundleHintsForTest')");
    // 不许出现真实调用（`名字(` 后跟 `)` 或参数）
    expect(/__clearOsmBundleHintsForTest\s*\(\s*\)/.test(t)).toBe(false);
  });

  it('⑤ 棘轮：真零引用 ≤ 90，且 unwired-known = 6', () => {
    const j = runUnused();
    expect(j.unused).toBeLessThanOrEqual(90);
    expect(j.unwiredKnown).toBeGreaterThanOrEqual(6);
  });

  it('⑥ 基线三处**一致**（不写死数字：B4830 起还要继续降）', () => {
    const audit = fs.readFileSync('scripts/audit_unused_exports.mjs', 'utf8');
    const m = audit.match(/UNUSED_EXPORT_BASELINE \|\| (\d+)/);
    expect(m).not.toBeNull();
    const base = m![1];
    expect(fs.readFileSync('tests/server/b4016_unused_exports_lock.test.ts', 'utf8')).toContain(`toBeLessThanOrEqual(${base})`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain(`真零引用导出 ≤ ${base}`);
  });
});
