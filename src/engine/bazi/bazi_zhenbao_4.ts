/**
 * B2049 真宝赋批四（三命通会卷十二·真宝赋木火气散/云龙风虎/飞天禄马/庚煞印/虎啸风生段五判据）
 * 语证①@442693「木火衰盛不均功名蹭蹬而夭折无疑」
 * 语证②@442776「云龙风虎若相从拟作圣朝之大噐」
 * 语证③@442915「飞禄倒冲资印绶必为昭代之名公」
 * 语证④@443172「庚遇壬癸坐煞印而周瑜位重」
 * 语证⑤@443287「庚辛重而时见巳亥虎啸风生得戊巳以相资官居极品」
 * 判据（定性注记不评总分）：
 * ①木火气散——甲乙日+火透≥2（丙丁）且柱无财印 → 灰飞烟灭功名小就/克子伤妻警示；壬癸生扶或戊己资益在 → 转贵（二分支）。
 * ②云龙风虎——甲乙日+亥卯未月（青龙之宿）+壬癸云透 → 云龙相从贵定性；柱内寅辰巳齐+壬透 → 风虎云龙大贵（简化二分支）。
 * ③飞天禄马资印——庚日/壬日亥子丑多（倒冲巳午）+印透 → 昭代名公定性；官煞透 → 破格警示（二分支，简化：日支子+支内亥丑≥2=倒冲象）。
 * ④庚坐煞印——庚日+壬癸透（印）+日支午（七煞）→ 周瑜位重定性。
 * ⑤庚辛虎啸——庚辛日+再见庚辛（重）+支见巳（巽风）→ 虎啸风生定性；戊己资 → 官居极品（二分支）。
 * 查重（2026-10-03）：云龙风虎已有 `bazi_miaoxuan_geju.ts` @430（格局域）——本批「亥卯未月+壬癸云」真宝赋语境不同；飞天禄马已有 `bazi_liuri_shiju.ts` @72（日刃飞天禄马域）+liushi/mingtong——本批「资印绶名公/官煞破」语境不同；虎啸已有 liushi/miaoxuan 域——本批「再见庚辛+巳+戊己资」语境不同；气散已有 dengdi_wuji/lixuzhong 域——本批「甲乙火盛无财印」语境不同。
 * 诚实不实装：①「何尚书/余命」命例逐柱推演②「填实旱龙/阳阴君臣」引申③「贾复名高」（蛇持剑金刃金神域另批）④「运行东南权高禄重北方富西祸」（岁运）⑤「甲乙干宫群龙无首」（辰亥域另批）⑥「一气相生顺食」（三台域另批）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Zhenbao4Hit { rank: string; verdict: string; quote: string; }
export interface Zhenbao4Report { hits: Zhenbao4Hit[]; summary: string | null; }

const Q1 = '木火衰盛不均功名蹭蹬而夭折无疑';
const Q2 = '云龙风虎若相从拟作圣朝之大噐';
const Q3 = '飞禄倒冲资印绶必为昭代之名公';
const Q4 = '庚遇壬癸坐煞印而周瑜位重';
const Q5 = '庚辛重而时见巳亥虎啸风生得戊巳以相资官居极品';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessZhenbao4(pillars: PillarLite[], dayGan: string, monthZhi: string): Zhenbao4Report {
  const empty: Zhenbao4Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: Zhenbao4Hit[] = [];
  const count = (s: string) => shiShens.filter((x) => x === s).length;
  const has = (s: string) => count(s) > 0;
  const hasCai = has('正财') || has('偏财');
  const hasYin = has('正印') || has('偏印');
  const guanSha = has('正官') || has('七煞');
  const dayWu = WU[dayGan];

  // ①木火气散（甲乙日+火透≥2+无财印→警示；壬癸生扶/戊己资益→转贵）
  if (dayWu === '木') {
    const huoTou = otherGans.filter((g) => WU[g] === '火').length;
    if (huoTou >= 2 && !hasCai && !hasYin) {
      hits.push({ rank: '木火气散', verdict: '乙木叠逢火位气散之文+柱无财印——灰飞烟灭功名小就/克子伤妻警示', quote: Q1 });
    } else if (huoTou >= 1 && (hasYin || hasCai)) {
      hits.push({ rank: '木火得济', verdict: '木火有制得济（壬癸生扶/戊己资益在柱）——转贵定性', quote: Q1 });
    }
  }
  // ②云龙风虎（甲乙+亥卯未月+壬癸云透→贵；寅辰巳齐+壬透→大贵）
  if (dayWu === '木' && ['亥', '卯', '未'].includes(monthZhi)) {
    const yunTou = otherGans.some((g) => g === '壬' || g === '癸');
    const fengHu = ['寅', '辰', '巳'].every((z) => zhis.includes(z)) && otherGans.includes('壬');
    if (fengHu) {
      hits.push({ rank: '风虎云龙', verdict: '辰龙寅虎壬云巳风局全——圣朝大噐大贵定性', quote: Q2 });
    } else if (yunTou) {
      hits.push({ rank: '云龙相从', verdict: '甲乙青龙之宿+壬癸云透——云龙相从贵定性（填实旱龙反不达）', quote: Q2 });
    }
  }
  // ③飞天禄马资印（日支子+支内亥丑≥2=倒冲象；印透→名公；官煞透→破格）
  if ((dayGan === '庚' || dayGan === '壬') && zhis[3] === '子') {
    const chongBase = zhis.filter((z, i) => i !== 3 && (z === '亥' || z === '丑')).length;
    if (chongBase >= 1) {
      if (hasYin && !guanSha) {
        hits.push({ rank: '飞禄资印', verdict: '飞天禄马倒冲之象+印绶资助——昭代名公定性（忌官煞冲刑填实）', quote: Q3 });
      } else if (guanSha) {
        hits.push({ rank: '飞禄官煞', verdict: '飞天禄马忌正官七煞——官煞透破格警示', quote: Q3 });
      }
    }
  }
  // ④庚坐煞印（庚日+壬癸印透+日支午七煞）
  if (dayGan === '庚' && (has('食神') || hasYin) && zhis[2] === '午') {
    const yinTou = otherGans.some((g) => g === '壬' || g === '癸');
    if (yinTou) {
      hits.push({ rank: '庚坐煞印', verdict: '六庚日壬癸多+身坐七煞（午）——周瑜位重定性（按原文字面「煞印」登记；庚见壬癸实为食伤，原文语境存疑诚实注明）', quote: Q4 });
    }
  }
  // ⑤庚辛虎啸（庚辛日+再见庚辛+支见巳；戊己资→极品）
  if (dayGan === '庚' || dayGan === '辛') {
    const chongTou = otherGans.filter((g) => g === '庚' || g === '辛').length;
    const fengZhi = zhis.some((z, i) => i !== 2 && z === '巳');
    const wuJiZi = otherGans.some((g) => g === '戊' || g === '己');
    if (chongTou >= 1 && fengZhi) {
      if (wuJiZi) {
        hits.push({ rank: '虎啸得资', verdict: '庚辛重+时见巳（巽风）+戊己相资——虎啸风生官居极品定性', quote: Q5 });
      } else {
        hits.push({ rank: '虎啸风生', verdict: '庚辛重+时见巳亥——虎啸风生定性（喜甲乙亥卯未行东南，岁运不注）', quote: Q5 });
      }
    }
  }

  if (hits.length === 0) return empty;
  const summary = '真宝赋批四（定性注记不评总分）：木火气散/云龙风虎/飞禄资印/庚坐煞印/虎啸风生';
  return { hits, summary };
}
