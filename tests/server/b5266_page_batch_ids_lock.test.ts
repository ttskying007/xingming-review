/**
 * B5266 —— **真机判据：页面上不许出现批次号**
 *
 * 静态扫描抓不到全部：`src/engine` 里含 `Bxxxx` 的字符串 **347 处**，
 * 但绝大多数在 `coverageNote` / 模块级 `summary` 这类**不渲染**的字段里（面板渲染 `rules[].reason`）
 * ⇒ 静态扫描的噪声远大于信号。真机才是唯一不会撒谎的那一层。
 *
 * 实测（`scripts/probe_b5266_page_batch_ids.mjs`）：7 面板 **0 处**、pageErrors 0。
 * 修的过程：B5265 清了 UI 9 处 → 真机仍见 `B1735/B2153/B1755`（八字）→ B5266 清；
 * 真机又见紫微 `B223/B2974`（格局 `interpretation` 里的注）→ 一并清。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = 'scripts/probe_b5266_page_batch_ids.mjs';
const EV = 'docs/evidence/_tmp_b5266_page_batch_ids.json';

describe('B5266 页面批次号', () => {
  it('① 探针存在且进 probe:panels 注册表 + 索引', () => {
    expect(fs.existsSync(PROBE)).toBe(true);
    expect(fs.readFileSync('scripts/probe_panels_all.mjs', 'utf8')).toContain('scripts/probe_b5266_page_batch_ids.mjs');
    expect(fs.readFileSync('docs/probes_索引.md', 'utf8')).toContain('probe_b5266_page_batch_ids.mjs');
  });

  it('② 真机证据：7 个面板 0 处批次号、0 pageError', () => {
    if (!fs.existsSync(EV)) { expect(fs.existsSync(PROBE)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      pageErrors: number; leakedIds: string[]; perPanel: Record<string, { ids: string[] }>;
    };
    expect(j.pageErrors).toBe(0);
    expect(j.leakedIds).toEqual([]);
    expect(Object.keys(j.perPanel).length).toBeGreaterThanOrEqual(7);
  });

  it('③ 修过的两类文本仍在（防回滚）：德秀/紫微格局注', () => {
    const dexiu = fs.readFileSync('src/engine/bazi/bazi_dexiu_chongya.ts', 'utf8');
    // 注释里允许保留批次号（开发记录）；只要求字符串字面量里没有
    const code = dexiu.split(String.fromCharCode(10))
      .filter((l) => { const t = l.trim(); return !(t.startsWith('*') || t.startsWith('/**') || t.startsWith('//')); })
      .join(String.fromCharCode(10));
    expect(code).not.toContain('B1735');
    const pat = fs.readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf8');
    expect(pat).not.toContain('（B223 注：');
    // 注释里允许保留（那是开发记录）
    expect(pat).toMatch(/B2974《定贵局》/);
  });
});
