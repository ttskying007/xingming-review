/**
 * B3878 — **chunk 环**导致阳宅面板白屏：`Cannot access 'qt' before initialization`
 *
 * 现场（2026-10-28 实机探针）：点击「阳宅风水」后 body 只剩 233 字符，面板显示
 * `⚠️ fengshuiYang加载失败 Cannot access 'qt' before initialization`。
 * chunk 证据：`fengshui-light-BZquRHlE.js` 顶部 `import{M as qt}from"./engine-fengshui-tANxmOYl.js"`
 * 且 `engine-fengshui` 又 `from"./fengshui-light-…"` ⇒ **两个 chunk 互相依赖**，谁先执行谁先 TDZ。
 *
 * 根因：B3858 把门店/居家两份 24 山→卦复制表改成 `import { MOUNTAIN_TO_GUA } from './bagua'`，
 * 而 `manualChunks` 把 `bagua` 归 **engine-fengshui**、把这两个消费方归 **fengshui-light**
 * ⇒ light 反向依赖 engine ⇒ 环。
 *
 * 修法：真源上移到 `fengshui/constants.ts`（light 组），`bagua.ts` 再导出保持兼容，消费方直接引 constants。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('B3878 chunk 环守卫（阳宅面板 TDZ）', () => {
  it('锁1：真源在 constants.ts，bagua 只做再导出（不再自带第二份表）', () => {
    const consts = read('src/engine/fengshui/constants.ts');
    expect(consts).toContain('export const MOUNTAIN_TO_GUA: Record<string, string> = {');
    expect((consts.match(/'壬': '坎'/g) ?? []).length).toBe(1);
    const bagua = read('src/engine/fengshui/yang/bagua.ts');
    expect(bagua).toContain("import { MOUNTAIN_TO_GUA } from '../constants';");
    expect(bagua).toContain('export { MOUNTAIN_TO_GUA };');
    // bagua 里不许再出现表定义
    expect(bagua).not.toContain("export const MOUNTAIN_TO_GUA: Record<string, string> = {");
  });

  it('锁2（环的成因）：fengshui-light 侧的两个消费方改为直接引 constants，不许再引 bagua', () => {
    for (const f of ['src/engine/fengshui/yang/bazhai_residential.ts', 'src/engine/fengshui/yang/shop_layout_engine.ts']) {
      const src = read(f);
      expect(src).toContain("import { MOUNTAIN_TO_GUA } from '../constants';");
      expect(src).not.toContain("import { MOUNTAIN_TO_GUA } from './bagua';");
    }
  });

  it('锁3：chunk 分组仍把 constants 归 fengshui-light、bagua 归 engine-fengshui（口径未变）', () => {
    const vite = read('vite.config.ts');
    // fengshui-light 组包含 constants
    const lightLine = vite.split(String.fromCharCode(10)).find((l) => l.includes("return 'fengshui-light'"));
    expect(lightLine).toBeTruthy();
    expect(lightLine).toContain('constants'); // constants 必须在 fengshui-light 组里
    // 若未来把 bagua 也放进 fengshui-light，请同时删除本锁并在台账说明"环已不存在"
  });
});
