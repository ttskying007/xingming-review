/**
 * B4071 — 龙脉树必须在**面板侧**由已有的 dragonVeins 构造
 *
 * 现场：`useYinDerived` 读 `details.dragonVeinTree`，而 `index.ts` **从不产出**该字段 ⇒ 恒 null ⇒
 * 形家线稿的树状层级标注从未生效。`buildDragonVeinHierarchy` 在 `dragon_vein.ts` 里实现完整却一次没被调用。
 *
 * 处置：面板侧纯构造（不要求引擎再透出一份 —— `DragonVein` 含 path，翻倍透出会明显撑大报告）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const UI = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
const ENGINE = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

describe('B4071 龙脉树', () => {
  it('锁1：面板 import 了 buildDragonVeinHierarchy 并调用', () => {
    expect(UI).toContain("import { buildDragonVeinHierarchy } from '../../../engine/fengshui/yin/dragon_vein';");
    expect(UI).toContain('buildDragonVeinHierarchy(dragonVeins as DragonVein[])');
  });

  it('锁2（反证·不重复透出）：引擎侧仍然不产出 dragonVeinTree', () => {
    expect(ENGINE).not.toContain('dragonVeinTree:');
  });

  it('锁3：留痕（说明"实现完整却从未调用"这个事实）', () => {
    expect(UI).toContain('B4071');
    expect(UI).toContain('一次都没调用');
  });

  it('锁4：dragonVeins 为空时不构造（避免空树被当作"有层级"）', () => {
    expect(UI).toContain('Array.isArray(dragonVeins) && dragonVeins.length > 0');
  });
});
