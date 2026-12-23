/**
 * B2215 星学大成得令线（L644「一看命须要看得令」四季令主最小判据）
 * 语源：xingxue_dacheng.txt L644 全段（春木夏火秋金冬水土寄旺四季…）
 * 注记级不评分（sourceVerification: developer_note）
 */
import type { StarPosition } from '../types';

export interface DelingNote {
  rule: string;
  verdict: string;
  quote: string;
}

export interface DelingInput {
  stars: Record<string, StarPosition>;
  isDaytime: boolean;
  bazi?: { month?: { zhi?: string } };
  mingGongName: string;
}

const SEASON_BY_MONTH_ZHI: Record<string, string> = {
  寅: '春', 卯: '春', 辰: '春',
  巳: '夏', 午: '夏', 未: '夏',
  申: '秋', 酉: '秋', 戌: '秋',
  亥: '冬', 子: '冬', 丑: '冬',
};

const QUOTE = '一看命须要看得令为如春木夏火秋金冬水土则寄旺四季为令令者如臣禀君令宣其教化生民休戚系焉以令主之不背则赫然号令从所曕仰立春木为令主发生则万木萃于春为人亦清丽焕彩然木既主令金不可尅木乃掌时月之星金当藏刃土则培木只怕金土参差是为逆乱伐上祸由斯发主为凶厄夏月火阳当空水纵泛滥岂敢侵月令之火金废则沮于烁石流金之势何所用焉亦当废弃故夏金多行南方若金火日用事必有酒色之疾大抵当废之星主事为人志大谋踈虚空无实愚而好自用平生怏然易于退失只怕金水相合与火争势为反逆之曜以此用事主凶恶而不得其死秋金用事大火西流本自弃置万木黄落当废之时惟金司权逆金为祸若水火相合既不受令又有陆梁安得不凶冬水沍隂必借火为顺流温助之宿土为隄防之星皆无伤用事之时却水木无相生之理相合氷冻若水星夜见以之用事其人必孤寒';

const QUOTE2 = '大抵令星春时必借土为栽培之宿冬月火土自为相生相养亦与水而濡沐者虽星废不当时却毕竟相为表里皆吉只有火金月不可相见必不能相顺见之祸发令星从阳顺则吉为賛助恊翊之星逆则凶为防扈飞扬之宿所以顺者或引阳或从阳逺在十度不为尅夺所谓逆者侵阳用事令星最要得日君行事居有气之位与命不相反方为令自出稍为尅夺则是听令于人令星司夺当之必死令星司福用之必祥五星犯殿伤宿即尅夺之星也主为人行所不为之事亦受人所不受之祸万万必中';

const inMing = (stars: Record<string, StarPosition>, name: string, mingGong: string) => {
  const s = stars[name];
  return s && s.palaceName === mingGong ? s : null;
};

