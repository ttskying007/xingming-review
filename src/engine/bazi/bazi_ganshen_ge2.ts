/**
 * B3267：《五行精纪·干神二域》三格机判（注记级不评分）。
 * 语源：wuxing_jingji.txt：
 *   ①【三五连合格】@12900（引《阎东叟书》）「三五连合者，自上至下，阴阳相和也。两比干在上，一干在下，
 *      谓之顺挑连合；一干在上，两比干在下，谓之倒垂连合。顺挑者甲乙丙、丙丁戊、戊己庚、庚辛壬、
 *      壬癸甲是也。倒垂者癸甲乙、乙丙丁、丁戊己、己庚辛、辛壬癸是也。倒垂相连，顺数为上，杂数次之，
 *      不犯他干，生旺相承，福禄相助，尤胜五行连珠格。（阎东叟书）」+歌诀「干神顺足亦非常…定知君侧理阴阳」
 *      机判口径：四柱天干序列中存在相邻三柱（年月日/月日时）恰为顺挑组或倒垂组；
 *      第四干不出三元组之外（「不犯他干」）→正入格；犯杂干→「杂数」降级注记。
 *   ②【鬼合格】@17036（引《广信集》）「甲人见庚乙 乙人见辛丙 丙人见壬丁 丁人见癸戊 戊人见甲己
 *      己人见乙庚 庚人见丙辛 辛人见丁壬 壬人见戊癸 癸人见己甲 以上官鬼相伤，公立庶几。（广信集）」
 *      判据=年干 X 之七杀干+七杀干之合干（如甲见庚，乙庚合）并现于四柱他干。
 *   ③【干头相类】@12672（引《壶中子》）「甲与乙、丙与丁…皆干头相类也，是甲人得乙，乙人得甲，
 *      位之偏禄，偏禄者多无科名，虽富而官卑。（壶中子）」
 *      判据=年干与四柱他干成同五行阴阳相异对（偏禄）。
 * 登记不装（本批审验定谳）：
 *   ·【神藏杀没格】甲庚丙壬全/乙辛丁癸全=bazi_patterns.ts B1305 已装（重叠在册；精纪林开五命空亡/死绝
 *     分级细则与玉霄宝鑑孟季月入格条件为语料增量，注记不重复建）。
 *   ·【鬼啸格】（甲逢庚又丙克庚「乃贫贱恶死之命」+王相公例「主恶死」）/【三吞三耦】（三壬三耦「未为贱」
 *     歌诀「若非夭寿父母凶」）/【重耦重伤】（「乃夭寿退家之命」）——判语含夭寿/恶死=寿元红线登记不装。
 *   ·【干神一字格】（叶邵壬辰年…例仅有胎元依赖专例无普适全表）/【干神二字相遇】【干神二字连格】
 *     （「须五行不杂」无全表判据）——起例不全登记不装（红线 4）。
 *   ·【喜神】【五行纯阴阳格】【荣神格】——待后续批细审。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface GanshenGe2Hit {
  grid: '三五连合' | '鬼合' | '干头相类';
  /** 命中细节（三元组/鬼合对/偏禄对） */
  detail: string;
  verdict: string;
  quote: string;
}

const GANS = '甲乙丙丁戊己庚辛壬癸';
/** 顺挑组：两比干在上、一干在下（干序递进三元组） */
const SHUNTIAO = ['甲乙丙', '丙丁戊', '戊己庚', '庚辛壬', '壬癸甲'];
/** 倒垂组：一干在上、两比干在下 */
const DAOCHUI = ['癸甲乙', '乙丙丁', '丁戊己', '己庚辛', '辛壬癸'];
/** 鬼合格十组映射：年干 → [鬼干, 鬼之合干] */
const GUIHE: Record<string, [string, string]> = {
  甲: ['庚', '乙'], 乙: ['辛', '丙'], 丙: ['壬', '丁'], 丁: ['癸', '戊'], 戊: ['甲', '己'],
  己: ['乙', '庚'], 庚: ['丙', '辛'], 辛: ['丁', '壬'], 壬: ['戊', '癸'], 癸: ['己', '甲'],
};
/** 干头相类十对（同五行阴阳相异） */
const PIANLU_PAIR: Record<string, string> = {
  甲: '乙', 乙: '甲', 丙: '丁', 丁: '丙', 戊: '己', 己: '戊', 庚: '辛', 辛: '庚', 壬: '癸', 癸: '壬',
};

export const SANWU_QUOTE = '倒垂相连，顺数为上，杂数次之，不犯他干，生旺相承，福禄相助，尤胜五行连珠格。（阎东叟书）';
export const GUIHE_QUOTE = '以上官鬼相伤，公立庶几。（广信集）';
export const PIANLU_QUOTE = '位之偏禄，偏禄者多无科名，虽富而官卑。（壶中子）';

/** 三格机判（并列可多命中） */
export function assessGanshenGe2(pillars: PillarLite[], yearGan: string): GanshenGe2Hit[] {
  const hits: GanshenGe2Hit[] = [];
  if (pillars.length < 4) return hits;
  const gans = pillars.slice(0, 4).map(p => p.gan);

  // ① 三五连合格：相邻三柱恰为顺挑/倒垂组
  for (const [name, table] of [['顺挑连合', SHUNTIAO], ['倒垂连合', DAOCHUI]] as const) {
    for (let i = 0; i <= 1; i++) {
      const tri = gans.slice(i, i + 3).join('');
      if (!table.includes(tri)) continue;
      const rest = gans.filter((_, idx) => idx < i || idx >= i + 3);
      const allIn = rest.every(g => tri.includes(g));
      const pos = i === 0 ? '年月日' : '月日时';
      if (allIn) {
        hits.push({
          grid: '三五连合', detail: `${name}（${pos}三干${tri}，不犯他干）`,
          verdict: `${pos}三干${tri}成${name}，不犯他干，生旺相承福禄相助，尤胜五行连珠格`,
          quote: SANWU_QUOTE,
        });
      } else {
        hits.push({
          grid: '三五连合', detail: `${name}（${pos}三干${tri}，余犯杂干为杂数）`,
          verdict: `${pos}三干${tri}成${name}而余干犯杂，杂数次之，福力减等`,
          quote: SANWU_QUOTE,
        });
      }
    }
  }

  // ② 鬼合格：年干之鬼干+鬼之合干并现四柱他干
  const gh = GUIHE[yearGan];
  if (gh) {
    const others = gans.filter((_, idx) => idx !== 0);
    const hasGui = others.includes(gh[0]);
    const hasHe = others.includes(gh[1]);
    if (hasGui && hasHe) {
      hits.push({
        grid: '鬼合', detail: `${yearGan}人见${gh[0]}${gh[1]}`,
        verdict: `${yearGan}人四柱并见${gh[0]}（鬼）与${gh[1]}（${gh[0]}${gh[1]}之合），官鬼相伤`,
        quote: GUIHE_QUOTE,
      });
    }
  }

  // ③ 干头相类（偏禄）：年干与四柱他干成同五行阴阳相异对
  const pl = PIANLU_PAIR[yearGan];
  if (pl && gans.slice(1).includes(pl)) {
    hits.push({
      grid: '干头相类', detail: `${yearGan}得${pl}`,
      verdict: `${yearGan}人得${pl}为位之偏禄，多无科名，虽富而官卑`,
      quote: PIANLU_QUOTE,
    });
  }

  return hits;
}
