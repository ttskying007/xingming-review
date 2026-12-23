/**
 * B2181《望斗仙经》上篇宫星断语限域注记引擎（A 方向·七政四余语证实装）
 * 语料：docs/gj/txt/minghai_quanbian_juan3_wangdou_lantai.txt（命海全编卷三·望斗经，@600~@2100 语证段）。
 * 模式：照 B1879 观星要诀八线（AstroChart 就地 assess，注记级不评分）。
 * 实装八线（本命盘可判）：
 *  1 卜商哭子——子女宫(五位)荧星(火星)为恶曜战克；
 *  2 庄子鼓盆——夫妻宫(七宫)太白(金星)见凶神；
 *  3 三位有刑——兄弟宫见罗计刑伤；
 *  4 六宫有战——奴仆宫见四余煞曜；
 *  5 四地空而终身独立——田宅宫无星；
 *  6 秋蟾升殿——太阴秋生（生成诗礼之家）；夏日临垣——太阳夏生（长在荣华之室）；
 *  7 身逢四余同度——品格断语（柳宿细化诚实登记不装）；
 *  8 财遇鬼侥幸致富／鬼生财悭吝——财帛宫星曜生克。
 * 诚实不装：海角天涯威权罗刹（宫位定义域歧义）、玉堂催宿喜神（安命干化域，
 * OCR「𫞐/玅/㧞」讹字密集段），四余喜卑行（镇寅申巳亥）待宫庙旺表联动批。
 */
import type { AstroChart } from '../types';

export interface WangdouNote {
  rule: string;
  verdict: string;
  quote: string;
}

const SIYU = ['罗', '罗睺', '计', '计都', '孛', '月孛', '气', '紫气'];
const BRANCH_ORDER = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function palaceAt(chart: AstroChart, offset: number): string | null {
  const mg = chart.mingGongName;
  if (!mg) return null;
  const base = BRANCH_ORDER.indexOf(mg.charAt(0));
  if (base < 0) return null;
  return BRANCH_ORDER[(base + offset) % 12];
}

function starsIn(chart: AstroChart, palace: string | null, match: (key: string, name: string) => boolean): string[] {
  if (!palace) return [];
  const out: string[] = [];
  for (const [key, sp] of Object.entries(chart.stars)) {
    if (sp.palaceName === palace && match(key, sp.name ?? '')) out.push(key);
  }
  return out;
}

export function assessWangdouShangpian(chart: AstroChart): WangdouNote[] {
  const notes: WangdouNote[] = [];
  const bazi = chart.bazi as unknown as { month?: { zhi?: string } } | undefined;
  const monthBranch = bazi?.month?.zhi ?? '';

  // 1 卜商哭子：子女宫(五位)火星
  const ziNv = palaceAt(chart, 5);
  if (starsIn(chart, ziNv, (k, n) => (k + n).includes('火') || (k + n).includes('荧')).length > 0) {
    notes.push({ rule: '卜商哭子', verdict: `子女宫(五位)荧星为恶曜——克子之忧（宫在${ziNv}）`, quote: '卜商哭子。五位熒星爲惡曜，莊子鼓盆，七宫太白見凶神' });
  }
  // 2 庄子鼓盆：夫妻宫(七宫)金星
  const fuQi = palaceAt(chart, 2);
  if (starsIn(chart, fuQi, (k, n) => (k + n).includes('金') || (k + n).includes('太白')).length > 0) {
    notes.push({ rule: '庄子鼓盆', verdict: `夫妻宫(七宫)太白见凶神——妻不睦之忧（宫在${fuQi}）`, quote: '莊子鼓盆，七宫太白見凶神' });
  }
  // 3 三位有刑：兄弟宫罗计
  const xiongDi = palaceAt(chart, 1);
  if (starsIn(chart, xiongDi, (k, n) => { const t = k + n; return t.includes('罗') || t.includes('計') || t.includes('计'); }).length > 0) {
    notes.push({ rule: '三位有刑', verdict: `兄弟宫见罗计——兄弟分张（宫在${xiongDi}）`, quote: '六宫有戰定逃亡，三位有刑分汝我' });
  }
  // 4 六宫有战：奴仆宫四余
  const nuPu = palaceAt(chart, 6);
  if (starsIn(chart, nuPu, (k, n) => { const t = k + n; return SIYU.some((x) => t.includes(x)); }).length > 0) {
    notes.push({ rule: '六宫有战', verdict: `奴仆宫四余煞曜——仆从逃亡背主（宫在${nuPu}）`, quote: '六宫有戰定逃亡' });
  }
  // 5 四地空而终身独立：田宅宫无星
  const tianZhai = palaceAt(chart, 7);
  if (tianZhai && starsIn(chart, tianZhai, () => true).length === 0) {
    notes.push({ rule: '四地空而无星', verdict: `田宅宫空无星——终身独立（宫在${tianZhai}）`, quote: '四地空而無星，終身獨立；三方陷而見煞，隻手爲人' });
  }
  // 6 秋蟾升殿 / 夏日临垣
  if (['申', '酉', '戌'].includes(monthBranch)) {
    for (const [key, sp] of Object.entries(chart.stars)) {
      if ((key.includes('月') || key.includes('太陰') || key.includes('太阴')) && sp.palaceName) {
        notes.push({ rule: '秋蟾升殿', verdict: `太阴秋生——生成诗礼之家（月居${sp.palaceName}）`, quote: '秋蟾升殿，生成詩禮之家；夏日臨垣，長在榮華之室' });
        break;
      }
    }
  }
  if (['巳', '午', '未'].includes(monthBranch)) {
    for (const [key, sp] of Object.entries(chart.stars)) {
      if ((key.includes('日') || key.includes('太陽') || key.includes('太阳')) && sp.palaceName) {
        notes.push({ rule: '夏日临垣', verdict: `太阳夏生临垣——长在荣华之室（日居${sp.palaceName}）`, quote: '夏日臨垣，長在榮華之室' });
        break;
      }
    }
  }
  // 7 身逢四余同度：身宫与四余同宫（柳宿细化不装，诚实登记）
  const shenGong = chart.shenGongName;
  if (shenGong && starsIn(chart, shenGong, (k, n) => { const t = k + n; return SIYU.some((x) => t.includes(x)); }).length > 0) {
    notes.push({ rule: '身逢四余', verdict: `身宫四余同度——品格异众（宿位细化照录不判）`, quote: '身與四餘同度，柳必好爲偷' });
  }
  // 8 财遇鬼/鬼生财：财帛宫
  const caiBo = palaceAt(chart, 9);
  if (caiBo) {
    const gui = starsIn(chart, caiBo, (k, n) => { const t = k + n; return ['金', '木', '水', '火', '土', '日', '月', '太'].some((x) => t.includes(x)); });
    if (gui.length > 0) {
      notes.push({ rule: '财宫曜注', verdict: `财帛宫见${gui.join('/')}——财遇鬼侥幸致富（简化宫主生克链不装）`, quote: '財遇鬼，僥倖致富；鬼生財，慳吝一毫' });
    }
  }
  return notes;
}
