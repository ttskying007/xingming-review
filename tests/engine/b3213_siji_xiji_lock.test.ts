/**
 * B3213 锁：命海卷六「四季喜忌歌」+冲坐死败运+断劫运（bazi_siji_xiji.ts）
 * 语证：minghai_quanbian_juan6.txt 夏歌/冬歌/冲坐死败/断劫运段照录。
 * 春歌残缺/秋歌 OCR 重破损→登记不装；卯运死断=寿元红线不装；从格域与 geju 族重叠不重复装。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessSijiXiji, SUMMER_SONG_QUOTE, WINTER_SONG_QUOTE } from '../../src/engine/bazi/bazi_siji_xiji.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('b3213 四季喜忌歌锁', () => {
  it('锁1: 夏金带水喜水运——庚日夏月柱带水行壬运出宜注', () => {
    // 庚午月柱带水：柱含壬/癸/亥/子
    const chart = [P('甲', '申'), P('庚', '午'), P('庚', '子'), P('壬', '午')];
    const r = assessSijiXiji(chart, '庚', '午', '壬寅');
    const hit = r.find(x => x.verse === '夏歌' && x.kind === '宜');
    expect(hit, JSON.stringify(r)).toBeTruthy();
    expect(hit!.verdict).toContain('夏金帶水喜水運');
  });

  it('锁2: 夏水忌东运——壬日夏月行寅运出忌注（洩源基）', () => {
    const chart = [P('甲', '申'), P('丙', '午'), P('壬', '子'), P('甲', '辰')];
    const r = assessSijiXiji(chart, '壬', '午', '甲寅');
    const hit = r.find(x => x.verse === '夏歌' && x.kind === '忌');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('忌去東運洩源基');
  });

  it('锁3: 夏火得金喜水运+行东忌——丙日夏月柱带金', () => {
    const chart = [P('甲', '申'), P('丙', '午'), P('丙', '申'), P('庚', '寅')];
    const rWater = assessSijiXiji(chart, '丙', '午', '壬子');
    expect(rWater.find(x => x.kind === '宜')?.verdict).toContain('夏火得金喜水運');
    const rEast = assessSijiXiji(chart, '丙', '午', '甲寅');
    expect(rEast.find(x => x.kind === '忌')?.verdict).toContain('行東太旺豈爲良');
  });

  it('锁4: 冬水有根宜木火+辰地防荆棘', () => {
    const chart = [P('甲', '子'), P('丙', '子'), P('壬', '辰'), P('甲', '辰')];
    const rMao = assessSijiXiji(chart, '壬', '子', '癸卯');
    expect(rMao.find(x => x.kind === '宜')?.verdict).toContain('冬水有根宜木火');
    const rChen = assessSijiXiji(chart, '壬', '子', '甲辰');
    expect(rChen.find(x => x.kind === '忌')?.verdict).toContain('防荆棘');
  });

  it('锁5: 冬土有水喜寅申', () => {
    const chart = [P('甲', '子'), P('丙', '子'), P('戊', '子'), P('壬', '子')];
    const r = assessSijiXiji(chart, '戊', '子', '甲寅');
    const hit = r.find(x => x.verse === '冬歌');
    expect(hit, JSON.stringify(r)).toBeTruthy();
    expect(hit!.verdict).toContain('冬土有水喜寅申');
  });

  it('锁6: 冲坐死败——月提子午卯酉忌子午卯酉运', () => {
    const chart = [P('甲', '子'), P('丙', '子'), P('戊', '寅'), P('庚', '申')];
    const r = assessSijiXiji(chart, '戊', '子', '庚午');
    const hit = r.find(x => x.verse === '冲坐死败');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('見灾刑破耗');
  });

  it('锁7: 断劫运——原命露偏财怕劫运（甲日戊偏财露+行甲运劫）', () => {
    const chart = [P('甲', '子'), P('丙', '寅'), P('甲', '戌'), P('戊', '辰')];
    const rJie = assessSijiXiji(chart, '甲', '寅', '甲子');
    expect(rJie.find(x => x.verse === '断劫运')).toBeTruthy();
    const rOther = assessSijiXiji(chart, '甲', '寅', '辛未'); // 辛非比劫（官杀）→不出劫运注
    expect(rOther.find(x => x.verse === '断劫运')).toBeFalsy();
  });

  it('锁8: 接线锚+语证锚+登记不装负断言', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain('assessSijiXiji(cgbgPillars, chart.day.gan, chart.month.zhi, dy.ganZhi)');
    expect(src).toContain('命海全编卷六');
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/minghai_quanbian_juan6.txt'), 'utf-8');
    expect(corpus).toContain('夏金帶水喜水運');
    expect(corpus).toContain('冬水有根宜木火');
    // 春歌/秋歌登记不装：新模块无春季/秋季装机断言域
    const mod = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_siji_xiji.ts'), 'utf-8');
    expect(mod).not.toContain("monthZhi === '寅'"); // 春季未装机（寅卯辰=春月支）
    expect(mod).not.toContain("monthZhi === '申'"); // 秋季未装机
    expect(SUMMER_SONG_QUOTE).toContain('夏木喜水却相宜');
    expect(WINTER_SONG_QUOTE).toContain('金水東南忌見辰');
  });
});
