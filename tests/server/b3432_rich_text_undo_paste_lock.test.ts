/**
 * B3432：编辑器撤销/重做 + 粘贴实机证据锁
 *
 * 补 B3430 未覆盖项：撤销（Ctrl+Z）与重做（Ctrl+Shift+Z）真的回滚/恢复格式化；
 * 合成 ClipboardEvent 的纯文本与富文本（text/html）粘贴都被 ProseMirror 接收，
 * 富文本的 <strong> 结构保留（不是被拍平为纯文本）。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');

describe('B3432 编辑器撤销/重做/粘贴', () => {
  it('锁1：探针覆盖三种通道（undo/redo/paste text+html）', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3432_rich_text_undo_paste.mjs'), 'utf-8');
    expect(s).toContain('Control+Z');
    expect(s).toContain('Control+Shift+Z');
    expect(s).toContain("'text/html'");
    expect(s).toContain('ClipboardEvent');
  });

  it('锁2：证据显示撤销回滚、重做恢复、纯文本与富文本粘贴均生效', () => {
    const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3432_rich_text_undo_paste.json'), 'utf-8'));
    expect(j.ok).toBe(true);
    expect(j.errors).toEqual([]);
    expect(j.steps.boldBefore).toBeGreaterThan(0);
    expect(j.steps.boldAfterUndo).toBe(0);       // 撤销回滚
    expect(j.steps.boldAfterRedo).toBeGreaterThan(0); // 重做恢复
    expect(j.steps.textPasted).toBe(true);
    expect(j.steps.htmlPasted).toBe(true);
    expect(j.steps.strongFromPaste).toBeGreaterThan(0); // 富文本结构保留
    expect(existsSync(join(ROOT, j.screenshot))).toBe(true);
  });
});
