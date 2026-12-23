/**
 * B2177 神峰通考·格局段批四（4 判据·结构域）：杂气财官印绶格透干分支
 * 语证：docs/gj/txt/shenfeng_tongkao.txt @47350~@48500（杂气财官印绶格 附时墓格，补曰详解）。
 * ①杂气财官透干格 ②杂气印绶透干格 ③压伏忌 ④少年不发库中人（闭锢注记）。
 * 库藏映射（补曰原文）：辰藏乙戊癸/戌藏辛戊丁/丑藏癸己辛/未藏丁己乙。
 * 排重：杂气财官冲开（B2005 mingtong_geju6 三命通会版冲+藏判据）跨批并存；时墓格（B1306 bazi_patterns）不重复；
 * 杂气提纲（jinbuhuan_gusui 大运方向）不重复。诚实不装：身旺喜冲/贪财坏印（身强弱域）、运级冲辰戌。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ShenfengGe4Hit { rank: string; verdict: string; quote: string; }
export interface ShenfengGe4Report { hits: ShenfengGe4Hit[]; summary: string | null; }

const CANG: Record<string, string[]> = {
  辰: ['乙', '戊', '癸'], 戌: ['辛', '戊', '丁'], 丑: ['癸', '己', '辛'], 未: ['丁', '己', '乙'],
};
const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const KE: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
const WO_KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

export function assessShenfengGe4(pillars: PillarLite[], dayGan: string): ShenfengGe4Report {
  const empty: ShenfengGe4Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: ShenfengGe4Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const myWx = WX[dayGan];
  const monthZhi = pillars[1].zhi;
  const cang = CANG[monthZhi];
  if (!cang) return empty;
  const gans = pillars.map((p) => p.gan);
  const toudi = gans.filter((g) => cang.includes(g)); // 透出的库藏干
  const rel = (g: string): '印' | '官杀' | '财' | '比劫' | '食伤' => {
    const w = WX[g];
    if (w === myWx) return '比劫';
    if (w === SHENG[myWx]) return '印';
    if (w === KE[myWx]) return '官杀';
    if (w === WO_KE[myWx]) return '财';
    return '食伤';
  };
  const toudiRel = toudi.map(rel);
  const hasCaiGuan = toudiRel.some((r) => r === '财' || r === '官杀');
  const hasYin = toudiRel.some((r) => r === '印');
  const hasBiJian = gans.some((g) => rel(g) === '比劫');
  const hasShiShang = gans.some((g) => rel(g) === '食伤');
  const hasCai = gans.some((g) => rel(g) === '财');
  if (hasCaiGuan) {
    push('杂气财官透干格', `月支${monthZhi}杂气库藏干透出财官，透财则富透官则贵`, '此格喜透露……透财则富，透官则贵');
  }
  if (hasYin) {
    push('杂气印绶透干格', `月支${monthZhi}杂气库藏印星透干，透印则吉`, '或用印绶而印绶透……透印则吉，享万物之见成');
  }
  if (hasCaiGuan && toudiRel.includes('官杀') && hasShiShang) {
    push('压伏忌·官遇食伤', '杂气官星透干而被食伤压伏，欲享富贵难矣', '官遇食伤之压伏……则欲其富贵，而享现成之福也难矣');
  } else if (hasYin && hasCai) {
    push('压伏忌·印遇财星', '杂气印绶透干而遇财星压伏，切忌干支压伏重', '印绶遇财星之压伏……故曰切忌干支压伏重');
  }
  if (!hasCaiGuan && !hasYin) {
    push('少年不发库中人', `月支${monthZhi}库藏财官印俱不透干，闭锢不发`, '若财官印闭锢于库中，不中不刑，则少年不发库中人');
  }
  const summary = hits.length > 0 ? '神峰通考格局段批四命中 ' + hits.length + ' 条（B2177 简化口径）' : null;
  return { hits, summary };
}
