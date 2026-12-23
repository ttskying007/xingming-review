/**
 * B5297 —— 「报告页数承诺」必须有一页可拍板的裁定文档，且口径先落地
 *
 * 实测（B5293）：UI 预估 161 页 / 实际 83 页 / 13.86MB，且 83 < registry 的 mingli ≥100 指标。
 * 处理：新开一页 `docs/待裁定_报告页数承诺_20261129.md`（A 降指标 / B 补内容 / C 说清口径 / D 改管线），
 * 并先落地推荐的 C（UI 写明"章节预估 … 实际以渲染为准"，不改承诺、不注水）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const DOC = 'docs/待裁定_报告页数承诺_20261129.md';
const SIX = 'docs/待裁定_六项产品决定_20261124.md';
const PANEL = 'src/components/panels/ExportPanel.tsx';

describe('B5297 报告页数承诺', () => {
  it('① 裁定文档包含实测数字与 A/B/C/D 四选项', () => {
    const s = fs.readFileSync(DOC, 'utf8');
    for (const k of ['161', '83', '13.86', '100', '### A.', '### B.', '### C.', '### D.']) {
      expect(s, k).toContain(k);
    }
    expect(s).toContain('probe_b5293_pdf_pages.mjs');
  });

  it('② 文档被"六项待裁定"与台账引用（不会成为孤儿）', () => {
    expect(fs.readFileSync(SIX, 'utf8')).toContain('docs/待裁定_报告页数承诺_20261129.md');
    expect(fs.readFileSync('docs/问题发现台账.md', 'utf8')).toContain('待裁定_报告页数承诺_20261129.md');
  });

  it('③ C 案文案已落地：UI 写"章节预估 … 实际以渲染为准"', () => {
    const s = fs.readFileSync(PANEL, 'utf8');
    expect(s).toContain('章节预估 {estPages} 页');
    expect(s).toContain('（实际以渲染为准）');
    // 探针的取值正则仍能命中（"章节预估 161 页…"）
    const probe = fs.readFileSync('scripts/probe_b5293_pdf_pages.mjs', 'utf8');
    expect(probe).toContain('const estM = /预估');
    expect(probe).toContain('页/');
  });
});
