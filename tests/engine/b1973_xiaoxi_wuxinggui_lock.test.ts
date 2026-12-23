/**
 * B1973 锁：消息赋·十干贵地批第 3 批——4 判据实装（通昙子撰集珞琭子赋注十干歌诀）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXiaoXiWuxingGui } from '../../src/engine/bazi/bazi_xiaoxi_wuxinggui.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1973 消息赋十干贵地批锁', () => {
  it('0.1 语证：十干歌诀引语逐字在语料', () => {
    expect(corpus).toContain('壬癸四季巳午荣戊巳荣官财丙丁');
    expect(corpus).toContain('火喜辰申亥子宫壬癸官旺土孤穷');
    expect(corpus).toContain('庚辛冬至一阳生丙丁生气福如林');
    expect(corpus).toContain('金逢寅午戌方吉丙戊巳午喜庆德');
  });

  it('0.2 台账 B1973 条目已登记', () => {
    expect(ledger).toContain('B1973（五百二十八');
  });

  it('1.1 水日官贵：壬日四土全（壬辰 壬戌 壬丑 壬未）', () => {
    const r = assessXiaoXiWuxingGui(
      [
        { gan: '壬', zhi: '辰' },
        { gan: '壬', zhi: '戌' },
        { gan: '壬', zhi: '丑' },
        { gan: '壬', zhi: '未' },
      ],
      '壬', '戌',
    );
    expect(r.hits.find((h) => h.rank === '水日官贵')).toBeDefined();
  });

  it('1.2 水日煞旺得救：壬日木多+庚金透（庚寅 丁卯 壬午 甲辰）', () => {
    const r = assessXiaoXiWuxingGui(
      [
        { gan: '庚', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
        { gan: '壬', zhi: '午' },
        { gan: '甲', zhi: '辰' },
      ],
      '壬', '卯',
    );
    expect(r.hits.find((h) => h.rank === '水日煞旺得救')).toBeDefined();
  });

  it('1.3 火日官贵：丙日癸透+子贵地（癸巳 丙午 丙子 庚寅）', () => {
    const r = assessXiaoXiWuxingGui(
      [
        { gan: '癸', zhi: '巳' },
        { gan: '丙', zhi: '午' },
        { gan: '丙', zhi: '子' },
        { gan: '庚', zhi: '寅' },
      ],
      '丙', '午',
    );
    expect(r.hits.find((h) => h.rank === '火日官贵')).toBeDefined();
  });

  it('1.4 金日官贵：庚日丁透+寅午火地（甲寅 丙午 庚辰 丁丑）', () => {
    const r = assessXiaoXiWuxingGui(
      [
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '午' },
        { gan: '庚', zhi: '辰' },
        { gan: '丁', zhi: '丑' },
      ],
      '庚', '午',
    );
    expect(r.hits.find((h) => h.rank === '金日官贵')).toBeDefined();
  });

  it('1.5 summary 4 条+接线', () => {
    const r = assessXiaoXiWuxingGui(
      [
        { gan: '壬', zhi: '辰' },
        { gan: '壬', zhi: '戌' },
        { gan: '壬', zhi: '丑' },
        { gan: '壬', zhi: '未' },
      ],
      '壬', '戌',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessXiaoXiWuxingGui');
    expect(reportSrc).toContain('【三命通会·消息赋·十干贵地篇·');
  });
});
