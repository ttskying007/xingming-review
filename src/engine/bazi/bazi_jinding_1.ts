/**
 * B2071 金鼎神秘赋批一（三命通会卷十二·金鼎神秘赋育吾著首篇五判据）
 * 语证①@449705「生时值禄马同乡」②@449745「刚金遇火方成噐」③@449756「旺火得水为既济」
 * 语证④@449779「戊巳见寅卯得位于勾陈」⑤@449789「壬癸坐巳午当权于元武」
 * 判据（定性注记不评总分）：
 * ①禄马同乡——日干禄支与驿马支（寅申巳亥位）同支或时支=禄=马同宫 → 先贫后富定性（liuri_shiju 域壬午日坐财官为日支语境——本批「生时值」时柱语境不同首批）。
 * ②刚金遇火——庚/辛日+丙或丁透+火支旺（巳/午任见）→ 成器超群定性（金炼成器象）。
 * ③旺火得水——丙/丁日+壬或癸透+水支旺（亥/子任见）→ 既济出众定性（水火既济象）。
 * ④勾陈得位——戊/己日+支寅或卯见（官星木疏土）→ 得位定性（jiechi_qianlima 域「庚辛夏贵勾陈」为庚辛语境——本批戊己语境不同首批）。
 * ⑤玄武当权——壬/癸日+支巳或午见（财星火当权）→ 当权定性。
 * 查重（2026-10-04）：禄马同乡——liuri_shiju 壬午日坐财官（日支语境）+jishan 域引注——「生时值禄马同乡」时柱细法首批；勾陈——jiechi_qianlima「庚辛夏贵勾陈」（庚辛日干语境）——戊己见寅卯语境不同首批；元武——zhenbao_9 引注语境——壬癸坐巳午结构化首批；刚金旺火均首批。
 * 诚实不实装：①红光满室/佳气充庐（@449600 泛象无判据）②四柱并集福地（泛象）③始吉终防日时空破（@449720 空破细法——jinsheng_4 空亡域近另批）④基薄运杂/命髙运叠（岁运类另批）⑤木须金不繁/水赖土不散（金鼎赋批二候选）⑥贵神竒仪公卿（竒仪域另批）⑦华葢孤寡僧道（华葢域另批）⑧火秀离宫玉堂拜相（@449800 金鼎赋批二候选）⑨水徳坎位云水仙（批二候选）⑩纯阳空门（批二候选）⑪长生聪明/死败愚顽（十二长生域另批）⑫年月空亡父母/日时孤寡妻子（kongwang 域近另批）⑬卯酉克战/子午死墓（批二候选）⑭宅墓受煞/天中子少/干头妻多/月中无气/日临絶位/时在墓中（批二候选）⑮合地秀天时/五行无气/四柱有伤/阴阳纯一/支干刑害/用神休囚/秀气浅薄（批二三候选）⑯刑尅军徒/辰戌狱吏/金水清贫/驿马红尘/魁罡屠宰/酉戌奴仆/子午双包/干支一气/纯阳独尅（批二三候选）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding1Hit { rank: string; verdict: string; quote: string; }
export interface Jinding1Report { hits: Jinding1Hit[]; summary: string | null; }

const Q1 = '生时值禄马同乡';
const Q2 = '刚金遇火方成噐';
const Q3 = '旺火得水为既济';
const Q4 = '戊巳见寅卯得位于勾陈';
const Q5 = '壬癸坐巳午当权于元武';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const MA: Record<string, string> = { 寅: '申', 申: '寅', 巳: '亥', 亥: '巳', 子: '午', 午: '子', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };

export function assessJinding1(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding1Report {
  const empty: Jinding1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinding1Hit[] = [];
  void monthZhi;

  // ①禄马同乡（时支=日干禄位 且 该支同时为日支驿马位 或 禄马同支）
  const luZhi = LU[dayGan];
  const maZhi = MA[luZhi];
  if (luZhi && (zhis[3] === luZhi || (zhis[3] === maZhi && zhis.includes(luZhi)))) {
    hits.push({ rank: '禄马同乡', verdict: '生时值禄马同乡（' + dayGan + '禄' + luZhi + '/马' + maZhi + '）——先贫后富定性', quote: Q1 });
  }
  // ②刚金遇火（庚/辛日+丙丁透+巳午支见）
  if (dayGan === '庚' || dayGan === '辛') {
    const hasHuoGan = gans.some((g, i) => i !== 2 && (g === '丙' || g === '丁'));
    const huoZhi = zhis.includes('巳') || zhis.includes('午');
    if (hasHuoGan && huoZhi) {
      hits.push({ rank: '刚金遇火', verdict: dayGan + '金日+丙丁透+巳午火支——刚金遇火成器超群定性', quote: Q2 });
    }
  }
  // ③旺火得水（丙/丁日+壬癸透+亥子支见）
  if (dayGan === '丙' || dayGan === '丁') {
    const hasShuiGan = gans.some((g, i) => i !== 2 && (g === '壬' || g === '癸'));
    const shuiZhi = zhis.includes('亥') || zhis.includes('子');
    if (hasShuiGan && shuiZhi) {
      hits.push({ rank: '旺火得水', verdict: dayGan + '火日+壬癸透+亥子水支——旺火得水既济出众定性', quote: Q3 });
    }
  }
  // ④勾陈得位（戊/己日+寅卯支见）
  if (dayGan === '戊' || dayGan === '己') {
    if (zhis.includes('寅') || zhis.includes('卯')) {
      hits.push({ rank: '勾陈得位', verdict: dayGan + '土日+寅卯木支见——得位于勾陈定性（官星疏土）', quote: Q4 });
    }
  }
  // ⑤玄武当权（壬/癸日+巳午支见）
  if (dayGan === '壬' || dayGan === '癸') {
    if (zhis.includes('巳') || zhis.includes('午')) {
      hits.push({ rank: '玄武当权', verdict: dayGan + '水日+巳午火支见——当权于元武定性（财星当权）', quote: Q5 });
    }
  }

  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批一（定性注记不评总分）：禄马同乡/刚金遇火/旺火得水/勾陈得位/玄武当权';
  return { hits, summary };
}
