// B1891 锁：统论限说限段注记接线（B1887 引擎 → qizheng_liunian_engine 大限段）
// QizhengDayunStep 新增 xianlunNotes（assessXianlun 单段调用）+ zhushiClauses（B1889 十忌照录）。
// 诚实登记：限说注记为静态本命盘判定（同 B1887 范围），限主飞度/行年等深化仍不实装。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const eng = readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8');

describe('B1891 限说接线锁', () => {
  it('1.1 引擎 import 双锚（assessXianlun + ZHUSHI）', () => {
    expect(eng).toContain('import { assessXianlun, type XianlunNote } from "../qizheng/qizheng_xianlun.ts"');
    expect(eng).toContain('import { ZHUSHI } from "../qizheng/qizheng_zhusha_daoxian.ts"');
  });

  it('1.2 QizhengDayunStep 类型锚（xianlunNotes + zhushiClauses）', () => {
    expect(eng).toContain('xianlunNotes?: XianlunNote[];');
    expect(eng).toContain('zhushiClauses?: readonly string[];');
  });

  it('1.3 buildDayunStep 接线锚（单段 TimingPeriod 形态喂 assessXianlun）', () => {
    expect(eng).toMatch(/xianlunNotes:\s*assessXianlun\(chart,\s*\[\{/);
    expect(eng).toMatch(/startAge:\s*period\.startAge,\s*endAge:\s*period\.endAge,\s*palaceName:\s*period\.palaceName/);
    expect(eng).toContain('zhushiClauses: ZHUSHI,');
  });

  it('1.4 联动：B1887 引擎与 B1889 十忌文件存在且导出在位', () => {
    const x = readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8');
    expect(x).toContain('export function assessXianlun');
    const d = readFileSync('src/engine/qizheng/qizheng_zhusha_daoxian.ts', 'utf-8');
    expect(d).toContain('export const ZHUSHI');
  });
});
