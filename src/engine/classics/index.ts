/**
 * 八系统古籍条文库统一入口（G25）
 *
 * 各系统条文库以动态 import() 按需加载（Vite 自动独立分包），
 * 避免全量条文进入主 bundle。同步获取请直接 import 对应 *_passages 文件。
 */

import type { ClassicPassage, ClassicSystem } from '../common/classic_passage';

/** 动态加载器注册表（仅登记本目录八系统；风水/铁板等沿用各自既有分包） */
const loaders: Partial<Record<ClassicSystem, () => Promise<{ default: ClassicPassage[] }>>> = {
  ziwei: () => import('./ziwei_passages'),
  qimen: () => import('./qimen_passages'),
  liuyao: () => import('./liuyao_passages'),
  zeri: () => import('./zeri_passages'),
  guolao: () => import('./guolao_passages'),
  hehun: () => import('./hehun_passages'),
  xingming: () => import('./xingming_passages'),
  huangji: () => import('./huangji_passages'),
};

/** 已加载缓存（每系统只加载一次） */
const cache = new Map<ClassicSystem, ClassicPassage[]>();

/** 本入口支持的系统列表 */
export const CLASSIC_LIBRARY_SYSTEMS = Object.keys(loaders) as ClassicSystem[];

/** 按系统动态加载条文库（未登记的系统返回空数组） */
export async function loadPassages(system: ClassicSystem): Promise<ClassicPassage[]> {
  const cached = cache.get(system);
  if (cached) return cached;
  const loader = loaders[system];
  if (!loader) return [];
  const mod = await loader();
  cache.set(system, mod.default);
  return mod.default;
}

/** 加载全部八系统条文（覆盖审计/全文检索用） */
export async function loadAllClassicPassages(): Promise<ClassicPassage[]> {
  const lists = await Promise.all(CLASSIC_LIBRARY_SYSTEMS.map(s => loadPassages(s)));
  return lists.flat();
}

/** 按系统 + 关键词检索条文（断语输出处挂条文引用的推荐入口） */
export async function findClassicPassages(
  system: ClassicSystem,
  keywords: string[],
  limit = 5
): Promise<ClassicPassage[]> {
  const { filterPassagesByKeywords } = await import('../common/classic_passage');
  const passages = await loadPassages(system);
  return filterPassagesByKeywords(passages, keywords, limit);
}

export type { ClassicPassage, ClassicSystem } from '../common/classic_passage';
