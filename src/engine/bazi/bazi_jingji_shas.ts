/**
 * B3269：《五行精纪·杀族》逐节起例审验后装机（注记级不评分）。
 * 语源：wuxing_jingji.txt：
 *   ①【墓杀】@121398 「取异方三命入墓中也，常在劫杀后一辰，谓如申子辰人在辰，主多坎坷，为事蹇塞，
 *      行年至此，亦然。」
 *      机判口径：年支三合局 → 本局墓库支（申子辰水墓辰/寅午戌火墓戌/巳酉丑金墓丑/亥卯未木墓未，
 *      与「劫杀后一辰」两路判据同位互证），月日时支见之即命中（年支自坐本局成员不计）。
 *   ②【离鄕杀】@124864（三合中见类也）「寅午戌人午 巳酉丑人酉 申子辰人子 亥卯未人卯
 *      以上日时犯者，主离鄕并祖业，子午卯酉上安命者同。」
 *      机判口径：年支三合局 → 本局旺支，日柱或时柱支见之即命中（原文限「日时犯者」）；
 *      「子午卯酉上安命者同」=命宫同位同断（命宫域注记不发断）。
 *      重叠域声明：离鄕杀触发支=传统将星位（三合旺支），吉读（将星）凶读（离鄕）古籍两存，
 *      本注记与将星注记并列不互斥（同轩车杀/库头鬼同位双读先例 B2277）。
 * 登记不装（本批逐节审验定谳，B3265 真 MISS 抽样名单收敛后 8 节）：
 *   ·【三公杀】@71384 「主非横刑狱而死」=死断【寿元红线】；【吞餤杀】@120590 歌诀「鼠见犬时须恶死」
 *     「蛇猴相会树头亡」=死断红线；【三战杀】@120770 「若不投河须恶死」=死断红线（+九支起例
 *     八字金书异文歧义）；【爪牙杀】@122190 「必遭蛇虎害其身」凶重+「去命三辰」方向（前/后）歧义。
 *   ·【天印杀】@71722 甲乙申/丙丁亥/戊己寅/壬癸巳四行合「生我五行长生」例，但庚辛行缺
 *     （土长生寅/申两派不可定）+「彷此对宫取之」歧义=起例不全（红线 4）；
 *     【自刑杀】@102177 仅有庚戌带乙丑例证无普适全表=起例不全；
 *     【沐浴杀】@120923 「如金人逢午是，余傚此」金行明确但水土沐浴（卯/酉）两派歧义=起例不全；
 *     【暗金杀】@124685 歌诀「子巳丑寅酉，寅人巳子游…」起例不可解析=起例不全。
 * 更正：B3265 抽样名单中【轩车杀】非真 MISS——B2277 论杂气已装（bazi_zaqi_caiguan.ts 库头鬼域，
 *   犯忌变凶双路径全装）；【破外杀】非真 MISS——B277 已装（bazi_b277 对拍测试锁）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface JingjiShaHit {
  sha: '墓杀' | '离鄕杀';
  detail: string;
  verdict: string;
  quote: string;
}

/** 三合局 → 墓库支（异方三命入墓=劫杀后一辰） */
const MU_SHA: Record<string, string> = {
  申: '辰', 子: '辰', 辰: '辰',
  寅: '戌', 午: '戌', 戌: '戌',
  巳: '丑', 酉: '丑', 丑: '丑',
  亥: '未', 卯: '未', 未: '未',
};

/** 三合局 → 本局旺支（离鄕杀「三合中见类」=将星同位） */
const LI_XIANG: Record<string, string> = {
  寅: '午', 午: '午', 戌: '午',
  巳: '酉', 酉: '酉', 丑: '酉',
  申: '子', 子: '子', 辰: '子',
  亥: '卯', 卯: '卯', 未: '卯',
};

export const MUSHA_QUOTE = '取异方三命入墓中也，常在劫杀后一辰，谓如申子辰人在辰，主多坎坷，为事蹇塞，行年至此，亦然。';
export const LIXIANG_QUOTE = '以上日时犯者，主离鄕并祖业，子午卯酉上安命者同。';

/** 两杀机判（并列可多命中） */
export function assessJingjiShas(pillars: PillarLite[], yearZhi: string): JingjiShaHit[] {
  const hits: JingjiShaHit[] = [];
  if (pillars.length < 4) return hits;
  const otherZhis = pillars.slice(1, 4).map(p => p.zhi); // 月日时
  const dayZhi = pillars[2].zhi;
  const hourZhi = pillars[3].zhi;

  // ① 墓杀：月日时支见本局墓库支
  const mu = MU_SHA[yearZhi];
  if (mu && otherZhis.includes(mu)) {
    const at = otherZhis
      .map((z, i) => (z === mu ? ['月', '日', '时'][i] : null))
      .filter(Boolean).join('');
    hits.push({
      sha: '墓杀', detail: `${yearZhi}人${at}支见${mu}（异方三命入墓）`,
      verdict: `${yearZhi}人${at}支见${mu}，异方三命入墓（劫杀后一辰），主多坎坷，为事蹇塞`,
      quote: MUSHA_QUOTE,
    });
  }

  // ② 离鄕杀：日/时支见本局旺支（三合中见类=将星同位凶读）
  const wx = LI_XIANG[yearZhi];
  if (wx && (dayZhi === wx || hourZhi === wx)) {
    const at = dayZhi === wx && hourZhi === wx ? '日时' : dayZhi === wx ? '日' : '时';
    hits.push({
      sha: '离鄕杀', detail: `${yearZhi}人${at}支见${wx}（三合中见类）`,
      verdict: `${yearZhi}人${at}支见${wx}（三合中见类，将星同位凶读），主离鄕并祖业（子午卯酉上安命者同）`,
      quote: LIXIANG_QUOTE,
    });
  }

  return hits;
}
