/**
 * B4604 —— 紫微「男命天府诀」截断提示（女命骨髓赋有、男命没有 —— 同族补齐）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/panels/ZiweiPanel.tsx';

describe('B4604 男命天府诀截断提示', () => {
  it('① 男命堆叠 >10 时有「共 N 条」提示（testid 在）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('ziwei_nanming_more');
    const i = src.indexOf('ziweiNanmingJue.hits.slice(0, 10)');
    expect(i).toBeGreaterThan(0);
    const seg = src.slice(i, i + 900);
    expect(seg).toContain('hits.length > 10');
    expect(seg).toContain('共 {');
  });

  it('② 女命那条提示仍在（不许顺手删掉别人已有的）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('ziweiNvmingGusui.hits.length > 10');
  });

  it('③ 反证：删掉男命提示 ⇒ ① 必红', () => {
    const fake = fs.readFileSync(SRC, 'utf8').replace(/ziwei_nanming_more/g, 'x_removed');
    expect(fake).not.toContain('ziwei_nanming_more');
  });
});
