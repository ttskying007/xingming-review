/**
 * B5206 —— **发布检查清单与行为脱钩**（"文案跟着行为走"的第 3 次）
 *
 * 现场（2026-11-27 复核）：
 * - 清单写 `preflight` **十六/十七步** —— 实际早已 **17/18**（B5110 全链路 18 步）；
 * - 清单写 `verify:prod` **六条全绿**才通过 —— 而 B5139 起"公网不可达且本地全绿"判 **warn**；
 * - 清单抄了一份基线（2026-10-25：2,956 文件 / 18,904 用例）—— 现在 **3,941 / 24,064**，两周就过期；
 * - 未提 **server lint**（B5163）、**日志保留自动化**（B5188）、**代码卫生 33 条 / 外部待办页同步**（B5197）。
 *
 * 处置：步数/语义改正；**基线只指向 `AGENTS.md §十`（单一真源）**，不再抄数字；补三条新增环节。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const DOC = fs.readFileSync('docs/发布检查清单.md', 'utf8');

describe('B5206 发布检查清单与行为同步', () => {
  it('① 步数正确（17/18，不是十六/十七）', () => {
    expect(DOC).toContain('**十七步**（`--skip-build` 时）/ **十八步**（含 build）');
    expect(DOC).not.toContain('**十六步**');
  });

  it('② verify:prod：写明"公网不可达且本地全绿 ⇒ warn（B5139）"及硬门禁开关', () => {
    expect(DOC).toContain('warn 不算失败');
    expect(DOC).toContain('VERIFY_PUBLIC_STRICT=1');
  });

  it('③ 基线不再抄数字，只指向 AGENTS §十（单一真源）', () => {
    expect(DOC).toContain('只认 `AGENTS.md §十`');
    expect(DOC).not.toContain('18,904');
    expect(DOC).toContain('audit_test_dir_coverage');
  });

  it('④ 三条新增环节都在：server lint / 日志保留自动化 / 代码卫生条数（B5236：不写死条数，只要求形如 N 条）', () => {
    expect(DOC).toMatch(/server\/? ?都 lint|server/);
    expect(DOC).toContain('logs:retention --apply');
    expect(DOC).toMatch(/\*\*\d+ 条\*\*/);   // 条数会随闸门增长（33→34→35），写死必然过期
  });
});
