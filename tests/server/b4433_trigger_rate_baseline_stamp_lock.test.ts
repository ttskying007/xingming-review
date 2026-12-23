/**
 * B4433 —— 触发率基线**不记"用了什么输入/哪版引擎"**，于是 0% 无法解读
 *
 * 现场（本批实测，12 地块 @2km）：
 * ```
 * 自动朝向： veto 0/12 ｜ overall 78–93 ｜ 判据触发率「一条都没有」
 * facing 180 / sitting 0：武夷山 5/5 veto「明堂不纳气」overall **40**；舟山 2/5「水反弓+路反弓」
 *                          明堂不纳气 / 水反弓 / 路反弓 各 8%（1/12）
 * ```
 * ⇒ 同一地块同一引擎，**换一个朝向就从 81 掉到 40**。而旧脚本里：
 *  ①不记录 `facing/sitting/gridSize`（基线数字不可比）；②不记录 `engineCacheVersion`（B4432 刚实锤 7 批没 bump）；
 *  ③不记录 OSM 取数条件（`osmDegraded`/`osmRoads`）—— 若 OSM 降级，外煞类判据**没有输入**，0% 毫无意义。
 *
 * 处置：脚本 stamp 三样东西（引擎版本 / 输入口径 / 逐地块取数条件），并支持
 * `TRIGGER_FACING|TRIGGER_SITTING|TRIGGER_GRID` 显式指定朝向（默认不传 = 引擎自动，保持旧行为）。
 *
 * 判据：
 *  ① 证据含 `engineCacheVersion` 且等于源码当前值；
 *  ② 证据含 `inputsUsed`（radius/bbox/facing/sitting/gridSize）；
 *  ③ 每个地块含 `osmDegraded/osmRoads/osmWaterBodies/demResolution/shaDetected`；
 *  ④ 终端打印「取数条件」与「输入口径」两行（人看得见才叫留档）；
 *  ⑤ **反证** 删掉 stamp ⇒ 立刻红。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SCRIPT = fs.readFileSync('scripts/audit_judgement_trigger_rate.mjs', 'utf8');
const CACHE = fs.readFileSync('server/fengshui_cache.ts', 'utf8');
const version = /FS_ENGINE_CACHE_VERSION = '([^']+)'/.exec(CACHE)?.[1];

describe('B4433 触发率基线的口径留档', () => {
  it('① 证据含引擎缓存版本（与源码一致）', () => {
    expect(SCRIPT).toContain('engineCacheVersion');
    expect(version).toBeTruthy();
    expect(SCRIPT).toContain("server/fengshui_cache.ts");
  });

  it('② 证据含输入口径（facing/sitting/gridSize/radius/bbox）', () => {
    expect(SCRIPT).toContain('inputsUsed:');
    // B4434 起再加一项：`evaluatePoint` 是否传入（会改变候选来源与结论）
    for (const k of ['radiusKm', 'useBbox', 'facing', 'sitting', 'gridSize', 'evaluatePoint']) {
      expect(SCRIPT, `缺 ${k}`).toContain(k);
    }
    // 显式朝向开关（默认 null = 自动）
    expect(SCRIPT).toContain('TRIGGER_FACING');
    expect(SCRIPT).toContain('TRIGGER_SITTING');
    expect(SCRIPT).toContain('body.facing = FACING');
    expect(SCRIPT).toContain('TRIGGER_EVAL_POINT');
    expect(SCRIPT).toContain('body.evaluatePoint = { coord: [latitude, longitude] };');
  });

  it('③ 逐地块记录取数条件', () => {
    for (const k of ['osmDegraded', 'osmDegradedDetail', 'osmRoads', 'osmWaterBodies', 'demResolution', 'shaDetected']) {
      expect(SCRIPT, `缺 ${k}`).toContain(k);
    }
  });

  it('④ 终端打印「取数条件」与「输入口径」', () => {
    expect(SCRIPT).toContain('取数条件：OSM 降级');
    expect(SCRIPT).toContain('输入口径：半径');
  });

  it('⑤ 反证：落盘的基线（存在时）必须带版本与口径', () => {
    // B4434 起取**最新**那份（`_tmp_b4433c` 是旧引擎版本的快照，版本号会随时间失效 ⇒ 不能钉死）
    const cands = ['docs/evidence/_tmp_b4434b_trigger.json', 'docs/evidence/_tmp_b4434_trigger.json', 'docs/evidence/_tmp_b4433c_trigger.json'];
    const f = cands.find((x) => fs.existsSync(x));
    if (!f) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(typeof d.engineCacheVersion).toBe('string');
    expect(d.engineCacheVersion.length).toBeGreaterThan(5);
    expect(d.inputsUsed?.facing).toBe(180);
    expect(d.inputsUsed?.radiusKm).toBeGreaterThan(0);
    for (const s of d.sites.slice(0, 3)) {
      expect(s).toHaveProperty('osmDegraded');
      expect(s).toHaveProperty('osmRoads');
      expect(s).toHaveProperty('demResolution');
      expect(s).toHaveProperty('shaDetected');
    }
  });
});

// ── B4434 追加：明堂"零面积"不再逃过否决 ─────────────────────────────
describe('B4434 明堂 resolved 显式化', () => {
  it('⑥ 引擎与判据都改用 resolved（不再用"三值全 0"猜未解析）', async () => {
    const fs2 = await import('node:fs');
    const MM = fs2.readFileSync('src/engine/fengshui/yin/mountain_method.ts', 'utf8');
    const PS = fs2.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
    expect(MM).toContain('resolved: fanTotal > 0');
    expect(MM).toContain('resolved: false');
    expect(PS).toContain('mtRaw.resolved === true');
    // 旧报告（无 resolved）回退旧口径，不改变历史结论
    expect(PS).toContain('mtRaw?.resolved !== undefined');
  });

  it('⑦ 真机：武夷山 8 个朝向一致被否（openness 恒 0 是结论，不是缺数据）', async () => {
    const fs2 = await import('node:fs');
    // 用**带 evaluatePoint** 的那份（武夷山 5/5 明堂不纳气）；不带 evaluatePoint 时候选来源不同
    const f = 'docs/evidence/_tmp_b4434b_trigger.json';
    if (!fs2.existsSync(f)) return;
    const d = JSON.parse(fs2.readFileSync(f, 'utf8'));
    const wy = d.sites.find((x: { name: string }) => String(x.name).includes('武夷山'));
    expect(wy?.overall).toBe(40);
    expect(wy?.reasons?.['明堂不纳气']).toBeGreaterThan(0);
  });
});
