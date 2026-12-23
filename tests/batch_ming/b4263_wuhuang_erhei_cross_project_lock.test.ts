/**
 * B4263 —— 批命提示词的**五黄/二黑方位**是自造旋转公式
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   「五黄位=(流年数 mod 9)×45°，二黑位=((流年数 mod 9)-1)×45°」
 *   —— 即"二黑永远在五黄前一位"，且从 0° 起按 45° 等分旋转。
 *
 * 引擎（`sha_markers_3d.ts` 与 `family_events.ts` 两张同值表，基年 2024）：
 *   五黄：正南、正北、西南、正东、东南、中宫、西北、正西、东北
 *   二黑：正西、东北、正南、正北、西南、正东、东南、中宫、西北
 *   ⇒ 2024 五黄正南 / 二黑正西（差**两位**，不是相邻）；2025 五黄正北 / 二黑东北。
 *
 * ⇒ 提示词的"旋转 + 相邻一位"与引擎表**结构性不同**（不是数值偏差），
 * AI 报的五黄/二黑方位与 App 风水面板不一致，且不报错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');

/** 从引擎源码里抽一条方位序列（`const sequence = ['正南', ...]`） */
function engineSequence(file: string, anchor: string): string[] {
  const src = fs.readFileSync(file, 'utf8');
  const at = src.indexOf(anchor);
  expect(at, `${file} 找不到 ${anchor}`).toBeGreaterThan(-1);
  const seg = src.slice(at, src.indexOf(']', at) + 1);
  const items = [...seg.matchAll(/'([^']+)'|null/g)].map((m) => (m[1] ? m[1] : '中宫'));
  return items;
}

/** 解析提示词里的一行序列（「五黄：正南、正北、…」） */
function promptSequence(prefix: string): string[] {
  const line = SRC.split('\n').find((l) => l.trim().startsWith(prefix));
  expect(line, `找不到「${prefix}」行`).toBeTruthy();
  const body = (line as string).split('：')[1].split('（')[0].split('；')[0];
  return body.split('、').map((s) => s.trim()).filter(Boolean);
}

describe('B4263 批命提示词五黄/二黑 ↔ 风水引擎洛书表对拍', () => {
  it('① 两张引擎表必须同值（sha_markers_3d 与 family_events）', () => {
    const a = engineSequence('src/engine/fengshui/yang/sha_markers_3d.ts', 'const sequence = [');
    const b = engineSequence('src/engine/fengshui/yang/family_events.ts', 'const sequence = [');
    expect(a.length).toBe(9);
    expect(b.length).toBe(9);
    // 两处文件用「正南/南」不同写法，比较时去掉"正"字
    expect(a.map((x) => x.replace('正', ''))).toEqual(b.map((x) => x.replace('正', '')));
  });

  it('② 提示词五黄序列 == 引擎（九位逐项，含中宫）', () => {
    const want = engineSequence('src/engine/fengshui/yang/sha_markers_3d.ts', 'const sequence = [');
    expect(promptSequence('五黄：')).toEqual(want);
  });

  it('③ 提示词二黑序列 == 引擎（九位逐项，含中宫）', () => {
    const want = engineSequence('src/engine/fengshui/yang/sha_markers_3d.ts', 'const sequence = [', );
    // 二黑表是文件里第二条 sequence
    const src = fs.readFileSync('src/engine/fengshui/yang/sha_markers_3d.ts', 'utf8');
    const second = src.indexOf('const sequence = [', src.indexOf('getErHeiDirection'));
    const seg = src.slice(second, src.indexOf(']', second) + 1);
    const want2 = [...seg.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(want.length).toBe(9);
    expect(promptSequence('二黑：')).toEqual(want2);
  });

  it('④ 文本侧：自造旋转公式不许复活', () => {
    expect(SRC).not.toContain('五黄位=(流年数 mod 9)×45°');
    expect(SRC).toContain('洛书逐年逆行查表');
  });

  it('⑤ 反证：引擎表里二黑与五黄**不是**相邻一位（2024 差两位），旋转公式必然错', () => {
    const wu = promptSequence('五黄：');
    const er = promptSequence('二黑：');
    expect(wu[0]).toBe('正南');
    expect(er[0]).toBe('正西'); // 南 → 西 差两位
    expect(wu[0]).not.toBe(er[0]);
    // 若"二黑=五黄前一位"，2024 应是"东南"（sequence[4] 的前一位）——事实不是
    expect(er[0]).not.toBe(wu[4]);
  });
});
