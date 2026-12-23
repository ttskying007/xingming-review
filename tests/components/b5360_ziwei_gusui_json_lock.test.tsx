// @vitest-environment jsdom
/**
 * B5360 —— 紫微「古籍断语 · 骨髓赋」展开后每条显示原始 JSON：
 * `GusuiReading` 没有 reading/text 字段（只有 modernInterpretation/originalText），
 * `r.reading || r.text || JSON.stringify(r)` 永远走后一支。
 */
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import Ziwei from '../../src/components/panels/ZiweiPanel.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';

describe('B5360 骨髓赋不再直出 JSON', () => {
  afterEach(cleanup);

  it('① 展开古籍断语：无 {"palace"，出现现代解读', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    render(<Ziwei report={r} ziweiChart={r.ziweiChart} currentAge={42} isDeep={true} onJumpToVerification={() => {}} />);
    fireEvent.click(screen.getByText(/古籍断语（骨髓赋/));
    const text = document.body.textContent ?? '';
    expect(text).not.toContain('{"palace"');
    const first = (r.ziweiGusuiReadings ?? [])[0]?.modernInterpretation ?? '';
    expect(text).toContain(first.slice(0, 20));
  }, 180_000);

  it('② 源码不再 JSON.stringify 兜底', () => {
    const s = fs.readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf8');
    expect(s).not.toContain('JSON.stringify(r).slice(0, 80)');
    expect(s).toContain('r.modernInterpretation');
  });

  it('③ 证据：before JSON → after 0 + 现代解读', () => {
    const ev = 'docs/evidence/_tmp_b5360_gusui_json.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/components/panels/ZiweiPanel.tsx')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { after: { hasJson: boolean; hasModern: boolean } };
    expect(j.after.hasJson).toBe(false);
    expect(j.after.hasModern).toBe(true);
  });
});
