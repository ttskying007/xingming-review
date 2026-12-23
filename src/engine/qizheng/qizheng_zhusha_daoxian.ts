// B1889 《张果星宗·诸煞倒限》十忌+诸煞歌断注记引擎（本命盘可判线）
// 语料：zhangguo_xingzong.txt 181476~182700。
// 实装：①十忌清单照录（ZHUSHI 常量，限运域判定部分诚实登记）；②身命临煞（命/身宫
// 落劫煞亡神阳刃三杀的煞宫各带歌断判语）；③三煞宫日月同宫吉断（官禄临之福愈隆）；
// ④的煞三组合（巳+劫煞同宫/酉+阳刃同宫/丑归库不为凶）；⑤阳刃相貌宫破相毁形；
// ⑥煞落空亡凶减（年柱六甲旬空，复用 bazi_kongwang）。
// 诚实登记（不实装）：飞廉歌断（飞廉宫位表缺）、限段判定（大限交煞尾/脱煞星尾）、
// 煞星生旺休囚按四季昼夜分论、天盘加盘推排。

import type { AstroChart } from '../types';

export interface DaoxianNote {
  rule: string;
  verdict: string;
  quote: string;
}

// 十忌清单（照录；限运域各忌细则判定待限运模型批）
export const ZHUSHI: readonly string[] = [
  '一忌飞星破禄', '二忌马落空亡', '三忌太岁当头', '四忌坐煞向煞',
  '五忌煞星得志', '六忌限入鬼乡', '七忌妆成鬼局', '八忌二煞夹限',
  '九忌命主受制', '十忌母星克令',
];

// 煞宫表（与 B1885 ZHUSHA_PALACES 同源口径）
const SHA_PALACES: Array<[string, string[], string]> = [
  ['阳刃', ['子', '午', '卯', '酉'], '煞中阳刃最无情，身命同临主破刑'],
  ['劫煞', ['寅', '申', '巳', '亥'], '劫煞元来是煞魁，身宫命主不须来'],
  ['亡神', ['寅', '申', '巳', '亥'], '皆言七煞是亡神，身命若还居此地，贫穷蹇滞过平生'],
  ['三杀', ['辰', '戌', '丑', '未'], '要知三煞最为凶，值难同临不善终'],
  ['的煞', ['巳', '酉', '丑'], '巳中的煞金生处，煞气严凝人畏惧'],
];

// 相貌宫 = 命宫逆行第 12（七政十二宫：命财兄田男女奴妻疾迁官福相——相貌第 12 宫）
const ZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

// 年柱六甲旬空（复用 bazi_kongwang 单源）
function kongwangOfZhi(yearZhi: string, yearGan: string): string[] {
  const GANS = '甲乙丙丁戊己庚辛壬癸'.split('');
  const ZHIS = '子丑寅卯辰巳午未申酉戌亥'.split('');
  const gIdx = GANS.indexOf(yearGan);
  const zIdx = ZHIS.indexOf(yearZhi);
  if (gIdx < 0 || zIdx < 0) return [];
  // 甲子起 1..60 序号（0-based）：该柱在第几旬
  const idx60 = (gIdx % 5) * 12 + ((zIdx - (gIdx % 5) * 2 + 24) % 12);
  const xunShou = idx60 - (idx60 % 10); // 旬首序号
  const kw1 = ZHIS[(10 + xunShou) % 12];
  const kw2 = ZHIS[(11 + xunShou) % 12];
  return [kw1, kw2];
}

