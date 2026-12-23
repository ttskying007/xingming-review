/**
 * B2219 星学大成犯殿伤宿（L1714-L1715「太阴前犯殿伤宿之说」）
 * 语源：L1715「犯殿者如主弱下凌恃其权而犯殿…如太阴度胃而罗计占昴毕二宿昴毕日月也天之日月人之君后罗计乃黒道狂暴之星犯其日月身前有此凶星安得不凶」「伤宿者…如太阴在胃立命在子丑木星在月前身命皆系乎土木将来伤之退度尤凶主为人犷狼愚执…」
 * 复用 qizheng_duzhu_minghai.ts MINGHAI_DUZHU_TABLE 度主表 + B2207 宫主五行口径
 * 注记级不评分（sourceVerification: developer_note）
 */
import type { StarPosition } from '../types';
import { MINGHAI_DUZHU_TABLE } from './qizheng_duzhu_minghai';

export interface FandianNote {
  rule: string;
  verdict: string;
  quote: string;
}

export interface FandianInput {
  stars: Record<string, StarPosition>;
  mingGongName: string;
}

/** B2207 口径：宫主五行（子丑土/寅亥木/卯戌火/辰酉金/巳申水/午日未月——午未日月宫诚实不参与伤宿判定） */
const PALACE_WUXING: Record<string, string> = {
  子: '土', 丑: '土', 寅: '木', 亥: '木', 卯: '火', 戌: '火',
  辰: '金', 酉: '金', 巳: '水', 申: '水',
};

const STAR_WUXING: Record<string, string> = {
  火星: '火', 罗睺: '火', 木星: '木', 紫气: '木', 土星: '土', 计都: '土', 金星: '金', 水星: '水', 月孛: '水',
};

/** 五行相克：KE[E] = E 所克者 */
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

/** 日月之宿（昴日/毕月/星日/张月；L1715 昴毕语例 + 愚格条文「计罗不宜犯殿入日月之度」） */
const RIRI_MANSIONS = ['昴', '毕', '星', '张'];

export const FANDIAN_QUOTE = '犯殿者如主弱下凌恃其权而犯殿伤宿者上刚下暴各恃其力如太阴度胃而罗计占昴毕二宿昴毕日月也天之日月人之君后罗计乃黒道狂暴之星犯其日月身前有此凶星安得不凶伤宿者如太阴在胃立命在子丑木星在月前身命皆系乎土木将来伤之退度尤凶主为人犷狼愚执更若当阳刃刼煞之类必是凶恶之徒当受刑法否则夭折又有此格而富贵者乃坐禄马贵';

const duzhuElement = (mansion: string): string | null => {
  const e = MINGHAI_DUZHU_TABLE.find((t) => t.mansion === mansion)?.element;
  return e && ['金', '木', '水', '火', '土'].includes(e) ? e : null; // 日/月宿主诚实跳过
};

export function assessFandian(input: FandianInput): FandianNote[] {
  const notes: FandianNote[] = [];
  const { stars, mingGongName } = input;
  const moon = stars['太阴'];
  if (!moon) return notes;

  // 犯殿：罗/计入日月之宿（昴毕星张）
  for (const name of ['罗睺', '计都']) {
    const s = stars[name];
    if (s && RIRI_MANSIONS.includes(s.mansionName)) {
      notes.push({
        rule: '罗计犯殿',
        verdict: `${name}占${s.mansionName}宿（日月之宿，天之日月人之君后），罗计乃黒道狂暴之星犯其日月，身前有此凶星安得不凶`,
        quote: FANDIAN_QUOTE,
      });
    }
  }

  // 伤宿：月度主五行 E 与命宫五行相同（身命皆系于此）；克星在月前（黄经前 0-90 度，工程口径）→ 伤宿
  const moonEle = duzhuElement(moon.mansionName);
  const gongEle = PALACE_WUXING[mingGongName];
  if (moonEle && gongEle && moonEle === gongEle) {
    const keEle = Object.entries(KE).find(([, v]) => v === moonEle)?.[0];
    if (keEle) {
      for (const s of Object.values(stars)) {
        const se = STAR_WUXING[s.name];
        if (!se || se !== keEle || s.name === '太阴') continue;
        const ahead = (s.longitude - moon.longitude + 360) % 360;
        if (ahead > 0 && ahead <= 90) {
          notes.push({
            rule: '克星伤宿',
            verdict: `太阴度${moon.mansionName}（度主${moonEle}）立命${mingGongName}（宫主${gongEle}），身命皆系乎${moonEle}；${s.name}在月前将来伤之${s.isRetrograde ? '，退度尤凶' : ''}，主为人犷狼愚执`,
            quote: FANDIAN_QUOTE,
          });
        }
      }
    }
  }
  return notes;
}

