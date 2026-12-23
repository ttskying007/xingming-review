import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanGuanQuyunDayun } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';

const P = (qian: string, yue: string, ri: string, shi: string) => [
  { gan: qian[0], zhi: qian[1] }, { gan: yue[0], zhi: yue[1] }, { gan: ri[0], zhi: ri[1] }, { gan: shi[0], zhi: shi[1] },
];
const ROOT = resolve(__dirname, '../..');

describe('B2937 官格取运 W 层守卫接线锁', () => {
  it('3.1 函数语义维持：官格盘+运干合官（庚生酉月官透甲运? 甲不合庚——用乙运合庚官）', () => {
    // 庚日，酉月藏辛=劫——官格须月令含正官：用申月（藏庚? 庚=比肩）。改丙日酉月（辛=正财）非官。
    // 官格盘：甲日酉月（辛=正官），原局己年干? 己=正财非官。官透=辛在干头：年辛。
    const r = assessZhenquanGuanQuyunDayun(P('辛未', '癸酉', '甲寅', '甲子'), '己巳');
    // 己合甲? WU_HE 辛=丙——运干己与官辛? 官干=辛（年干），W1=运干五合官干：己≠丙。守卫不应触发
    expect(r.find((n) => n.verse === '运逢合官')).toBeFalsy();
  });

  it('3.2 函数语义维持：运干合官触发（甲日酉月年辛官，运丙——丙辛合）', () => {
    const r = assessZhenquanGuanQuyunDayun(P('辛未', '癸酉', '甲寅', '甲子'), '丙戌');
    expect(r.find((n) => n.verse === '运逢合官')).toBeTruthy();
  });

  it('3.3 接线锁：generateDayunPhases 含 B2937 守卫循环+import 在位', () => {
    const s = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(s).toContain('assessZhenquanGuanQuyunDayun');
    expect(s).toContain('真诠官格守卫·');
    expect(s).toContain('B2899 W1-W4 缺口补全');
  });

  it('3.4 非官格盘静默（月令无正官）', () => {
    const r = assessZhenquanGuanQuyunDayun(P('庚申', '戊寅', '甲午', '壬申'), '丙戌');
    expect(r).toHaveLength(0);
  });
});
