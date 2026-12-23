/**
 * B1008 永久测试：七政流年面板常量单一来源 + 三合组不变量（简化稳健版）
 *
 * 由来（枚举对拍审计，B1007 同法）：
 *   · `QizhengLiunianPanel.BRANCH_ORDER` 原为**本地重复数组**，与引擎 `constants.BRANCHES`
 *     取值相同 ⇒ 双源（引擎调整支序时静默漂移）→ 已改为引用 `BRANCHES`。
 *   · 面板 `SANHE_GROUPS`（三合局）须与八字 `shensha_calc.SANHE_TABLE` 表达**同一三合体系**。
 *   · 面板内星曜关系「夹/拱/冲/照」须与 `RELATION_COLORS` 键集一致（否则徽章无样式）。
 *
 * 注：本测试只做**字符串包含/常量等价**断言，不做源码正则解析（避免转义脆弱性）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const panel = read('src/components/visualizations/QizhengLiunianPanel.tsx');
const baziCalc = read('src/engine/bazi/shensha_calc.ts');

/** 标准三合局（组首 → 三支），用于校验两处源码表达同一体系 */
const SANHE_CANON: Array<[string, string[]]> = [
  ['申', ['申', '子', '辰']],
  ['寅', ['寅', '午', '戌']],
  ['巳', ['巳', '酉', '丑']],
  ['亥', ['亥', '卯', '未']],
];

describe('B1008 七政面板常量与三合不变量', () => {
  it('BRANCH_ORDER 引用引擎 BRANCHES（双源消除）', () => {
    expect(panel).toContain('const BRANCH_ORDER = BRANCHES;');
    expect(panel).toContain("import { BRANCHES } from '../../engine/constants.ts';");
    expect(panel).not.toContain('const BRANCH_ORDER = ["子", "丑"');
    expect([...BRANCHES]).toEqual(['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']);
  });

  it('面板 SANHE_GROUPS 表达标准三合局（十二支全覆盖）', () => {
    for (const [head, group] of SANHE_CANON) {
      // 组首行形如  申: ["申", "子", "辰"],  —— 以「三支同现」断言表达一致
      const asWritten = group.map((b) => '"' + b + '"').join(', ');
      expect(panel, `面板应含三合组 ${group.join('')}`).toContain(asWritten);
      void head;
    }
  });

  it('八字 SANHE_TABLE 与三合局自洽（各星组内位/组外位符合定义）', () => {
    // 组内位：将星（组首）、华盖（组首+2 位 → 申子辰→辰）
    // 组外位：驿马（组首+2 的冲？实际标准：申子辰马在寅）、劫煞（申子辰劫在巳）
    const expectPerHead: Record<string, Record<string, string>> = {
      申: { jiangxing: '子', huagai: '辰', yima: '寅', jiesha: '巳' },
      寅: { jiangxing: '午', huagai: '戌', yima: '申', jiesha: '亥' },
      巳: { jiangxing: '酉', huagai: '丑', yima: '亥', jiesha: '寅' },
      亥: { jiangxing: '卯', huagai: '未', yima: '巳', jiesha: '申' },
    };
    for (const [head, wants] of Object.entries(expectPerHead)) {
      for (const [key, want] of Object.entries(wants)) {
        // 源码中该键的表以「组首: '位'」书写
        const line = key + ": {";
        expect(baziCalc, `${key} 表应存在`).toContain(line);
        const idx = baziCalc.indexOf(line);
        const seg = baziCalc.slice(idx, idx + 200);
        expect(seg, `${key} 组首 ${head} 应为 ${want}`).toContain(head + ": '" + want + "'");
      }
    }
  });

  it('星曜关系配色覆盖「夹/拱/冲/照」且查表处使用', () => {
    expect(panel).toContain('const RELATION_COLORS: Record<string, string> = {');
    for (const k of ['夹', '拱', '冲', '照']) {
      expect(panel, `RELATION_COLORS 应含 ${k}`).toContain('  ' + k + ':');
    }
    expect(panel).toContain('type: "夹" | "拱" | "冲" | "照";');
    expect(panel).toContain('RELATION_COLORS[r.type]');
  });
});
