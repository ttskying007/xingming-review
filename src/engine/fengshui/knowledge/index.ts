/**
 * 风水术语知识库聚合入口（K.2 index）
 * 汇总 8 个分类术语文件，提供按 id 查询与关键词搜索。
 * 注意：本模块被 vite manualChunks 独立分包（fengshui-knowledge-data），
 * UI 侧应通过动态 import 懒加载，避免打入主包。
 */
import type { FengshuiTerm, FengshuiTermCategory } from './types';
import { DRAGON_TERMS } from './terms_dragon';
import { SAND_TERMS } from './terms_sand';
import { WATER_TERMS } from './terms_water';
import { XUE_TERMS } from './terms_xue';
import { BAZHAI_TERMS } from './terms_bazhai';
import { XUANKONG_TERMS } from './terms_xuankong';
import { LIUNIAN_TERMS } from './terms_liunian';
import { FORM_TERMS } from './terms_form';

export type { FengshuiTerm, FengshuiTermCategory, TermSourceVerification } from './types';

/** 全量术语（按分类顺序拼接） */
export const ALL_TERMS: FengshuiTerm[] = [
  ...DRAGON_TERMS,
  ...SAND_TERMS,
  ...WATER_TERMS,
  ...XUE_TERMS,
  ...BAZHAI_TERMS,
  ...XUANKONG_TERMS,
  ...LIUNIAN_TERMS,
  ...FORM_TERMS,
];

/** 按分类分组的术语表 */
export const TERMS_BY_CATEGORY: Record<FengshuiTermCategory, FengshuiTerm[]> = {
  dragon: DRAGON_TERMS,
  sand: SAND_TERMS,
  water: WATER_TERMS,
  xue: XUE_TERMS,
  bazhai: BAZHAI_TERMS,
  xuankong: XUANKONG_TERMS,
  liunian: LIUNIAN_TERMS,
  form: FORM_TERMS,
};

/** 分类中文名（图例/弹卡标题用） */
export const TERM_CATEGORY_LABELS: Record<FengshuiTermCategory, string> = {
  dragon: '龙法',
  sand: '砂法',
  water: '水法',
  xue: '穴法',
  bazhai: '八宅',
  xuankong: '玄空',
  liunian: '流年',
  form: '形法',
};

const TERM_INDEX: Map<string, FengshuiTerm> = new Map(
  ALL_TERMS.map((term) => [term.id, term]),
);

/** 按 id 精确查询术语（标注 termId → 术语弹卡） */
export function getTermById(id: string): FengshuiTerm | undefined {
  return TERM_INDEX.get(id);
}

/** 关键词搜索：匹配名称/别名/定义（大小写不敏感，按匹配位置排序） */
export function searchTerms(keyword: string): FengshuiTerm[] {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return [];
  const scored: Array<{ term: FengshuiTerm; rank: number }> = [];
  for (const term of ALL_TERMS) {
    if (term.name.toLowerCase().includes(kw)) {
      scored.push({ term, rank: 0 });
    } else if (term.aliases.some((a) => a.toLowerCase().includes(kw))) {
      scored.push({ term, rank: 1 });
    } else if (term.definition.toLowerCase().includes(kw)) {
      scored.push({ term, rank: 2 });
    }
  }
  scored.sort((a, b) => a.rank - b.rank);
  return scored.map((s) => s.term);
}
