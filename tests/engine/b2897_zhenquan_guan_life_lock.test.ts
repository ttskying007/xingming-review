/**
 * B2897 锁：子平真诠·论正官贵局命例域（L227-230）
 * 语料：docs/gj/txt/ziping_zhenquan.txt L227 薛相公/杂气孤官、L228 金状元、L230 范太傅（逐字核验）
 * 实装：src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts assessZhenquanGuanLiLi
 *   G1 财印两不相碍→大贵（薛相公/金状元）；G2 财印相邻相合→孤官无辅（不上七品）；
 *   G3 透干伤官+印+财：财被合去→反贵 / 财不被合→破格（L230 前半）；
 *   G4 前置：支会金伤官（巳丑/巳酉）+印解+财合去→反贵（范太傅例域，仅金局余五局 defer）
 * 命例可达性：薛相公=1944-08-09 h=5（甲申壬申乙巳戊寅反查）、金状元=1915-11-12 h=19（乙卯丁亥丁未庚戌反查）——B2895 批次反查验证在案。
 * 诚实不装：L228 化官为印透财甚秀（官化印变格域 defer）；丙丁并透用一而足细节不出注；「戊甲」OCR 存疑不依赖。
 * 重复审查：B2895 生克先后=柱序吉凶域；B220 格局成败=成败总域；B2891 纯杂=月令两神并透域——本章=官格财印配置域不重叠。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanGuanLiLi } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';

const ROOT = resolve(__dirname, '../..');
const CORPUS = readFileSync(resolve(ROOT, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8').split('\n');

describe('B2897 子平真诠·论正官贵局命例域（L227-230）', () => {
  it('语料行号在位：L227 薛相公+孤官无辅 / L228 金状元 / L230 范太傅', () => {
    expect(CORPUS[226]).toContain('如薛相公命，甲申、壬申、乙巳，戊寅');
    expect(CORPUS[226]).toContain('仍以孤官无辅论，所以不上七品');
    expect(CORPUS[227]).toContain('如金状元命，乙卯、丁亥、丁未、庚戌');
    expect(CORPUS[227]).toContain('去其忌而存其喜');
    expect(CORPUS[229]).toContain('如范太傅命，丁丑、壬寅、己巳、丙寅');
    expect(CORPUS[229]).toContain('以丁合壬而财去，以丙制伤而官清');
  });

  it('G1 薛相公原例 甲申壬申乙巳戊寅 → 财印两不相碍大贵', () => {
    const notes = assessZhenquanGuanLiLi([
      { gan: '甲', zhi: '申' }, { gan: '壬', zhi: '申' }, { gan: '乙', zhi: '巳' }, { gan: '戊', zhi: '寅' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('官格财印两不相碍');
    expect(notes[0].verdict).toContain('其贵也大');
  });

  it('G1 金状元原例 乙卯丁亥丁未庚戌 → 财印遥隔不相碍大贵（并用财印无伤不杂煞）', () => {
    const notes = assessZhenquanGuanLiLi([
      { gan: '乙', zhi: '卯' }, { gan: '丁', zhi: '亥' }, { gan: '丁', zhi: '未' }, { gan: '庚', zhi: '戌' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('官格财印两不相碍');
  });

  it('G2 杂气官财印相邻合 → 孤官无辅不上七品（壬戌丁未戊戌乙卯，未藏乙官杂气域）', () => {
    const notes = assessZhenquanGuanLiLi([
      { gan: '壬', zhi: '戌' }, { gan: '丁', zhi: '未' }, { gan: '戊', zhi: '戌' }, { gan: '乙', zhi: '卯' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('官格财印相合孤官无辅');
    expect(notes[0].verdict).toContain('不上七品');
  });

  it('G4 范太傅原例 丁丑壬寅己巳丙寅 → 支会金伤官印解财合反贵（G4 前置不判孤官）', () => {
    const notes = assessZhenquanGuanLiLi([
      { gan: '丁', zhi: '丑' }, { gan: '壬', zhi: '寅' }, { gan: '己', zhi: '巳' }, { gan: '丙', zhi: '寅' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('官格支会伤官印解财合反贵');
    expect(notes[0].verdict).toContain('反大贵');
    expect(notes[0].quote).toContain('以丁合壬而财去');
  });

  it('G3 透干伤官+印+财不被合去 → 破格（壬申戊酉甲辰丁卯，甲日酉月官格）', () => {
    const notes = assessZhenquanGuanLiLi([
      { gan: '壬', zhi: '申' }, { gan: '戊', zhi: '酉' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('官格伤印见财破格');
    expect(notes[0].verdict).toContain('破格');
  });

  it('G3 财被合去 → 反大贵（癸酉戊酉甲辰丁卯，戊癸邻合财去）', () => {
    const notes = assessZhenquanGuanLiLi([
      { gan: '癸', zhi: '酉' }, { gan: '戊', zhi: '酉' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('官格伤印逢财合去反贵');
    expect(notes[0].verdict).toContain('反大贵');
  });

  it('非官格盘不出注（庚日申月=比肩月令负例）', () => {
    const notes = assessZhenquanGuanLiLi([
      { gan: '戊', zhi: '子' }, { gan: '庚', zhi: '申' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '寅' },
    ]);
    expect(notes).toHaveLength(0);
  });

  it('引语 6 判 5 唯一（G1 两例共用 L227 同句为设计内；其余判引语互异防跨章重复装）', () => {
    const anchors: Array<Array<{ gan: string; zhi: string }>> = [
      [{ gan: '甲', zhi: '申' }, { gan: '壬', zhi: '申' }, { gan: '乙', zhi: '巳' }, { gan: '戊', zhi: '寅' }],
      [{ gan: '乙', zhi: '卯' }, { gan: '丁', zhi: '亥' }, { gan: '丁', zhi: '未' }, { gan: '庚', zhi: '戌' }],
      [{ gan: '壬', zhi: '戌' }, { gan: '丁', zhi: '未' }, { gan: '戊', zhi: '戌' }, { gan: '乙', zhi: '卯' }],
      [{ gan: '丁', zhi: '丑' }, { gan: '壬', zhi: '寅' }, { gan: '己', zhi: '巳' }, { gan: '丙', zhi: '寅' }],
      [{ gan: '壬', zhi: '申' }, { gan: '戊', zhi: '酉' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' }],
      [{ gan: '癸', zhi: '酉' }, { gan: '戊', zhi: '酉' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' }],
    ];
    const quotes = anchors.flatMap((p) => assessZhenquanGuanLiLi(p).map((n) => n.quote));
    expect(quotes).toHaveLength(6);
    expect(new Set(quotes).size).toBe(5); // G1 薛相公/金状元共用「以财印并透者论之」句
  });

  it('接线：bazi_comprehensive_report.ts 已 push【子平真诠·官格贵局·…】', () => {
    const src = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain('assessZhenquanGuanLiLi');
    expect(src).toContain('【子平真诠·官格贵局·${zgl.verse}】');
  });

  it('诚实不装登记：L228 化官为印变格域 defer（模块头注在案）', () => {
    const src = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts'), 'utf-8');
    expect(src).toContain('化官为印而透财甚秀');
  });
});
