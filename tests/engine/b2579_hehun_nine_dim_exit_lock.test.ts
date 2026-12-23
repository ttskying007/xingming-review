/**
 * B2579 锁：传统八字合婚九维 UI 出口（差集扫描第 14 轮·跨链缺口）
 *
 * 差集发现：bazi_hehun.analyzeHehun 产 HehunResult 全 9 字段（tianganHe/dizhiHe/
 * nayinRelation/yongshenComplement/dayPillarRelation/xingchong/totalScore/level/analysis），
 * 唯一消费者 couple_engine.hehunResult → useCoupleAnalysis → App.tsx L137 hook 调用后
 * **零解构零渲染**（coupleAnalysis. 引用 0 处）——整链 UI 死端。
 * SynastryPanel 主合盘走 synastry_engine（自有评分体系），完全不含合婚九维
 * （tianganHe/dizhiHe/totalScore 计数 0）。
 *
 * 修复：①synastry_engine.calculateSynastry 内接线 analyzeHehun(a,b)（try-catch 保护），
 * SynastryResult.hehun 可选字段；②SynastryPanel bazi tab 补 HehunCard 九维卡
 * （总分+等级+天干合/地支合/纳音/用神互补/日柱关系/刑冲害/analysis）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2579 合婚九维出口锁', () => {
  it('synastry_engine 接线 analyzeHehun + hehun 字段', () => {
    const src = read('src/engine/synastry_engine.ts');
    expect(src).toContain("import { analyzeHehun, type HehunResult } from './bazi/bazi_hehun.ts'");
    expect(src).toContain('hehun?: HehunResult');
    expect(src).toContain('hehunResult = analyzeHehun(a, b)');
    expect(src).toContain('hehun: hehunResult');
  });

  it('SynastryPanel HehunCard 九维卡', () => {
    const src = read('src/components/panels/SynastryPanel.tsx');
    expect(src).toContain('B2578b');
    expect(src).toContain('传统合婚九维');
    expect(src).toContain('hehun.totalScore');
    expect(src).toContain('hehun.tianganHe');
    expect(src).toContain('hehun.xingchong.penalty');
    expect(src).toContain('result.hehun && <HehunCard');
  });

  it('引擎 HehunResult 九字段存续不回退', () => {
    const src = read('src/engine/bazi/bazi_hehun.ts');
    for (const f of ['tianganHe', 'dizhiHe', 'nayinRelation', 'yongshenComplement', 'dayPillarRelation', 'xingchong', 'totalScore', 'level', 'analysis']) {
      expect(src).toContain(f);
    }
  });
});