// ===================== B2221 太阴让殿（L1716-L1717） =====================
export const RANGDIAN_QUOTE = '让殿者如人不临正室而在别处所让之殿有吉则福有凶则祸如太阴度柳星二度之间诸星在翼轸之类独让张宿在中或月度翼诸星在栁星亦是前为紧后为缓当禄贵殿驾为富贵中间更有金水各一星在张宿谓之一星朝后谓之留守护垣此至吉也若让殿有土计罗孛之类不谓朝后谓让殿受欺此凶格也';

const SHUIJIN = ['金星', '水星'];
const QIFU = ['土星', '计都', '罗睺', '月孛'];

/** 判定太阴让殿成立（月度柳/星让张宿在中，或月度翼诸星在柳星）；返回让殿所让宿名 */
function rangdianSetup(stars: Record<string, StarPosition>): string | null {
  const moon = stars['太阴'];
  if (!moon) return null;
  const mj = moon.mansionName;
  const jinshuiBehind = Object.values(stars).some((s) => SHUIJIN.includes(s.name) && ['翼', '轸', '张'].includes(s.mansionName));
  const jinshuiFront = Object.values(stars).some((s) => SHUIJIN.includes(s.name) && ['柳', '星'].includes(s.mansionName));
  if ((mj === '柳' || mj === '星') && jinshuiBehind) return '张';
  if (mj === '翼' && jinshuiFront) return '张';
  return null;
}

export function assessRangdian(input: FandianInput): FandianNote[] {
  const notes: FandianNote[] = [];
  const { stars } = input;
  const rangeZhu = rangdianSetup(stars);
  if (!rangeZhu) return notes;
  const moon = stars['太阴'];
  const guard = Object.values(stars).find((s) => SHUIJIN.includes(s.name) && s.mansionName === rangeZhu);
  const bully = Object.values(stars).find((s) => QIFU.includes(s.name) && s.mansionName === rangeZhu);
  if (guard) {
    notes.push({
      rule: '留守护垣',
      verdict: `太阴度${moon.mansionName}让${rangeZhu}宿在中，${guard.name}在${rangeZhu}谓之一星朝后谓之留守护垣此至吉也`,
      quote: RANGDIAN_QUOTE,
    });
  } else if (bully) {
    notes.push({
      rule: '让殿受欺',
      verdict: `太阴度${moon.mansionName}让${rangeZhu}宿在中，而${bully.name}在${rangeZhu}，不谓朝后谓让殿受欺此凶格也`,
      quote: RANGDIAN_QUOTE,
    });
  } else {
    notes.push({
      rule: '太阴让殿',
      verdict: `太阴度${moon.mansionName}让${rangeZhu}宿在中（前为紧后为缓），当禄贵殿驾为富贵`,
      quote: RANGDIAN_QUOTE,
    });
  }
  return notes;
}

