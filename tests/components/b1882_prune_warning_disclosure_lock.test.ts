// B1882 锁：剪枝披露 UI 直透（引擎 meta.warnings → VeinListPanel 龙脉区块）
// 背景：B1880 实机批登记「条支脉保留披露词 console 未捕获」——根因为披露断链：
// vein_contract 产出 meta.warnings（剪枝/防过少/DEM 质量），前端仅展示数值
// （已剪枝 N 条/上限 M），文字级诚实化披露未渲染。B1882 补 UI 直透。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

describe('B1882 剪枝披露 UI 直透锁', () => {
  const src = readFileSync('src/components/panels/yin/VeinListPanel.tsx', 'utf-8');

  it('1.1 veinStandard.meta 类型含 warnings 字段（类型锚）', () => {
    expect(src).toMatch(/meta:\s*\{[^}]*warnings:\s*string\[\]/s);
  });

  it('1.2 龙脉区块渲染披露条目（⚠ 披露 UI 锚）', () => {
    expect(src).toContain("label: '⚠ 披露'");
    // 直透自 meta.warnings（非硬编码文案）
    expect(src).toMatch(/meta\.warnings\s*\?\?\s*\[\]/);
  });

  it('1.3 披露条数上限 4（防面板淹没）', () => {
    expect(src).toMatch(/\.slice\(0,\s*4\)/);
  });

  it('1.4 披露文本截断保护（长提示不破版式）', () => {
    expect(src).toMatch(/w\.length > 42/);
  });

  it('1.5 引擎侧 warnings 产出点在位（vein_contract 剪枝披露）', () => {
    const eng = readFileSync('src/engine/fengshui/yin/vein_contract.ts', 'utf-8');
    expect(eng).toContain('已按强度剪枝');
    expect(eng).toMatch(/合格支脉仅/);
    expect(eng).toContain('warnings: string[]');
  });

  it('1.6 实机证据：披露条目渲染截图在盘', () => {
    // 2026-09-30 实机：秦始皇陵寻龙后披露全文
    // 「⚠ 披露 已按强度剪枝：39 条支脉保留 8 条展示
    //  （阈值 30 分，其余可手动开启）」
    const { existsSync } = require('fs');
    expect(existsSync('docs/_b1882_disclosure_live.png')).toBe(true);
  });
});
