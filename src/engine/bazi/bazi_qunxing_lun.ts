/**
 * B2335 渊海子平·群兴论静态二判（yuanhai_ziping.txt @27530 起：当兴/崛起/聚兴/中兴/末兴+论兴亡）
 * 2 判（静态可判部分）：
 *  - dangXing 当兴：帮身 cnt≥3 且 吉神（财/官/印/食）透干种类≥2 且全盘支无六冲 → 「是谓源清流洁」
 *  - zhongXingJing 中兴静态：刃比（比肩+劫财+阳刃柱）cnt≥4 且 财官透干≤1 → 「虚浮轻少，待运制伏」（诚实注记运依赖）
 * 崛起/聚兴/末兴核心为「运扶」——运依赖类诚实不装；论兴亡制杀运/财乡党杀同属运域不装。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine.ts';
import { JieCaiPillar } from './bazi_lun_jiecai.ts';

// 禄前一位=阳刃（同 bazi_yangren_lun 口径）
const YR_ZHI: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };

export interface QunXingNote { key: string; verse: string; quote: string; verdict: string }

const CHONG: Record<string, string[]> = {
  子: ['午'], 午: ['子'], 卯: ['酉'], 酉: ['卯'], 寅: ['申'], 申: ['寅'],
  巳: ['亥'], 亥: ['巳'], 辰: ['戌'], 戌: ['辰'], 丑: ['未'], 未: ['丑'],
};

export function assessQunXing(pillars: JieCaiPillar[], dayGan: string): QunXingNote[] {
  const out: QunXingNote[] = [];
  if (!pillars || pillars.length < 4) return out;
  if (!dayGan) return out;
  const god = (g: string) => getTenGod(dayGan, g);
  const gans = [pillars[0]?.gan, pillars[1]?.gan, pillars[3]?.gan].filter((g) => g && g !== dayGan) as string[];
  // 帮身（同 B2329/B2331 口径：比劫印全盘干+支藏，日柱干跳过、支藏仍计）
  const help = ['比肩', '劫财', '正印', '偏印'];
  let cnt = 0;
  for (let pi = 0; pi < pillars.length; pi++) {
    const p = pillars[pi];
    if (pi === 2) {
      const zg = ZHI_CANG_GAN[p.zhi] || [];
      for (const g of zg) if (g === dayGan || help.includes(god(g) || '')) cnt++;
      continue;
    }
    if (p.gan === dayGan || help.includes(god(p.gan) || '')) cnt++;
    for (const g of ZHI_CANG_GAN[p.zhi] || []) if (g === dayGan || help.includes(god(g) || '')) cnt++;
  }
  // 吉神透干种类（财官印食）
  const jiShen = ['正财', '偏财', '正官', '七杀', '正印', '偏印', '食神'];
  const jiTou = Array.from(new Set(gans.map((g) => god(g) || '').filter((x) => jiShen.includes(x))));
  // 全盘支无六冲
  const zhis = pillars.map((p) => p.zhi);
  let hasChong = false;
  for (let i = 0; i < zhis.length; i++) for (let j = i + 1; j < zhis.length; j++) {
    if ((CHONG[zhis[i]] || []).includes(zhis[j])) hasChong = true;
  }
  if (cnt >= 3 && jiTou.length >= 2 && !hasChong) {
    out.push({ key: 'dangXing', verse: '群兴论·当兴', quote: '身主专旺……是谓源清流洁', verdict: '身主专旺（帮身 ' + cnt + '）而吉神（' + jiTou.join('、') + '）俱透不杂、全盘无冲：源清流洁，富贵本源不杂' });
  }
  // 中兴静态：刃比争旺而财官虚浮轻少
  const renbi = ['比肩', '劫财'];
  let rb = 0;
  for (const p of pillars) {
    if (p.gan && renbi.includes(god(p.gan) || '')) rb++;
    if (p.zhi === YR_ZHI[dayGan]) rb++;
  }
  const cgTou = gans.filter((g) => ['正财', '偏财', '正官', '七杀'].includes(god(g) || ''));
  if (rb >= 4 && cgTou.length <= 1) {
    out.push({ key: 'zhongXingJing', verse: '群兴论·中兴', quote: '阳刃比肩，俱各争旺，惟有财官格神等物，虚浮轻少', verdict: '刃比争旺（' + rb + '）而财官虚浮轻少（透 ' + (cgTou.length ? cgTou.join('、') : '无') + '）：一生劳苦有志无成，待杀运制伏阳刃方兴（运依赖，诚实注记待运）' });
  }
  return out;
}
