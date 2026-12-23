/**
 * G26 全系统古籍条文覆盖审计
 *
 * 断言八系统条文库（紫微/奇门/六爻/择日/果老/合婚/姓名学/皇极）的
 * 条文量下限、id 唯一性、system 字段正确性、核实等级合规性，
 * 以及统一入口 loadPassages / findClassicPassages 的行为。
 */

import { describe, it, expect } from 'vitest';
import type { ClassicPassage, ClassicSystem, SourceVerification } from '../../src/engine/common/classic_passage';
import { computeLibraryStats, filterPassagesByKeywords, fromFengshuiPassage } from '../../src/engine/common/classic_passage';
import { loadPassages, loadAllClassicPassages, findClassicPassages, CLASSIC_LIBRARY_SYSTEMS } from '../../src/engine/classics';
import ziweiPassages from '../../src/engine/classics/ziwei_passages';
import qimenPassages from '../../src/engine/classics/qimen_passages';
import liuyaoPassages from '../../src/engine/classics/liuyao_passages';
import zeriPassages from '../../src/engine/classics/zeri_passages';
import guolaoPassages from '../../src/engine/classics/guolao_passages';
import hehunPassages from '../../src/engine/classics/hehun_passages';
import xingmingPassages from '../../src/engine/classics/xingming_passages';
import huangjiPassages from '../../src/engine/classics/huangji_passages';

const VALID_VERIFICATIONS: SourceVerification[] = ['verified_original', 'paraphrased', 'inferred', 'modern_composition', 'ocr_imported'];

/** 各系统条文库 + 条文量下限 + id 前缀 */
const LIBRARIES: Array<{ system: ClassicSystem; passages: ClassicPassage[]; min: number; idPrefix: string }> = [
  { system: 'ziwei', passages: ziweiPassages, min: 80, idPrefix: 'zw_' },
  { system: 'qimen', passages: qimenPassages, min: 40, idPrefix: 'qm_' },
  { system: 'liuyao', passages: liuyaoPassages, min: 45, idPrefix: 'ly_' },
  { system: 'zeri', passages: zeriPassages, min: 35, idPrefix: 'zr_' },
  { system: 'guolao', passages: guolaoPassages, min: 30, idPrefix: 'gl_' },
  { system: 'hehun', passages: hehunPassages, min: 25, idPrefix: 'hh_' },
  { system: 'xingming', passages: xingmingPassages, min: 35, idPrefix: 'xm_' },
  { system: 'huangji', passages: huangjiPassages, min: 55, idPrefix: 'hj_' },
];

describe('classics coverage audit (G26)', () => {
  for (const { system, passages, min, idPrefix } of LIBRARIES) {
    describe(system, () => {
      it(`条文量不低于 ${min}`, () => {
        expect(passages.length).toBeGreaterThanOrEqual(min);
      });

      it('system 字段与 id 前缀正确', () => {
        for (const p of passages) {
          expect(p.system).toBe(system);
          expect(p.id.startsWith(idPrefix)).toBe(true);
        }
      });

      it('库内 id 唯一', () => {
        const ids = new Set(passages.map(p => p.id));
        expect(ids.size).toBe(passages.length);
      });

      it('正文/出处非空且核实等级合法', () => {
        for (const p of passages) {
          expect(p.text.length).toBeGreaterThan(0);
          expect(p.source.length).toBeGreaterThan(0);
          expect(VALID_VERIFICATIONS).toContain(p.sourceVerification);
        }
      });
    });
  }

  it('全库 id 全局唯一', () => {
    const all = LIBRARIES.flatMap(l => l.passages);
    const ids = new Set(all.map(p => p.id));
    expect(ids.size).toBe(all.length);
  });

  it('果老星宗不混入已验证原文集（原文难核实，全部 paraphrased/inferred）', () => {
    for (const p of guolaoPassages) {
      expect(['paraphrased', 'inferred']).toContain(p.sourceVerification);
    }
  });

  it('computeLibraryStats 统计正确', () => {
    const stats = computeLibraryStats('ziwei', ziweiPassages);
    expect(stats.system).toBe('ziwei');
    expect(stats.total).toBe(ziweiPassages.length);
    const verSum = Object.values(stats.byVerification).reduce((a, b) => a + b, 0);
    const srcSum = Object.values(stats.bySource).reduce((a, b) => a + b, 0);
    expect(verSum).toBe(ziweiPassages.length);
    expect(srcSum).toBe(ziweiPassages.length);
  });

  it('filterPassagesByKeywords 命中并遵守 limit', () => {
    const hits = filterPassagesByKeywords(ziweiPassages, ['紫微'], 3);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.length).toBeLessThanOrEqual(3);
    const none = filterPassagesByKeywords(ziweiPassages, ['不存在的关键词XYZ']);
    expect(none.length).toBe(0);
  });

  it('fromFengshuiPassage 转换保留字段并标 fengshui 系统', () => {
    const cp = fromFengshuiPassage({
      id: 'fs_test_001',
      text: '山环水抱必有气。',
      source: '雪心赋',
      sourceVerification: 'verified_original',
      keywords: ['峦头'],
    });
    expect(cp.system).toBe('fengshui');
    expect(cp.id).toBe('fs_test_001');
    expect(cp.sourceVerification).toBe('verified_original');
  });

  describe('统一入口（动态加载）', () => {
    it('CLASSIC_LIBRARY_SYSTEMS 覆盖八系统', () => {
      expect(new Set(CLASSIC_LIBRARY_SYSTEMS)).toEqual(
        new Set(['ziwei', 'qimen', 'liuyao', 'zeri', 'guolao', 'hehun', 'xingming', 'huangji'])
      );
    });

    it('loadPassages 按系统加载且缓存幂等', async () => {
      const first = await loadPassages('qimen');
      expect(first.length).toBe(qimenPassages.length);
      const second = await loadPassages('qimen');
      expect(second).toBe(first);
    });

    it('loadPassages 未登记系统返回空数组', async () => {
      const none = await loadPassages('tieban');
      expect(none).toEqual([]);
    });

    it('loadAllClassicPassages 汇总八系统全部条文', async () => {
      const all = await loadAllClassicPassages();
      const expected = LIBRARIES.reduce((sum, l) => sum + l.passages.length, 0);
      expect(all.length).toBe(expected);
    });

    it('findClassicPassages 按关键词检索', async () => {
      const hits = await findClassicPassages('liuyao', ['用神'], 5);
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.length).toBeLessThanOrEqual(5);
      for (const p of hits) expect(p.system).toBe('liuyao');
    });
  });
});
