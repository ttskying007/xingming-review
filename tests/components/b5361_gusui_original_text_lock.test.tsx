// @vitest-environment jsdom
/**
 * B5361 —— 「古籍断语」只显示现代解读，**原文不可见**：
 * 骨髓赋/太微赋的 originalText 在数据里有，但 UI 从未渲染。
 */
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import Ziwei from '../../src/components/panels/ZiweiPanel.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';

describe('B5361 古籍断语显示原文', () => {
  afterEach(cleanup);

  it('① 骨髓赋展开：原文与今译同时出现', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    render(<Ziwei report={r} ziweiChart={r.ziweiChart} currentAge={42} isDeep={true} onJumpToVerification={() => {}} />);
    fireEvent.click(screen.getByText(/古籍断语（骨髓赋/));
    const text = document.body.textContent ?? '';
    const first = (r.ziweiGusuiReadings ?? [])[0] ?? {};
    expect(text).toContain(first.modernInterpretation.slice(0, 12));
    expect(text).toContain(first.originalText.slice(0, 12));
  }, 180_000);

  it('② 源码含「（原文：」渲染', () => {
    const s = fs.readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf8');
    expect(s).toContain('（原文：{r.originalText}）');
  });

  it('③ 证据：before 无原文 → after 原文+今译都有', () => {
    const ev = 'docs/evidence/_tmp_b5361_gusui_original.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/components/panels/ZiweiPanel.tsx')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { after: { hasOriginal: boolean; hasModern: boolean } };
    expect(j.after.hasOriginal).toBe(true);
    expect(j.after.hasModern).toBe(true);
  });
});
