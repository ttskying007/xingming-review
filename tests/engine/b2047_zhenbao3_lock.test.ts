/**
 * B2047 锁：真宝赋批三——5 判据实装（朝阳带印/鼠贵食印/遥巳财印/禄逢财印/金水被伤）
 * 判据教训：①癸日时干庚本身=正印 →「朝阳无财印」分支不可达，反例须换辛日（庚=劫财）；②金白水清「二局全」柱内 4 支不可构造（两组三合需 6 支）→ 诚实放宽为「金局全+子水帝旺在柱」；③朝阳带印例（癸日辛巳年丙戌月）同时命中禄逢财印（癸禄在子+庚印+丙财）为合法共振。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZhenbao3 } from '../../src/engine/bazi/bazi_zhenbao_3.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const engineSrc = readFileSync('src/engine/bazi/bazi_zhenbao_3.ts', 'utf-8');

describe('B2047 真宝赋批三锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('朝阳带印资马宿');
    expect(corpus).toContain('黄门柱无财印职居民牧歳运最嫌填实');
    expect(corpus).toContain('鼠贵带食资印曜薇垣藩省柱有官煞贫穷下贱运途不喜刑冲');
    expect(corpus).toContain('子丑遥合巳宫柱印财而为极寳歳运若无辅佐登卑秩而坐寒氊');
    expect(corpus).toContain('禄逢财印青年及第登科歳运刑冲官煞逢之不妙');
    expect(corpus).toContain('金水清沉被伤文章显达而夀筭难延');
  });
  it('0.2 台账 B2047 条目已登记', () => {
    expect(ledger).toContain('B2047（六百零二');
  });
  it('1.1 六阴朝阳（二分支）', () => {
    const r1a = assessZhenbao3(
      [
        { gan: '辛', zhi: '巳' },
        { gan: '丙', zhi: '戌' },
        { gan: '癸', zhi: '亥' },
        { gan: '庚', zhi: '子' },
      ],
      '癸', '戌',
    );
    expect(r1a.hits.find((h) => h.rank === '朝阳带印')).toBeDefined();
    const r1b = assessZhenbao3(
      [
        { gan: '壬', zhi: '午' },
        { gan: '丁', zhi: '亥' },
        { gan: '辛', zhi: '丑' },
        { gan: '庚', zhi: '子' },
      ],
      '辛', '亥',
    );
    expect(r1b.hits.find((h) => h.rank === '朝阳无财印')).toBeDefined();
  });
  it('1.2 六乙鼠贵（二分支）', () => {
    const r2a = assessZhenbao3(
      [
        { gan: '丁', zhi: '丑' },
        { gan: '癸', zhi: '未' },
        { gan: '乙', zhi: '卯' },
        { gan: '丙', zhi: '子' },
      ],
      '乙', '未',
    );
    expect(r2a.hits.find((h) => h.rank === '鼠贵带食印')).toBeDefined();
    const r2b = assessZhenbao3(
      [
        { gan: '庚', zhi: '辰' },
        { gan: '癸', zhi: '未' },
        { gan: '乙', zhi: '卯' },
        { gan: '丙', zhi: '子' },
      ],
      '乙', '未',
    );
    expect(r2b.hits.find((h) => h.rank === '鼠贵官煞')).toBeDefined();
  });
  it('1.3 子遥巳（二分支）', () => {
    const r3a = assessZhenbao3(
      [
        { gan: '己', zhi: '丑' },
        { gan: '癸', zhi: '未' },
        { gan: '乙', zhi: '卯' },
        { gan: '丁', zhi: '子' },
      ],
      '乙', '未',
    );
    expect(r3a.hits.find((h) => h.rank === '子遥巳财印')).toBeDefined();
    const r3b = assessZhenbao3(
      [
        { gan: '丁', zhi: '丑' },
        { gan: '丁', zhi: '未' },
        { gan: '乙', zhi: '卯' },
        { gan: '丁', zhi: '子' },
      ],
      '乙', '未',
    );
    expect(r3b.hits.find((h) => h.rank === '遥巳无辅')).toBeDefined();
  });
  it('1.4 禄逢财印', () => {
    const r4 = assessZhenbao3(
      [
        { gan: '戊', zhi: '午' },
        { gan: '癸', zhi: '亥' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '亥',
    );
    expect(r4.hits.find((h) => h.rank === '禄逢财印')).toBeDefined();
  });
  it('1.5 金白水清被伤（放宽口径落锁）', () => {
    const r5 = assessZhenbao3(
      [
        { gan: '丙', zhi: '巳' },
        { gan: '戊', zhi: '酉' },
        { gan: '庚', zhi: '丑' },
        { gan: '壬', zhi: '子' },
      ],
      '庚', '丑',
    );
    expect(r5.hits.find((h) => h.rank === '金白水清被伤')).toBeDefined();
    expect(engineSrc).toContain('柱内 4 支无法同含两组三合');
  });
  it('1.6 summary 措辞+接线（真宝赋前缀续用）', () => {
    const r = assessZhenbao3(
      [
        { gan: '戊', zhi: '午' },
        { gan: '癸', zhi: '亥' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '亥',
    );
    expect(r.summary).toContain('真宝赋批三');
    expect(reportSrc).toContain('assessZhenbao3');
  });
});
