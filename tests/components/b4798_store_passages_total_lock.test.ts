/**
 * B4798 —— 门店面板「相关古籍条文」按钮写的是**取回条数**而不是**命中条数**。
 *
 * 现场：`setRelatedPassages(matched.slice(0, 10))`，按钮文案 `({relatedPassages.length} 条)` ⇒
 * 命中 50 条也写「10 条」，用户会以为"相关资料就这么多"（B4790「标题带总数 ≠ 截断可见」同族，
 * 只是这次连总数都没记）。
 *
 * 处置：新增状态 `relatedPassagesTotal`（命中总数，`null` = 还没算），文案抽纯函数 `passageCountLabel()`
 * —— **三态**：`null ⇒ 只写条数`（不臆断）/ `total ≤ count ⇒ 只写条数` / `total > count ⇒ 共 N，列前 M`。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { passageCountLabel } from '../../src/components/panels/store_passage_label';

const ROOT = path.resolve(__dirname, '../..');
const PANEL = path.join(ROOT, 'src/components/panels/FengshuiStoreLayoutPanel.tsx');

describe('B4798 门店「相关古籍条文」计数可见', () => {
  it('① 三态：未算 / 未截断 / 已截断', () => {
    // 未算（条文库未加载）⇒ 不许凭空写"共 N"
    expect(passageCountLabel(10, null)).toBe('10 条');
    expect(passageCountLabel(10, undefined)).toBe('10 条');
    // 未截断
    expect(passageCountLabel(10, 10)).toBe('10 条');
    expect(passageCountLabel(3, 3)).toBe('3 条');
    // 已截断
    expect(passageCountLabel(10, 50)).toBe('10 条 · 共 50 条，列前 10 条');
  });

  it('② 反证：把"取回条数"当总数（旧写法 `count(count)`）必须得不到「共 N」', () => {
    // 旧写法等价于 `passageCountLabel(n, n)` —— 永远不显示「共 N」
    for (const n of [0, 5, 10, 50]) expect(passageCountLabel(n, n)).not.toContain('共 ');
    // 只有传"真实命中总数"且大于取回数时才出现
    expect(passageCountLabel(10, 11)).toContain('共 11 条');
  });

  it('③ 脏值不造幻数（NaN / 负数 / 小数）', () => {
    expect(passageCountLabel(10, NaN)).toBe('10 条');
    expect(passageCountLabel(10.7, 50.9)).toBe('10 条 · 共 50 条，列前 10 条');
    expect(passageCountLabel(-3, 50)).toBe('0 条 · 共 50 条，列前 0 条');
  });

  it('④ 接线：面板必须记命中总数并用纯函数渲染（反证：不许再出现 `relatedPassages.length} 条`）', () => {
    const src = fs.readFileSync(PANEL, 'utf8');
    expect(src).toContain('const [relatedPassagesTotal, setRelatedPassagesTotal] = useState<number | null>(null)');
    // 先 filter 再 slice，且 total 来自 filter 后的长度
    expect(src).toContain('const matched = allFengshuiPassages.filter(');
    expect(src).toContain('setRelatedPassages(matched.slice(0, 10))');
    expect(src).toContain('setRelatedPassagesTotal(matched.length)');
    // `!design` 时要重置（否则换方案后仍显示上一份的"共 N"）
    expect(src).toContain('setRelatedPassagesTotal(null)');
    // 渲染走纯函数
    expect(src).toContain('passageCountLabel(relatedPassages.length, relatedPassagesTotal)');
    // 反证：旧写法不许复活
    expect(src).not.toContain('相关古籍条文 ({relatedPassages.length} 条)');
  });
});
