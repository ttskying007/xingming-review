/**
 * B1015 永久测试：八字「60 甲子工具」单一来源（B640 类改造）
 *
 * 审计（同文件/跨文件双源扫描，B1014 同法）：`get60Ganzhi` 与 `findGanzhiIndex`
 * 原在 **`ganzhi.ts` 与 `bazi_engine.ts` 各有一份逐字相同实现**（均为 `export`）⇒ 两个公开源，
 * 漂移隐患 + API 歧义。现以 `ganzhi.ts` 为**唯一实现**，`bazi_engine.ts` 改为
 * **导入 + 再导出**（保持既有调用方 API 不变；旧导入路径仍可用）。
 *
 * 另：审计确认 4 处 `getElement`（bazi_hehua/taisui/verification/wuxing_utils）虽为重复包装，
 * 但**均引用同一 `ganzhi.ts` 的 `FIVE_ELEMENTS`** ⇒ 属**良性重复**（无漂移风险），本批不动。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// 路径 A：从唯一来源导入
import { get60Ganzhi, findGanzhiIndex } from '../../src/engine/bazi/ganzhi.ts';
// 路径 B：从 bazi_engine 导入（API 兼容性验证）
import {
  get60Ganzhi as gzFromEngine,
  findGanzhiIndex as idxFromEngine,
} from '../../src/engine/bazi/bazi_engine.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1015 60 甲子工具单一来源', () => {
  it('唯一定义：bazi_engine 不再自带实现，改为再导出', () => {
    const eng = read('src/engine/bazi/bazi_engine.ts');
    expect(eng).not.toContain('export function get60Ganzhi');
    expect(eng).not.toContain('export function findGanzhiIndex');
    expect(eng).toContain("export { get60Ganzhi, findGanzhiIndex } from './ganzhi.ts';");
    const gz = read('src/engine/bazi/ganzhi.ts');
    expect(gz).toContain('export function get60Ganzhi');
    expect(gz).toContain('export function findGanzhiIndex');
  });

  it('API 兼容：两处导入导出的同一函数行为一致', () => {
    for (let i = 0; i < 60; i++) {
      expect(gzFromEngine(i)).toBe(get60Ganzhi(i));
    }
    expect(idxFromEngine('甲子')).toBe(findGanzhiIndex('甲子'));
    expect(typeof idxFromEngine).toBe('function');
  });

  it('60 甲子表完整且首尾正确（甲子 … 癸亥）', () => {
    const list = Array.from({ length: 60 }, (_, i) => get60Ganzhi(i));
    expect(new Set(list).size).toBe(60); // 60 个互异
    expect(list[0]).toBe('甲子');
    expect(list[9]).toBe('癸酉');
    expect(list[10]).toBe('甲戌');
    expect(list[59]).toBe('癸亥');
    // 回环
    expect(get60Ganzhi(60)).toBe('甲子');
    expect(get60Ganzhi(61)).toBe('乙丑');
    expect(get60Ganzhi(-1)).toBe('癸亥');
  });

  it('findGanzhiIndex 与 get60Ganzhi 互逆（60 项全覆盖）', () => {
    for (let i = 0; i < 60; i++) {
      const gz = get60Ganzhi(i);
      expect(findGanzhiIndex(gz), `${gz} 应回指 ${i}`).toBe(i);
    }
    // 非法输入回退 0（原实现语义，保持兼容）
    expect(findGanzhiIndex('甲丑')).toBe(0);
  });

  it('良性重复登记：4 处 getElement 均引用同一 FIVE_ELEMENTS（不构成漂移）', () => {
    const files = ['bazi_hehua', 'bazi_taisui', 'bazi_verification', 'bazi_wuxing_utils'];
    for (const f of files) {
      const s = read(`src/engine/bazi/${f}.ts`);
      expect(s, `${f} 应引用 ganzhi.ts 的 FIVE_ELEMENTS`).toContain('FIVE_ELEMENTS');
      expect(s).toContain('ganzhi.ts');
    }
  });
});
