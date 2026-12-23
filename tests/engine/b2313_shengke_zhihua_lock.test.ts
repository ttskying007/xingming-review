/**
 * B2313 锁：三命通会·论生尅制化批一（sanming_tonghui.txt @373786 起）
 * 12 夹具命中断言（contains）+ 空输入负例 + 引语 11 条扁平唯一核验 + 接线/台账断言。
 * 夹具命中集实证（tsx 探针 2026-10-06）：r1=[xianGanYi,zhiHou,maWuJiang,maDaiJian]
 * r2=[ciWeiSun,zhiHou,xianchiRi,taoDaiSha] r3=[ciWeiSun,zhiQian,maWuJiang,xueTang]
 * r4=[ciWeiSun,zhiHou] r5=[jiangDangGuan,maWuJiang,maDaiJian] r6=[zhiHou,zhongXiong]
 * r7=[zhiQian,xianchiRi,maWuJiang] r8=[xianGanYi,xianchiRi,taoDaiSha]
 * r9=[xianGanYi,zhiQian,maWuJiang] r10=[ciWeiSun,maWuJiang,maDaiJian]
 * r11=[chunYang]（B2315 扩判后新增并发 [woShengWoKe,guanGuiChengTing,shaJianGuanYin,shenBuRen]） r12=[xianGanYi,chunYang,duHu] r13=[maDaiJian,xueTang]
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { assessShengKeZhihua, type ShengKePillar } from '../../src/engine/bazi/bazi_shengke_zhihua.ts';

const P = (gan: string, zhi: string): ShengKePillar => ({ gan, zhi });
const RUN = (ps: string[], dg: string) => assessShengKeZhihua(ps.map((s) => P(s[0], s[1])), dg);
const hitKey = (ps: string[], dg: string, key: string) => RUN(ps, dg).some((h) => h.key === key);

describe('B2313 论生尅制化批一', () => {
  it('r1 先干之益（甲日癸印透）', () => { expect(hitKey(['甲子', '癸酉', '甲申', '丙寅'], '甲', 'xianGanYi')).toBe(true); });
  it('r2 次位之损（甲日乙劫透）', () => { expect(hitKey(['乙丑', '丙子', '甲午', '乙亥'], '甲', 'ciWeiSun')).toBe(true); });
  it('r3 支神前气（子年丑寅辰迎前≥2）', () => { expect(hitKey(['庚子', '丁丑', '丙寅', '壬辰'], '丙', 'zhiQian')).toBe(true); });
  it('r4 支神后宫（子年亥戌申后宫≥2）', () => { expect(hitKey(['庚子', '丁亥', '丙戌', '戊申'], '丙', 'zhiHou')).toBe(true); });
  it('r5 一将当关（官杀透≥2+食神制）', () => { expect(hitKey(['庚申', '辛未', '甲子', '丙寅'], '甲', 'jiangDangGuan')).toBe(true); });
  it('r6 众凶克主（官杀频次≥4 无印比透）', () => { expect(hitKey(['庚申', '辛酉', '甲辰', '庚午'], '甲', 'zhongXiong')).toBe(true); });
  it('r7 咸池坐日（子年日酉+财官同宫清奇）', () => {
    const hits = RUN(['戊子', '丁丑', '甲酉', '丙寅'], '甲').filter((h) => h.key === 'xianchiRi');
    expect(hits).toHaveLength(1);
    expect(hits[0].verdict).toContain('清奇');
  });
  it('r8 桃花带煞（日时桃花+冲合≥2）', () => { expect(hitKey(['庚午', '戊子', '乙卯', '癸酉'], '乙', 'taoDaiSha')).toBe(true); });
  it('r9 驿马无缰（马在柱无三合六合）', () => { expect(hitKey(['戊子', '乙丑', '丙辰', '庚寅'], '丙', 'maWuJiang')).toBe(true); });
  it('r10 马头带箭（时马被年冲无合）', () => { expect(hitKey(['戊申', '丁丑', '丙辰', '庚寅'], '丙', 'maDaiJian')).toBe(true); });
  it('r11 纯阳地户（四支全阳+旬空外）', () => { expect(RUN(['庚子', '戊寅', '甲戌', '丙午'], '甲').map((h) => h.key)).toContain('chunYang'); }); // B2315 扩判后并发命中 [woShengWoKe,guanGuiChengTing,shaJianGuanYin,shenBuRen]，判据普适并发非回退
  it('r12 独虎天门（岁月寅+时戌+木支≥2）', () => { expect(hitKey(['戊寅', '甲寅', '丙辰', '甲戌'], '丙', 'duHu')).toBe(true); });
  it('r13 学堂逢驿马（丙日寅长生+马在柱）', () => { expect(hitKey(['戊申', '辛丑', '丙寅', '戊子'], '丙', 'xueTang')).toBe(true); });
  it('负例：柱数不足返回空', () => { expect(assessShengKeZhihua([P('甲', '子'), P('癸', '酉')], '甲')).toEqual([]); });

  it('r14 引语核验：11 条语料扁平唯一', () => {
    const raw = readFileSync(join(process.cwd(), 'docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
    const flat = (raw.match(/[一-鿿]/g) || []).join('');
    const quotes = ['日主最喜先干日主应嫌次位', '支神前气支神后宫', '一将当关羣邪自服', '众凶尅主只力难胜', '日主坐咸池江湖花酒', '桃花带煞娼优隶卒之徒', '驿马无缰南北东西之客', '马头带箭生于秦而死于楚', '纯阳地户包阴兵权显赫', '独虎天门带木台阁清高', '学堂逢驿马山斗文章'];
    for (const q of quotes) expect(flat.split(q).length - 1, q).toBe(1);
  });
  it('r15 接线与台账落账', () => {
    const rep = readFileSync(join(process.cwd(), 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain('assessShengKeZhihua');
    expect(rep).toContain('论生尅制化');
    const ledger = 'docs/问题发现台账.md';
    expect(existsSync(ledger)).toBe(true);
    expect(readFileSync(join(process.cwd(), ledger), 'utf-8')).toContain('B2313（八百六十八');
  });
  it('r16 引擎源码含诚实不装清单', () => {
    const src = readFileSync(join(process.cwd(), 'src/engine/bazi/bazi_shengke_zhihua.ts'), 'utf-8');
    expect(src).toContain('诚实不装');
    expect(src).toContain('象成一家');
  });
});
