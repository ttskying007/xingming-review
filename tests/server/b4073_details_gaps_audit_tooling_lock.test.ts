/**
 * B4073 — **为什么门店没有同型缺陷**：强类型 vs `Record<string, unknown>`
 *
 * 阴宅/阳宅的 `details` 是宽松类型（`Record<string, unknown>` / 插件拼装），
 * 面板读一个不存在的字段 **tsc 不报** ⇒ B4070/B4072 那类"读者存在、数据恒空"才会长期存活。
 * 门店读的是 `design`（`ShopDesign`，有接口定义）⇒ 读错字段 tsc 直接报错 ⇒ 无同型缺陷。
 *
 * 本锁把这个**根因判断**钉住：门店必须保持强类型；`details` 侧的缺口靠审计脚本覆盖。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B4073 details 缺口审计工具化', () => {
  it('锁1：两个审计脚本都有 npm 入口（B3892 口径：长期检查必须有能自解释的入口）', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['audit:details-gaps']).toContain('audit_details_read_gaps.mjs');
    expect(pkg.scripts['audit:yang-details-gaps']).toContain('audit_yang_details_read_gaps.mjs');
  });

  it('锁2：门店读的是强类型对象（design/ShopDesign），不走 details', () => {
    const panel = fs.readFileSync('src/components/panels/FengshuiStoreLayoutPanel.tsx', 'utf8');
    expect(panel).not.toMatch(/\.details\?\.[a-zA-Z]/);
    const engine = fs.readFileSync('src/engine/fengshui/yang/shop_layout_engine.ts', 'utf8');
    // 实际类型名是 `ShopLayoutDesign`（面板 state 标注为 `useState<ShopLayoutDesign | null>`）
    expect(engine).toContain('export interface ShopLayoutDesign');
    expect(panel).toContain('useState<ShopLayoutDesign | null>');
  });

  it('锁3：阳宅/阴宅的 details 确实是宽松类型（这是缺口的成因，必须留痕）', () => {
    const yang = fs.readFileSync('src/engine/fengshui/yang/bagua.ts', 'utf8');
    expect(yang).toContain('details: Record<string, unknown>');
  });

  it('锁4：审计脚本留痕 B4071/B4072（可追溯到具体批次）', () => {
    expect(fs.readFileSync('scripts/audit_details_read_gaps.mjs', 'utf8')).toContain('B4071');
    expect(fs.readFileSync('scripts/audit_yang_details_read_gaps.mjs', 'utf8')).toContain('B4072');
  });
});
