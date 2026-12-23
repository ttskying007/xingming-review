/**
 * B1423：《红囊经》条文接通锁（B1420 管线模式）
 *
 * 55 条 HNJ_001..055 逐字切分（卷一坐穴水法 11 + 卷二天机赋与辨论 10 +
 * 卷三龙穴砂水释名 17 + 卷四天机出煞与寻龙 17），李三素七十二龙坐穴消水法。
 * 锁1 逐字锚定；锁2 关键主题覆盖；锁3 index.ts 四处接线 + bySource 键。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { hongnangJingPassages } from '../../src/engine/fengshui/passages/hongnang_jing';
import { allFengshuiPassages, fengshuiPassagesBySource } from '../../src/engine/fengshui/passages/index';

const CORPUS = readFileSync('docs/gj/txt/hongnang_jing.txt', 'utf-8').replace(/\r\n/g, '\n');

describe('B1423 红囊经条文接通', () => {
  it('锁1：55 条 HNJ 逐字锚定 + 4 章节分布 + 无页脚污染', () => {
    expect(hongnangJingPassages.length).toBe(55);
    expect(new Set(hongnangJingPassages.map(p => p.id)).size).toBe(55);
    for (const p of hongnangJingPassages) {
      expect(p.id).toMatch(/^HNJ_\d{3}$/);
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.school).toBe('liqi');
      expect(p.source).toBe('红囊经');
      // 逐字锚定：整段 text 必须逐字存在于语料
      expect(CORPUS.includes(p.text), `${p.id} 逐字锚定失败`).toBe(true);
      expect(p.text).not.toContain('daizhige');
      expect(p.text).not.toContain('标题：红囊经');
      expect(p.keywords?.length ?? 0).toBeGreaterThanOrEqual(3);
    }
    // 章节分布：11/10/17/17
    const byCh = new Map<string, number>();
    for (const p of hongnangJingPassages) byCh.set(p.chapter ?? '', (byCh.get(p.chapter ?? '') ?? 0) + 1);
    expect(byCh.get('卷一 坐穴水法')).toBe(11);
    expect(byCh.get('卷二 天机赋与辨论')).toBe(10);
    expect(byCh.get('卷三 龙穴砂水释名')).toBe(17);
    expect(byCh.get('卷四 天机出煞与寻龙')).toBe(17);
    // 首末条锚
    expect(hongnangJingPassages[0].id).toBe('HNJ_001');
    expect(hongnangJingPassages[0].text.startsWith('红囊经注解')).toBe(true);
    expect(hongnangJingPassages[54].id).toBe('HNJ_055');
    expect(hongnangJingPassages[54].text.startsWith('论寻龙之法甚有关节')).toBe(true);
  });

  it('锁2：关键主题覆盖（坐穴水法/天机赋/黄泉/寻龙）', () => {
    const all = hongnangJingPassages.map(p => p.text).join('');
    expect(all).toContain('七十二龙');
    expect(all).toContain('四十八局');
    expect(all).toContain('破旺冲生');
    expect(all).toContain('生水朝堂螽斯千古');           // 天机赋
    expect(all).toContain('庚丁坤上是黄泉');              // 四路黄泉断
    expect(all).toContain('养生贪狼位');                   // 九星歌诀
    expect(all).toContain('乙丙交而趋戌');                 // 挨星联珠诀
    // 原序与凡例不收（语料范围=正文注解区，序/目次/后序不属断语条文）
    expect(all).not.toContain('九天玄女真口诀。逐一为君说');
  });

  it('锁3：index.ts 四处接线 + bySource 键 + 总池计数', () => {
    const src = readFileSync('src/engine/fengshui/passages/index.ts', 'utf-8');
    expect((src.match(/hongnangJingPassages/g) ?? []).length).toBe(4);
    expect(src.includes("import { hongnangJingPassages } from './hongnang_jing';")).toBe(true);
    expect(src.includes("'红囊经': hongnangJingPassages,")).toBe(true);
    // 运行时接线
    const bySrc = fengshuiPassagesBySource['红囊经'];
    expect(bySrc).toBeDefined();
    expect(bySrc.length).toBe(55);
    expect(bySrc[0].id).toBe('HNJ_001');
    for (const p of hongnangJingPassages) {
      expect(allFengshuiPassages.includes(p)).toBe(true);
    }
  });
});