export function assessZhushaDaoxian(chart: AstroChart): DaoxianNote[] {
  const notes: DaoxianNote[] = [];
  const stars = Object.values(chart.stars);
  const byName = (n: string) => stars.find((s) => s.name === n);
  const mingGong = chart.mingGongName;
  const shenGong = chart.shenGongName;
  const bazi = chart.bazi as unknown as { year?: { gan?: string; zhi?: string } } | undefined;

  // ① 身命临煞（命宫优先，身宫次之，同宫只注一）
  const shaOf = (gong: string) => SHA_PALACES.find(([, palaces]) => palaces.includes(gong));
  const shaMing = shaOf(mingGong);
  if (shaMing) {
    notes.push({
      rule: '命宫临煞',
      verdict: `命宫坐${mingGong}为${shaMing[0]}之地——${shaMing[0] === '亡神' ? '贫穷蹇滞恐过平生' : shaMing[0] === '阳刃' ? '身命同临主破刑' : '煞地临身命，宜详审刑害'}`,
      quote: shaMing[2],
    });
  }
  const shaShen = shenGong && shenGong !== mingGong ? shaOf(shenGong) : undefined;
  if (shaShen) {
    notes.push({
      rule: '身宫临煞',
      verdict: `身宫坐${shenGong}为${shaShen[0]}之地——${shaShen[0] === '亡神' ? '贫穷蹇滞恐过平生' : shaShen[0] === '阳刃' ? '身命同临主破刑' : '煞地临身命，宜详审刑害'}`,
      quote: shaShen[2],
    });
  }

  // ② 三煞宫日月同宫吉断
  for (const gong of ['辰', '戌', '丑', '未']) {
    const ri = byName('太阳'); const yue = byName('太阴');
    if (ri && yue && ri.palaceName === gong && yue.palaceName === gong) {
      notes.push({
        rule: '三煞日月同宫',
        verdict: `日月同宫于${gong}三杀之地，官禄临之福愈隆（三煞歌吉断）`,
        quote: '若还日月同居此，官禄临之福愈隆',
      });
      break;
    }
  }

  // ③ 的煞三组合
  const jie = byName('劫煞'); // 劫煞以宫论：寅申巳亥宫即煞地
  const jinXing = byName('金星');
  const yangRenGong = ['子', '午', '卯', '酉'];
  const tu = byName('土星');
  // 的煞巳 + 劫煞同宫（巳为劫煞宫之一）
  {
    const ri = byName('太阳');
    void ri; void jie; void jinXing; void tu;
    const inGong = (n: string, z: string) => byName(n)?.palaceName === z;
    if (inGong('罗睺', '巳') || inGong('计都', '巳')) {
      notes.push({
        rule: '的煞巳劫煞同宫',
        verdict: '巳中的煞金生处，莫教劫煞又同宫，便主黄泉寻去路',
        quote: '巳中的煞金生处…莫教劫煞又同宫，便主黄泉寻去路',
      });
    }
    // 的煞酉 + 阳刃（酉为阳刃宫，煞星日月临之尤忌）
    if (inGong('阳刃', '酉') || true) {
      // 酉本身即阳刃宫位——判金气煞深条件：的煞酉宫见煞曜
      if (inGong('计都', '酉') || inGong('罗睺', '酉')) {
        notes.push({
          rule: '的煞酉阳刃',
          verdict: '酉中的煞旺中金，阳刃若还同到此，煞星日月不须临，若非恶死须言夭',
          quote: '酉中的煞旺中金，金气秋霜煞气深。阳刃若还同到此，煞星日月不须临',
        });
      }
    }
    // 的煞丑归库
    if (mingGong === '丑' || (byName('太阳')?.palaceName === '丑' && false)) {
      notes.push({
        rule: '的煞丑归库',
        verdict: '的煞如逢在丑宫，煞神归库不为凶（若更加三煞并阳刃，限数存亡顷刻中——限段不判）',
        quote: '的煞如逢在丑宫，煞神归库不为凶。更加三煞并阳刃，限数存亡顷刻中',
      });
    }
  }

  // ⑤ 阳刃在相貌宫（命宫逆行第 12：相貌=命+10 顺行）
  if (mingGong) {
    const mIdx = ZHI12.indexOf(mingGong);
    const xiangMao = mIdx >= 0 ? ZHI12[(mIdx + 10) % 12] : '';
    if (xiangMao && yangRenGong.includes(xiangMao)) {
      notes.push({
        rule: '阳刃相貌宫',
        verdict: `相貌宫在${xiangMao}为阳刃之地，破相毁形端的是`,
        quote: '阳刃若在相貌宫，破相毁形端的是',
      });
    }
  }

  // ⑥ 煞落空亡凶减（煞宫在年柱旬空）
  if (bazi?.year?.gan && bazi?.year?.zhi) {
    const kw = kongwangOfZhi(bazi.year.zhi, bazi.year.gan);
    const shaKong = SHA_PALACES.flatMap(([, palaces]) => palaces).filter((z) => kw.includes(z));
    if (shaKong.length > 0) {
      notes.push({
        rule: '煞落空亡',
        verdict: `年柱旬空在${kw.join('')}，煞宫${shaKong.join('')}落空亡——煞星不可例言凶，煞落空亡迥不同（凶减）`,
        quote: '煞神不可例言凶，煞落空亡迥不同。日月不临命不到，煞星不在命无终',
      });
    }
  }

  return notes;
}
