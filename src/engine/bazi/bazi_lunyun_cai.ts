/**
 * B3138 三命通会·论运篇「论财」六财句对拍 4 判（静态域）
 * 语证（@~159000 论财段，逐字照录）：
 *  ①「有子母财如木命人见火月土日时之类主平生多见喜事」——年命纳音木+月柱纳音火+日/时柱纳音土（子母递生财）
 *  ②「有类财煞寅午戌人见乙庚己酉丑人见丁壬申子辰人见戊癸亥卯未人见甲巳一名幽微煞主名利并行」——三合起位+双干对
 *  ③「有财会煞寅午戌人见辛丑己酉丑人见乙未申子辰人见丙戌亥卯未人见戊辰此妻财聚防之神遇者主富足及有美妻」——三合起位+干支对（妻财聚防）
 *  ④「有长生财如甲用戊巳为财见戊申癸用丙丁为财见丙寅之例此类多得外财」——甲见戊申/癸见丙寅柱（财坐长生外财）
 * 查重：六财句残余全未装；真财句=bazi_jinbuhuan_gusui 已装不同域；
 * 诚实登记不装：①「有生合财」（甲见戊癸/己见癸戊/庚见甲己——原文「巳人」疑「己」讹，字源未定不装）
 * ⑤「有名位财」食神中见库简化歧义不装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { NAYIN_MAP } from './ganzhi.ts';

export interface LunyunCaiHit { rank: string; verdict: string; quote: string; }
export interface LunyunCaiReport { hits: LunyunCaiHit[]; summary: string | null; }

const NAYIN_WX: Record<string, string> = { 金: '金', 木: '木', 水: '水', 火: '火', 土: '土' };
const nayinWx = (gan: string, zhi: string): string => {
  const ny = NAYIN_MAP[gan + zhi] || '';
  return NAYIN_WX[ny.slice(-1)] || '';
};

/** 类财煞/财会煞三合起位表（年支局起位） */
const SANHE_GROUP: (z: string) => '寅午戌' | '申子辰' | '巳酉丑' | '亥卯未' | null = (z) => {
  if (['寅', '午', '戌'].includes(z)) return '寅午戌';
  if (['申', '子', '辰'].includes(z)) return '申子辰';
  if (['巳', '酉', '丑'].includes(z)) return '巳酉丑';
  if (['亥', '卯', '未'].includes(z)) return '亥卯未';
  return null;
};
const LEI_GAN: Record<string, string[]> = { 寅午戌: ['乙', '庚'], 巳酉丑: ['丁', '壬'], 申子辰: ['戊', '癸'], 亥卯未: ['甲', '己'] };
const CAI_HUI: Record<string, { gan: string; zhi?: string }[]> = {
  寅午戌: [{ gan: '辛', zhi: '丑' }],
  巳酉丑: [{ gan: '乙' }],
  申子辰: [{ gan: '丙', zhi: '戌' }],
  亥卯未: [{ gan: '戊', zhi: '辰' }]
};

export function assessLunyunCai(pillars: PillarLite[]): LunyunCaiReport {
  const empty: LunyunCaiReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: LunyunCaiHit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const [y, m, d, h] = pillars;
  const gans = pillars.map((p) => p.gan);
  const yWx = nayinWx(y.gan, y.zhi);

  // ① 子母财：年命纳音木+月柱纳音火+日或时柱纳音土
  if (yWx === '木' && nayinWx(m.gan, m.zhi) === '火' && (nayinWx(d.gan, d.zhi) === '土' || nayinWx(h.gan, h.zhi) === '土')) {
    push('子母财', '有子母财（木命见火月土日时）——主平生多见喜事', '有子母财如木命人见火月土日时之类主平生多见喜事');
  }
  // ② 类财煞（幽微煞）：年支三合起位+柱干含双干对
  const grp = SANHE_GROUP(y.zhi);
  if (grp) {
    const pair = LEI_GAN[grp];
    if (pair.every((g) => gans.includes(g))) {
      push('类财煞·幽微煞', `${grp}人见${pair[0]}${pair[1]}——一名幽微煞，主名利并行`, '有类财煞寅午戌人见乙庚己酉丑人见丁壬申子辰人见戊癸亥卯未人见甲巳一名幽微煞主名利并行');
    }
    // ③ 财会煞：三合起位+干支对
    for (const c of CAI_HUI[grp]) {
      const hit = pillars.some((p) => p.gan === c.gan && (c.zhi ? p.zhi === c.zhi : true));
      if (hit) {
        push('财会煞', `${grp}人见${c.gan}${c.zhi || ''}——妻财聚防之神，遇者主富足及有美妻横财，却妨妻`, '有财会煞寅午戌人见辛丑己酉丑人见乙未申子辰人见丙戌亥卯未人见戊辰此妻财聚防之神遇者主富足及有美妻');
        break;
      }
    }
  }
  // ④ 长生财：甲见戊申/癸见丙寅柱
  if ((y.gan === '甲' || d.gan === '甲') && pillars.some((p) => p.gan === '戊' && p.zhi === '申')) {
    push('长生财', '甲用戊巳为财见戊申——此类多得外财', '有长生财如甲用戊巳为财见戊申癸用丙丁为财见丙寅之例此类多得外财');
  } else if ((y.gan === '癸' || d.gan === '癸') && pillars.some((p) => p.gan === '丙' && p.zhi === '寅')) {
    push('长生财', '癸用丙丁为财见丙寅——此类多得外财', '有长生财如甲用戊巳为财见戊申癸用丙丁为财见丙寅之例此类多得外财');
  }

  const summary = hits.length > 0 ? '论运篇·论财对拍命中 ' + hits.length + ' 条（B3138）' : null;
  return { hits, summary };
}
