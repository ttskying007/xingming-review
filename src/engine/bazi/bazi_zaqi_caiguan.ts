// B2277 三命通会·卷五 论杂气 实装（库头鬼/库头财/库中有财/时墓）
// 语料：docs/gj/txt/sanming_tonghui.txt @169269 起（论杂气【喜身旺　刑冲忌压伏】全段）。
// 判据以年干（「甲乙人」体例）+柱中柱对可判；「绝处无依」「墓中逢鬼」OCR 破损诚实不装。
// 诚实不装：行运冲开发福细则、独步/玉匣/元机等赋文、六亲不利断语。

export interface ZaqiNote {
  grid: string;
  verdict: string;
  quote: string;
  negative?: boolean;
}

const KUI_TOU_GUI: Array<{ group: string[]; gu: string; ji: string }> = [
  { group: ['甲', '乙'], gu: '辛未', ji: '丁巳' },
  { group: ['丙', '丁'], gu: '壬戌', ji: '戊寅' },
  { group: ['戊', '己'], gu: '甲辰', ji: '庚寅' },
  { group: ['庚', '辛'], gu: '丁丑', ji: '癸巳' },
  { group: ['壬', '癸'], gu: '戊辰', ji: '甲寅' },
];

const KUI_TOU_CAI: Array<{ group: string[]; cai: string }> = [
  { group: ['甲', '乙'], cai: '己未' }, // 语料原文「甲乙人巳未」，巳为 OCR 之形，据库头财体例（财干坐库）取己未
  { group: ['丙', '丁'], cai: '庚戌' },
  { group: ['戊', '己'], cai: '壬辰' },
  { group: ['庚', '辛'], cai: '乙丑' },
  { group: ['壬', '癸'], cai: '丙辰' },
];

const KU_ZHONG_CAI: Record<string, string> = {
  木: '辛未', 火: '庚戌', 土: '壬辰', 水: '甲辰', 金: '癸丑',
};

const Q_GUI = '有库头鬼乃甲乙人见辛未忌丁巳';
const Q_GUI_JI = '若犯所忌主车破辆马折足';
const Q_CAI = '有库头财乃甲乙人巳未丙丁人庚戌';
const Q_KU_CAI = '是谓库中有财其人必丰厚';
const Q_SHIMU = '如丁亥戊子丙申己丑丙用丑墓为财库行未运冲丑库发财';

export function assessZaqiCaiguan(pillars: string[], yearGan: string, yearNayinW?: string, hourZhi?: string): ZaqiNote[] {
  const notes: ZaqiNote[] = [];
  // 库头鬼（轩车煞）：年干组+柱含鬼柱；犯忌柱则凶变
  for (const { group, gu, ji } of KUI_TOU_GUI) {
    if (!group.includes(yearGan)) continue;
    if (pillars.includes(gu)) {
      if (pillars.includes(ji)) {
        notes.push({ grid: '库头鬼犯忌（轩车煞）', verdict: `${yearGan}年见${gu}库头鬼又犯所忌${ji}，主车破辆马折足`, quote: Q_GUI_JI, negative: true });
      } else {
        notes.push({ grid: '库头鬼（轩车煞）', verdict: `${yearGan}年见${gu}库头鬼，生日犯之得用、遇时不犯忌多主富贵`, quote: Q_GUI });
      }
    }
  }
  // 库头财
  for (const { group, cai } of KUI_TOU_CAI) {
    if (group.includes(yearGan) && pillars.includes(cai)) {
      notes.push({ grid: '库头财', verdict: `${yearGan}年见${cai}库头财，君子多主钱糓之任常人家业从容`, quote: Q_CAI });
    }
  }
  // 库中有财（年纳音五行+太岁所克五行加于墓库）
  if (yearNayinW && KU_ZHONG_CAI[yearNayinW] && pillars.includes(KU_ZHONG_CAI[yearNayinW])) {
    notes.push({ grid: '库中有财', verdict: `${yearNayinW}人得${KU_ZHONG_CAI[yearNayinW]}，其人必丰厚`, quote: Q_KU_CAI });
  }
  // 时墓格（时支四库）
  if (hourZhi && ['辰', '戌', '丑', '未'].includes(hourZhi)) {
    notes.push({ grid: '时墓格', verdict: `时支${hourZhi}为时墓，与月上同论但发较晚`, quote: Q_SHIMU });
  }
  return notes;
}
