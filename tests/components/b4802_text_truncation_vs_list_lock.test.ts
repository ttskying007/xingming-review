/**
 * B4802 —— `LIST_CONSUMERS` 里的裸 `'...'` 把**文本裁剪 + 字面量省略号**误判成列表截断。
 *
 * 现场：`{p.text.slice(0, 80)}...</span>` —— 渲染的是 80 字预览 + ASCII `...`，
 * 而判据把 `'...'`（本意是展开运算符 `[...geo.roads]`）当成数组消费者 ⇒ 这类行**永远不会被字符串排除**，
 * 一直挂在"未标注截断"名单里（`FengshuiStoreLayoutPanel` 两处 80 字预览就是）。
 *
 * 处置：`LIST_CONSUMERS` 去掉裸 `'...'`，改 `SPREAD_RE`（只认紧跟标识符的展开）。
 *
 * 同一批还有两处内容修复：
 * - `LifecyclePanel` 十神组合只拼前 2 个 ⇒ 补 `+N`；
 * - 三张 `SummaryCard` 已用 `count=` 大字显示总数 ⇒ 加 `trunc-ok` 说明（避免长期挂在名单里）。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const LIB = path.join(ROOT, 'scripts/lib/truncation_visibility.mjs');
const LIFECYCLE = path.join(ROOT, 'src/components/panels/LifecyclePanel.tsx');

describe('B4802 文本裁剪 + 省略号 ≠ 列表截断', () => {
  it('① 文本裁剪后跟 `...` 必须豁免；真列表截断仍必须报', async () => {
    const { findUnmarkedSlices } = await import('../../scripts/lib/truncation_visibility.mjs');
    // 文本预览（本条批的核心）
    expect(findUnmarkedSlices('<span>{p.text.slice(0, 80)}...</span>', 'x.tsx', {})).toHaveLength(0);
    // 真列表截断（守住"不是放宽到不响"）
    expect(findUnmarkedSlices('const a = list.slice(0, 3);', 'x.tsx', {})).toHaveLength(1);
    expect(findUnmarkedSlices('{items.slice(0, 3).map(f)}', 'x.tsx', {})).toHaveLength(1);
    // 保守侧：字符串字段**但**结果被当数组用（`.map`）⇒ 仍按列表截断报（不许因字段名而放过）
    expect(findUnmarkedSlices('{p.name.slice(0, 3).map(f)}', 'x.tsx', {})).toHaveLength(1);
    // 保守侧：展开在前、slice 在后 ⇒ 未知上下文，仍报
    expect(findUnmarkedSlices('build([...roads], 6); const b = list.slice(0, 3);', 'x.tsx', {})).toHaveLength(1);
  });

  it('② 判据侧：裸 `\'...\'` 不许再出现在 LIST_CONSUMERS（反证：加回去 ①必红）', () => {
    const lib = fs.readFileSync(LIB, 'utf8');
    const block = lib.slice(lib.indexOf('const LIST_CONSUMERS'), lib.indexOf('];', lib.indexOf('const LIST_CONSUMERS')));
    expect(block).not.toContain("'...'");
    expect(lib).toContain('SPREAD_RE.test(afterSlice)');
  });

  it('③ 十神组合超出 2 个必须 `+N`（行内预览同族 B4747）', () => {
    const src = fs.readFileSync(LIFECYCLE, 'utf8');
    expect(src).toContain('const shishenAll = (y.shishenCombinations || []).filter(s => s && s.name)');
    expect(src).toContain('shishenAll.slice(0, 2).map(s => s.name).join("+")');
    expect(src).toContain('(shishenAll.length > 2 ? ` +${shishenAll.length - 2}` : "")');
    // 反证：旧写法（拼前 2 个就收工）不许复活
    expect(src).not.toContain('const shishenNames = (y.shishenCombinations || []).slice(0, 2).map(s => s.name).join("+")');
  });

  it('④ 三张 SummaryCard 的 `trunc-ok` 必须有理由（总数由 count= 显示）', () => {
    const src = fs.readFileSync(LIFECYCLE, 'utf8');
    expect(src).toContain('trunc-ok: 三张 SummaryCard 已用 `count={...}`');
    expect(src).toContain('count={peakYears.length}');
    expect(src).toContain('count={troughYears.length}');
    expect(src).toContain('count={turningPoints.length}');
  });

  it('⑤ 真源码复核：该文件里不再有 `text.slice(0, 80)` 类误报', async () => {
    const { findUnmarkedSlices } = await import('../../scripts/lib/truncation_visibility.mjs');
    const store = fs.readFileSync(path.join(ROOT, 'src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf8');
    const hits = findUnmarkedSlices(store, 'store.tsx', {});
    expect(hits.filter((h: any) => /\.text\.slice\(/.test(h.text))).toHaveLength(0);
  });
});
