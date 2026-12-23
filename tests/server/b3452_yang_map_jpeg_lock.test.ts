/**
 * B3452：阳宅打印报告地图 PNG→JPEG（与 B3451 阴宅同款）
 *
 * 背景：`YangResultsPanel` 的「📄 导出风水报告」把 `composeLeafletMapDataUrl` 的 PNG 直接塞进
 * `imagesBySection.yang_env`，打印页同样承载 ~1MB 级 base64。B3451 已在阴宅验证
 * 「PNG→JPEG q0.90/宽≤1800，打印页 −85%」；本批把同一处理接到阳宅路径。
 *
 * 诚实边界：**阳宅实机未复验**——该按钮在「阳宅风水」面板（需地图选点 + 开始分析），
 * 与「住宅布局」（预设户型）不同入口；本轮只做代码对称改动 + 源码锚锁，
 * 实机证据沿用阴宅同机制（B3451 1,902,002 → 281,547）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');

describe('B3452 阳宅报告地图压缩', () => {
  it('锁1：阳宅/阴宅两条打印路径都调用 compressImageDataUrl(q0.90, ≤1800)', () => {
    for (const f of ['src/components/panels/yang/YangResultsPanel.tsx', 'src/components/panels/yin/YinResultsPanel.tsx']) {
      const s = readFileSync(join(ROOT, f), 'utf-8');
      expect(s, f).toContain('compressImageDataUrl(mapImageDataUrl, { maxWidth: 1800, quality: 0.90 })');
    }
  });

  it('锁2：压缩失败必须回退原图（不阻断导出）', () => {
    const cap = readFileSync(join(ROOT, 'src/utils/report_capture.ts'), 'utf-8');
    // 函数内 catch 返回原 dataUrl
    const fn = cap.slice(cap.indexOf('export async function compressImageDataUrl'));
    expect(fn.slice(0, fn.indexOf('export ', 10))).toContain('return dataUrl;');
  });
});