export function assessDeling(input: DelingInput): DelingNote[] {
  const notes: DelingNote[] = [];
  const { stars, isDaytime, mingGongName } = input;
  const monthZhi = input.bazi?.month?.zhi;
  if (!monthZhi) return notes; // 无八字月支（节气月）时诚实不判
  const season = SEASON_BY_MONTH_ZHI[monthZhi];
  if (!season) return notes;

  if (season === '春') {
    const jin = inMing(stars, '金星', mingGongName);
    const tu = inMing(stars, '土星', mingGongName);
    if (jin && tu) {
      notes.push({ rule: '金土参差逆乱', verdict: `春令（月支${monthZhi}）木为令主：金星土星同入命宫，金当藏刃土则培木，只怕金土参差是为逆乱伐上祸由斯发主为凶厄`, quote: QUOTE });
    } else if (jin) {
      notes.push({ rule: '春金克令主', verdict: `春令（月支${monthZhi}）木为令主：金星入命宫，木既主令金不可尅木，金当藏刃而显克令主`, quote: QUOTE });
    } else if (tu) {
      notes.push({ rule: '春土培木', verdict: `春令（月支${monthZhi}）木为令主：土星入命宫，土则培木，为令主相扶之助`, quote: QUOTE });
    }
  } else if (season === '夏') {
    const jin = inMing(stars, '金星', mingGongName);
    const shui = inMing(stars, '水星', mingGongName);
    if (jin && shui) {
      notes.push({ rule: '金水相合反逆', verdict: `夏令（月支${monthZhi}）火为令主：金星水星同入命宫，金水相合与火争势为反逆之曜，以此用事主凶恶而不得其死`, quote: QUOTE });
    } else if (jin) {
      notes.push({ rule: '夏金废弃', verdict: `夏令（月支${monthZhi}）火为令主：金星入命宫，金废则沮于烁石流金之势何所用焉亦当废弃，当废之星主事为人志大谋踈虚空无实`, quote: QUOTE });
    }
  } else if (season === '秋') {
    const huo = inMing(stars, '火星', mingGongName);
    const shui = inMing(stars, '水星', mingGongName);
    if (huo && huo.isRetrograde) {
      notes.push({ rule: '秋火逆金为祸', verdict: `秋令（月支${monthZhi}）金司权：火星逆行入命宫，大火西流惟金司权逆金为祸`, quote: QUOTE });
    }
    if (huo && shui) {
      notes.push({ rule: '水火相合不受令', verdict: `秋令（月支${monthZhi}）金司权：水星火星同入命宫，水火相合既不受令又有陆梁安得不凶`, quote: QUOTE });
    }
  } else if (season === '冬') {
    const huo = inMing(stars, '火星', mingGongName);
    const tu = inMing(stars, '土星', mingGongName);
    const shui = inMing(stars, '水星', mingGongName);
    if (huo) {
      notes.push({ rule: '冬火温助', verdict: `冬令（月支${monthZhi}）水为令主：火星入命宫，冬水沍隂必借火为顺流温助之宿`, quote: QUOTE });
    }
    if (tu) {
      notes.push({ rule: '冬土隄防', verdict: `冬令（月支${monthZhi}）水为令主：土星入命宫，土为隄防之星皆无伤`, quote: QUOTE });
    }
    if (shui && !isDaytime) {
      notes.push({ rule: '冬水夜见孤寒', verdict: `冬令（月支${monthZhi}）水为令主：水星夜见入命宫用事，其人必孤寒`, quote: QUOTE });
    }
  }

  // B2217 令星从阳/侵阳（L644 尾段）：令主星从阳顺则吉、逆则凶；土寄旺四季无定令月诚实跳过
  const SEASON_RULER: Record<string, string> = { 春: '木星', 夏: '火星', 秋: '金星', 冬: '水星' };
  const rulerName = SEASON_RULER[season];
  const sun = stars['太阳'];
  const ruler = rulerName ? stars[rulerName] : null;
  if (sun && ruler) {
    const degDiff = Math.abs(ruler.longitude - sun.longitude);
    const samePalace = ruler.palaceName === sun.palaceName;
    const nearSun = samePalace || degDiff <= 10;
    if (nearSun && ruler.isRetrograde) {
      notes.push({ rule: '令星侵阳', verdict: `${season}令（月支${monthZhi}）${rulerName}为令主：${rulerName}逆行而近太阳（${samePalace ? '同宫' : `度差${degDiff.toFixed(1)}度`}），侵阳用事为防扈飞扬之宿`, quote: QUOTE2 });
    } else if (nearSun) {
      notes.push({ rule: '令星从阳', verdict: `${season}令（月支${monthZhi}）${rulerName}为令主：${rulerName}从阳顺行（${samePalace ? '同宫' : `度差${degDiff.toFixed(1)}度，远在十度不为尅夺`}），为賛助恊翊之星则吉`, quote: QUOTE2 });
    }
  }
  return notes;
}
