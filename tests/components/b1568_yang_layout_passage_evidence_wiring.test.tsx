import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

/**
 * B1568 锁：阳宅布局面板「古籍判据」证据链接线。
 * 背景：designResidentialLayout（residential_layout_engine.ts）与 designShopLayout
 * （shop_layout_engine.ts）均产出 passageEvidence + passageScoreAdjustment（注释明示
 * 「供面板展示引文」），但 FengshuiHomeLayoutPanel / FengshuiStoreLayoutPanel 均未消费
 * ——条文规则触发的证据链在布局面板不可见（显示遗漏）。
 * 修复：共享组件 YangPassageEvidenceSection，两面板在 recommendations 区块后接入。
 */

const COMMON = path.resolve('src/components/common/YangPassageEvidenceSection.tsx');
const HOME = path.resolve('src/components/panels/FengshuiHomeLayoutPanel.tsx');
const STORE = path.resolve('src/components/panels/FengshuiStoreLayoutPanel.tsx');
const read = (p: string) => fs.readFileSync(p, 'utf-8');

describe('b1568 阳宅布局古籍判据接线', () => {
  it('锁1：共享组件渲染分值/原文/来源/验证等级四要素', () => {
    const src = read(COMMON);
    expect(src).toContain('ev.passageText');
    expect(src).toContain('ev.source');
    expect(src).toContain('ev.scoreDelta');
    expect(src).toContain('ev.sourceVerification');
    expect(src).toContain('verified_original');
    expect(src).toContain('scoreAdjustment');
  });

  it('锁2：HomeLayoutPanel 引入并接入共享组件', () => {
    const src = read(HOME);
    expect(src).toContain("from '../common/YangPassageEvidenceSection'");
    expect(src).toContain('<YangPassageEvidenceSection evidence={design.passageEvidence} scoreAdjustment={design.passageScoreAdjustment} />');
  });

  it('锁3：StoreLayoutPanel 引入并接入共享组件', () => {
    const src = read(STORE);
    expect(src).toContain("from '../common/YangPassageEvidenceSection'");
    expect(src).toContain('<YangPassageEvidenceSection evidence={design.passageEvidence} scoreAdjustment={design.passageScoreAdjustment} />');
  });

  it('锁4：两布局引擎确实产出 passageEvidence 字段（防引擎侧被误删）', () => {
    const home = read(path.resolve('src/engine/fengshui/yang/residential_layout_engine.ts'));
    const store = read(path.resolve('src/engine/fengshui/yang/shop_layout_engine.ts'));
    expect(home).toContain('passageEvidence?: PassageEvidence[]');
    expect(home).toContain('passageScoreAdjustment?: number');
    expect(store).toContain('passageEvidence?: PassageEvidence[]');
    expect(store).toContain('passageScoreAdjustment?: number');
  });
});
