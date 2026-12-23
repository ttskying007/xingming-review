/**
 * B4799 —— 紫微宫内星曜 chip **静默只显示前 N 个**（本命煞星只显示 1 颗）。
 *
 * 现场：`palace.shaStars.slice(0, 1)` ⇒ 宫内若有擎羊+陀羅+火星，用户只看到**擎羊**，且没有任何提示；
 * 小限同理（`auxStars.slice(0,3)` / `evilStars.slice(0,2)`）。
 * 这是 B4587「面板必须能翻到全部」与 B4577「+N 徽标」的同族第三例。
 *
 * 处置：纯函数 `starChips()` + 组件 `StarChipsRow`（三处共用）；
 * **`cap` 只是"默认显示几个"，超出部分以 `+N` 自曝，`title` 给全量名字**。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { starChips } from '../../src/components/panels/ziwei/star_chips';
import { StarChipsRow } from '../../src/components/panels/ziwei/StarChipsRow';

const ROOT = path.resolve(__dirname, '../..');
const PANEL = path.join(ROOT, 'src/components/panels/ZiweiPanel.tsx');

describe('B4799 星曜 chip 必须「+N」自曝', () => {
  it('① 语义：shown 恰为 cap 个，rest 为剩余，title 是全量', () => {
    const c = starChips(['擎羊', '陀羅', '火星'], 1);
    expect(c.shown).toEqual(['擎羊']);
    expect(c.rest).toEqual(['陀羅', '火星']);
    expect(c.hasMore).toBe(true);
    expect(c.title).toBe('擎羊、陀羅、火星');

    expect(starChips(['擎羊'], 3)).toMatchObject({ shown: ['擎羊'], rest: [], hasMore: false });
    expect(starChips([], 3)).toMatchObject({ all: [], shown: [], hasMore: false });
    expect(starChips(null, 3)).toMatchObject({ all: [], hasMore: false });
  });

  it('② 反证：旧写法 `slice(0,1)` 会**丢掉另外两颗**（一个 badge 都不出）', () => {
    const stars = ['擎羊', '陀羅', '火星'];
    const legacy = stars.slice(0, 1);
    expect(legacy).toHaveLength(1);
    expect(legacy).not.toContain('陀羅'); // 用户看不到
    const c = starChips(stars, 1);
    expect(c.rest).toEqual(['陀羅', '火星']); // 新写法必须把它们**计数出来**
    expect(c.hasMore).toBe(true);
  });

  it('③ 脏值不造幻数：空串/空白/null 成员被剔除，cap ≤0 不崩', () => {
    const c = starChips(['擎羊', '', '  ', null, undefined, '火星'], 2);
    expect(c.all).toEqual(['擎羊', '火星']);
    expect(c.shown).toEqual(['擎羊', '火星']);
    expect(starChips(['擎羊', '火星'], 0)).toMatchObject({ shown: [], rest: ['擎羊', '火星'], hasMore: true });
    expect(starChips(['擎羊'], NaN).shown).toEqual([]);
  });

  it('④ 渲染（jsdom 不必挂整个面板）：超出 cap 出现 `+N` 且 title 是全量；未超出则不出现', () => {
    const more = renderToStaticMarkup(
      React.createElement(StarChipsRow, { list: ['擎羊', '陀羅', '火星'], cap: 1, tone: 'rose', testId: 'ziwei_sha_more' }),
    );
    // 可见文本（剥掉标签，title 也就不算了）里只有 cap 个 + 「+N」
    const visible = more.replace(/<[^>]*>/g, '');
    expect(visible).toContain('擎羊');
    expect(visible).not.toContain('陀羅'); // 折叠（只在 title 里）
    expect(visible).toContain('+2');
    expect(more).toContain('title="擎羊、陀羅、火星"');
    expect(more).toContain('ziwei_sha_more');

    const exact = renderToStaticMarkup(
      React.createElement(StarChipsRow, { list: ['擎羊', '陀羅'], cap: 3, testId: 'x' }),
    );
    expect(exact).toContain('擎羊');
    expect(exact).toContain('陀羅');
    expect(exact).not.toContain('+');
    expect(exact).not.toContain('title=');

    expect(renderToStaticMarkup(React.createElement(StarChipsRow, { list: [], cap: 3 }))).toBe('');
  });

  it('⑤ 接线：三处都走 StarChipsRow，旧 `slice(0, 1)` 写法不许复活', () => {
    const src = fs.readFileSync(PANEL, 'utf8');
    expect(src).toContain('import { StarChipsRow } from "./ziwei/StarChipsRow"');
    const uses = src.match(/<StarChipsRow /g) ?? [];
    expect(uses.length).toBe(3);
    expect(src).toContain('list={palace.shaStars} cap={3} tone="rose" testId="ziwei_sha_more"');
    expect(src).toContain('list={xiaoxian.auxStars} cap={3} tone="sky" testId="ziwei_xiaoxian_aux_more"');
    expect(src).toContain('list={xiaoxian.evilStars} cap={2} tone="rose" testId="ziwei_xiaoxian_evil_more"');
    // 反证：旧写法不许复活
    expect(src).not.toContain('palace.shaStars.slice(0, 1)');
    expect(src).not.toContain('xiaoxian.auxStars.slice(0, 3)');
    expect(src).not.toContain('xiaoxian.evilStars.slice(0, 2)');
  });
});
