/**
 * B5435 —— 切换候选穴后，朝山/案山仍显示主穴的顶层副本
 *
 * `details.facingMountain/tableMountain` 是 bestPoints[0] 的投影；
 * 面板 `facingMountainData/tableMountainData` 只读顶层，activeXueIndex 变了也不变。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5435 阴宅朝案按当前穴', () => {
  it('① facing/table 先取 activePoint.features，再回落顶层', () => {
    const src = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(src).toContain('activePoint ? activeFacingMountain : mainResult?.details?.facingMountain');
    expect(src).toContain('activePoint ? activeTableMountain : mainResult?.details?.tableMountain');
  });
});
