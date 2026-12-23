/**
 * B4748 —— 阳宅面板"只列 2 条"必须写明总数（B4746/B4747 的面板侧同族）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'src/components/panels/yang/YangResultsPanel.tsx';

describe('B4748 阳宅面板截断提示', () => {
  it('① 建议只列 2 条时给"共 N 条"', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('B4748');
    expect(s).toMatch(/r\.recommendations\.length > 2/);
    expect(s).toMatch(/共 \{r\.recommendations\.length\} 条，此处列前 2/);
  });

  it('② 化解方法同理', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toMatch(/huajie\.length > 2/);
    expect(s).toMatch(/共 \{huajie\.length\} 条，此处列前 2/);
  });

  it('③ 反证：截断仍然只取 2 条（不是改成全量后就地宣称修好）', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('r.recommendations.slice(0, 2)');
    expect(s).toContain('huajie.slice(0, 2)');
  });
});
