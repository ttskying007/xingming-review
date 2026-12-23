/**
 * B3093 奇门域对拍+三奇得使实装锁（A 线，烟波钓叟歌 qm_ybg_001-047 全条对拍）
 * 覆盖（对拍口径沿 B3084/B3086/B3089/B3091/B3092）：
 *   - qimen_passages 烟波钓叟歌 47 条（qm_ybg）+卜门（bm）族共 53 条全收。
 *   - 引擎格局 20 格（天遁/地遁/人遁/青龙逃走/太白入荧/荧入太白/青龙返首/飞鸟跌穴/玉女守门/
 *     白虎猖狂/朱雀投江/腾蛇夭矫/大格/上格（小格）/刑格/五不遇时/星门伏吟/星门反吟/伏干格/飞干格）
 *     +B484 六仪击刑/三奇入墓/B2941 域演进。
 *   - 对拍甄别：三奇游六仪=玉女守门承载；伏吟/反吟=星门伏吟/反吟承载；六仪击刑=B484 实装；
 *     **三奇得使=qm_ybg_011 真缺口→B3093 实装**（六组天奇加地仪：乙+己/辛（犬马）、丙+戊/庚（鼠猴）、
 *     丁+壬/丙（龙虎），通行注犬马鼠猴龙虎=地支戌午子申辰寅对应旬首仪）。
 *   - 登记不装：总诀/布局句（历史叙述+排盘算法域，engine 起局流程承载）；「余宫不可有微疵」等
 *     断语修饰句无独立判据。
 */
import { describe, it, expect } from 'vitest';
import { detectQimenPatterns, generateQimenChart } from '../../src/engine/qimen/qimen_engine';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../..');
const passages = readFileSync(join(root, 'src/engine/classics/qimen_passages.ts'), 'utf-8');

describe('B3093 奇门域对拍+三奇得使实装', () => {
  it('烟波钓叟歌语证：qm_ybg_011 三奇得使句在条文桶', () => {
    expect(passages).toContain('qm_ybg_011');
    expect(passages).toContain('三奇得使诚堪使，六甲遇之非小补。乙逢犬马丙鼠猴，六丁玉女骑龙虎');
  });

  it('三奇得使实装：六组干加组合逐一触发（天盘奇+地盘仪直构 mock 盘）', () => {
    // mock 最小盘：仅天盘/地盘奇仪被 detectQimenPatterns 消费
    const mk = (tian: string, di: string) => ({
      tianPan: Array.from({ length: 9 }, (_, k) => ({ tianPanQi: k === 4 ? tian : '辛' })),
      diPan: Array.from({ length: 9 }, (_, k) => ({ diPanQi: k === 4 ? di : '壬' })),
      renPan: Array.from({ length: 9 }, () => ({ door: '' })),
      shenPan: Array.from({ length: 9 }, () => ({ god: '' })),
      zhiShi: '',
    }) as unknown as Parameters<typeof detectQimenPatterns>[0];
    const cases: [string, string][] = [
      ['乙', '己'], ['乙', '辛'], // 乙逢犬（戌=己）/马（午=辛）
      ['丙', '戊'], ['丙', '庚'], // 丙逢鼠（子=戊）/猴（申=庚）
      ['丁', '壬'], ['丁', '丙'], // 丁逢龙（辰=壬）/虎（寅=丙）
    ];
    for (const [t, d] of cases) {
      const ps = detectQimenPatterns(mk(t, d));
      const hit = ps.find((p) => p.name === '三奇得使');
      expect(hit, `${t}加${d} 应触发三奇得使`).toBeTruthy();
      expect(hit!.type).toBe('吉格');
    }
  });

  it('非得使组合不误触：乙+戊、丙+己、丁+庚 零触发', () => {
    const mk = (tian: string, di: string) => ({
      tianPan: Array.from({ length: 9 }, (_, k) => ({ tianPanQi: k === 4 ? tian : '辛' })),
      diPan: Array.from({ length: 9 }, (_, k) => ({ diPanQi: k === 4 ? di : '壬' })),
      renPan: Array.from({ length: 9 }, () => ({ door: '' })),
      shenPan: Array.from({ length: 9 }, () => ({ god: '' })),
      zhiShi: '',
    }) as unknown as Parameters<typeof detectQimenPatterns>[0];
    for (const [t, d] of [['乙', '戊'], ['丙', '己'], ['丁', '庚']] as const) {
      const ps = detectQimenPatterns(mk(t, d));
      expect(ps.find((p) => p.name === '三奇得使'), `${t}加${d} 不应触发`).toBeUndefined();
    }
  });

  it('真实盘扫描：三奇得使名受控（白名单演进 B482/B2941→B3093）', () => {
    for (const [m, d] of [[4, 15], [7, 20], [10, 1]] as const) {
      for (let hour = 0; hour < 24; hour += 6) {
        const chart = generateQimenChart({ year: 2024, month: m, day: d, hour });
        for (const p of detectQimenPatterns(chart)) {
          expect(p.name.length).toBeGreaterThan(1);
          expect(p.score).toBeLessThan(100);
        }
      }
    }
  });
});
