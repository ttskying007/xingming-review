/**
 * B1435：地理醒心录（节选）passages 实装测试锁。
 *
 * 底本：docs/gj/txt/dili_xingxinlu.txt（殆知阁）。
 * 诚实登记：殆知阁底本仅存「龙虎诀」一节（1665 字龙虎砂法歌诀），其余章节
 * 缺失——缺号不臆造补齐，仅实装存世正文 1 条（DXL_001），逐字保真（OCR
 * 变体与星号噪声原样保留）。
 */
import { describe, it, expect } from 'vitest';
import { diliXingxinluPassages } from '../../src/engine/fengshui/passages/dili_xingxinlu';
import { allFengshuiPassages, fengshuiPassagesBySource } from '../../src/engine/fengshui/passages';

describe('B1435 地理醒心录 passages', () => {
  it('仅 1 条 DXL_001，chapter=龙虎诀，school=luantou，verified_original', () => {
    expect(diliXingxinluPassages).toHaveLength(1);
    const p = diliXingxinluPassages[0];
    expect(p.id).toBe('DXL_001');
    expect(p.chapter).toBe('龙虎诀');
    expect(p.school).toBe('luantou');
    expect(p.sourceVerification).toBe('verified_original');
    expect(p.source).toBe('地理醒心录');
    expect(p.sourceUrl).toContain('daizhige.org');
  });

  it('正文逐字锚：头/中/尾（1665 字全节，尾锚「虎手尤可畏。」）', () => {
    const t = diliXingxinluPassages[0].text;
    expect(t.length).toBe(1665);
    expect(t.startsWith('龙势住，看左右')).toBe(true);
    expect(t.endsWith('河内抱员墩腋下夹尖砂者皆忌之虎手尤可畏。')).toBe(true);
  });

  it('OCR 变体与星号噪声逐字保留（峯/巉/鎗/「定*非」）', () => {
    const t = diliXingxinluPassages[0].text;
    expect(t).toContain('峯');
    expect(t).toContain('巉');
    expect(t).toContain('鎗');
    expect(t).toContain('定*非');
  });

  it('站头/页脚噪声未混入正文', () => {
    const t = diliXingxinluPassages[0].text;
    expect(t).not.toContain('目录');
    expect(t).not.toContain('daizhige');
    expect(t).not.toContain('浏览传统典籍');
  });

  it('index.ts 三处接线：聚合表与 sourceMap 均可索引', () => {
    const inAll = allFengshuiPassages.filter(p => p.id === 'DXL_001');
    expect(inAll).toHaveLength(1);
    const bySource = fengshuiPassagesBySource['地理醒心录'];
    expect(bySource).toHaveLength(1);
    expect(bySource[0].id).toBe('DXL_001');
  });

  it('keywords 三锚存在', () => {
    const kw = diliXingxinluPassages[0].keywords ?? [];
    expect(kw.length).toBeGreaterThanOrEqual(3);
    const t = diliXingxinluPassages[0].text;
    for (const k of kw) expect(t.includes(k)).toBe(true);
  });
});
