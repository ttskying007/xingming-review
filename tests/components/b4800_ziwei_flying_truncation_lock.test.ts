/**
 * B4800 —— 紫微「飞星引动」只列 8 对、流年四化落宫只列 4 宫，**都没有提示**。
 *
 * 现场（`ZiweiPanel`）：
 * - `keyFlyings.slice(0, 8).map(...)` —— 飞星引动（A宫→B宫 + 吉凶 + 断语）超出 8 对时静默丢弃；
 * - `tr.transformedPalaces.slice(0, 4).map(...)` —— 流年四化落宫超出 4 宫时静默丢弃。
 * 两者都是"有结论、有断语"的内容，少一条就少一条判断依据（B4799 同族：内容被折叠）。
 *
 * 顺带（B4800 的判据侧）：截断审计的上下文窗口 **10 → 14** ——
 * 典型写法是「列表 → 8–12 行后的 `…另有 N 条`」（`YinResultsPanel` 的附近命例正是第 13 行），
 * 窗口 10 把它们判成未标注（实测 10→14 少 3 处）。**18 只再少 2 处且开始靠运气**，故取 14。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const PANEL = path.join(ROOT, 'src/components/panels/ZiweiPanel.tsx');
const LIB = path.join(ROOT, 'scripts/lib/truncation_visibility.mjs');

describe('B4800 飞星引动 / 流年四化落宫截断必须可见', () => {
  it('① 两处都要有「共 N，已列前 M」提示且带 testid', () => {
    const src = fs.readFileSync(PANEL, 'utf8');
    expect(src).toContain('data-testid="ziwei_key_flyings_more"');
    expect(src).toContain('…共 {keyFlyings.length} 对，已列前 8 对');
    expect(src).toContain('data-testid="ziwei_zihua_palaces_more"');
    expect(src).toContain('…共 {tr.transformedPalaces.length} 宫，已列前 4 宫');
  });

  it('② 提示的条件与截断的 N 必须一致（反证：条件改成 `> 99` 就永远不显示）', () => {
    const src = fs.readFileSync(PANEL, 'utf8');
    // 取 slice 的 N 与提示条件的 N 必须是同一个数
    expect(src).toContain('keyFlyings.slice(0, 8)');
    expect(src).toContain('keyFlyings.length > 8 &&');
    expect(src).toContain('tr.transformedPalaces.slice(0, 4)');
    expect(src).toContain('tr.transformedPalaces.length > 4 &&');
    // 反证：不许出现"截断 8 但条件写 99"这类错配
    expect(src).not.toContain('keyFlyings.length > 99');
    expect(src).not.toContain('tr.transformedPalaces.length > 99');
  });

  it('③ 判据侧：窗口必须是 14（10 会把「13 行后的 …另有 N 条」判成未标注）', () => {
    const lib = fs.readFileSync(LIB, 'utf8');
    expect(lib).toMatch(/^const WINDOW = 14;$/m);
    // 反证：注释里要留下标定依据（不然下一轮会被随手改回 6/10）
    expect(lib).toContain('10→14 少 3 处');
  });

  it('③b 豁免标记必须单一真源（脚本不许再抄一份字面量）', async () => {
    const { EXEMPT_MARKERS } = await import('../../scripts/lib/truncation_visibility.mjs');
    const audit = fs.readFileSync(path.join(ROOT, 'scripts/audit_panel_truncation.mjs'), 'utf8');
    expect(audit).toContain('const MARKERS = EXEMPT_MARKERS;');
    // 反证：脚本里不许再出现自抄的标记数组（B4795 就是只改这一份导致两份不一致）
    expect(audit).not.toContain("const MARKERS = ['visibleReadings'");
    expect(EXEMPT_MARKERS).toContain('…');
    expect(EXEMPT_MARKERS).toContain('共 ');
  });

  it('④ 窗口真跑：13 行外的标注必须被认出来，5 行外的也必须（反证：无标注仍要报）', async () => {
    const { findUnmarkedSlices } = await import('../../scripts/lib/truncation_visibility.mjs');
    const marked = (gap: number) => {
      const lines = ['const a = list.slice(0, 3);'];
      for (let i = 0; i < gap; i++) lines.push('<div>x</div>');
      lines.push('<div>…另有 {list.length - 3} 条</div>');
      return lines.join('\n');
    };
    expect(findUnmarkedSlices(marked(13), 'x.tsx', {})).toHaveLength(0);
    expect(findUnmarkedSlices(marked(19), 'x.tsx', {})).toHaveLength(1); // 超出窗口 ⇒ 仍报（保守）
    expect(findUnmarkedSlices('<div>{list.slice(0, 3).map(f)}</div>', 'x.tsx', {})).toHaveLength(1);
  });
});
