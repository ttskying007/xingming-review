/**
 * misc_star_presenter — 杂曜展示数据整理（渲染层专用）
 *
 * 从 ziwei_misc_stars 的 MISC_STAR_PROPERTIES 读取吉凶属性，将杂曜分为 吉/凶/中天/空亡/未知 五组，
 * 组内按评分降序（吉高优先、凶低靠后），供星盘宫格小字列表与图例直接使用。
 */
import { MISC_STAR_PROPERTIES, MISC_STAR_SCORES } from './ziwei_misc_stars';

export type MiscGroup = 'ji' | 'xiong' | 'zhongtian' | 'kongwang' | 'unknown';

export const MISC_GROUP_LABELS: Record<MiscGroup, string> = {
  ji: '吉曜', xiong: '凶曜', zhongtian: '中天星系', kongwang: '空亡', unknown: '其他',
};

/** name → property 索引（数组转 Map，一次构建供多次查询） */
const PROP_BY_NAME = new Map(MISC_STAR_PROPERTIES.map(p => [p.name, p]));

/** 依评分判定吉凶（供 boshi/liunian/suiqian 等未直接标注吉凶的星系兜底归组） */
function scoreGroup(name: string): 'ji' | 'xiong' | 'zhongtian' {
  const score = MISC_STAR_SCORES[name] ?? 0;
  if (score > 0) return 'ji';
  if (score < 0) return 'xiong';
  return 'zhongtian';
}

export function organizeMiscStars(stars: string[]): Array<{ group: MiscGroup; label: string; stars: string[] }> {
  const groups: Record<MiscGroup, string[]> = { ji: [], xiong: [], zhongtian: [], kongwang: [], unknown: [] };
  for (const s of stars) {
    const prop = PROP_BY_NAME.get(s);
    if (!prop) { groups.unknown.push(s); continue; }
    if (prop.type === 'ji') groups.ji.push(s);
    else if (prop.type === 'xiong') groups.xiong.push(s);
    else if (prop.type === 'kongwang') groups.kongwang.push(s);
    else groups[scoreGroup(s)].push(s); // zhongtian / boshi / liunian / suiqian
  }
  return (Object.keys(groups) as MiscGroup[])
    .map(group => ({
      group,
      label: MISC_GROUP_LABELS[group],
      stars: groups[group].slice().sort((a, b) => (MISC_STAR_SCORES[b] ?? 0) - (MISC_STAR_SCORES[a] ?? 0)),
    }))
    .filter(g => g.stars.length > 0);
}
