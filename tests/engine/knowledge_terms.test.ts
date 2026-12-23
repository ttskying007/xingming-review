import { describe, it, expect } from 'vitest';
import {
  ALL_TERMS,
  TERMS_BY_CATEGORY,
  TERM_CATEGORY_LABELS,
  getTermById,
  searchTerms,
} from '../../src/engine/fengshui/knowledge';
import type { FengshuiTermCategory } from '../../src/engine/fengshui/knowledge';

const VALID_CATEGORIES: FengshuiTermCategory[] = [
  'dragon', 'sand', 'water', 'xue', 'bazhai', 'xuankong', 'liunian', 'form',
];
const VALID_VERIFICATIONS = [
  'verified_original', 'paraphrased', 'inferred', 'modern_composition',
];

// ═══════════════════════════════════════════
// 术语库完整性（K.2）
// ═══════════════════════════════════════════

describe('术语库 ID 唯一性', () => {
  it('全量术语 ID 无重复', () => {
    const ids = ALL_TERMS.map(t => t.id);
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dup).toEqual([]);
    expect(new Set(ids).size).toBe(ALL_TERMS.length);
  });

  it('8 个分类均非空且分类字段与所属文件一致', () => {
    for (const cat of VALID_CATEGORIES) {
      const terms = TERMS_BY_CATEGORY[cat];
      expect(terms.length).toBeGreaterThan(0);
      for (const t of terms) {
        expect(t.category).toBe(cat);
      }
      expect(TERM_CATEGORY_LABELS[cat]).toBeTruthy();
    }
  });
});

describe('术语库必填字段', () => {
  it('每条术语的必填字段非空且取值合法', () => {
    for (const t of ALL_TERMS) {
      expect(t.id, `术语 ${t.name} 缺 id`).toBeTruthy();
      expect(t.name, `术语 ${t.id} 缺 name`).toBeTruthy();
      expect(t.definition.length, `术语 ${t.id} 缺定义`).toBeGreaterThan(0);
      expect(t.judgement.length, `术语 ${t.id} 缺吉凶断法`).toBeGreaterThan(0);
      expect(t.source.length, `术语 ${t.id} 缺出处`).toBeGreaterThan(0);
      expect(VALID_CATEGORIES).toContain(t.category);
      expect(VALID_VERIFICATIONS).toContain(t.sourceVerification);
      expect(Array.isArray(t.aliases)).toBe(true);
      expect(Array.isArray(t.relatedTermIds)).toBe(true);
      expect(typeof t.detectable).toBe('boolean');
    }
  });
});

describe('术语引用完整性', () => {
  it('relatedTermIds 引用的术语均存在', () => {
    for (const t of ALL_TERMS) {
      for (const rid of t.relatedTermIds) {
        expect(getTermById(rid), `术语 ${t.id} 的相关术语 ${rid} 不存在`).toBeDefined();
      }
    }
  });

  it('引擎标注引用的核心 termId 均存在', () => {
    // dragon_classify / 飞行巡览等引擎侧硬编码引用的术语 ID
    const engineTermIds = [
      'dragon_taizu', 'dragon_fumu', 'dragon_bohuan', 'dragon_kaizhang',
      'dragon_guoxia', 'dragon_shuqi', 'dragon_rushou', 'dragon_jiushi',
      'xue_taijiyun',
    ];
    for (const id of engineTermIds) {
      expect(getTermById(id), `引擎引用的术语 ${id} 不存在`).toBeDefined();
    }
  });
});

describe('查询与搜索', () => {
  it('getTermById：命中返回术语，未命中返回 undefined', () => {
    const first = ALL_TERMS[0];
    expect(getTermById(first.id)?.name).toBe(first.name);
    expect(getTermById('no_such_term_xyz')).toBeUndefined();
  });

  it('searchTerms：名称精确词优先，空关键词返回空数组', () => {
    expect(searchTerms('')).toEqual([]);
    expect(searchTerms('   ')).toEqual([]);
    const hits = searchTerms(ALL_TERMS[0].name);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some(t => t.id === ALL_TERMS[0].id)).toBe(true);
  });
});
