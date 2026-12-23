// B2279 三命通会·卷五 论煞（鬼化官/变官为鬼）实装
// 语料：docs/gj/txt/sanming_tonghui.txt @159430~159906（论煞【又】段）。
// 判据以年干/年柱干支+柱中干支可判；与 B1839 论偏官（七杀十神性质）不重复——本篇为「真五行鬼化官」专论。
// 诚实不装：尺壁/天元变化书其余泛论、季主/精纪泛语（无干支判据）。

export interface GuiGuanNote {
  grid: string;
  verdict: string;
  quote: string;
  negative?: boolean;
}

const Q_GUI_HUA_GUAN = '凡命鬼多而主本却在有气之地其鬼化官';
const Q_GUI_LUN = '木弱金强更见乙庚真金即以鬼论';
const Q_FAN_GUAN = '六丁皆真木而见乙酉乙亥乙真金也却不为鬼而反为官縁丁贵在酉亥故也';
const Q_BIHE = '壬寅壬申见乙庚多皆不为鬼取其与纳音皆比和故也';
const Q_BIAN_GUI = '壬申人见戊癸者乃变官为鬼';
const Q_GUIYOU = '癸酉虽是成噐之金然本干自带癸之官故不为鬼见戊尤好';

const ZHI_ALL = (pillars: string[], set: string[]) =>
  set.every((z) => pillars.some((p) => p.endsWith(z)));

const GAN_COUNT = (pillars: string[], gan: string) =>
  pillars.filter((p) => p.startsWith(gan)).length;

export function assessLunShaGuiGuan(pillars: string[], yearGan: string, yearGZ?: string): GuiGuanNote[] {
  const notes: GuiGuanNote[] = [];
  const gans = pillars.map((p) => p[0]);
  const hasYiGeng = gans.includes('乙') || gans.includes('庚');
  if (yearGan === '丁' && hasYiGeng) {
    if (ZHI_ALL(pillars, ['亥', '卯', '未']) || GAN_COUNT(pillars, '丁') >= 3) {
      notes.push({ grid: '鬼化为官', verdict: '丁人见乙与庚为鬼，若亥卯未全或三丁足，木盛气旺全要庚金尅制之则鬼化官', quote: Q_GUI_HUA_GUAN });
    } else if (yearGZ && ['丁巳', '丁酉', '丁丑'].includes(yearGZ)) {
      notes.push({ grid: '以鬼论', verdict: '丁巳丁酉丁丑人生居金之正位木弱金强更见乙庚真金即以鬼论', quote: Q_GUI_LUN, negative: true });
    } else if (pillars.some((p) => p === '乙酉' || p === '乙亥')) {
      notes.push({ grid: '反鬼为官', verdict: '六丁见乙酉乙亥却不为鬼而反为官，縁丁贵在酉亥故也', quote: Q_FAN_GUAN });
    }
  }
  if (['壬', '辛', '己', '乙'].includes(yearGan) && yearGZ) {
    const pairs: Record<string, string[]> = {
      壬寅: ['乙', '庚'], 壬申: ['乙', '庚'],
      辛酉: ['甲', '己'], 辛丑: ['甲', '己'],
      己巳: ['丁', '壬'], 己亥: ['丁', '壬'],
      乙巳: ['戊', '癸'], 乙亥: ['戊', '癸'],
    };
    const need = pairs[yearGZ];
    if (need && need.every((g) => gans.includes(g))) {
      notes.push({ grid: '纳音比和不以鬼论', verdict: `${yearGZ}见${need.join('')}多皆不为鬼取其与纳音皆比和故也`, quote: Q_BIHE });
    }
  }
  if (yearGZ === '壬申' && gans.includes('戊') && gans.includes('癸')) {
    notes.push({ grid: '变官为鬼', verdict: '壬申纳音成器之金见戊癸者乃变官为鬼，木至申为絶乡尤凶', quote: Q_BIAN_GUI, negative: true });
  } else if (yearGZ === '壬申' && (gans.includes('戊') || gans.includes('癸'))) {
    notes.push({ grid: '变官为鬼（单见）', verdict: '壬申纳音成器之金见戊癸者乃变官为鬼', quote: Q_BIAN_GUI, negative: true });
  }
  if (yearGZ === '癸酉' && gans.includes('戊')) {
    notes.push({ grid: '自带官见戊尤好', verdict: '癸酉本干自带癸之官故不为鬼见戊尤好', quote: Q_GUIYOU });
  }
  return notes;
}
