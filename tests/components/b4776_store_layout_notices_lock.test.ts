// @vitest-environment jsdom
/**
 * B4776 —— 门店布局「推定输入」与「降级子块」上屏（此前引擎产出、`src/components/` 零读者）。
 *
 * 现场（审计 `grep`）：`shop_layout_engine.ts` 产出 `inputProvenanceNote` / `degradedSections`，
 * 而整个组件树里没有任何消费者 —— 正是"算而不显"（B4071/B4073/B4090 同族）：
 *  - 缺行业时按「零售」推算的**招牌配色 / 门面材质 / 单双开**看着像量身定制（B4076 可执行决策档）；
 *  - `frontDesign` / `siteExtended` 抛错时对应块**静默消失**，用户以为"本店不需要门面方案"。
 *
 * 判据三层：① 纯函数语义；② 生产者↔消费者字段名对得上；③ 面板真的渲染（且两者都空时不渲染空条）。
 */
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import { render, cleanup } from '@testing-library/react';
import React from 'react';
import { describeStoreNotices } from '../../src/components/panels/store_layout_notices';
import StoreLayoutNotices from '../../src/components/panels/StoreLayoutNotices';

afterEach(() => cleanup());

describe('B4776 门店布局提示（推定输入 / 降级子块）', () => {
  it('① 纯函数：推定说明去空白、降级逐条「区块（原因）」、缺失字段不产空条', () => {
    expect(describeStoreNotices(null)).toEqual({ provenance: undefined, degraded: [] });
    expect(describeStoreNotices(undefined)).toEqual({ provenance: undefined, degraded: [] });
    expect(describeStoreNotices({})).toEqual({ provenance: undefined, degraded: [] });
    expect(describeStoreNotices({ inputProvenanceNote: '   ' })).toEqual({ provenance: undefined, degraded: [] });

    expect(describeStoreNotices({
      inputProvenanceNote: ' 以下输入为推定：行业=零售；门面宽=500cm ',
      degradedSections: [
        { section: '门面设计', reason: '鲁班尺表缺失' },
        { section: '选址扩展' },                       // 无原因：只写区块名
        { section: '   ' },                             // 空区块：跳过
        null,                                           // 非对象：跳过
        'x',                                            // 非对象：跳过
      ],
    })).toEqual({
      provenance: '以下输入为推定：行业=零售；门面宽=500cm',
      degraded: ['门面设计（鲁班尺表缺失）', '选址扩展'],
    });
  });

  it('② 反证：`degradedSections` 不是数组（脏数据）时不得抛错、也不得把字符串当区块', () => {
    expect(describeStoreNotices({ degradedSections: 'oops' as never }).degraded).toEqual([]);
    expect(describeStoreNotices({ degradedSections: [{ reason: '只有原因' }] as never }).degraded).toEqual([]);
  });

  it('③ 生产者↔消费者：引擎写的键名必须与消费者读的完全一致', () => {
    const engine = fs.readFileSync('src/engine/fengshui/yang/shop_layout_engine.ts', 'utf8');
    expect(engine).toContain('inputProvenanceNote');
    expect(engine).toContain('degradedSections');
    const consumer = fs.readFileSync('src/components/panels/store_layout_notices.ts', 'utf8');
    expect(consumer).toContain('inputProvenanceNote');
    expect(consumer).toContain('degradedSections');
    // 结构化 provenance 只给代码读（B4082），上屏的必须是人可读那一条
    expect(consumer).not.toContain('inputProvenance.');
  });

  it('④ 真实渲染：有推定输入 ⇒ 横幅在；两者都空 ⇒ 不渲染任何容器', () => {
    // 正例 1：推定输入
    let r = render(React.createElement(StoreLayoutNotices, {
      notices: describeStoreNotices({ inputProvenanceNote: '以下输入为推定：未填经营类型（按「零售」五行出招牌配色/材质）' }),
    }));
    let el = r.container.querySelector('[data-testid="store_input_provenance"]');
    expect(el).not.toBeNull();
    expect(el!.textContent).toContain('推定');
    expect(el!.textContent).toContain('零售');
    expect(r.container.querySelector('[data-testid="store_degraded_sections"]')).toBeNull();
    cleanup();

    // 正例 2：降级子块（文案必须说清"是计算失败，不是本店不需要"，B3777）
    r = render(React.createElement(StoreLayoutNotices, {
      notices: describeStoreNotices({ degradedSections: [{ section: '门面设计', reason: '鲁班尺表缺失' }] }),
    }));
    const dg = r.container.querySelector('[data-testid="store_degraded_sections"]');
    expect(dg).not.toBeNull();
    expect(dg!.textContent).toContain('门面设计（鲁班尺表缺失）');
    expect(dg!.textContent).toContain('这是「计算失败」，不是「本店不需要」');
    cleanup();

    // 反证：两者都空 ⇒ 不渲染空容器（常显空块等于噪音）
    r = render(React.createElement(StoreLayoutNotices, { notices: describeStoreNotices({}) }));
    expect(r.container.innerHTML).toBe('');
    cleanup();
  });

  it('⑤ 面板接线：组件消费 storeNotices（不再内联重复实现）', () => {
    const panel = fs.readFileSync('src/components/panels/FengshuiStoreLayoutPanel.tsx', 'utf8');
    expect(panel).toContain("import { describeStoreNotices } from './store_layout_notices'");
    expect(panel).toContain("import StoreLayoutNotices from './StoreLayoutNotices'");
    expect(panel).toContain('const storeNotices = describeStoreNotices(design as unknown as');
    expect(panel).toContain('<StoreLayoutNotices notices={storeNotices} />');
    // 反证：面板里不许再各写一份 testid/文案（否则组件与内联两份必然漂移）
    expect(panel).not.toContain('data-testid="store_input_provenance"');
    expect(panel).not.toContain('这是「计算失败」，不是「本店不需要」');
  });
});