// ===================== B2223 太阴出垣入垣（L1718-L1719） =====================
export const CHUYUAN_QUOTE = '罗计界出太阴若登殿驾禄贵者吉居煞者凶月乃柔星有晦朔望全籍诸星辅之日生宜木水炁日夜生宜金孛计火罗在太阴之前后见最怕阴阳反背诸星失志太阴前有吉星相近禄贵后恶星赶趂尤急';

const DAY_HELPERS = ['木星', '水星', '紫气'];
const NIGHT_HELPERS = ['金星', '月孛', '计都', '火星', '罗睺'];

export function assessTaiyinChuyuan(input: { stars: Record<string, StarPosition>; isDaytime: boolean }): FandianNote[] {
  const notes: FandianNote[] = [];
  const { stars, isDaytime } = input;
  const moon = stars['太阴'];
  if (!moon) return notes;
  const luo = stars['罗睺'];
  const ji = stars['计都'];
  // 罗计界出：罗、计分居月两侧（月在罗计区间内）
  if (luo && ji) {
    const dLuo = (moon.longitude - luo.longitude + 360) % 360;
    const dJi = (ji.longitude - moon.longitude + 360) % 360;
    if (dLuo > 0 && dLuo < 180 && dJi > 0 && dJi < 180) {
      notes.push({
        rule: '罗计界出太阴',
        verdict: '罗计界出太阴，月乃柔星有晦朔望全籍诸星辅之，罗计乃黒道狂暴之星界其日月（登殿驾禄贵者吉居煞者凶，殿驾禄贵细分诚实不装）',
        quote: CHUYUAN_QUOTE,
      });
    }
  }
  // 昼夜辅星：日生宜木水炁，夜生宜金孛计火罗（同宫为辅，工程口径）
  const helpers = isDaytime ? DAY_HELPERS : NIGHT_HELPERS;
  const found = helpers.filter((n) => stars[n] && stars[n].palaceName === moon.palaceName);
  if (found.length > 0) {
    notes.push({
      rule: isDaytime ? '日生月得辅' : '夜生月得辅',
      verdict: `${isDaytime ? '日生宜木水炁' : '夜生宜金孛计火罗'}，太阴得${found.join('、')}同宫辅之`,
      quote: CHUYUAN_QUOTE,
    });
  }
  return notes;
}

// ===================== B2225 太阴倒限（L1721-L1722） =====================
export const DAOXIAN_QUOTE = '子上危月度立命限行至卯尾一二度本宫对合皆无星有忽然死者盖日月晦明不同危月也至卯日出之所正入刚阳之地是谓有他无我兼以太阳恶弱倒限无疑又如午上日星度立命限至酉毕度本宫无星而忽然死者盖星为日日至酉酉为月出之地亦有他无我兼太隂恶弱倒限无疑';

const MOON_MANSIONS = ['危', '心', '张', '毕'];
const SUN_MANSIONS = ['虚', '房', '星', '昴'];

export function assessTaiyinDaoxian(input: { mingDuName: string; limitPalace: string }): FandianNote[] {
  const notes: FandianNote[] = [];
  const { mingDuName, limitPalace } = input;
  if (!mingDuName) return notes;
  if (MOON_MANSIONS.includes(mingDuName) && limitPalace === '卯') {
    notes.push({
      rule: '月度立命行限至卯倒限警示',
      verdict: '月度立命行限至卯，卯为日出之地正入刚阳之地，是谓有他无我，倒限之危（太阳恶弱与本宫对合无星生死判定诚实不装，仅警示）',
      quote: DAOXIAN_QUOTE,
    });
  }
  if (SUN_MANSIONS.includes(mingDuName) && limitPalace === '酉') {
    notes.push({
      rule: '日度立命行限至酉倒限警示',
      verdict: '日度立命行限至酉，酉为月出之地，亦有他无我，倒限之危（太隂恶弱与本宫无星生死判定诚实不装，仅警示）',
      quote: DAOXIAN_QUOTE,
    });
  }
  return notes;
}
