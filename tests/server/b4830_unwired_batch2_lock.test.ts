import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/**
 * B4830 —— 第二批 `@unwired`（真零引用 90 → 79，unwired 6 → 17，**总数仍 96**）
 *
 * 三类"零引用是事实且被接受"：
 * 1. `plugin_registry` 5 个**扩展 API**（`createCustomRegistry` / `updatePluginWeight` /
 *    `registerPlugin` / `unregisterPlugin` / `disposeAll`）——
 *    主线 `joint_analysis.ts` 只消费 `schedulePlugins` + `getDomainWeights`（内置注册表），
 *    扩展 API 未接任何入口（需要插件配置 UI + 持久化才能接）。
 * 2. `bazi_readings` 3 个**检索器** —— 八字断语在报告中**全量展示**，无独立搜索入口；
 *    风水（`FengshuiLibraryPanel`）与神数（`NumerologySection`）各有搜索面板，八字暂无。
 * 3. `bazi_qiongtong` 3 个**表查询器** —— 主链只消费 `checkQiongtong`（按命局查单条）。
 */

const TMP_EVID = path.join(os.tmpdir(), `b4830_unused_${process.pid}.json`);
function runUnused() {
  const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, UNUSED_EXPORT_FILE: TMP_EVID },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

describe('B4830 第二批 @unwired', () => {
  it('① 11 个都标了 `@unwired（B4830）`', () => {
    const files: Array<[string, string[]]> = [
      ['src/engine/cross_system/plugin_registry.ts',
        ['createCustomRegistry', 'updatePluginWeight', 'registerPlugin', 'unregisterPlugin', 'disposeAll']],
      ['src/engine/bazi/bazi_readings.ts',
        ['getReadingsByCategory', 'searchReadings', 'getReadingsCount']],
      ['src/engine/bazi/bazi_qiongtong.ts',
        ['getQiongtongByDayStem', 'getAllQiongtongEntries', 'getQiongtongCount']],
    ];
    for (const [file, names] of files) {
      const src = fs.readFileSync(file, 'utf8');
      for (const n of names) {
        const re = new RegExp(`\\/\\*\\*[\\s\\S]{0,900}?@unwired[\\s\\S]{0,600}?\\*\\/\\s*export\\s+(?:async\\s+)?function\\s+${n}\\b`);
        expect(re.test(src), `${file} → ${n} 缺 @unwired`).toBe(true);
      }
    }
    // 总数：B4829 的 6 + 本批 11 = 17
    let marks = 0;
    const walk = (d: string): void => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const f = `${d}/${e.name}`;
        if (e.isDirectory()) walk(f);
        else if (/\.tsx?$/.test(e.name)) marks += (fs.readFileSync(f, 'utf8').match(/@unwired 已知未接线/g) ?? []).length;
      }
    };
    walk('src/engine');
    expect(marks).toBeGreaterThanOrEqual(17);
  });

  it('② 反证：插件主线只用内置注册表（扩展 API 确实没接）', () => {
    const ja = fs.readFileSync('src/engine/cross_system/joint_analysis.ts', 'utf8');
    expect(ja).toContain('schedulePlugins');
    expect(ja).toContain('getDomainWeights');
    // 不许 import 扩展 API
    for (const n of ['createCustomRegistry', 'registerPlugin', 'unregisterPlugin', 'updatePluginWeight', 'disposeAll']) {
      expect(ja.includes(`${n},`) || ja.includes(`{ ${n} }`), `joint_analysis 不该 import ${n}`).toBe(false);
    }
  });

  it('③ 反证：八字断语确实没有搜索面板（风水/神数有）', () => {
    const baziPanels = fs.readdirSync('src/components/panels').filter((f) => /bazi/i.test(f));
    const hasSearch = baziPanels.some((f) => {
      const s = fs.readFileSync(`src/components/panels/${f}`, 'utf8');
      return /搜索条文|searchReadings|搜索断语/.test(s);
    });
    expect(hasSearch).toBe(false);
    // 对照：风水/神数确有搜索入口（说明"没有"不是全局缺失）
    expect(fs.readFileSync('src/components/panels/FengshuiLibraryPanel.tsx', 'utf8')).toContain('搜索条文');
  });

  it('④ 棘轮：真零引用 ≤ 79，unwired-known = 17，总数 ≤ 96', () => {
    const j = runUnused();
    expect(j.unused).toBeLessThanOrEqual(79);
    expect(j.unwiredKnown).toBeGreaterThanOrEqual(17);
    expect(j.unused + j.unwiredKnown).toBeLessThanOrEqual(96);
  });

  it('⑤ 基线三处一致（不写死数字）', () => {
    const audit = fs.readFileSync('scripts/audit_unused_exports.mjs', 'utf8');
    const m = audit.match(/UNUSED_EXPORT_BASELINE \|\| (\d+)/);
    expect(m).not.toBeNull();
    const base = m![1];
    expect(fs.readFileSync('tests/server/b4016_unused_exports_lock.test.ts', 'utf8')).toContain(`toBeLessThanOrEqual(${base})`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain(`真零引用导出 ≤ ${base}`);
  });
});
