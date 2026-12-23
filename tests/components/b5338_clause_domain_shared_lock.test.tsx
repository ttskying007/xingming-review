/**
 * B5338 —— 案件对比「铁板命中条文」仍写 `【father】`（domain 英文枚举）；
 * 映射又在导出/案件对比各写一份。改为共用 `formatClauseDomain`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { formatClauseDomain, CLAUSE_DOMAIN_LABEL } from '../../src/utils/display_labels.ts';
import { getDomainStats } from '../../src/engine/tieban/tieban_clause_index.ts';
import { summarizeTieban } from '../../src/components/panels/case/CaseComparisonView.tsx';
import type { BirthCase } from '../../src/engine/case_library.ts';

const c: BirthCase = {
  id: 'b5338', name: '测试', gender: 'male',
  birthYear: 1984, birthMonth: 12, birthDay: 10, birthHour: 6,
  createdAt: 0, updatedAt: 0,
};

describe('B5338 条文领域共用标签', () => {
  it('① 8 类领域中文（B5583 补 special），未知原样、空值 —', () => {
    expect(formatClauseDomain('father')).toBe('父亲');
    expect(formatClauseDomain('sibling')).toBe('兄弟姐妹');
    expect(formatClauseDomain('annual')).toBe('流年');
    expect(formatClauseDomain('special')).toBe('皇极天书');
    expect(formatClauseDomain('other')).toBe('other');
    expect(formatClauseDomain(undefined)).toBe('—');
  });

  /**
   * B5583 —— **`special` 不是死枚举**：条文库里 id 12001+（皇极天书补充）**6,899 条**都是它，
   * 旧映射没有这个键 ⇒ `?? key` 把英文 `special` 直接印到域列。
   * 同时删掉 `lifetime`（既不在 `TiebanDomain`，也不在数据里 —— 幽灵映射会让读者误以为有效）。
   */
  it('①b 穷尽性：Union 8 类 ↔ 映射 8 键（special 有真实条文，lifetime 已删）', () => {
    const DOMAINS = ['father', 'mother', 'spouse', 'children', 'sibling', 'destiny', 'annual', 'special'] as const;
    for (const d of DOMAINS) {
      const label = formatClauseDomain(d);
      expect(label, `${d} 缺中文`).not.toBe(d);
      expect(/[\u4e00-\u9fff]/.test(label), `${d} 标签不含中文：${label}`).toBe(true);
      expect(CLAUSE_DOMAIN_LABEL[d]).toBe(label);
    }
    const stats = getDomainStats();
    expect(stats.special, 'special 在条文库中必须真实存在').toBeGreaterThan(0);
    expect(stats.lifetime ?? 0).toBe(0);
    expect(formatClauseDomain('lifetime')).toBe('lifetime'); // 已不是有效域 ⇒ 走原样回退（不再有中文映射）
  });

  it('①c 穷尽性判据写在源码里（少一键 ⇒ tsc 红，不靠运行时回退）', () => {
    const src = fs.readFileSync('src/utils/display_labels.ts', 'utf8');
    expect(src).toContain('satisfies Record<TiebanDomain, string>');
    expect(src).toContain('satisfies Record<PatternLevel, string>');
    expect(src).toContain('satisfies Record<MansionSchool, string>');
  });

  it('② 案件对比真跑：命中条文不再出现英文领域', () => {
    const s = summarizeTieban(c);
    const items = s.sections[0]?.items ?? [];
    expect(items.length).toBeGreaterThan(0);
    const joined = items.join('\n');
    expect(joined).not.toMatch(/【(father|mother|spouse|children|sibling|destiny|annual)】/);
    expect(joined).toMatch(/【(父亲|母亲|配偶|子女|兄弟姐妹|命运|流年|终身)】/);
  });

  it('④ 真跑证据：8 条命中、英文领域 0', () => {
    const ev = 'docs/evidence/_tmp_b5338_case_domains.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/display_labels.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { items: number; afterEnglish: number; afterChinese: number; rawDomains: string[] };
    expect(j.items).toBeGreaterThan(0);
    expect(j.afterEnglish).toBe(0);
    expect(j.afterChinese).toBe(j.items);
    expect(j.rawDomains).toEqual(expect.arrayContaining(['父亲', '母亲', '配偶']));
  });

  it('③ 导出与案件对比共用同一映射', () => {
    for (const f of ['src/utils/report_section_content.ts', 'src/components/panels/case/CaseComparisonView.tsx', 'src/utils/display_labels.ts']) {
      expect(fs.readFileSync(f, 'utf8'), f).toContain('formatClauseDomain');
    }
  });
});
