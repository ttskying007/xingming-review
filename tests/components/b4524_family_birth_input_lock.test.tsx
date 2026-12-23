/**
 * B4524 —— 三个面板都要支持**两种输入**：属相 / 出生时间（用户："八字或属相类"）
 *
 * 引擎侧 `FamilyMemberInput` 早就同时支持 `zodiac` 与 `birthDateTime`，
 * 但阳宅/阴宅面板此前只有属相下拉 ⇒ "按八字参与"这条路径在 UI 上不可达。
 * 判据：三处面板都能切换 kind 并透传 birthDateTime；且文案写明立春口径差异。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANELS = [
  ['src/components/panels/FengshuiOpenDatePanel.tsx', 'zeri_family_block'],
  ['src/components/panels/FengshuiYangPanel.tsx', 'yang_family_bar'],
  ['src/components/panels/FengshuiYinPanel.tsx', 'yin_family_bar'],
] as const;

describe('B4524 家庭成员：属相 + 出生时间两种输入', () => {
  it.each(PANELS)('%s 支持 kind 切换并透传 birthDateTime', (file, testid) => {
    const src = fs.readFileSync(file, 'utf8');
    expect(src).toContain(testid);
    expect(src).toMatch(/kind: 'zodiac' \| 'birth'/);
    expect(src).toContain('birthDateTime');
  });

  it('引擎入参类型确实两路都收（反证：不许只支持属相）', () => {
    const fm = fs.readFileSync('src/engine/family_members.ts', 'utf8');
    expect(fm).toContain('birthDateTime?: string');
    expect(fm).toContain('zodiac?: string');
    // birth 优先，且解析不出不猜
    expect(fm).toMatch(/if \(raw\?\.birthDateTime\)/);
    expect(fm).toContain('skipped.push(');
  });
});
