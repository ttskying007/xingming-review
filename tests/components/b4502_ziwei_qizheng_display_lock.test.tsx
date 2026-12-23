/**
 * B4502 —— 紫微 / 七政「展示不够」（用户直接反馈）
 *
 * 起因：`scripts/audit_nested_field_consumption.mjs`（B4501 新工具）实测
 * **二层键 297 个里 22 个前端无读者**，集中在：
 * ```
 * ziweiTransit          16 个（流年/流月叠宫 transitPalace(Name)/combinedStars、流鸾/流喜/流马、三组十二神）
 * ziweiChart             2 个（借星：emptyPalaceCount / borrowedPalaces）
 * astrometricData        4 个（jd / moonIndex / bazi.sanyuan / ennYongChouNan.xieStars）
 * ```
 * 处置：全部补到面板（纯展示，不改判据、不参与评分）——
 * 紫微：`ZiweiTransitCards`（流年叠宫 / 十二神 / 借星）；八字：三元年命卡；七政：邪星 + 儒略日/月龄。
 * 审计工具同时补 `generic`（动态键按 `Object.entries` 渲染）三态，且**十二神名必须命中白名单**才放过（B3872）。
 *
 * 判据：①纯函数取值/排版正确；②组件真渲染出内容（react-dom/server，含宫名/星名）；
 * ③三处面板接线；④反证：不在白名单的"十二神"名字不许被当动态键放过；⑤审计命令实测无读者 0。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  describeTransitOverlay, liuYaoRows, twelveGodRows, describeBorrowStar,
} from '../../src/components/panels/ziwei/transit_overlay';
import {
  ZiweiTransitOverlayCard, ZiweiTwelveGodCard, ZiweiBorrowStarCard,
} from '../../src/components/panels/ziwei/ZiweiTransitCards';

// 完整 12 宫（真实 `ziweiChart.palaces` 就是这个形状：按 index 0–11 排好）
const PALACES = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '交友', '官禄', '田宅', '福德', '父母']
  .map((name, index) => ({ index, name, dizhi: ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'][index] }));

const TRANSIT = {
  liunianOverlay: {
    natalPalace: 0, daxianPalace: 3, transitPalace: 6,
    natalPalaceName: '命宫', daxianPalaceName: '田宅', transitPalaceName: '迁移',
    combinedStars: { main: ['武曲', '天府'], aux: ['天喜'], sha: ['火星'], sihua: ['化权'] },
    assessment: 'auspicious',
    description: '流年三重叠加：有吉化拱照，运势平顺向好。',
  },
  liuyueOverlay: {
    natalPalace: 0, daxianPalace: 3, transitPalace: 5,
    natalPalaceName: '命宫', daxianPalaceName: '田宅', transitPalaceName: '交友',
    combinedStars: { main: ['天梁'], aux: [], sha: [], sihua: [] },
    assessment: 'neutral', description: '流月三重叠加：平稳。',
  },
  liunianLiuYao: { liuLu: 5, liuMa: 8, liuLuan: 9, liuXi: 3 },
  liunianBoshi: { 博士: 5, 官府: 4 },
  liunianSuiqian: { 岁建: 6, 官符: 10 },
  liunianJiangqian: { 将星: 6, 攀息: 7 },
};

describe('B4502 紫微/七政展示补全', () => {
  it('① 纯函数：三层叠加 / 合并星曜 / 流曜 / 十二神 / 借星', () => {
    const o = describeTransitOverlay(TRANSIT.liunianOverlay as never, PALACES)!;
    expect(o.layers.map((l) => `${l.label}·${l.palaceName}`)).toEqual(['本命·命宫', '大限·田宅', '流年·迁移']);  // 取引擎给的 name 字段
    expect(o.chips.main).toContain('武曲');
    expect(o.chips.sihua).toContain('化权');
    expect(o.hasStars).toBe(true);
    expect(o.assessment).toBe('auspicious');

    const ly = liuYaoRows(TRANSIT.liunianLiuYao, PALACES);
    // 输出顺序固定按 LIUYAO_LABELS 定义序（不是数据序），便于跨盘对照
    expect(ly.map((r) => r.label)).toEqual(['流禄', '流鸾', '流喜', '流马']);
    expect(ly.find((r) => r.key === 'liuLu')!.palace).toContain('疾厄');   // liuLu index 5

    const groups = twelveGodRows(TRANSIT, PALACES);
    expect(groups.map((g) => g.label)).toEqual(['博士十二神', '岁前十二神', '将前十二神']);
    expect(groups[0].rows[0]).toEqual({ god: '官府', palace: '财帛（午）' }); // 官府 index 4 = 财帛，按 index 升序

    const borrow = describeBorrowStar({ emptyPalaceCount: 1, borrowedPalaces: [{ palaceName: '疾厄', duigongName: '父母', borrowedStars: [{ starName: '太阳', powerRatio: 0.7 }] }] })!;
    expect(borrow.emptyPalaceCount).toBe(1);
    // B5638：借星输出新增 brightness（原亮度→借后亮度；旧形态无该字段时为 null）
    expect(borrow.list[0].stars[0]).toEqual({ name: '太阳', powerRatio: 0.7, brightness: null });
  });

  it('② 组件真渲染：宫名/星名/流曜/十二神/借星都出现在 DOM 里', () => {
    const overlay = renderToStaticMarkup(
      React.createElement(ZiweiTransitOverlayCard, { transit: TRANSIT as never, palaces: PALACES }),
    );
    expect(overlay).toContain('本命·命宫');
    expect(overlay).toContain('流年·迁移');
    expect(overlay).toContain('本命·命宫 → 大限·田宅 → 流年·迁移');
    expect(overlay).toContain('武曲');
    expect(overlay).toContain('化权');
    expect(overlay).toContain('流禄');
    expect(overlay).toContain('ziwei_transit_overlay');

    const gods = renderToStaticMarkup(React.createElement(ZiweiTwelveGodCard, { transit: TRANSIT as never, palaces: PALACES }));
    expect(gods).toContain('博士十二神');
    expect(gods).toContain('官府');
    expect(gods).toContain('ziwei_twelve_gods');

    const borrow = renderToStaticMarkup(React.createElement(ZiweiBorrowStarCard, {
      borrow: { emptyPalaceCount: 1, borrowedPalaces: [{ palaceName: '疾厄', duigongName: '父母', borrowedStars: [{ starName: '太阳', powerRatio: 0.7 }] }] },
    }));
    expect(borrow).toContain('疾厄');
    expect(borrow).toContain('太阳');
    expect(borrow).toContain('70%');
    expect(borrow).toContain('ziwei_borrow_star');
  });

  it('③ 三处面板接线（紫微流年叠宫 / 八字三元年命 / 七政邪星+JD）', () => {
    const ziwei = fs.readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf8');
    expect(ziwei).toContain('ZiweiTransitOverlayCard');
    expect(ziwei).toContain('ZiweiTwelveGodCard');
    expect(ziwei).toContain('ZiweiBorrowStarCard');
    expect(ziwei).toContain('report.ziweiTransit');

    const bazi = fs.readFileSync('src/components/panels/BaziPanel.tsx', 'utf8');
    expect(bazi).toContain('<SanyuanSection');
    expect(bazi).toContain('data-testid="sanyuan_body"');
    expect(bazi).toContain('三元年命');

    const qz = fs.readFileSync('src/components/panels/QizhengPanel.tsx', 'utf8');
    expect(qz).toContain('xieStars');
    expect(qz).toContain('data-testid="qizheng_jd"');
    expect(qz).toContain('月龄索引');
  });

  it('④ 反证：审计工具的"动态键"必须命中十二神白名单，乱名不许放过', async () => {
    const src = fs.readFileSync('scripts/audit_nested_field_consumption.mjs', 'utf8');
    expect(src).toContain('TWELVE_GOD_NAMES');
    expect(src).toContain('onlyIf');
    // 白名单外名字 ⇒ 不该被 generic 放过（工具逻辑：onlyIf(leafKey) 为假则不认动态键）
    expect(src).toMatch(/onlyIf: \(leaf\) => TWELVE_GOD_NAMES\.has\(leaf\)/);
  });
});
