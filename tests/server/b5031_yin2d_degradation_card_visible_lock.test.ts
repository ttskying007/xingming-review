import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B5031 —— **"数据里有降级"必须等于"界面上有降级卡"**（B4235 的 data→DOM 纪律）
 *
 * 由来：B5005 / B5006 / B5017 / B5030 四批都在改这段提示（穴场/朝向/砂法/建议上限），
 * 但此前**没有任何探针断言它真的渲染出来** —— 只断言了引擎产出了 causes/actions（数据层）。
 *
 * 本批给 2D 探针加了一条判据：
 *   `demEffectiveResolutionM > 30`（本场景 20km 跨度实测 227m）时，页面必须出现「寻龙精度降级」。
 * 实跑结果：`降级卡可见(数据要求)=1` ✅（同次 804 元素 / pageerror 0 / 标签重叠 0）。
 */

const SRC = 'scripts/probe_b4642_yin2d_elements.mjs';

describe('B5031 阴宅 2D 降级卡可见性判据', () => {
  const s = fs.readFileSync(SRC, 'utf8');

  it('① 探针含"降级卡可见(数据要求)"这条判据', () => {
    expect(s).toContain("降级卡可见(数据要求)");
    expect(s).toContain("pageText.includes('寻龙精度降级')");
  });

  it('② 判据是**有条件的**：精细网格（≤30m）不要求出现（否则正常地块被误伤）', () => {
    const i = s.indexOf("降级卡可见(数据要求)");
    const block = s.slice(i, i + 600);
    expect(block).toContain('if (!(effRes > 30)) return 1;');
    expect(block).toContain('demEffectiveResolutionM');
  });

  it('③ 取文本只看 `main`（B4908：body.innerText 含侧栏会误命中）', () => {
    expect(s).toContain("document.querySelector('main')?.innerText");
    expect(s).toContain('const pageText = await page.evaluate');
  });

  it('④ 反证：不许退化成"只要页面有字就算过"', () => {
    const i = s.indexOf("降级卡可见(数据要求)");
    const block = s.slice(i, i + 600);
    expect(block).not.toContain('pageText.length >');
  });
});
