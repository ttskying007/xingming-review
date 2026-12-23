/**
 * B1590 永久锁：千里命稿「石军长二姝」造考证（方向 A）
 *
 * 典据（qianli_minggao.txt L3600-3608）：
 *   一姝：「庚戍之造。秋土薄弱。受重金泄…甲木官星死绝…或恐不安於室，
 *         或恐早赋孤鹄」——结局「女果席卷远扬」（婚域负断言实际应验）。
 *   二姝：「癸丑癸亥丙申己丑。虽伤官见官。幸初冬水旺。又有申金之财…
 *         官星有力矣。身主固弱，宜用亥中甲木偏印…惬心贵当」。
 * 考证：
 *   一姝=庚戌年/甲申月（五虎遁庚年七月甲申 ✓）+大运列「癸未@2/壬午/辛巳/
 *     庚辰/己卯/戊寅」逆排自洽（阳年女逆排从甲申→癸未 ✓）——但**日时柱
 *     缺失**（L3600-3601 柱列「甲申/己酉/辛未」为竖排残留与本例日时不对应），
 *     同年同月戊/己日多案不唯一，不可解锚，诚实登记。
 *   二姝=癸丑年亥月癸亥（五虎遁 ✓）+丙申日丑时己丑（丙日丑时=己丑 ✓）；
 *     命中 1913-11-11 主锚 / 1853-11-25 歧义（无纪年两候选，主锚取石军长
 *     民国活跃期邻近年）；癸丑阴年女顺排 甲子@1922/乙丑/丙寅…自洽。
 * 对拍（定性）：
 *   TP：引擎「失令身弱」与原文「身主固弱」一致。
 *   分歧登记（b1186/b1298 先例）：原文明断不从（用亥中甲木偏印扶身），
 *     引擎格局候选含 从杀格/从势格——从格判据分歧，不改判据。
 *   一姝「不安於室」婚域负断言：日时缺失无法对拍；结局「席卷远扬」为
 *     故事性应验记录（无引擎婚域运级判据可比），登记不实装。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import { detectBaziPatterns } from '../../src/engine/bazi/bazi_patterns.ts';

const QG = readFileSync(resolve(__dirname, '../../docs/gj/txt/qianli_minggao.txt'), 'utf-8');
const gz = (p: { ganzhi?: string }) => p?.ganzhi ?? '';

describe('B1590 石军长二姝造考证', () => {
  it('锁1 典据锚：一姝庚戌定性/二姝四柱/结局应验 原文在场', () => {
    expect(QG).toContain('庚戍之造。秋土薄弱');
    expect(QG).toContain('甲木官星死绝');
    expect(QG).toContain('癸丑癸亥丙申已丑'); // 原文「已/己」混排，依原文
    expect(QG).toContain('女果席卷远扬');
    expect(QG).toContain('惬心贵当');
  });

  it('锁2 一姝不唯一登记：庚戌年甲申月+逆排癸未@2 自洽，日时缺失不可解锚', () => {
    // 庚戌年七月=甲申月存在性验证（取 1910-09 主锚扫描）
    const c = calculateBazi('1910-08-16 12:00', 121.5, 31.2, 'Asia/Shanghai', '女', false) as unknown as {
      year: { ganzhi?: string }; month: { ganzhi?: string };
    };
    expect([gz(c.year), gz(c.month)]).toEqual(['庚戌', '甲申']);
    // 源文件 CRLF
    expect(QG).toContain('甲申\r\n己酉\r\n辛未');
  });

  it('锁3 二姝解锚：1913-11-11 丑时=癸丑/癸亥/丙申/己丑，阴年女顺排甲子@1922', () => {
    const c = calculateBazi('1913-11-11 02:00', 121.5, 31.2, 'Asia/Shanghai', '女', false) as unknown as {
      year: { ganzhi?: string }; month: { ganzhi?: string }; day: { ganzhi?: string }; hour: { ganzhi?: string };
      luckDirection?: string; majorLucks?: Array<{ ganzhi?: string; startYear?: number }>;
    };
    expect([gz(c.year), gz(c.month), gz(c.day), gz(c.hour)]).toEqual(['癸丑', '癸亥', '丙申', '己丑']);
    expect(c.luckDirection).toBe('顺');
    expect((c.majorLucks ?? []).map((l) => `${gz(l)}@${l.startYear}`).slice(0, 3).join(' '))
      .toBe('甲子@1922 乙丑@1932 丙寅@1942');
  });

  it('锁4 定性对拍：失令身弱 TP（与「身主固弱」一致）；从格候选分歧登记不改判', () => {
    const c = calculateBazi('1913-11-11 02:00', 121.5, 31.2, 'Asia/Shanghai', '女', false) as never;
    const pats = (detectBaziPatterns(c, calculateBaziScoring(c) as never) as Array<{ patternName?: string }>)
      .map((p) => p.patternName ?? '');
    expect(pats).toContain('失令身弱');
    // 分歧登记断言（存在即登记面：原文「用亥中甲木偏印」明断不从）
    expect(pats).toContain('从杀格');
  });
});
