/**
 * B4131 — 面板冒烟必须输出**分步耗时**（B4130 的 89.8s 失败无法定位）
 *
 * B4130 出现过一次 `✗ 生产冒烟 89.8s`（重跑即绿），但输出只有"通过/失败"，
 * 无法判断"是某一个面板变慢，还是整体都慢"。
 * 现探针输出 `totalMs` + `slowest[3]`，smoke 在失败时打印它们。
 *
 * 实测（2026-11-09 正常）：`totalMs 33,924`（18 面板）｜最慢 风水古籍 1,948 / 紫微 1,941 / 姓名学 1,925。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = fs.readFileSync('scripts/probe_vite7_panel_smoke.mjs', 'utf8');
const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');

describe('B4131 冒烟分步耗时', () => {
  it('锁1：探针记录每面板 ms 并输出 totalMs / slowest', () => {
    expect(PROBE).toContain('const timing = {};');
    expect(PROBE).toContain('ms: timing[tab],');
    expect(PROBE).toContain('totalMs');
    expect(PROBE).toContain('slowest: slowest.map');
  });

  it('锁2：smoke 失败时打印总耗时与最慢面板', () => {
    expect(SMOKE).toContain('面板总耗时');
    expect(SMOKE).toContain("console.error('最慢面板：'");
  });

  it('锁3：成功时也带一行耗时（便于对比"这次比平时慢吗"）', () => {
    expect(SMOKE).toContain('面板总耗时 ${result.totalMs}ms');
    expect(SMOKE).toContain('最慢 ${result.slowest[0].tab}');
  });

  it('锁4：最慢只取 3 个（输出不膨胀）', () => {
    expect(PROBE).toContain('.slice(0, 3)');
  });

  it('锁5：留痕说明"偶发变慢"的用途', () => {
    expect(SMOKE).toContain('B4131');
    expect(PROBE).toContain('B4131');
  });
});
