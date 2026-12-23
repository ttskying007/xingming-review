/**
 * B3213：命海全编卷六「四季喜忌歌」+「冲坐死败运」+「断劫运」逐大运机判（注记级不评分）。
 * 语源：minghai_quanbian_juan6.txt @27784（夏季喜忌歌）、@27856（冬季喜忌歌）、@26557 段内
 *   「沖坐死敗運：……凡子午卯酉提綱者……俱忌逢子午卯酉運行，見灾刑破耗」「原命露偏財者怕刼運」。
 * 登记不装：春歌（语料残缺仅零句）/秋歌（OCR 重破损「秋士」「水平吊」讹难正字）；
 *   冬歌尾段「類成從旺」「從財從殺」与从格域重叠（geju 族既有）；「行卯運即死/壬日遇卯運者死」
 *   属寿元红线（死亡断语）一律不实装（项目铁律）。
 * 机判口径：月支定季（巳午未=夏/亥子丑=冬）；日主五行+四柱体感（带水/得金/有根/有水）；
 *   地支方位东寅卯辰/南巳午未/西申酉戌/北亥子丑；逐大运支/干出注。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface SijiXijiNote {
  /** 注记倾向：宜 | 忌 */
  kind: '宜' | '忌';
  /** 歌诀名：夏歌 | 冬歌 | 冲坐死败 | 断劫运 */
  verse: string;
  ganZhi: string;
  verdict: string;
}

const SUMMER = ['巳', '午', '未'];
const WINTER = ['亥', '子', '丑'];
const EAST = ['寅', '卯', '辰'];
const WEST = ['申', '酉', '戌'];

const ganElement: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ganPolarity: Record<string, 0 | 1> = {
  甲: 0, 丙: 0, 戊: 0, 庚: 0, 壬: 0, 乙: 1, 丁: 1, 己: 1, 辛: 1, 癸: 1,
};
const WATER_GANS = ['壬', '癸'];
const WATER_ZHIS = ['亥', '子'];
const WATER_ROOT_ZHIS = ['亥', '子', '丑', '申', '辰'];
const METAL_GANS = ['庚', '辛'];
const METAL_ZHIS = ['申', '酉'];

export const SUMMER_SONG_QUOTE = '夏金帶水喜水運，夏木喜水却相宜。夏水要行金水去，忌去東運洩源基。夏火得金喜水運，行東太旺豈爲良。夏土有水宜西北，若行東震轉爲殃';
export const WINTER_SONG_QUOTE = '冬水有根宜木火，如逢辰地防荆棘。金水東南忌見辰，冬土有水喜寅申';
export const CHONG_ZUO_QUOTE = '我去冲他術自可，他來冲我最難當。凡子午卯酉提綱者……俱忌逢子午卯酉運行，見灾刑破耗';
export const JIEYUN_QUOTE = '原命露偏財者怕刼運，主破敗决矣';

const hasWater = (ps: PillarLite[]) => ps.some(p => WATER_GANS.includes(p.gan) || WATER_ZHIS.includes(p.zhi));
const hasMetal = (ps: PillarLite[]) => ps.some(p => METAL_GANS.includes(p.gan) || METAL_ZHIS.includes(p.zhi));

/** 逐大运判定（B3213 四季喜忌歌+冲坐死败+断劫运） */
export function assessSijiXiji(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
  dayunGZ: string,
): SijiXijiNote[] {
  if (!dayunGZ || dayunGZ.length < 2) return [];
  const dz = dayunGZ[1];
  const dg = dayunGZ[0];
  const el = ganElement[dayGan];
  const notes: SijiXijiNote[] = [];

  // ── 夏歌 ──
  if (SUMMER.includes(monthZhi)) {
    if (el === '金' && hasWater(pillars) && ['亥', '子', '壬', '癸'].includes(dg)) {
      notes.push({ kind: '宜', verse: '夏歌', ganZhi: dayunGZ, verdict: '夏金帶水喜水運', });
    }
    if (el === '木' && ['亥', '子', '壬', '癸'].includes(dg)) {
      notes.push({ kind: '宜', verse: '夏歌', ganZhi: dayunGZ, verdict: '夏木喜水却相宜' });
    }
    if (el === '水' && EAST.includes(dz)) {
      notes.push({ kind: '忌', verse: '夏歌', ganZhi: dayunGZ, verdict: '夏水要行金水去，忌去東運洩源基' });
    }
    if (el === '火' && hasMetal(pillars)) {
      if (['亥', '子', '壬', '癸'].includes(dg)) notes.push({ kind: '宜', verse: '夏歌', ganZhi: dayunGZ, verdict: '夏火得金喜水運' });
      if (EAST.includes(dz)) notes.push({ kind: '忌', verse: '夏歌', ganZhi: dayunGZ, verdict: '行東太旺豈爲良' });
    }
    if (el === '土' && hasWater(pillars)) {
      if (WEST.includes(dz) || ['亥', '子'].includes(dz)) notes.push({ kind: '宜', verse: '夏歌', ganZhi: dayunGZ, verdict: '夏土有水宜西北' });
      if (EAST.includes(dz)) notes.push({ kind: '忌', verse: '夏歌', ganZhi: dayunGZ, verdict: '若行東震轉爲殃' });
    }
  }

  // ── 冬歌 ──
  if (WINTER.includes(monthZhi)) {
    if (el === '水') {
      const hasRoot = pillars.some(p => WATER_ROOT_ZHIS.includes(p.zhi));
      if (hasRoot) {
        if (['寅', '卯', '巳', '午'].includes(dz)) notes.push({ kind: '宜', verse: '冬歌', ganZhi: dayunGZ, verdict: '冬水有根宜木火' });
        if (dz === '辰') notes.push({ kind: '忌', verse: '冬歌', ganZhi: dayunGZ, verdict: '如逢辰地防荆棘' });
      }
      // 金水东南忌见辰：冬水行东南（巳未）忌辰——辰已单列，此处不再重复
    }
    if (el === '土' && hasWater(pillars) && ['寅', '申'].includes(dz)) {
      notes.push({ kind: '宜', verse: '冬歌', ganZhi: dayunGZ, verdict: '冬土有水喜寅申' });
    }
  }

  // ── 冲坐死败运：提纲（月支）子午卯酉者忌子午卯酉运 ──
  const THAO = ['子', '午', '卯', '酉'];
  if (THAO.includes(monthZhi) && THAO.includes(dz)) {
    notes.push({ kind: '忌', verse: '冲坐死败', ganZhi: dayunGZ, verdict: '子午卯酉提纲俱忌逢子午卯酉運行，見灾刑破耗' });
  }

  // ── 断劫运：原命透偏财（我克同性）怕劫财运（同我异性） ──
  const pol = ganPolarity[dayGan];
  const piancai = Object.keys(ganElement).find(g =>
    g !== dayGan && ganPolarity[g] === pol && (el === '木' && ganElement[g] === '土' || el === '火' && ganElement[g] === '金' || el === '土' && ganElement[g] === '水' || el === '金' && ganElement[g] === '木' || el === '水' && ganElement[g] === '火'));
  // 比劫乡含比肩（同我同性=日干本身）与劫财（同我异性）——「怕刼運」泛指比劫之运
  const jiecai = Object.keys(ganElement).find(g => ganElement[g] === el && ganPolarity[g] !== pol);
  const bijian = dayGan;
  if (piancai && pillars.some(p => p.gan === piancai) && (dg === jiecai || dg === bijian)) {
    notes.push({ kind: '忌', verse: '断劫运', ganZhi: dayunGZ, verdict: '原命露偏財者怕刼運，主破敗' });
  }

  return notes;
}
