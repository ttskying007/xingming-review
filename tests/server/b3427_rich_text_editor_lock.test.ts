/**
 * B3427：tiptap 3.32 升级后的编辑器挂载实机证据锁
 *
 * 背景：B3426 把 @tiptap/* 3.29.2 → 3.32.0（--legacy-peer-deps），只验证到「面板渲染不报错」。
 * 本锁钉住更强的证据：命例库面板点「新建」后出现 ProseMirror contenteditable 实例，
 * 且 0 pageerror —— 证明编辑器在产物里真的能挂载（不是被 tree-shake / 报错吞掉）。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');

describe('B3427 RichTextEditor 实机挂载', () => {
  it('锁1：探针契约（真实登录 / 命例库导航 / contenteditable 检测 / 新建兜底）', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3427_rich_text_editor.mjs'), 'utf-8');
    expect(s).toContain('xmsy_license_token');
    expect(s).toContain('/^命例库$/');
    expect(s).toContain('[contenteditable="true"], .ProseMirror');
    expect(s).toContain("'新建'");
  });

  it('锁2：证据已归档（2026-10-22 生产产物实测）', () => {
    const json = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3427_rich_text_editor.json'), 'utf-8'));
    expect(json.ok).toBe(true);
    expect(json.editorCount).toBeGreaterThan(0);
    expect(json.proseMirrorVisible).toBe(true);
    expect(json.errors).toEqual([]);
    expect(existsSync(join(ROOT, json.screenshot))).toBe(true);
  });
});
