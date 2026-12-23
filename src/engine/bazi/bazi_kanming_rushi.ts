/**
 * B2331 渊海子平·看命入式（yuanhai_ziping.txt @25417 起，神趣八法之前本体段）
 * 4 判：rushiGangWei 宫位总纲（恒出）/ shenShuaiCaiWang 身衰财旺 / shenWangCaiYi 身旺财多 /
 *   yinShouTi 无财官次看印綬。
 * 口径：财官=正财/偏财/正官/七杀透年干或时干（getTenGod）；帮身 cnt=比劫印全盘干+支藏
 *   排除日主本身（同 B2329 论性情口径）；cnt≥3 身旺、≤2 身衰。
 * 与 B2289 神趣八法（其后一段）、B1847 论伤官、B2325 论劫财语源不重叠。
 * 诚实不装：「学者不可拘执而不知通变」方法论句（无判据）；「法分月气深浅得令不得令」
 *   月令深浅量化（得令口径已由历批旺衰体系承载，不重复输出）。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine.ts';
import { JieCaiPillar } from './bazi_lun_jiecai.ts';

export interface RuShiNote { key: string; verse: string; quote: string; verdict: string }

const HELP_NAMES = ['比肩', '劫财', '正印', '偏印'];
const CAIGUAN_NAMES = ['正财', '偏财', '正官', '七杀'];
const Q_GANGWEI = '取年为根，为上祖财产，知世运之盛衰';
const Q_SHUAI = '身衰财旺，但多反破财伤妻';
const Q_WANG = '身旺财多财亦旺，财多称意';
const Q_YIN = '若无财官，次看印綬得何局式';

export function assessKanMingRuShi(pillars: JieCaiPillar[], dayGan: string): RuShiNote[] {
  const out: RuShiNote[] = [];
  if (!pillars || pillars.length < 4) return out;
  if (!dayGan) return out;
  const god = (g: string) => getTenGod(dayGan, g);
  // 宫位总纲（恒出）
  out.push({
    key: 'rushiGangWei', verse: '看命入式·宫位总纲', quote: Q_GANGWEI,
    verdict: '取年为根（上祖/世运）、月为苗（父母）、日干为己身日支为妻妾、时为花实为子息；法分月气深浅，得令不得令',
  });
  // 财官透年时判定
  const cgGans: string[] = [];
  for (const idx of [0, 3]) {
    const g = pillars[idx]?.gan;
    if (g && g !== dayGan && CAIGUAN_NAMES.includes(god(g) || '')) cgGans.push(g);
  }
  // 帮身 cnt
  let cnt = 0;
  for (let pi = 0; pi < pillars.length; pi++) {
    const p = pillars[pi];
    if (pi === 2) {
      // 日柱：干为日主本身不计，支藏干仍计（同 B2323 论七杀口径）
      for (const g of ZHI_CANG_GAN[p.zhi] || []) {
        if (g === dayGan) { if (HELP_NAMES.includes('比肩')) cnt++; }
        else if (HELP_NAMES.includes(god(g) || '')) cnt++;
      }
      continue;
    }
    if (p.gan && p.gan === dayGan) { if (HELP_NAMES.includes('比肩')) cnt++; }
    else if (p.gan && HELP_NAMES.includes(god(p.gan) || '')) cnt++;
    for (const g of ZHI_CANG_GAN[p.zhi] || []) {
      if (g === dayGan) { if (HELP_NAMES.includes('比肩')) cnt++; }
      else if (HELP_NAMES.includes(god(g) || '')) cnt++;
    }
  }
  const wang = cnt >= 3;
  const cgLabel = cgGans.length ? cgGans.join('、') : '';
  if (cgGans.length) {
    if (!wang) out.push({ key: 'shenShuaiCaiWang', verse: '财官须身旺', quote: Q_SHUAI, verdict: '年时露出财官（' + cgLabel + '）而身衰（帮身 ' + cnt + '）：身衰财旺，反破财伤妻' });
    else out.push({ key: 'shenWangCaiYi', verse: '财官须身旺', quote: Q_WANG, verdict: '年时露出财官（' + cgLabel + '）而身旺（帮身 ' + cnt + '）：财多称意' });
  } else {
    const yinGans: string[] = [];
    for (const idx of [0, 1, 3]) {
      const g = pillars[idx]?.gan;
      if (g && g !== dayGan && ['正印', '偏印'].includes(god(g) || '')) yinGans.push(g);
    }
    if (yinGans.length) out.push({ key: 'yinShouTi', verse: '无财官次看印綬', quote: Q_YIN, verdict: '年时不露财官，次看印綬（' + yinGans.join('、') + '透干）得何局式，吉凶断之' });
    else out.push({ key: 'yinShouTi', verse: '无财官次看印綬', quote: Q_YIN, verdict: '年时不露财官、印綬亦不透，学者不可拘执，通变断之' });
  }
  return out;
}
