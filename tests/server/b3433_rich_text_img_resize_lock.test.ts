/**
 * B3433：编辑器图片拖角缩放实机证据锁
 *
 * 补 B3430 未覆盖项：点选图片后出现 `.cursor-nwse-resize` 手柄，鼠标拖拽 +80px
 * 确实改变 <img> 尺寸，并把 width 写回属性（`updateAttributes('image', {width,height})`）。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');

describe('B3433 图片拖角缩放', () => {
  it('锁1：探针覆盖 插入→点选→手柄→拖拽 全链', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3433_rich_text_img_resize.mjs'), 'utf-8');
    expect(s).toContain('button[title="插入图片"]');
    expect(s).toContain('.cursor-nwse-resize');
    expect(s).toContain('mouse.down');
    expect(s).toContain('mouse.up');
    expect(s).toContain('widthAttrAfter');
  });

  it('锁2：证据显示手柄可拖且尺寸/属性同步变化', () => {
    const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3433_rich_text_img_resize.json'), 'utf-8'));
    expect(j.ok).toBe(true);
    expect(j.errors).toEqual([]);
    expect(j.steps.imgInserted).toBeGreaterThan(0);
    expect(j.steps.handleVisible).toBe(true);
    expect(j.steps.grew).toBe(true);
    expect(Number(j.steps.widthAttrAfter)).toBeGreaterThan(0);
    expect(existsSync(join(ROOT, j.screenshot))).toBe(true);
  });
});
