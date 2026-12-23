/**
 * B1014 永久测试：七政流年层**年支单一来源** + 死代码清理（对标 B1013）
 *
 * 审计发现：`qizheng_liunian_engine.ts` 内曾并存两套「年支」推导：
 *   · **live 路径**：`getYearGanZhi(year).zhi`（yearIndex = (year−4) % 60；B514 口径）
 *   · **死代码** `getTaiSuiBranch(year) = BRANCHES[((year−1984)%12+12)%12]`
 *     —— 仅由 `void getTaiSuiBranch;` 保活（B303 把太岁计分并入驾前太岁神煞后失去调用）。
 * 两者**当前同值**（因 1984−4=1980 恰为 12 的整数倍 ⇒ 两式模 12 等价），但**双源公式**
 * 属漂移隐患 ⇒ 已删除死代码，保留唯一来源；并删除冗余 `void CLASH_MAP;`（`CLASH_MAP` 仍在用）。
 *
 * 本测试：① 锁定死代码已移除且 live 路径唯一来源；② **等价性证明**（旧公式在 1900–2100
 * 全区间与新来源一致 ⇒ 删除无行为变更）；③ 干支连续性。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ganzhiOfYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const SRC = 'src/engine/qizheng/qizheng_liunian_engine.ts';

describe('B1014 七政年支单一来源 + 死代码清理', () => {
  it('死代码 getTaiSuiBranch 已移除，且无 void 保活', () => {
    const s = read(SRC);
    expect(s).not.toContain('function getTaiSuiBranch');
    // 注意：说明注释中会引用旧写法，故按**代码形态**（行首两空格 + 分号）断言
    expect(s).not.toContain(String.fromCharCode(10) + '  void getTaiSuiBranch;');
    expect(s).not.toContain(String.fromCharCode(10) + '  void CLASH_MAP;');
    // live 路径唯一来源
    expect(s).toContain('const yearZhi = getYearGanZhi(year).zhi;');
  });

  it('等价性证明：旧公式 ((year−1984)%12) 与现来源在 1900–2100 全区间一致', () => {
    for (let y = 1900; y <= 2100; y++) {
      const oldFormula = BRANCHES[(((y - 1984) % 12) + 12) % 12];
      const liveZhi = ganzhiOfYear(y).slice(1); // gz 的第 2 字为支
      expect(liveZhi, `${y} 年支`).toBe(oldFormula);
    }
  });

  it('干支连续性：相邻年份干支各顺行一位（60 甲子回环）', () => {
    const TG = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const DZ = BRANCHES;
    for (let y = 1900; y < 2100; y++) {
      const a = ganzhiOfYear(y);
      const b = ganzhiOfYear(y + 1);
      expect(b).toBe(TG[(TG.indexOf(a[0]) + 1) % 10] + DZ[(DZ.indexOf(a[1]) + 1) % 12]);
    }
    // 锚点：1984 甲子、2024 甲辰、2026 丙午（源码头注记示例）
    expect(ganzhiOfYear(1984)).toBe('甲子');
    expect(ganzhiOfYear(2024)).toBe('甲辰');
    expect(ganzhiOfYear(2026)).toBe('丙午');
  });

  it('CLASH_MAP 仍在 live 路径使用（导入未被误删）', () => {
    const s = read(SRC);
    expect(s).toContain('CLASH_MAP[hongluan]');
    expect(s).toContain('import { BRANCHES, TIANGAN, CLASH_MAP } from "../constants.ts";');
  });
});
