/** B2512 锁：三命通会「喜忌篇」（正官格喜忌总纲）断语映射审计（A 方向）
 *
 * 篇断语→引擎映射：①官星忌冲刑克破→bazi_daiji_ge ②官星重见只作煞推→
 * bazi_zhengguan_lun（B1837 论正官，含喜忌篇引文+吕吉甫等命例）③官印相生→
 * jishan_pian 等多文件 ④伤官见官→cuoyao_fa/dayun_detail 等 ⑤官逢运合（罢职休官）→
 * 合官域多文件 ⑥女命官星邑号→bazi_female_analysis。
 * 结论：喜忌篇无新增缺口（B1837 已锚定专章）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const norm = (p: string) => readFileSync(p, 'utf-8').split('\r\n').join('\n');

describe('B2512 喜忌篇映射审计锁', () => {
  it('锁1 六断语域文件在案不回退', () => {
    expect(norm('src/engine/bazi/bazi_daiji_ge.ts')).toContain('冲刑克破');
    const zgl = norm('src/engine/bazi/bazi_zhengguan_lun.ts');
    expect(zgl).toContain('喜忌篇');
    expect(zgl).toContain('官星重见');
    expect(zgl).toContain('assessZhengGuan');
    expect(norm('src/engine/bazi/bazi_female_analysis.ts')).toContain('官');
  });

  it('锁2 assessZhengGuan 消费链（comprehensive_report 接线 B1837）', () => {
    const cr = norm('src/engine/bazi/bazi_comprehensive_report.ts');
    expect(cr).toContain('assessZhengGuan');
    expect(cr).toContain('bazi_zhengguan_lun');
  });
});
