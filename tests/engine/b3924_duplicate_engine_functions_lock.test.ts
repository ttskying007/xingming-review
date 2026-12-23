/**
 * B3924 — 引擎层"重复导出函数"普查（只报告 + 棘轮），防止再出现"两份实现、只修一份"
 *
 * 由来：皇极两份 `calcSeasonalModifier`，B3865 修一份、另一份带 bug 活了三批（B3922）。
 * 本脚本把"有多少个导出函数名出现在 ≥2 个文件"变成一个**会自己涨的数字**；
 * 棘轮取当日实测值（14），新增重复立刻红。
 *
 * 首版假红：把模块内局部助手也算进来 ⇒ 413 个"重复名"，其中 `src`/`push`/`has`/`idx`/`dx`
 * 全是局部变量名。判据改为**只统计 export**（B3924b）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// B5576：证据进临时目录（此前写仓库内跟踪文件，且带墙钟 ⇒ 每跑一次测试工作区就脏）
const OUT = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b3924-')), 'duplicate_functions.json');
// B3931：B3929（水口砂形家版改名）与 B3930（喜忌篇 Notes/Rules 改名）各去掉 1 个重复名 ⇒ 棘轮收紧 14 → 12。
// 收紧的意义：以后新增重复名会**立刻红**，而不是"还在 14 以内没关系"。
// B3934：benMingShu 双体系改名（tiebanBenMingShu / dadingLiunianBenMingShu）⇒ 12 → 11。
// B3935：houTian 双义改名（houTianGua / houTianShu）⇒ 11 → 10。
// B3936：getPalaceName / solarToLunar 两对改名 ⇒ 10 → 8。
const BASELINE = 8;

function run() {
  // B3924b：**测试不加 `--md`** —— 那会整份重写 `docs/引擎重复函数名录_*.md`，
  // 把人工裁定抹掉（首版就这么丢了一次）。测试只写 fixtures 里的 json。
  execFileSync(process.execPath, ['scripts/audit_duplicate_engine_functions.mjs'], {
    stdio: 'ignore',
    env: { ...process.env, DUP_OUT: OUT },
  });
  return JSON.parse(fs.readFileSync(OUT, 'utf8')) as {
    filesScanned: number;
    exportedNames: number;
    duplicated: number;
    top: Array<{ name: string; count: number; files: string[] }>;
  };
}

describe('B3924 引擎重复导出函数', () => {
  it('锁1：普查跑得通且不是恒 0（扫到上千文件、上千导出名）', () => {
    const r = run();
    expect(r.filesScanned).toBeGreaterThan(500);
    expect(r.exportedNames).toBeGreaterThan(500);
  });

  it(`锁2（棘轮）：重复导出名不超过 ${BASELINE} 个`, () => {
    const r = run();
    expect(r.duplicated).toBeLessThanOrEqual(BASELINE);
  });

  it('锁3：B3923 的收敛成果仍然成立 —— calcSeasonalModifier 不在重复名录里', () => {
    const r = run();
    expect(r.top.some((d) => d.name === 'calcSeasonalModifier')).toBe(false);
  });

  it('锁4：机器名录 + 人工裁定分两份文件，裁定写明"同名不同义可保留"', () => {
    const md = fs.readFileSync('docs/引擎重复函数名录_20261029.md', 'utf8');
    expect(md).toContain('引擎重复（导出）函数名录');
    expect(md).toContain('bearingBetween');
    const verdict = fs.readFileSync('docs/引擎重复函数裁定_20261029.md', 'utf8');
    expect(verdict).toContain('同名不同义');
    expect(verdict).toContain('脚本不会改动它');
    expect(verdict).toContain('calcSeasonalModifier');
  });

  it('锁5：测试不重写机器名录（内容 hash 在跑脚本前后不变）', () => {
    const before = fs.readFileSync('docs/引擎重复函数名录_20261029.md', 'utf8');
    run();
    const after = fs.readFileSync('docs/引擎重复函数名录_20261029.md', 'utf8');
    expect(after).toBe(before);
  });
});
