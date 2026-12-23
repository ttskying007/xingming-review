/**
 * B4007 — 前台隐藏模块的**功能就绪度**核对（配置陈旧风险）
 *
 * 背景：`server/data/license_data.json` 的 `moduleFlags` 里 7 个模块前台隐藏，
 * **全部是 2026-09-15 那一次操作**（aiChat / cesarean / comparison / dailyfortune / liuyao / qimen / synastry）。
 * 隐藏本身是配置不是缺陷；但若这些模块的**面板 / 引擎 / 测试**早已齐备，长期隐藏就是用户拿不到已有能力。
 *
 * 本锁钉住两件事：
 * 1. 这 7 个模块今天**都具备「面板 + 引擎（或纯前端逻辑）+ 测试」**（实测 7/7）——
 *    一旦某模块被删除/改名，锁会红，逼着更新台账与产品决定；
 * 2. 核对脚本**只读**（不修改 `license_data.json`），改前台形态属产品决定。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SCRIPT = 'scripts/audit_hidden_module_readiness.mjs';
const SRC = fs.readFileSync(SCRIPT, 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('B4007 隐藏模块就绪度', () => {
  it('锁1（行为）：7 个前台隐藏模块全部具备 面板+引擎+测试', () => {
    fs.mkdirSync('tests/fixtures/_audit_b4007', { recursive: true });
    execFileSync(process.execPath, [SCRIPT], {
      stdio: 'ignore',
      env: { ...process.env, HIDDEN_READINESS_FILE: 'tests/fixtures/_audit_b4007/readiness.json' },
    });
    const ev = JSON.parse(fs.readFileSync('tests/fixtures/_audit_b4007/readiness.json', 'utf8')) as {
      total: number; ready: number; rows: { id: string; ready: boolean }[];
    };
    expect(ev.total).toBe(7);
    expect(ev.ready).toBe(7);
    expect(ev.rows.filter((r) => !r.ready).map((r) => r.id)).toEqual([]);
    // 这 7 个 id 必须与配置里隐藏的那一批一致（改名会立刻暴露）
    expect(ev.rows.map((r) => r.id).sort()).toEqual(
      ['aiChat', 'cesarean', 'comparison', 'dailyfortune', 'liuyao', 'qimen', 'synastry'].sort(),
    );
  });

  it('锁2：脚本只读（不写 license_data.json / 不调 writeFileSync 到数据文件）', () => {
    // 注释里可以**点名数据源**（说明这批隐藏来自哪），但不得真的读/写它
    expect(SRC.includes("readFileSync('server/data/license_data.json")).toBe(false);
    expect(SRC.includes('readFileSync("server/data/license_data.json')).toBe(false);
    expect(SRC).toMatch(/不修改任何配置/);
    // 允许写证据/报告，但不得出现对 server/data 的写入
    expect(SRC.includes("writeFileSync('server/data")).toBe(false);
  });

  it('锁3：有 npm 入口（B3892 口径）', () => {
    expect(PKG.scripts['audit:hidden-modules']).toContain('audit_hidden_module_readiness.mjs');
  });
});
