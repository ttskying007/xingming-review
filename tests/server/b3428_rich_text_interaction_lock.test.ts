/**
 * B3428：RichTextEditor 交互行为实机证据锁（tiptap 3.32 升级后）
 *
 * B3427 只证明「挂载」；本锁钉住更强证据：输入文字、加粗（strong）、斜体（em）、
 * H2 标题命令全部生效，且 placeholder 由 Placeholder 扩展渲染（`<p data-placeholder>`），
 * 全程 pageerror 0 —— 证明 `--legacy-peer-deps` 升级未破坏命令链。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');

describe('B3428 RichTextEditor 交互实机', () => {
  it('锁1：探针覆盖四类交互（输入/加粗/斜体/H2）+ placeholder', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3428_rich_text_interaction.mjs'), 'utf-8');
    expect(s).toContain('button[title="加粗"]');
    expect(s).toContain('button[title="斜体"]');
    expect(s).toContain('button[title="二级标题"]');
    expect(s).toContain('keyboard.type');
    expect(s).toContain('p[data-placeholder]');
  });

  it('锁2：证据显示命令链全部生效且 0 pageerror', () => {
    const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3428_rich_text_interaction.json'), 'utf-8'));
    expect(j.ok).toBe(true);
    expect(j.errors).toEqual([]);
    expect(j.steps.typedText).toContain('星命溯源');
    expect(j.steps.strongCount).toBeGreaterThan(0);
    expect(j.steps.emCount).toBeGreaterThan(0);
    expect(j.steps.h2Count).toBeGreaterThan(0);
    expect(j.steps.placeholderFromP).toBeGreaterThan(0);
    expect(existsSync(join(ROOT, j.screenshot))).toBe(true);
  });
});
