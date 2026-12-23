/**
 * B2061 锁：金声玉振赋批一——5 判据实装（鸳鸯比翼/蝴蝶双飞/采精金/既济格/三正三偏）
 * 判据教训：①鸳鸯比翼支合口径含半合（原文注「寅戌合丑巳合」），但同支 a===b 不得计为半合（dbg4 捕获 bug 已修——SET.includes(a)&&includes(b) 对同支恒真）；②蝴蝶双飞与既济格可共振（岁=日月=时+水火）；③三正三偏须月支巳+壬/癸日（巳藏丙戊庚全口径）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinsheng1 } from '../../src/engine/bazi/bazi_jinsheng_1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2061 金声玉振赋批一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('鸳鸯比翼见江湖必遂平生');
    expect(corpus).toContain('蝴蝶双飞逢园囿方为得所');
    expect(corpus).toContain('采精金于青沙黄碛别利器于错节盘根');
    expect(corpus).toContain('如逢既济未济休疑冲并休疑无依');
    expect(corpus).toContain('内有三正三偏不必生扶不必透露');
  });
  it('0.2 台账 B2061 条目已登记', () => {
    expect(ledger).toContain('B2061（六百一十六');
  });
  it('1.1 鸳鸯比翼（原例四柱两两相合≥3，半合口径，同支不计）', () => {
    const r1 = assessJinsheng1(
      [
        { gan: '丙', zhi: '戌' },
        { gan: '辛', zhi: '丑' },
        { gan: '丁', zhi: '巳' },
        { gan: '壬', zhi: '寅' },
      ],
      '丁', '丑',
    );
    expect(r1.hits.find((h) => h.rank === '鸳鸯比翼')).toBeDefined();
    // 反例：[庚子,辛巳,壬辰,庚子] 仅子辰×2=2 对（同支子子不计）→ 不中
    const r1b = assessJinsheng1(
      [
        { gan: '庚', zhi: '子' },
        { gan: '辛', zhi: '巳' },
        { gan: '壬', zhi: '辰' },
        { gan: '庚', zhi: '子' },
      ],
      '壬', '巳',
    );
    expect(r1b.hits.find((h) => h.rank === '鸳鸯比翼')).toBeUndefined();
  });
  it('1.2 蝴蝶双飞（岁=日且月=时干支全同）', () => {
    const r2 = assessJinsheng1(
      [
        { gan: '壬', zhi: '子' },
        { gan: '丙', zhi: '午' },
        { gan: '壬', zhi: '子' },
        { gan: '丙', zhi: '午' },
      ],
      '壬', '午',
    );
    expect(r2.hits.find((h) => h.rank === '蝴蝶双飞')).toBeDefined();
    const r2b = assessJinsheng1(
      [
        { gan: '壬', zhi: '子' },
        { gan: '丙', zhi: '午' },
        { gan: '壬', zhi: '辰' },
        { gan: '丙', zhi: '午' },
      ],
      '壬', '午',
    );
    expect(r2b.hits.find((h) => h.rank === '蝴蝶双飞')).toBeUndefined();
  });
  it('1.3 采精金（甲午日+己巳时 / 乙未日+戊寅时）', () => {
    const r3 = assessJinsheng1(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '己', zhi: '巳' },
        { gan: '甲', zhi: '午' },
        { gan: '己', zhi: '巳' },
      ],
      '甲', '巳',
    );
    expect(r3.hits.find((h) => h.rank === '采精金')).toBeDefined();
    // 乙未日+戊寅时变例
    const r3c = assessJinsheng1(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '壬', zhi: '寅' },
        { gan: '乙', zhi: '未' },
        { gan: '戊', zhi: '寅' },
      ],
      '乙', '寅',
    );
    expect(r3c.hits.find((h) => h.rank === '采精金')).toBeDefined();
    // 反例：甲午日+庚午时 → 不中
    const r3b = assessJinsheng1(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '午' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '午',
    );
    expect(r3b.hits.find((h) => h.rank === '采精金')).toBeUndefined();
  });
  it('1.4 既济格（岁=日月=时对仗+干水火并见）', () => {
    const r2 = assessJinsheng1(
      [
        { gan: '壬', zhi: '子' },
        { gan: '丙', zhi: '午' },
        { gan: '壬', zhi: '子' },
        { gan: '丙', zhi: '午' },
      ],
      '壬', '午',
    );
    expect(r2.hits.find((h) => h.rank === '既济格')).toBeDefined();
  });
  it('1.5 三正三偏（月支巳+壬日三偏/癸日三正）', () => {
    const r4 = assessJinsheng1(
      [
        { gan: '庚', zhi: '子' },
        { gan: '辛', zhi: '巳' },
        { gan: '壬', zhi: '辰' },
        { gan: '庚', zhi: '子' },
      ],
      '壬', '巳',
    );
    expect(r4.hits.find((h) => h.rank === '三正三偏')).toBeDefined();
    const r5 = assessJinsheng1(
      [
        { gan: '庚', zhi: '子' },
        { gan: '辛', zhi: '巳' },
        { gan: '癸', zhi: '辰' },
        { gan: '庚', zhi: '子' },
      ],
      '癸', '巳',
    );
    expect(r5.hits.find((h) => h.rank === '三正三偏')).toBeDefined();
    // 反例：甲日巳月 → 不中
    const r5b = assessJinsheng1(
      [
        { gan: '庚', zhi: '子' },
        { gan: '辛', zhi: '巳' },
        { gan: '甲', zhi: '辰' },
        { gan: '庚', zhi: '子' },
      ],
      '甲', '巳',
    );
    expect(r5b.hits.find((h) => h.rank === '三正三偏')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（金声玉振赋前缀）', () => {
    const r = assessJinsheng1(
      [
        { gan: '壬', zhi: '子' },
        { gan: '丙', zhi: '午' },
        { gan: '壬', zhi: '子' },
        { gan: '丙', zhi: '午' },
      ],
      '壬', '午',
    );
    expect(r.summary).toContain('金声玉振赋批一');
    expect(reportSrc).toContain('assessJinsheng1');
    expect(reportSrc).toContain('B2061 金声玉振赋批一');
  });
});
