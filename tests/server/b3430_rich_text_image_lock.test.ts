/**
 * B3430：RichTextEditor 图片插入实机证据锁
 *
 * 由来：B3428 把「图片上传」标为需人工。本批自动化：点「插入图片」打开 popover →
 * 对 `input[type=file][accept="image/*"]` setInputFiles(1×1 PNG) → FileReader → setImage
 * → 编辑器内出现 `<img src="data:image/png;base64,...">`，且原有文字不丢、pageerror 0。
 *
 * 探针坑（记录）：页面另有「导入 JSON」的 file input，直接取 `input[type=file]` 第一个会选错
 * → 必须点开「插入图片」popover 后按 `[accept="image/*"]` 定位。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');

describe('B3430 编辑器图片插入', () => {
  it('锁1：探针先开 popover 且按 accept=image 定位（防误选导入 JSON 的 input）', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3430_rich_text_image.mjs'), 'utf-8');
    expect(s).toContain('button[title="插入图片"]');
    expect(s).toContain('input[type="file"][accept="image/*"]');
    expect(s).toContain('setInputFiles');
    expect(s).toContain('data:image/');
  });

  it('锁2：证据显示图片已插入（dataURL）且文字未丢、0 pageerror', () => {
    const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3430_rich_text_image.json'), 'utf-8'));
    expect(j.ok).toBe(true);
    expect(j.errors).toEqual([]);
    expect(j.steps.imageBtn).toBe(1);
    expect(j.steps.imgCount).toBe(1);
    expect(j.steps.imgSrcPrefix).toMatch(/^data:image\//);
    expect(j.steps.imgVisible).toBe(true);
    expect(j.steps.textStillThere).toBe(true);
    expect(existsSync(join(ROOT, j.screenshot))).toBe(true);
  });
});
