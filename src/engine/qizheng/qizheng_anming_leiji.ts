/**
 * 十二宫安命论·发明云乐忌曜（B2251）
 * 语源：xingxue_dacheng.txt 卷十一「十二宫安命论上」正文发明云 L1960（子宫）/L1962（丑宫）。
 * 查重：qizheng_shiergong_quyong_minghai.ts（十二宫取用歌）判据为「取用者卯上火/金星定吉凶」等命母官禄域；
 *       本文件为发明云「所乐者/所忌者」同宫级乐忌曜判据，异域互补。
 * 注记级（不评分），B 方向 batch 锁见 tests/engine/b2251_anming_leiji_lock.test.ts。
 */
import type { StarPosition } from "../types.ts";

export interface AnmingLeijiInput {
  stars: Record<string, StarPosition>;
  mingGongName: string;
}

export interface AnmingLeijiNote {
  rule: string;
  verdict: string;
  quote: string;
}

const hasStar = (stars: Record<string, StarPosition>, names: string[]) =>
  names.filter((n) => stars[n] != null);

/**
 * 命宫乐忌曜判定（子宫/丑宫，B2251 批；余宫待后续批次）
 */
export function assessAnmingLeiji(input: AnmingLeijiInput): AnmingLeijiNote[] {
  const notes: AnmingLeijiNote[] = [];
  const { stars, mingGongName } = input;
  if (mingGongName === '子') {
    // 发明云子宫：所乐者火罗二曜（火为母曜又为官星，虽化刑囚亦吉）
    const le = hasStar(stars, ['火星', '罗睺']);
    if (le.length > 0) {
      notes.push({ rule: '子宫火罗乐曜', verdict: le.join('/') + '居子宫命，乐曜（母曜兼官星）', quote: '所忌者木炁二星所乐者火罗二曜火之一星既为母曜又为官星虽丙戊生人化为刑囚亦吉' });
    }
    // 发明云子宫：所忌者木炁二星（虽化福禄终以为害）
    const ji = hasStar(stars, ['木星', '紫气']);
    if (ji.length > 0) {
      notes.push({ rule: '子宫木炁忌曜', verdict: ji.join('/') + '居子宫命，忌曜（害星）', quote: '所忌者木炁二星木之一星固为害曜虽甲丙生人化为福禄终以为害' });
    }
  }
  if (mingGongName === '丑') {
    // 丑宫命：所喜者金火罗（泛化注明：原文含正二月太阳直难/昼生细化条件，取同宫泛化口径）
    const xi = hasStar(stars, ['金星', '火星', '罗睺']);
    if (xi.length > 0) {
      notes.push({ rule: '丑宫金火罗喜曜', verdict: xi.join('/') + '居丑宫命，喜曜（泛化口径）', quote: '所忌者太阳木炁所喜者金火罗' });
    }
    const chou_ji = hasStar(stars, ['太阳', '木星', '紫气']);
    if (chou_ji.length > 0) {
      notes.push({ rule: '丑宫太阳木炁忌曜', verdict: chou_ji.join('/') + '居丑宫命，忌曜', quote: '所忌者太阳木炁所喜者金火罗' });
    }
  }
  if (mingGongName === '午') {
    // 发明云午宫：日在子午卯酉四位互加皆是入庙（子虚/午星/卯房/酉昴四宫皆有日）——泛化口径：原文承午命语境，取日居四正同宫级
    if (stars['太阳'] != null && ['子', '午', '卯', '酉'].includes(stars['太阳'].palaceName)) {
      notes.push({ rule: '午命日居四正入庙', verdict: '太阳居' + stars['太阳'].palaceName + '（四正互加入庙）', quote: '日在子午夘酉四位互加皆是入庙葢子有虚午有星夘有房酉有昴四宫皆有日乃为四正互加' });
    }
  }
  if (mingGongName === '酉') {
    // 正文酉宫反吟：四破者火罗计孛居子午卯酉是也——未分俱祸
    const po = hasStar(stars, ['火星', '罗睺', '计都', '月孛']).filter((n) => ['子', '午', '卯', '酉'].includes(stars[n].palaceName));
    if (po.length > 0) {
      notes.push({ rule: '酉命四破局', verdict: po.join('/') + '居子午卯酉（四破局，未分俱祸）', quote: '四破者火罗计孛居子午夘酉是也四破未分俱祸' });
    }
    // 四正者日月官禄居子午卯酉是也——官禄星缺定义，取日月参与，verdict 注明
    const zheng = hasStar(stars, ['太阳', '太阴']).filter((n) => ['子', '午', '卯', '酉'].includes(stars[n].palaceName));
    if (zheng.length > 0) {
      notes.push({ rule: '酉命四正局', verdict: zheng.join('/') + '居子午卯酉（四正局，未分俱福；官禄星缺定义不参与）', quote: '四正者如日月官禄居子午夘酉是也四正未分俱福' });
    }
  }
  if (mingGongName === '亥') {
    // 发明云亥宫：木为命主最宜居亥卯未三合宫（得地）
    const de = hasStar(stars, ['木星']).filter((n) => ['亥', '卯', '未'].includes(stars[n].palaceName));
    if (de.length > 0) {
      notes.push({ rule: '亥命木居三合得地', verdict: de.join('/') + '居亥卯未（三合得地）', quote: '木为命主最宜居亥夘未三合之宫再须己申二水宫皆为得地' });
    }
    // 发明云亥宫：惟辰酉二金宫不宜居之谓之失地（金尅木又值弱宫）
    const shi = hasStar(stars, ['木星']).filter((n) => ['辰', '酉'].includes(stars[n].palaceName));
    if (shi.length > 0) {
      notes.push({ rule: '亥命木居辰酉失地', verdict: shi.join('/') + '居辰/酉（金宫失地，金尅木值弱宫）', quote: '惟辰酉二金宫不宜居之谓之失地况辰为八煞酉为闲极如木飞入辰宫金尅木又值弱宫必难获福' });
    }
  }
  return notes;
}
