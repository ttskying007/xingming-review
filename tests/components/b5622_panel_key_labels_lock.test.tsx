// @vitest-environment jsdom
/**
 * B5622 —— **面板「详细数据」不再印英文键名**（与 B5621 导出侧同一批 86 个键，但另一条渲染路径）
 *
 * 现场：`YangResultCards` 用 `Object.entries(details)` 泛渲染，键名直接上屏 ⇒
 * 用户看到 `chart` / `provenanceNote` / `mingGuaProvenance`（导出侧 B5621 已修）。
 * 旧实现的 `detailFields` 白名单还把「各派自身键」写死成 7 个，两处标签必然分叉。
 *
 * 本锁：①真实渲染 SchoolVisualCard：中文标签在、英文键名不在；
 * ②各派自身键（`sanhe` 等）走同一张表；③单一真源：`report_section_content` 不再自定义标签表；
 * ④`fsKeyLabel` 未登记键回退原键（由闸门盯住"不许裸出"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { render } from '@testing-library/react';
import React from 'react';
import { SchoolVisualCard } from '../../src/components/panels/yang/YangResultCards.tsx';
import { FS_KEY_LABEL, fsKeyLabel } from '../../src/utils/fengshui_key_labels.ts';

const mk = (details: Record<string, unknown>) => ({
  school: 'bazhai', schoolName: '八宅派', score: 71,
  details, auspicious: [], inauspicious: [], recommendations: [],
}) as never;

describe('B5622 面板键名中文化', () => {
  it('① 真实渲染：中文标签在，英文键名不在', () => {
    const { container, unmount } = render(
      React.createElement(SchoolVisualCard, {
        school: 'bazhai',
        result: mk({
          chart: { houseType: 'east4' },
          provenanceNote: '未提供入住年',
          mingGuaProvenance: { source: 'input' },
          twelveStages24: { 甲: '长生' },
          sanhe: '申子辰',
        }),
      }),
    );
    const text = container.textContent ?? '';
    for (const zh of ['宅盘', '推定说明', '命卦来源', '二十四山长生', '四大局']) {
      expect(text, `缺中文标签「${zh}」`).toContain(zh);
    }
    for (const en of ['chart', 'provenanceNote', 'mingGuaProvenance', 'twelveStages24']) {
      expect(new RegExp(`(^|[^A-Za-z])${en}([^A-Za-z]|$)`).test(text), `仍裸出 ${en}`).toBe(false);
    }
    unmount();
  });

  it('② 各派自身键走同一张表（不再写死 7 项白名单）', () => {
    for (const [school, zh] of [['sanhe', '四大局'], ['luantou', '峦头特征'], ['mingli', '命理分析']] as const) {
      const { container, unmount } = render(React.createElement(SchoolVisualCard, {
        school: school as never, result: mk({ [school]: '示例' }),
      }));
      expect(container.textContent).toContain(zh);
      unmount();
    }
  });

  it('③ 单一真源：report_section_content 不再自定义标签表', () => {
    const src = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    expect(src).toContain("from './fengshui_key_labels'");
    expect(src).not.toMatch(/const FS_KEY_LABEL\s*[:=]/);
    expect(src).not.toMatch(/FS_KEY_LABEL\[/);   // 必须走 fsKeyLabel()
  });

  it('④ 未登记键回退原键（闸门负责报红，不在渲染层伪造中文）', () => {
    expect(fsKeyLabel('chart')).toBe('宅盘');
    expect(fsKeyLabel('__not_registered__')).toBe('__not_registered__');
    expect(Object.keys(FS_KEY_LABEL).length).toBeGreaterThanOrEqual(200);
  });
});
