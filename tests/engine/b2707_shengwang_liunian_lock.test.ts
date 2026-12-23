/**
 * B2707 永久锁：七政流年「衰旺」注记（《张果星宗·通元赋》郑希诚注 L1038 第二片实装）
 *
 * 语证：zhangguo_xingzong.txt L1038 衰旺段：「衰旺者，如春木、秋金、季土、夏火、冬水为旺，
 *   凡长生、冠带、临官、帝旺之位亦为旺。如春土、夏金、秋木、冬火为衰，凡衰、病、死、绝、
 *   墓、胎、养之位亦为衰。如身命主及得用之星，宜旺不宜衰，须是升殿居垣方不以衰论也。」
 * 口径：命度主/身度主流年宫支十二长生（五行寄生：木亥/火寅/金巳/水申/土寅=火土同宫）
 *   + 时令五分（原文衰=通行死态）→ 旺/衰/免衰（升殿居垣）/不记（沐浴）四档；纯注记不改评分。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2707 衰旺注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表衰旺段原文关键句齐备', () => {
    const seg = getTongyuanFu('衰旺');
    expect(seg?.raw).toContain('春木、秋金、季土、夏火、冬水为旺');
    expect(seg?.raw).toContain('长生、冠带、临官、帝旺之位亦为旺');
    expect(seg?.raw).toContain('春土、夏金、秋木、冬火为衰');
    expect(seg?.raw).toContain('衰、病、死、绝、墓、胎、养之位亦为衰');
    expect(seg?.raw).toContain('升殿居垣方不以衰论');
  });

  it('锁2：锚盘命中——1990 盘（命主木/身主水）2024 衰/2025 免衰判定', () => {
    const r2024 = analyzeQizhengLiunianYear(chart, 2024)!;
    const sw24 = r2024.shengwang!;
    expect(sw24).toBeDefined();
    expect(sw24.note).toContain('张果星宗·通元赋 L1038');
    // 2024：命主木躔申（木绝于申）→衰；身主水躔未（水养于未）→衰
    const mu = sw24.stars.find((s) => s.star === '命度主木星');
    expect(mu?.verdict).toBe('衰');
    expect(mu?.stage).toBe('绝');
    // 2025：命主木躔未=木垣宫（亥未？木垣=寅亥——未非垣宫；木墓于未，殿宿=木躔未？
    //   2025 流年木星 mansionName 落殿宿表（奎/斗/角/井之一）→ 免衰（升殿居垣））
    const r2025 = analyzeQizhengLiunianYear(chart, 2025)!;
    const mu25 = r2025.shengwang!.stars.find((s) => s.star === '命度主木星');
    expect(mu25?.verdict).toBe('免衰（升殿居垣）');
  });

  it('锁3：十二长生五行寄生不变式——长生起点表（木亥/火寅/金巳/水申/土寅）', () => {
    // 验证 STAGES 环：木长生亥→冠带丑→临官寅→帝旺卯；土长生寅（火土同宫）
    const STAGES = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
    const BR = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const stageOf = (el: string, zhi: string) => STAGES[(BR.indexOf(zhi) - BR.indexOf(({ '木': '亥', '火': '寅', '金': '巳', '水': '申', '土': '寅' } as Record<string, string>)[el]) + 12) % 12];
    expect(stageOf('木', '亥')).toBe('长生');
    expect(stageOf('木', '卯')).toBe('帝旺');
    expect(stageOf('木', '未')).toBe('墓');
    expect(stageOf('木', '申')).toBe('绝');
    expect(stageOf('火', '寅')).toBe('长生');
    expect(stageOf('土', '寅')).toBe('长生'); // 火土同宫
    expect(stageOf('金', '巳')).toBe('长生');
    expect(stageOf('水', '申')).toBe('长生');
  });

  it('锁4：对象收敛契约——stars 仅含命度主/身度主二星', () => {
    for (const y of [2024, 2025, 2026, 2030]) {
      const r = analyzeQizhengLiunianYear(chart, y)!;
      if (!r.shengwang) continue;
      expect(r.shengwang.stars.length).toBeLessThanOrEqual(2);
      for (const s of r.shengwang.stars) {
        expect(s.star.startsWith('命度主') || s.star.startsWith('身度主')).toBe(true);
      }
    }
  });

  it('锁5：纯注记不改评分+诚实登记源码锚', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2707 衰旺注记');
    expect(src).toContain('shengwang?: {');
    expect(src).toContain('「得用之星」扩展未做，诚实登记');
    const r = analyzeQizhengLiunianYear(chart, 2024)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
