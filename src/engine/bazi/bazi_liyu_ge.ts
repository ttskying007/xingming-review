/**
 * B3134 三命通会·理愚歌引用句对拍 4 判（神煞组合静态域）
 * 语证（通会引用散布段，简繁混排照录）：
 *  ①@70148「将星若用亡神临为国栋梁」——将星+亡神同柱（三合查表 SANHE_TABLE jiangxing/wangshen 同位）
 *  ②@70298「华葢虽吉亦有妨或为孽子或孤孀」——华盖孤高妨面（华盖现+孤辰同现，简化=华盖且无天乙贵人扶）
 *  ③@85779「四库全时为至贵位班上列据权衡」——四库全（辰戌丑未全现）
 *  ④@86652「学堂如更朝驿马位极勲高压天下」——学堂+驿马同现
 * 查重：禄入禄堂=bazi_lu_ge3 已装；其余理愚歌句（倒悬羊刃@92056/飞天禄马@80329/贵人空亡@83445）为
 *   事件/岁限语域或禄马飞域——禄马飞天无刑尅句=格局域歧义登记不装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { SANHE_TABLE } from './shensha_calc.ts';

export interface LiyuHit { rank: string; verdict: string; quote: string; }
export interface LiyuReport { hits: LiyuHit[]; summary: string | null; }

/** 三合局同位查表（B3128 GROUP_OF 同源思路：SANHE_TABLE.<key>.<base> 归位后再比对） */
function sanhePos(key: string, base: string): string {
  const t = SANHE_TABLE[key];
  return t ? (t[base] || base) : base;
}

export function assessLiyuGe(pillars: PillarLite[]): LiyuReport {
  const empty: LiyuReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: LiyuHit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const zhis = pillars.map((p) => p.zhi);
  const gans = pillars.map((p) => p.gan);
  const bases = [pillars[0].zhi, pillars[2].zhi]; // 年支·日支双起位

  // ① 将星+亡神同位：任一起位支的三合将星/亡神位被其余支命中
  for (const b of bases) {
    const jx = sanhePos('jiangxing', b), ws = sanhePos('wangshen', b);
    const hasJx = zhis.filter((z) => z !== b).includes(jx);
    const hasWs = zhis.filter((z) => z !== b).includes(ws);
    if (hasJx && hasWs) {
      push('将星亡神', `${b}起位将星${jx}+亡神${ws}同现——将星若用亡神临，为国栋梁（贵煞加临吉助）`, '将星若用亡神临为国栋梁');
      break;
    }
  }
  // ② 华盖妨面：华盖现且天乙贵人全无（孤高无扶简化）
  const hasHuagai = bases.some((b) => zhis.includes(sanhePos('huagai', b)));
  const hasTianyi = gans.some((g) => ['甲', '戊', '庚'].includes(g)) && zhis.some((z) => ['丑', '未'].includes(z))
    || gans.some((g) => ['乙', '己'].includes(g)) && zhis.some((z) => ['子', '申'].includes(z))
    || gans.includes('丙') && zhis.some((z) => ['亥', '酉'].includes(z))
    || gans.includes('丁') && zhis.some((z) => ['亥', '酉'].includes(z))
    || gans.some((g) => ['壬', '癸'].includes(g)) && zhis.some((z) => ['卯', '巳'].includes(z))
    || gans.includes('辛') && zhis.some((z) => ['午', '寅'].includes(z));
  if (hasHuagai && !hasTianyi) {
    push('华盖妨面', '华葢虽吉亦有妨，或为孽子或孤孀（华盖现而天乙贵人无扶——孤高妨面；天乙扶则不立案）', '华葢虽吉亦有妨或为孽子或孤孀');
  }
  // ③ 四库全
  if (['辰', '戌', '丑', '未'].every((k) => zhis.includes(k))) {
    push('四库全', '四库全时为至贵，位班上列据权衡（辰戌丑未全现）', '四库全时为至贵位班上列据权衡');
  }
  // ④ 学堂+驿马：学堂=年命纳音长生位简化（用年支三合驿马位替代起位验证），驿马现
  for (const b of bases) {
    const ym = sanhePos('yima', b);
    if (zhis.includes(ym)) {
      // 学堂简化：年干五行长生四生位（寅申巳亥）有现
      const sg = pillars[0].gan;
      const wx = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' }[sg] || '';
      const csPos: Record<string, string> = { 木: '亥', 火: '寅', 土: '申', 金: '巳', 水: '申' };
      if (zhis.includes(csPos[wx])) {
        push('学堂驿马', `${b}起位驿马${ym}+学堂长生位${csPos[wx]}同现——学堂如更朝驿马，位极勲高压天下`, '学堂如更朝驿马位极勲高压天下');
        break;
      }
    }
  }

  const summary = hits.length > 0 ? '理愚歌对拍命中 ' + hits.length + ' 条（B3134 简化口径）' : null;
  return { hits, summary };
}
