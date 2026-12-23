/** B2496 锁：《三命通会》论进交退伏四组实装（A 方向古籍语证实装批）
 *
 * 阎东叟说四组：甲子进（丙子交/丁丑退/戊寅伏）、己卯进（辛卯交/壬辰退/癸巳伏）、
 * 甲午进（丙午交/丁未退/戊申伏）、己酉进（辛酉交/壬戌退/癸亥伏）。
 * 判词直录：进=发迹亨快/交=庶事不谐/退=官资降黜/伏=所作留滞。
 * 异说（壶中子顺逆/广信集旬内）登记不混。
 */
import { describe, it, expect } from 'vitest';
import { assessJinJiaoTuiFu } from '../../src/engine/bazi/bazi_jinjiaotuifu';
import { readFileSync } from 'node:fs';

const P = (gz: string) => ({ gan: gz[0], zhi: gz[1] });

describe('B2496 进交退伏实装锁', () => {
  it('锁1 四进神命中+判词', () => {
    for (const gz of ['甲子', '己卯', '甲午', '己酉']) {
      const r = assessJinJiaoTuiFu([P('壬申'), P(gz), P('丙寅'), P('庚午')]);
      const hit = r.find((x) => x.ganzhi === gz);
      expect(hit?.kind, gz).toBe('进神');
      expect(hit?.verdict).toContain('发迹亨快');
    }
  });

  it('锁2 交/退/伏 三神各命中', () => {
    const r = assessJinJiaoTuiFu([P('丙子'), P('丁丑'), P('戊寅'), P('辛卯')]);
    expect(r.find((x) => x.ganzhi === '丙子')?.kind).toBe('交神');
    expect(r.find((x) => x.ganzhi === '丁丑')?.kind).toBe('退神');
    expect(r.find((x) => x.ganzhi === '戊寅')?.kind).toBe('伏神');
    expect(r.find((x) => x.ganzhi === '辛卯')?.kind).toBe('交神');
    expect(r.filter((x) => x.verdict.includes('官资降黜')).length).toBe(1);
    expect(r.filter((x) => x.verdict.includes('所作留滞')).length).toBe(1);
  });

  it('锁3 非命中柱返回空 + comprehensive_report 接线在案', () => {
    expect(assessJinJiaoTuiFu([P('甲子'), P('甲子'), P('甲子'), P('甲子')]).length).toBe(1);
    expect(assessJinJiaoTuiFu([P('乙丑'), P('庚辰'), P('壬戌'), P('癸亥')]).find((x) => x.ganzhi === '癸亥')?.kind).toBe('伏神');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessJinJiaoTuiFu');
    expect(rep).toContain('三命通会·进交退伏');
  });
});
