/**
 * B3165 卷二尾段十二宫分论·田宅宫（诸星问答论后《全书》卷二终章域）
 *
 * 语料：docs/gj/txt/ziwei_quanshu_wikisource.txt @64162-65034（卷二【十田宅】，CRLF 坑——锁窗篇首锚动态定位）
 * 判据：主星×宫名（pal.name==='田宅'）+ companion 同宫 + 亮度分叉 + 煞曜族「加羊陀火铃空劫」双面（shaVerdict/shaGroup）
 * 接线：ziwei_runner 3.2f（注记级，不评分，B2626 政策）
 *
 * 煞曜族口径：「羊陀火铃空劫」=擎羊/陀罗/火星/铃星/地空/地劫（六煞全在 shaStars，ziwei_engine.ts L179）。
 * starClass 三态：main（默认，mainStars/auxStars 兜底）| aux（昌曲辅弼禄存 auxStars）| sha（擎羊陀罗火铃 shaStars）。
 */
import { getBrightness } from './ziwei_engine';
import type { ZiweiChart } from './ziwei_engine';

export interface GongmingFenlunNote {
  gong: string; // 宫名（田宅/福德/父母）
  star: string;
  quote: string; // 忠实原文（去句号存录）
  note: string;
}

interface TianzhaiRow {
  star: string;
  starClass?: 'aux' | 'sha'; // 星表归属（默认 main 兜底 aux）
  companion?: string; // 同度主星（须同宫）
  dizhi?: string[]; // 限定宫支（破军子午语境）
  needSha?: string; // 须此煞星同宫（见火铃等）
  shaGroup?: string[]; // 须此煞组任一同宫（火铃面/空劫面）
  needMiao?: boolean; // 须入庙（row.star 亮度含「庙」）
  needMiaoWang?: boolean; // 须庙旺（row.star 亮度含「庙」或「旺」——原文「庙旺」句）
  needShaAny?: boolean; // 须同宫六煞任一（加羊陀火铃空劫面行）
  needNoSha?: boolean; // 须同宫无六煞（天机同「不见煞终有田宅」面）
  needJi?: boolean; // 须同宫或三方见吉星（加吉星先无后有面）
  needNoMiao?: boolean; // 须亮度不含「庙」（武曲「劳心费力，入庙安然享福」基面）
  needXian?: boolean; // 须亮度含「陷」（父母段「太阳在陷宫主先克父」）
  needNoMiaoWang?: boolean; // 须亮度非庙非旺（天机「陷地逢羊陀火铃空劫」面）
  needGender?: 'female'; // 须女命（原文「女人」句，chart.gender）
  needKeQuan?: boolean; // 须同宫化科或化权（兄弟段太阴「科权同」；palace.sihua 检查）
  needYearGan?: string[]; // 须出生年干之一（命宫段「丁己生人贵格」句；chart.yearGanzhi 首字）
  quote: string;
  verdict: string;
  shaVerdict?: string; // 煞面断语（基行双面：hasSha 时附加）
}

/** B3165 田宅宫分论表（@64162-65034 23 句忠实拆行） */
export const TIANZHAI_TABLE: TianzhaiRow[] = [
  { star: '紫微', quote: '紫微茂盛自置旺相', verdict: '自置旺相', shaVerdict: '加羊陀火铃空劫有置有去' },
  { star: '紫微', companion: '破军', quote: '破军同退祖', verdict: '退祖' },
  { star: '紫微', companion: '天相', quote: '天相同有见成家业，得左右昌曲', verdict: '有见成家业（得左右昌曲更佳）' },
  { star: '天机', quote: '天机退祖新创置', verdict: '退祖新创置' },
  { star: '天机', companion: '巨门', dizhi: ['卯'], quote: '巨门同在卯宫有田庄', verdict: '有田庄' },
  { star: '天机', companion: '巨门', quote: '巨门同在酉宫不守祖业先大后小', verdict: '不守祖业先大后小' },
  { star: '天机', companion: '天梁', quote: '天梁同有置晚年富', verdict: '有置晚年富' },
  { star: '天机', companion: '太阴', quote: '太阴同自置旺相', verdict: '自置旺相' },
  { star: '太阳', needMiao: true, quote: '太阳入庙得祖业初旺未平', verdict: '得祖业初旺未平' },
  { star: '太阳', companion: '太阴', quote: '太阴同加吉星田多', verdict: '田多（加吉星）' },
  { star: '太阳', companion: '巨门', dizhi: ['寅'], quote: '巨门同在寅宫旺盛', verdict: '旺盛' },
  { star: '太阳', companion: '巨门', quote: '巨门同在申宫退祖不为无田产', verdict: '退祖不为无田产' },
  { star: '太阳', needShaAny: true, quote: '陷地逢羊陀火铃空劫全无', verdict: '田产全无（陷地加煞）' },
  { star: '武曲', quote: '武曲单居旺地得祖父大业', verdict: '得祖父大业（旺地）' },
  { star: '武曲', companion: '破军', quote: '破军大耗同破荡家产有也不耐久', verdict: '破荡家产不耐久' },
  { star: '天相', quote: '天相同先见破后方有', verdict: '先见破后方有' },
  { star: '天相', companion: '天府', quote: '天府同守见成家业', verdict: '守见成家业' },
  { star: '天同', quote: '天同先少后多自置甚旺', verdict: '先少后多自置甚旺' },
  { star: '天同', companion: '巨门', quote: '巨门同田少', verdict: '田少' },
  { star: '太阴', companion: '天同', needMiao: true, quote: '太阴同入庙大富', verdict: '大富（天同篇语，从太阴入庙读）' },
  { star: '天同', companion: '天梁', quote: '天梁同先退后进', verdict: '先退后进' },
  { star: '天同', needShaAny: true, quote: '加羊陀火铃空忌全无', verdict: '田产全无（加煞忌）' },
  { star: '廉贞', quote: '廉贞破祖', verdict: '破祖' },
  { star: '廉贞', companion: '贪狼', quote: '贪狼同有祖业不耐久', verdict: '有祖业不耐久' },
  { star: '廉贞', companion: '七杀', quote: '七杀同自置', verdict: '自置' },
  { star: '廉贞', companion: '天府', quote: '天府同守见成家业', verdict: '守见成家业' },
  { star: '廉贞', companion: '天相', quote: '天相同先无后有', verdict: '先无后有' },
  { star: '天府', quote: '天府田园茂盛守祖自置旺相', verdict: '田园茂盛守祖自置旺相', shaVerdict: '见羊陀火铃空劫更少有成败' },
  { star: '天府', companion: '紫微', quote: '紫微同大富', verdict: '大富' },
  { star: '天府', companion: '廉贞', quote: '廉贞武曲同守祖业荣昌', verdict: '守祖业荣昌（廉贞武曲同）' },
  { star: '太阴', needMiao: true, quote: '太阴入庙田多', verdict: '田多' },
  { star: '太阴', needShaAny: true, quote: '陷地加忌及羊陀火铃空劫田全无', verdict: '田全无（陷地加煞忌）' },
  { star: '太阴', companion: '天机', quote: '天机同自创置', verdict: '自创置' },
  { star: '太阴', companion: '天同', quote: '天同同白手自置', verdict: '白手自置' },
  { star: '太阴', needJi: true, quote: '同左右权禄及禄存主多田产', verdict: '多田产（同左右权禄禄存）' },
  { star: '贪狼', quote: '贪狼陷宫退祖一世田少', verdict: '退祖一世田少（陷宫）' },
  { star: '贪狼', needMiaoWang: true, quote: '庙旺有祖业也去中未自有置', verdict: '有祖业也去中未自有置' },
  { star: '贪狼', companion: '廉贞', quote: '廉贞同无分', verdict: '无分' },
  { star: '贪狼', companion: '紫微', quote: '紫微同有祖业', verdict: '有祖业' },
  { star: '贪狼', companion: '武曲', quote: '武曲同晚置', verdict: '晚置' },
  { star: '贪狼', companion: '武曲', shaGroup: ['火星', '铃星'], quote: '见火铃星守祖业有自创但恐火焚屋宅', verdict: '守祖业有自创但恐火焚屋宅（见火铃）' },
  { star: '巨门', needMiaoWang: true, quote: '巨门庙旺横发置买', verdict: '横发置买' },
  { star: '巨门', quote: '陷地无分因田产招非', verdict: '无分因田产招非（陷地）' },
  { star: '巨门', companion: '太阳', quote: '太阳同先无后有', verdict: '先无后有' },
  { star: '巨门', needShaAny: true, quote: '加羊陀火铃空劫田宅全无', verdict: '田宅全无（加煞）' },
  { star: '天相', needMiaoWang: true, quote: '天相庙旺有分', verdict: '有分' },
  { star: '天相', companion: '紫微', quote: '紫微同自置', verdict: '自置' },
  { star: '天相', companion: '武曲', quote: '武曲同无分', verdict: '无分' },
  { star: '天相', companion: '廉贞', needShaAny: true, quote: '廉贞加羊陀火铃空劫飘零祖业', verdict: '飘零祖业（廉贞加煞）' },
  { star: '天梁', needMiaoWang: true, quote: '天梁入庙旺有祖业', verdict: '有祖业' },
  { star: '天梁', companion: '天同', quote: '天同同先难后易', verdict: '先难后易' },
  { star: '天梁', companion: '天机', needNoSha: true, quote: '天机同不见羊陀火铃空劫终有田宅', verdict: '终有田宅（不见煞）' },
  { star: '破军', dizhi: ['子', '午'], quote: '破军在子午宫守祖业荣昌但有进退', verdict: '守祖业荣昌有进退（子午）' },
  { star: '破军', dizhi: ['子', '午'], needShaAny: true, quote: '加羊陀火铃退祖田少', verdict: '退祖田少（子午加煞）' },
  { star: '破军', companion: '紫微', quote: '紫微同有见成家业', verdict: '有见成家业' },
  { star: '破军', companion: '廉贞', quote: '廉贞同先破后有置', verdict: '先破后有置' },
  { star: '破军', quote: '耗忌全无', verdict: '全无（耗忌）' },
  { star: '文昌', starClass: 'aux', needJi: true, quote: '文昌会诸吉田园广置', verdict: '田园广置（会诸吉）' },
  { star: '文昌', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃空劫败祖', verdict: '败祖（加煞）' },
  { star: '文曲', starClass: 'aux', quote: '文曲旺地有分守祖业', verdict: '有分守祖业（旺地）' },
  { star: '文曲', starClass: 'aux', needShaAny: true, quote: '同羊陀火铃空劫凑有进有退', verdict: '有进有退（同煞凑）' },
  { star: '左辅', starClass: 'aux', quote: '左辅有祖业会吉星多', verdict: '有祖业会吉星多' },
  { star: '左辅', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃空劫退祖田地少', verdict: '退祖田地少（加煞）' },
  { star: '禄存', starClass: 'aux', quote: '禄存田园多旺自置会吉星承祖业荣昌', verdict: '田园多旺自置会吉承祖业荣昌' },
  { star: '禄存', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃空劫田宅少', verdict: '田宅少（加煞）' },
  { star: '擎羊', starClass: 'sha', quote: '擎羊入庙先破后成', verdict: '先破后成（入庙，煞星亮度无权威表不硬判）' },
  { star: '擎羊', starClass: 'sha', shaGroup: ['地空', '地劫'], quote: '陷地加空劫退祖业', verdict: '退祖业（陷地加空劫）' },
  { star: '陀罗', starClass: 'sha', quote: '陀罗退祖辛勤度日', verdict: '退祖辛勤度日' },
  { star: '陀罗', starClass: 'sha', needJi: true, quote: '加吉星先无后有', verdict: '先无后有（加吉）' },
  { star: '陀罗', starClass: 'sha', shaGroup: ['地空', '地劫'], quote: '加空劫全无', verdict: '全无（加空劫）' },
  { star: '火星', starClass: 'sha', quote: '火星独守退祖业会吉星先无后有', verdict: '退祖业会吉先无后有' },
  { star: '火星', starClass: 'sha', shaGroup: ['地空', '地劫'], quote: '加空劫全无', verdict: '全无（加空劫）' },
  { star: '铃星', starClass: 'sha', quote: '铃星退祖入庙加吉星自有置', verdict: '退祖入庙加吉自有置' },
  { star: '铃星', starClass: 'sha', shaGroup: ['地空', '地劫'], quote: '见空劫全无', verdict: '全无（见空劫）' },
];

/** 煞曜族（「羊陀火铃空劫」全在 shaStars） */
const SHA_SET = ['擎羊', '陀罗', '火星', '铃星', '地空', '地劫'];
/** 吉星集（needJi 判据：同宫或三方见） */
const JI_STARS = ['左辅', '右弼', '文昌', '文曲', '天魁', '天钺', '禄存'];

function hasJi(chart: ZiweiChart, gongIdx: number): boolean {
  const pal = chart.palaces[gongIdx] as any;
  const mine = [...(pal.mainStars ?? []), ...(pal.auxStars ?? []), ...(pal.shaStars ?? []), ...(pal.miscStars ?? [])];
  if (JI_STARS.some((s) => mine.includes(s))) return true;
  const tri = [gongIdx, (gongIdx + 4) % 12, (gongIdx + 8) % 12, (gongIdx + 6) % 12];
  for (const i of tri.slice(1)) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    const all = [...(p.mainStars ?? []), ...(p.auxStars ?? []), ...(p.shaStars ?? []), ...(p.miscStars ?? [])];
    if (JI_STARS.some((s) => all.includes(s))) return true;
  }
  return false;
}

/**
 * B3166 福德宫分论表（@65034-65929 24 句忠实拆行→90 行；流年域 2 句登记不装=B3156 口径；紫微×天机/天相×天机/天相×太阳 4 句正安星律同宫不可达（43200 盘 0 命中定谳）登记不装）
 * 女人句（太阳篇「女人会吉星招贤明之夫」/七杀篇「女人单居福德则必为娼婢」）用 needGender:'female'（chart.gender L165）。
 * 武曲基行「劳心费力」与「入庙安然享福」分叉：needNoMiao 基面+needMiao 旺面。
 */
export const FUDE_TABLE: TianzhaiRow[] = [
  { star: '紫微', quote: '紫微福厚享福安乐', verdict: '福厚享福安乐', shaVerdict: '加羊陀铃空劫福薄' },
  { star: '紫微', companion: '天府', quote: '天府天相同终身获吉', verdict: '终身获吉' },
  { star: '紫微', companion: '天相', quote: '天府天相同终身获吉', verdict: '终身获吉' },
  { star: '紫微', companion: '破军', quote: '破军同劳心费力不安', verdict: '劳心费力不安' },
  { star: '天机', quote: '天机先劳后逸', verdict: '先劳后逸' },
  { star: '天机', companion: '巨门', quote: '巨门同劳力欠安', verdict: '劳力欠安' },
  { star: '天机', companion: '天梁', quote: '天梁同享福', verdict: '享福' },
  { star: '天机', companion: '太阴', quote: '太阴同主快乐', verdict: '主快乐' },
  { star: '天机', needShaAny: true, quote: '加羊陀火铃空劫奔走不得宁静', verdict: '奔走不得宁静（加煞）' },
  { star: '太阳', quote: '太阳忙中发福', verdict: '忙中发福' },
  { star: '太阳', companion: '太阴', quote: '太阴同快乐', verdict: '快乐' },
  { star: '太阳', companion: '巨门', quote: '巨门同费力欠安', verdict: '费力欠安' },
  { star: '太阳', companion: '天梁', quote: '天梁同快乐', verdict: '快乐' },
  { star: '太阳', needJi: true, needGender: 'female', quote: '女人会吉星招贤明之夫享福', verdict: '招贤明之夫享福（女命）' },
  { star: '太阳', needShaAny: true, needGender: 'female', quote: '加羊陀火铃空劫忌耗终身不美之论', verdict: '终身不美（女命加煞忌耗）' },
  { star: '武曲', needNoMiao: true, quote: '武曲劳心费力', verdict: '劳心费力（不入庙）' },
  { star: '武曲', needMiao: true, quote: '入庙安然享福', verdict: '安然享福（入庙）' },
  { star: '武曲', companion: '破军', quote: '破军同东走西行不宁静', verdict: '东走西行不宁静' },
  { star: '武曲', companion: '天相', quote: '天相同老境安康', verdict: '老境安康' },
  { star: '武曲', companion: '七杀', quote: '七杀同欠安康', verdict: '欠安康' },
  { star: '武曲', companion: '贪狼', quote: '贪狼同晚年享福', verdict: '晚年享福' },
  { star: '武曲', needSha: '火星', quote: '见火铃星安逸', verdict: '安逸（见火铃）' },
  { star: '武曲', needSha: '铃星', quote: '见火铃星安逸', verdict: '安逸（见火铃）' },
  { star: '武曲', needSha: '擎羊', quote: '加羊陀操心得力', verdict: '操心得力（加羊陀）' },
  { star: '武曲', needSha: '陀罗', quote: '加羊陀操心得力', verdict: '操心得力（加羊陀）' },
  { star: '天同', quote: '天同快乐有福有寿', verdict: '快乐有福有寿' },
  { star: '天同', companion: '巨门', quote: '巨门同多忧少喜', verdict: '多忧少喜' },
  { star: '天同', companion: '太阴', quote: '太阴同享福', verdict: '享福' },
  { star: '天同', companion: '天梁', quote: '天梁同清闲快乐', verdict: '清闲快乐' },
  { star: '廉贞', quote: '廉贞独守忙中生福', verdict: '忙中生福' },
  { star: '廉贞', companion: '天相', quote: '天相同有福有寿', verdict: '有福有寿' },
  { star: '廉贞', companion: '天府', quote: '天府同安乐无忧', verdict: '安乐无忧' },
  { star: '廉贞', companion: '破军', quote: '破军同不守静劳心费力', verdict: '不守静劳心费力' },
  { star: '廉贞', companion: '破军', needShaAny: true, quote: '再加羊陀火铃劳苦终身末年如意', verdict: '劳苦终身末年如意（再加煞）' },
  { star: '天府', quote: '天府安静享福', verdict: '安静享福' },
  { star: '天府', companion: '紫微', quote: '紫微同快乐', verdict: '快乐' },
  { star: '天府', companion: '廉贞', quote: '廉贞同身安心忙', verdict: '身安心忙' },
  { star: '天府', companion: '武曲', quote: '武曲同早年更辛苦中晚安乐享福', verdict: '早年辛苦中晚安乐享福' },
  { star: '天府', needShaAny: true, quote: '加羊陀火铃空劫耗忌劳苦过日', verdict: '劳苦过日（加煞忌）' },
  { star: '太阴', needMiao: true, quote: '太阴入庙享福快乐', verdict: '享福快乐（入庙）' },
  { star: '太阴', companion: '太阳', quote: '太阳同极美僧道亦清洁享福', verdict: '极美僧道亦清洁享福' },
  { star: '太阴', companion: '天机', quote: '天机同心忙', verdict: '心忙' },
  { star: '太阴', companion: '天同', quote: '天同同安静无忧', verdict: '安静无忧' },
  { star: '太阴', needShaAny: true, quote: '加羊陀火铃空劫有忧有喜不得安静', verdict: '有忧有喜不得安静（加煞）' },
  { star: '贪狼', quote: '贪狼劳心不安', verdict: '劳心不安' },
  { star: '贪狼', companion: '廉贞', quote: '廉贞同福薄', verdict: '福薄' },
  { star: '贪狼', companion: '紫微', quote: '紫微同晚年快乐', verdict: '晚年快乐' },
  { star: '巨门', quote: '巨门劳力不安', verdict: '劳力不安' },
  { star: '巨门', companion: '太阳', quote: '太阳同有忧有喜', verdict: '有忧有喜' },
  { star: '巨门', companion: '天机', quote: '天机同心忙不安', verdict: '心忙不安' },
  { star: '巨门', companion: '天同', quote: '天同同享福', verdict: '享福' },
  { star: '巨门', needShaAny: true, quote: '加羊陀火铃空劫生平多忧', verdict: '生平多忧（加煞）' },
  { star: '天相', quote: '天相安逸享福有寿', verdict: '安逸享福有寿' },
  { star: '天相', companion: '紫微', quote: '紫微同快乐', verdict: '快乐' },
  { star: '七杀', needMiao: true, quote: '七杀入庙享福', verdict: '享福（入庙）' },
  { star: '七杀', needShaAny: true, quote: '陷地加羊陀火铃劳心费力', verdict: '劳心费力（陷地加煞）' },
  { star: '七杀', companion: '武曲', quote: '武曲同欠安', verdict: '欠安' },
  { star: '七杀', companion: '廉贞', quote: '廉贞同辛勤', verdict: '辛勤' },
  { star: '七杀', companion: '紫微', quote: '紫微同先劳后逸末年方如意遂心', verdict: '先劳后逸末年如意遂心' },
  { star: '七杀', needGender: 'female', quote: '女人单居福德则必为娼婢', verdict: '女命单居福德娼婢论（古籍原文照录，价值观注记非断言）' },
  { star: '破军', quote: '破军劳心费力', verdict: '劳心费力' },
  { star: '破军', companion: '武曲', quote: '武曲同欠安', verdict: '欠安' },
  { star: '破军', companion: '廉贞', quote: '廉贞同辛勤', verdict: '辛勤' },
  { star: '破军', companion: '紫微', quote: '紫微同安乐', verdict: '安乐' },
  { star: '破军', needShaAny: true, quote: '加羊陀火铃空劫操心不得宁静', verdict: '操心不得宁静（加煞）' },
  { star: '文昌', starClass: 'aux', needJi: true, needMiao: true, quote: '文昌加吉星入庙享福快乐', verdict: '享福快乐（加吉入庙）' },
  { star: '文昌', starClass: 'aux', needShaAny: true, quote: '陷地遇羊陀火铃空劫心身俱不得安静', verdict: '心身俱不得安静（陷地加煞）' },
  { star: '左辅', starClass: 'aux', needJi: true, quote: '左辅加吉星享福独守晚年安宁', verdict: '享福晚年安宁（加吉独守）' },
  { star: '左辅', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃空劫辛勤', verdict: '辛勤（加煞）' },
  { star: '右弼', starClass: 'aux', quote: '右弼生平福禄全美', verdict: '生平福禄全美' },
  { star: '右弼', starClass: 'aux', needJi: true, quote: '加吉星一生少忧', verdict: '一生少忧（加吉）' },
  { star: '右弼', starClass: 'aux', needShaAny: true, quote: '见羊陀火铃空劫凑劳心欠安', verdict: '劳心欠安（见煞凑）' },
  { star: '禄存', starClass: 'aux', quote: '禄存终身福厚安静处世', verdict: '终身福厚安静处世' },
  { star: '禄存', starClass: 'aux', needJi: true, quote: '加吉星有喜有福', verdict: '有喜有福（加吉）' },
  { star: '禄存', starClass: 'aux', needShaAny: true, quote: '见羊陀火铃空劫心身不得宁静', verdict: '心身不得宁静（见煞）' },
  { star: '天魁', starClass: 'aux', quote: '魁钺有贵人为伴享福快乐', verdict: '有贵人为伴享福快乐' },
  { star: '天钺', starClass: 'aux', quote: '魁钺有贵人为伴享福快乐', verdict: '有贵人为伴享福快乐' },
  { star: '擎羊', starClass: 'sha', needMiao: true, quote: '擎羊入庙动中有福', verdict: '动中有福（入庙，煞星亮度无权威表不硬判）' },
  { star: '擎羊', starClass: 'sha', quote: '陷宫劳心欠力', verdict: '劳心欠力（陷宫）' },
  { star: '擎羊', starClass: 'sha', needJi: true, quote: '得吉星同减忧', verdict: '减忧（得吉星同）' },
  { star: '擎羊', starClass: 'sha', quote: '独守身心不安', verdict: '身心不安（独守）' },
  { star: '陀罗', starClass: 'sha', quote: '陀罗独守辛勤', verdict: '辛勤（独守）' },
  { star: '陀罗', starClass: 'sha', needMiao: true, quote: '入庙有福禄', verdict: '有福禄（入庙，煞星亮度无权威表不硬判）' },
  { star: '陀罗', starClass: 'sha', quote: '陷地奔驰', verdict: '陷地奔驰' },
  { star: '陀罗', starClass: 'sha', needJi: true, quote: '加吉星晚年有福', verdict: '晚年有福（加吉）' },
  { star: '火星', starClass: 'sha', quote: '火星欠安劳力辛勤', verdict: '欠安劳力辛勤' },
  { star: '火星', starClass: 'sha', needJi: true, quote: '加吉星晚年遂志', verdict: '晚年遂志（加吉）' },
  { star: '铃星', starClass: 'sha', quote: '铃星劳苦', verdict: '劳苦' },
  { star: '铃星', starClass: 'sha', needJi: true, quote: '加吉星平和', verdict: '平和（加吉）' },
  { star: '铃星', starClass: 'sha', quote: '独守辛勤', verdict: '辛勤（独守）' },
];

/** B3166 福德宫分论评估（主星×宫名判据，注记级） */
export function assessFudeFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '福德', FUDE_TABLE);
}

export const FUDE_TABLE_SIZE = FUDE_TABLE.length;

/**
 * B3176 命宫分论表批一（@42180 起命宫超大段；紫微/天机/太阳三星）
 * 语料结构：每星=形貌句+组合句+干支格局句（「子宫喜丁己庚生人贵格」）+男/女/入限诀诗。
 * 实装面：组合句（companion/needSha/needShaAny）+干支格局句（needYearGan 新判据：chart.yearGanzhi 首字）+宫支限定句（dizhi）。
 * 形貌句（面紫色腰背肥满）非宫位判言→登记不装；男/女/入限诀诗格律判言→登记不装留后评（B3156 口径）。
 * 干支格局句语义=宫支×年干矩阵：dizhi 限定+needYearGan×verdict 分叉（喜=贵格/财官格 vs 不耐久/困/悔吝/败带疾）。
 * 安星律/亮度定谳（B3176 探针 7 miss）：①紫微太阳/太阴永不同宫删 2 行②机梁仅辰戌→「坐于巳酉丑亥卯未」句矛盾删行③阳阴仅丑宫→未宫太阴同度面不可达照录④太阳巳/辰=旺（needMiaoWang）丑/戌=「不」（原文陷义照录）。
 */
export const MING_TABLE: TianzhaiRow[] = [
  // 紫微（句 1-14）
  { star: '紫微', companion: '天府', quote: '与府相左右日月昌曲三合嘉会极急食禄千锺巨富大贵', verdict: '三合嘉会食禄千锺巨富大贵（天府面·会照近似照录）' },
  { star: '紫微', companion: '天相', quote: '与府相左右日月昌曲三合嘉会极急食禄千锺巨富大贵', verdict: '三合嘉会食禄千锺巨富大贵（天相面·会照近似照录）' },
  { star: '紫微', companion: '左辅', quote: '与府相左右日月昌曲三合嘉会极急食禄千锺巨富大贵', verdict: '三合嘉会食禄千锺巨富大贵（左右面·左辅）' },
  { star: '紫微', companion: '右弼', quote: '与府相左右日月昌曲三合嘉会极急食禄千锺巨富大贵', verdict: '三合嘉会食禄千锺巨富大贵（左右面·右弼）' },
  { star: '紫微', companion: '文昌', quote: '与府相左右日月昌曲三合嘉会极急食禄千锺巨富大贵', verdict: '三合嘉会食禄千锺巨富大贵（昌曲面·文昌）' },
  { star: '紫微', companion: '文曲', quote: '与府相左右日月昌曲三合嘉会极急食禄千锺巨富大贵', verdict: '三合嘉会食禄千锺巨富大贵（昌曲面·文曲）' },
  { star: '紫微', companion: '禄存', quote: '与禄存同奇特', verdict: '奇特' },
  { star: '紫微', needNoMiao: true, needNoSha: true, quote: '不入庙无左右为孤君亦清闲僧道', verdict: '孤君亦清闲僧道（不入庙无左右·needNoSha 近似无左右面）' },
  { star: '紫微', companion: '破军', quote: '与破军同为胥吏', verdict: '为胥吏' },
  { star: '紫微', needShaAny: true, quote: '与羊陀火铃冲合吉多亦发财常庶人吉', verdict: '吉多亦发财常庶人吉（冲合·needShaAny 近似）' },
  { star: '紫微', needGender: 'female', needJi: true, quote: '女命会吉清秀旺夫益子', verdict: '清秀旺夫益子（女命会吉）' },
  { star: '紫微', dizhi: ['子'], needYearGan: ['丁', '己', '庚'], quote: '子宫喜丁己庚生人贵格', verdict: '贵格（子宫·丁己庚生人）' },
  { star: '紫微', dizhi: ['子'], needYearGan: ['壬', '癸'], quote: '子宫壬癸生人不耐久', verdict: '不耐久（子宫·壬癸生人）' },
  { star: '紫微', dizhi: ['午'], needMiao: true, needYearGan: ['甲', '丁', '己'], quote: '午宫入庙喜甲丁己生人财官格', verdict: '财官格（午宫入庙·甲丁己生人）' },
  { star: '紫微', dizhi: ['午'], needMiao: true, needYearGan: ['丙', '戊'], quote: '午宫入庙丙戊生人成败带疾', verdict: '成败带疾（午宫入庙·丙戊生人）' },
  { star: '紫微', dizhi: ['卯', '酉'], companion: '贪狼', needYearGan: ['乙', '辛', '甲', '庚'], quote: '卯酉宫贪狼同度乙辛甲庚生人贵不耐久', verdict: '贵不耐久（卯酉贪狼同度·乙辛甲庚生人）' },
  { star: '紫微', dizhi: ['寅', '申'], companion: '天府', needYearGan: ['甲', '庚', '丁', '己'], quote: '寅申宫旺地与天府同度甲庚丁己生人财官格', verdict: '财官格（寅申天府·甲庚丁己生人）' },
  { star: '紫微', dizhi: ['巳', '亥'], companion: '七杀', needYearGan: ['乙', '戊'], quote: '巳亥宫旺地与七杀同度乙戊生人财官格', verdict: '财官格（巳亥七杀·乙戊生人）' },
  { star: '紫微', dizhi: ['辰', '戌'], companion: '天相', needYearGan: ['乙', '己', '甲', '庚', '癸'], quote: '辰戌宫得地与天相同度乙己甲庚癸生人财官格', verdict: '财官格（辰戌天相·乙己甲庚癸生人）' },
  { star: '紫微', dizhi: ['丑', '未'], companion: '破军', needYearGan: ['乙', '己', '甲', '庚', '丁', '壬'], quote: '丑未宫入庙与破军同度乙己甲庚丁壬生人财官格', verdict: '财官格（丑未破军·乙己甲庚丁壬生人）' },
  // 天机（句 23-34；形貌句 24 登记；句 25-26 会合句会照面照录近似；句 28 女命句）
  { star: '天机', companion: '天梁', needJi: true, needYearGan: ['乙', '丙', '丁'], quote: '与天梁会合善谈兵乙丙丁生人遇之入庙化吉', verdict: '善谈兵入庙化吉（天梁会·乙丙丁生人）' },
  { star: '天机', companion: '巨门', needShaAny: true, needYearGan: ['乙', '丙', '丁'], quote: '加巨门羊陀火铃忌巳酉丑亥为下局孤穷', verdict: '下局孤穷（巨门加煞忌）' },
  { star: '天机', needGender: 'female', needMiao: true, quote: '女命入庙性刚有权柄持家助夫益子', verdict: '性刚有权柄持家助夫益子（女命入庙·亮度面不硬判照录）' },
  { star: '天机', companion: '天梁', needShaAny: true, quote: '天梁太阴巨门见羊陀火铃忌冲合财帛淫贱偏房娼婢否则伤夫克子', verdict: '淫贱偏房娼婢否则伤夫克子（天梁面见煞冲合）' },
  { star: '天机', companion: '太阴', needShaAny: true, quote: '天梁太阴巨门见羊陀火铃忌冲合财帛淫贱偏房娼婢否则伤夫克子', verdict: '淫贱偏房娼婢否则伤夫克子（太阴面见煞冲合）' },
  { star: '天机', companion: '巨门', needShaAny: true, quote: '天梁太阴巨门见羊陀火铃忌冲合财帛淫贱偏房娼婢否则伤夫克子', verdict: '淫贱偏房娼婢否则伤夫克子（巨门面见煞冲合）' },
  { star: '天机', dizhi: ['子', '午'], needMiao: true, needYearGan: ['丁', '己', '癸', '甲', '庚', '壬'], quote: '子午宫入庙丁己癸甲庚壬生人财官格', verdict: '财官格（子午入庙·丁己癸甲庚壬生人）' },
  { star: '天机', dizhi: ['卯', '酉'], companion: '巨门', needYearGan: ['乙', '辛', '戊', '癸'], quote: '卯酉宫旺地与巨门同度乙辛戊癸生人财官格', verdict: '财官格（卯酉巨门·乙辛戊癸生人）' },
  { star: '天机', dizhi: ['寅', '申'], companion: '太阴', needYearGan: ['丁', '己', '癸', '甲', '庚', '壬'], quote: '寅申宫得地与太阴同度丁己癸甲庚壬生人财官格', verdict: '财官格（寅申太阴·丁己癸甲庚壬生人）' },
  { star: '天机', dizhi: ['巳', '亥'], needYearGan: ['丙', '壬', '戊'], quote: '巳亥宫和平丙壬戊生人合局不耐久', verdict: '合局不耐久（巳亥和平·丙壬戊生人）' },
  { star: '天机', dizhi: ['辰', '戌'], companion: '天梁', needYearGan: ['壬', '庚', '丁'], quote: '辰戌宫利益与天梁同度壬庚丁生人为福', verdict: '为福（辰戌天梁·壬庚丁生人）' },
  { star: '天机', dizhi: ['丑', '未'], needXian: true, needYearGan: ['丙', '戊', '丁', '壬'], quote: '丑未宫陷地丙戊丁壬生人财官格乙壬生人禄合格', verdict: '财官格（丑未陷地·丙戊丁壬生人；乙壬禄合格面照录）' },
  // 太阳（句 41-56；形貌句 42 登记；句 43-44 会照面照录近似；诀诗 57-59 登记）
  { star: '太阳', companion: '太阴', needNoSha: true, quote: '若会左右昌曲魁钺太阴禄存守照官禄财官昭著极品之论文武皆宜之', verdict: '财官昭著极品之论（太阴面守照·会照近似照录）' },
  { star: '太阳', companion: '禄存', needNoSha: true, quote: '若会左右昌曲魁钺太阴禄存守照官禄财官昭著极品之论文武皆宜之', verdict: '财官昭著极品之论（禄存面守照·会照近似照录）' },
  { star: '太阳', dizhi: ['卯'], needYearGan: ['庚'], quote: '六庚生人命坐卯宫第一庙所', verdict: '第一庙所（卯宫·庚生人）' },
  { star: '太阳', dizhi: ['卯'], needYearGan: ['壬'], quote: '六庚生人命坐卯宫第一庙所六壬次之', verdict: '次之（卯宫·壬生人）' },
  { star: '太阳', dizhi: ['亥'], needYearGan: ['甲'], quote: '命在亥申生人下局否则夭寿贫穷虽发不耐久', verdict: '下局夭寿贫穷（亥宫·甲生人）' },
  { star: '太阳', dizhi: ['申'], needYearGan: ['甲'], quote: '命在亥申生人下局否则夭寿贫穷虽发不耐久', verdict: '下局夭寿贫穷（申宫·甲生人）' },
  { star: '太阳', needMiaoWang: true, quote: '庙旺终身富贵', verdict: '终身富贵（庙旺）' },
  { star: '太阳', needXian: true, quote: '陷地虽化权禄也凶官禄亦不显先勤终懒成败不一出外离祖可吉', verdict: '虽化权禄也凶官禄亦不显（陷地）' },
  { star: '太阳', needShaAny: true, quote: '与羊陀冲破又陷下局横发横破不耐久', verdict: '横发横破不耐久（羊陀冲破·needShaAny 近似）' },
  { star: '太阳', needShaAny: true, needGender: 'female', quote: '女命入庙旺夫益子若陷地又见羊陀火铃忌劫贫贱残疾亦为贞洁之妇僧道亦清洁', verdict: '贫贱残疾亦为贞洁之妇（女命陷地加煞）' },
  { star: '太阳', needGender: 'female', needJi: true, needMiaoWang: true, quote: '女命入庙旺夫益子若陷地又见羊陀火铃忌劫贫贱残疾亦为贞洁之妇僧道亦清洁', verdict: '旺夫益子（女命入庙）' },
  { star: '太阳', dizhi: ['子'], needXian: true, needYearGan: ['丁', '己'], quote: '子宫陷午宫旺丁己生人财官格壬丙戊生人悔吝', verdict: '财官格（子宫陷·丁己生人）' },
  { star: '太阳', dizhi: ['午'], needMiao: true, needYearGan: ['丁', '己'], quote: '子宫陷午宫旺丁己生人财官格壬丙戊生人悔吝', verdict: '财宫格→财官格（午宫旺·丁己生人）' },
  { star: '太阳', dizhi: ['子'], needXian: true, needYearGan: ['壬', '丙', '戊'], quote: '子宫陷午宫旺丁己生人财官格壬丙戊生人悔吝', verdict: '悔吝（子宫陷·壬丙戊生人）' },
  { star: '太阳', dizhi: ['午'], needMiao: true, needYearGan: ['壬', '丙', '戊'], quote: '子宫陷午宫旺丁己生人财官格壬丙戊生人悔吝', verdict: '悔吝（午宫旺·壬丙戊生人）' },
  { star: '太阳', dizhi: ['卯'], needMiao: true, needYearGan: ['乙', '辛'], quote: '卯宫庙酉宫和平乙辛生人财官格甲庚生人困', verdict: '财官格（卯宫庙·乙辛生人）' },
  { star: '太阳', dizhi: ['卯'], needMiao: true, needYearGan: ['甲', '庚'], quote: '卯宫庙酉宫和平乙辛生人财官格甲庚生人困', verdict: '困（卯宫庙·甲庚生人）' },
  { star: '太阳', dizhi: ['寅'], companion: '巨门', needYearGan: ['丁', '己', '甲', '庚'], quote: '寅宫旺申宫得地与巨门同度丁己甲庚生人财官格', verdict: '财官格（寅宫巨门·丁己甲庚生人）' },
  { star: '太阳', dizhi: ['申'], companion: '巨门', needYearGan: ['丁', '己', '甲', '庚'], quote: '寅宫旺申宫得地与巨门同度丁己甲庚生人财官格', verdict: '财官格（申宫巨门·丁己甲庚生人）' },
  { star: '太阳', dizhi: ['巳'], needMiaoWang: true, needYearGan: ['丁', '己', '甲', '庚'], quote: '巳宫旺财官格', verdict: '财官格（巳宫旺）' },
  { star: '太阳', dizhi: ['亥'], needXian: true, quote: '亥宫陷逢杀孤寡贫穷', verdict: '逢杀孤寡贫穷（亥宫陷）' },
  { star: '太阳', dizhi: ['辰'], needMiaoWang: true, quote: '辰宫旺财官格', verdict: '财官格（辰宫旺）' },
  { star: '太阳', dizhi: ['戌'], quote: '戌宫陷反背孤寡', verdict: '反背孤寡（戌宫「不」亮度，原文陷义照录）' },
  { star: '太阳', dizhi: ['丑'], quote: '丑宫陷未宫得地与太阴同度加吉星财官格', verdict: '陷（丑宫「不」亮度，原文陷义照录）' },
  { star: '太阳', dizhi: ['未'], quote: '丑宫陷未宫得地与太阴同度加吉星财官格', verdict: '得地财官格（未宫；太阴同度面安星律不可达照录）' },
  { star: '武曲', needYearGan: ['甲', '己'], quote: '最喜甲己生人福厚入庙与昌曲同行则出将入相武职最旺文人多学多能', verdict: '福厚（甲己生人）' },
  { star: '武曲', companion: '文昌', needMiao: true, needJi: true, quote: '最喜甲己生人福厚入庙与昌曲同行则出将入相武职最旺文人多学多能', verdict: '出将入相武职最旺文人多学多能（入庙昌曲面·文昌）' },
  { star: '武曲', companion: '文曲', needMiao: true, needJi: true, quote: '最喜甲己生人福厚入庙与昌曲同行则出将入相武职最旺文人多学多能', verdict: '出将入相武职最旺文人多学多能（入庙昌曲面·文曲）' },
  { star: '武曲', companion: '贪狼', needSha: '火星', quote: '会贪遇火化吉为上格丙丁庚辛壬癸中格断', verdict: '上格（会贪遇火化吉面）' },
  { star: '武曲', companion: '贪狼', needSha: '铃星', quote: '会贪遇火化吉为上格丙丁庚辛壬癸中格断', verdict: '上格（会贪遇火化吉面·铃近似）' },
  { star: '武曲', companion: '贪狼', needYearGan: ['丙', '丁', '庚', '辛', '壬', '癸'], quote: '会贪遇火化吉为上格丙丁庚辛壬癸中格断', verdict: '中格断（武贪丙丁庚辛壬癸生人）' },
  { star: '武曲', companion: '天府', needJi: true, quote: '与府相梁月禄马会主贵西北生人为福东南生人平常', verdict: '主贵西北生人为福（府面会照近似·梁月禄马面照录）' },
  { star: '武曲', companion: '天相', needJi: true, quote: '与府相梁月禄马会主贵西北生人为福东南生人平常', verdict: '主贵西北生人为福（相面会照近似）' },
  { star: '武曲', companion: '禄存', needJi: true, quote: '与府相梁月禄马会主贵西北生人为福东南生人平常', verdict: '主贵西北生人为福（禄面会照近似）' },
  { star: '武曲', needNoMiaoWang: true, quote: '陷地巧艺之人及僧道更遇廉贞破军羊忌空劫冲破下局破家败祖', verdict: '巧艺之人及僧道（陷地面 needNoMiaoWang 近似·武曲表无陷）' },
  { star: '武曲', companion: '破军', needShaAny: true, quote: '陷地巧艺之人及僧道更遇廉贞破军羊忌空劫冲破下局破家败祖', verdict: '下局破家败祖（破军羊忌空劫冲破面·needShaAny 近似）' },
  { star: '武曲', needGender: 'female', needMiao: true, quote: '女命入庙权贵陷地值杀孤单刑夫克子兼且不正', verdict: '权贵（女命入庙）' },
  { star: '武曲', needGender: 'female', needNoMiaoWang: true, needShaAny: true, quote: '女命入庙权贵陷地值杀孤单刑夫克子兼且不正', verdict: '孤单刑夫克子兼且不正（女命陷地值杀面）' },
  { star: '武曲', dizhi: ['子', '午'], companion: '天府', needYearGan: ['丁', '己', '庚'], quote: '子午宫旺地与天府同度丁己庚生人财官格', verdict: '财官格（子午天府·丁己庚生人）' },
  { star: '武曲', dizhi: ['卯', '酉'], companion: '七杀', needYearGan: ['乙', '辛'], quote: '卯酉宫利益与七杀同度乙辛生人财官格', verdict: '财官格（卯酉七杀·乙辛生人）' },
  { star: '武曲', dizhi: ['寅', '申'], companion: '天相', needYearGan: ['丁', '己', '甲', '庚'], quote: '寅申宫得地与天相同度丁己甲庚生人财官格', verdict: '财官格（寅申天相·丁己甲庚生人）' },
  { star: '武曲', dizhi: ['巳', '亥'], companion: '破军', needYearGan: ['壬', '戊'], quote: '巳亥宫和平与破军同度壬戊生人财官格', verdict: '财官格（巳亥破军·壬戊生人）' },
  { star: '武曲', dizhi: ['辰', '戌'], needMiao: true, needYearGan: ['甲', '乙'], quote: '辰戌宫入庙甲乙生人财官格', verdict: '财官格（辰戌入庙·甲乙生人）' },
  { star: '武曲', dizhi: ['丑', '未'], companion: '贪狼', needMiao: true, needYearGan: ['戊', '辛'], quote: '丑未宫入庙与贪狼同度戊辛生人大贵财官格', verdict: '大贵财官格（丑未贪狼·戊辛生人）' },
  // ===== 天同（句 27-44）=====
  { star: '天同', dizhi: ['巳', '亥', '酉'], needYearGan: ['丙'], needJi: true, quote: '与天梁左右嘉会丙生人于巳亥酉宫安命财官双美福非小可未宫次之午宫陷丁生人宜之', verdict: '财官双美福非小可（天梁左右嘉会面会照近似照录·未宫次之面照录）' },
  { star: '天同', dizhi: ['亥'], needYearGan: ['庚'], quote: '若在亥地庚生人下局更遇羊陀火铃忌冲合则孤单破相目疾', verdict: '下局（亥地庚生人）', shaVerdict: '孤单破相目疾（加煞冲合）' },
  { star: '天同', needGender: 'female', needJi: true, quote: '女命会吉星作命妇旺夫益子极贤能若居巳亥虽美而淫', verdict: '作命妇旺夫益子极贤能（女命会吉）' },
  { star: '天同', needGender: 'female', dizhi: ['巳', '亥'], quote: '女命会吉星作命妇旺夫益子极贤能若居巳亥虽美而淫', verdict: '虽美而淫（女命巳亥）' },
  { star: '天同', dizhi: ['子'], needMiaoWang: true, needYearGan: ['丁', '己', '癸', '辛'], quote: '子宫旺地午宫陷丁己癸辛生人财官格', verdict: '财官格（子宫旺·丁己癸辛生人）' },
  { star: '天同', dizhi: ['午'], needXian: true, needYearGan: ['丁', '己', '癸', '辛'], quote: '子宫旺地午宫陷丁己癸辛生人财官格', verdict: '财官格（午宫陷面照录）' },
  { star: '天同', dizhi: ['卯', '酉'], needYearGan: ['乙', '丙', '辛'], quote: '卯酉宫和平乙丙辛生人财官格', verdict: '财官格（卯酉和平·乙丙辛生人）' },
  { star: '天同', dizhi: ['寅'], companion: '天梁', needYearGan: ['乙', '甲', '丁'], quote: '寅宫利申宫旺与天梁同度乙甲丁生人福厚', verdict: '福厚（寅宫利·天梁同度·乙甲丁生人）' },
  { star: '天同', dizhi: ['申'], companion: '天梁', needYearGan: ['乙', '甲', '丁'], quote: '寅宫利申宫旺与天梁同度乙甲丁生人福厚', verdict: '福厚（申宫旺·天梁同度·乙甲丁生人）' },
  { star: '天同', dizhi: ['巳', '亥'], needMiao: true, needYearGan: ['壬', '丙', '戊'], quote: '巳亥宫入庙壬丙戊生人财官格', verdict: '财官格（巳亥入庙·壬丙戊生人）' },
  { star: '天同', dizhi: ['辰', '戌'], needYearGan: ['丙', '丁'], quote: '辰戌宫和平丙丁生人利达庚癸生人福不耐久', verdict: '利达（辰戌和平·丙丁生人）' },
  { star: '天同', dizhi: ['辰', '戌'], needYearGan: ['庚', '癸'], quote: '辰戌宫和平丙丁生人利达庚癸生人福不耐久', verdict: '福不耐久（辰戌和平·庚癸生人）' },
  { star: '天同', dizhi: ['丑', '未'], companion: '巨门', needYearGan: ['乙', '壬', '甲', '辛', '庚'], quote: '丑未宫不得地与巨门同度乙壬甲辛庚生人财官格', verdict: '财官格（丑未巨门·乙壬甲辛庚生人）' },
  // ===== B3178 批三续（廉贞/天府/太阴，@45600-47400）=====
  // 廉贞（亮度：巳/亥=陷；申=庙；子午/卯酉=平与原文「和平」合；辰戌/丑未=利原文「利益」）
  { star: '廉贞', companion: '天府', quote: '入庙武职贵遇府相左右有科权禄存同宫富贵', verdict: '同宫富贵（府面；廉贞戌=利非庙，入庙面互斥照录）' },
  { star: '廉贞', companion: '天相', quote: '入庙武职贵遇府相左右有科权禄存同宫富贵', verdict: '同宫富贵（相面；廉贞午=平非庙，入庙面互斥照录）' },
  { star: '廉贞', companion: '左辅', needMiao: true, quote: '入庙武职贵遇府相左右有科权禄存同宫富贵', verdict: '武职贵同宫富贵（左右面·左辅·科权禄面照录）' },
  { star: '廉贞', companion: '右弼', needMiao: true, quote: '入庙武职贵遇府相左右有科权禄存同宫富贵', verdict: '武职贵同宫富贵（左右面·右弼·科权禄面照录）' },
  { star: '廉贞', companion: '禄存', needMiao: true, quote: '入庙武职贵遇府相左右有科权禄存同宫富贵', verdict: '武职贵同宫富贵（禄存面·科权禄面照录）' },
  { star: '廉贞', companion: '文昌', quote: '逢昌曲七杀立武功', verdict: '立武功（昌曲面）' },
  { star: '廉贞', companion: '文曲', quote: '逢昌曲七杀立武功', verdict: '立武功（昌曲面·文曲）' },
  { star: '廉贞', companion: '七杀', quote: '逢昌曲七杀立武功', verdict: '立武功（七杀面）' },
  { star: '廉贞', companion: '擎羊', quote: '与擎羊同是非日有', verdict: '是非日有' },
  { star: '廉贞', companion: '破军', quote: '破军火铃同狗悻狼心', verdict: '狗悻狼心（破军面）' },
  { star: '廉贞', companion: '火星', quote: '破军火铃同狗悻狼心', verdict: '狗悻狼心（火铃面·火星）' },
  { star: '廉贞', companion: '铃星', quote: '破军火铃同狗悻狼心', verdict: '狗悻狼心（火铃面·铃星）' },
  { star: '廉贞', dizhi: ['巳', '亥'], needXian: true, quote: '巳亥陷宫弃祖孤单巧艺僧道军旅之流', verdict: '弃祖孤单巧艺僧道军旅之流（巳亥陷）' },
  { star: '廉贞', dizhi: ['寅', '申'], needYearGan: ['甲'], quote: '六甲生人命坐寅申者上格丁己生人次之', verdict: '上格（寅申·甲生人）' },
  { star: '廉贞', dizhi: ['寅', '申'], needYearGan: ['丁', '己'], quote: '六甲生人命坐寅申者上格丁己生人次之', verdict: '次之（寅申·丁己生人）' },
  { star: '廉贞', dizhi: ['子', '午', '卯', '酉'], needYearGan: ['丙'], quote: '六丙生人命坐子午卯酉横发横破不耐久', verdict: '横发横破不耐久（子午卯酉·丙生人）' },
  { star: '廉贞', dizhi: ['丑', '未', '辰', '戌'], needYearGan: ['甲'], quote: '六甲生人命坐四墓宫财官格若丙戊生人招非有成败', verdict: '财官格（四墓·甲生人）' },
  { star: '廉贞', dizhi: ['丑', '未', '辰', '戌'], needYearGan: ['丙', '戊'], quote: '六甲生人命坐四墓宫财官格若丙戊生人招非有成败', verdict: '招非有成败（四墓·丙戊生人）' },
  { star: '廉贞', needShaAny: true, quote: '若在诸宫逢羊陀火铃化忌冲破主残疾', verdict: '主残疾（羊陀火铃冲破·needShaAny 近似化忌面照录）' },
  { star: '廉贞', companion: '天相', quote: '僧道加吉拱有师号此星最喜天相同宫能化其恶', verdict: '最喜天相同宫能化其恶（化恶面照录）' },
  { star: '廉贞', dizhi: ['子', '午'], companion: '天相', needYearGan: ['丁', '己', '甲'], quote: '子午宫和平与天相同度丁己甲生人财官格', verdict: '财官格（子午天相·丁己甲生人）' },
  { star: '廉贞', dizhi: ['卯', '酉'], companion: '破军', needYearGan: ['乙', '辛', '癸'], quote: '卯酉宫和平与破军同度乙辛癸生人吉', verdict: '吉（卯酉破军·乙辛癸生人）' },
  { star: '廉贞', dizhi: ['寅'], needYearGan: ['甲', '庚', '己'], quote: '寅宫和平甲庚己生人贵格', verdict: '贵格（寅宫·甲庚己生人）' },
  { star: '廉贞', dizhi: ['申'], needMiao: true, needYearGan: ['甲', '庚', '戊'], quote: '申宫入庙甲庚戊生人贵格丙生人次之', verdict: '贵格（申宫入庙·甲庚戊生人）' },
  { star: '廉贞', dizhi: ['申'], needMiao: true, needYearGan: ['丙'], quote: '申宫入庙甲庚戊生人贵格丙生人次之', verdict: '次之（申宫入庙·丙生人）' },
  { star: '廉贞', dizhi: ['巳', '亥'], needXian: true, needYearGan: ['甲', '己', '丙', '戊'], quote: '巳亥宫陷地甲己丙戊生人福不耐久', verdict: '福不耐久（巳亥陷·甲己丙戊生人）' },
  { star: '廉贞', dizhi: ['辰', '戌'], companion: '天府', needYearGan: ['甲', '庚', '壬'], quote: '辰戌宫利益与天府同度甲庚壬生人财官格', verdict: '财官格（辰戌天府·甲庚壬生人）' },
  { star: '廉贞', dizhi: ['丑', '未'], companion: '七杀', needNoSha: true, quote: '丑未宫利益与七杀同度加吉星财官格', verdict: '财官格（丑未七杀·加吉星面 needNoSha 近似照录）' },
  // 天府（亮度：全 14 宫庙/旺/得无陷→庙旺判据可判；丑未辰巳=得原文「入庙/得地」忠实照录原文宫支）
  { star: '天府', companion: '紫微', needMiaoWang: true, quote: '喜紫微昌曲左右禄存魁钺权禄居庙旺必中高第', verdict: '必中高第（紫微面·权禄面照录）' },
  { star: '天府', companion: '文昌', needMiaoWang: true, quote: '喜紫微昌曲左右禄存魁钺权禄居庙旺必中高第', verdict: '必中高第（昌曲面·文昌·权禄面照录）' },
  { star: '天府', companion: '文曲', needMiaoWang: true, quote: '喜紫微昌曲左右禄存魁钺权禄居庙旺必中高第', verdict: '必中高第（昌曲面·文曲·权禄面照录）' },
  { star: '天府', companion: '左辅', needMiaoWang: true, quote: '喜紫微昌曲左右禄存魁钺权禄居庙旺必中高第', verdict: '必中高第（左右面·左辅·权禄面照录）' },
  { star: '天府', companion: '右弼', needMiaoWang: true, quote: '喜紫微昌曲左右禄存魁钺权禄居庙旺必中高第', verdict: '必中高第（左右面·右弼·权禄面照录）' },
  { star: '天府', companion: '禄存', needMiaoWang: true, quote: '喜紫微昌曲左右禄存魁钺权禄居庙旺必中高第', verdict: '必中高第（禄存面·权禄面照录）' },
  { star: '天府', companion: '天魁', needMiaoWang: true, quote: '喜紫微昌曲左右禄存魁钺权禄居庙旺必中高第', verdict: '必中高第（魁钺面·天魁·权禄面照录）' },
  { star: '天府', companion: '天钺', needMiaoWang: true, quote: '喜紫微昌曲左右禄存魁钺权禄居庙旺必中高第', verdict: '必中高第（魁钺面·天钺·权禄面照录）' },
  { star: '天府', needShaAny: true, quote: '羊陀火铃会合好诈', verdict: '好诈（羊陀火铃会合·needShaAny 近似）' },
  { star: '天府', dizhi: ['寅', '午', '戌', '亥', '卯', '未'], needYearGan: ['己'], quote: '命坐寅午戌亥卯未六己生人贵格', verdict: '贵格（寅午戌亥卯未·己生人）' },
  { star: '天府', dizhi: ['巳', '酉', '丑'], needYearGan: ['乙', '丙', '戊', '辛'], quote: '若居巳酉丑宫乙丙戊辛生人文武财官格如亥卯未辰酉宫安命者甲庚生人不贵先大后小有始无终', verdict: '文武财官格（巳酉丑·乙丙戊辛生人）' },
  { star: '天府', dizhi: ['亥', '卯', '未', '辰', '酉'], needYearGan: ['甲', '庚'], quote: '若居巳酉丑宫乙丙戊辛生人文武财官格如亥卯未辰酉宫安命者甲庚生人不贵先大后小有始无终', verdict: '不贵先大后小有始无终（亥卯未辰酉·甲庚生人）' },
  { star: '天府', needGender: 'female', quote: '女命清白机巧旺夫益子遇紫微左右同垣极美作命妇论', verdict: '清白机巧旺夫益子（女命）' },
  { star: '天府', needGender: 'female', companion: '紫微', quote: '女命清白机巧旺夫益子遇紫微左右同垣极美作命妇论', verdict: '极美作命妇论（女命紫微同垣）' },
  { star: '天府', needGender: 'female', companion: '左辅', quote: '女命清白机巧旺夫益子遇紫微左右同垣极美作命妇论', verdict: '极美作命妇论（女命左右同垣·左辅）' },
  { star: '天府', needGender: 'female', companion: '右弼', quote: '女命清白机巧旺夫益子遇紫微左右同垣极美作命妇论', verdict: '极美作命妇论（女命左右同垣·右弼）' },
  { star: '天府', dizhi: ['子', '午'], companion: '武曲', needYearGan: ['丁', '己', '癸'], quote: '子午宫与武曲同度丁己癸生人为福财官格', verdict: '为福财官格（子午武曲·丁己癸生人）' },
  { star: '天府', dizhi: ['卯', '酉'], needMiaoWang: true, needYearGan: ['乙', '丙', '辛'], quote: '卯宫入庙酉宫旺地乙丙辛生人财官格', verdict: '财官格（卯入庙酉旺·乙丙辛生人）' },
  { star: '天府', dizhi: ['寅', '申'], companion: '紫微', needYearGan: ['丁', '己'], quote: '寅宫入庙申宫得地与紫微同度丁己生人财官格', verdict: '财官格（寅入庙申得地紫微·丁己生人）' },
  { star: '天府', dizhi: ['巳', '亥'], needYearGan: ['乙', '丙', '戊', '辛'], quote: '巳亥宫得地乙丙戊辛生人财官格', verdict: '财官格（巳亥得地·乙丙戊辛生人）' },
  { star: '天府', dizhi: ['辰', '戌'], companion: '廉贞', needYearGan: ['甲', '庚', '壬'], quote: '辰戌宫入庙与廉贞同度甲庚壬生人财官格', verdict: '财官格（辰戌廉贞·甲庚壬生人）' },
  { star: '天府', dizhi: ['丑', '未'], needNoSha: true, quote: '丑未宫入庙加吉星财官格', verdict: '财官格（丑未入庙·加吉星面 needNoSha 近似照录）' },
  // 太阴（亮度：子丑寅=庙卯辰巳=陷午=「不」未申=利酉戌亥=旺旺庙）
  { star: '太阴', needShaAny: true, quote: '更遇羊陀火铃酒色邪淫下贱夭折', verdict: '酒色邪淫下贱夭折（羊陀火铃·needShaAny 近似）' },
  { star: '太阴', dizhi: ['亥', '卯', '未'], needYearGan: ['壬', '戊'], quote: '最喜六壬戊生人在亥卯未宫立命合局乙庚戊生人居亥宫立命上格六丁生人次之六乙生人合格', verdict: '立命合局（亥卯未·壬戊生人）' },
  { star: '太阴', dizhi: ['亥'], needYearGan: ['乙', '庚', '戊'], quote: '最喜六壬戊生人在亥卯未宫立命合局乙庚戊生人居亥宫立命上格六丁生人次之六乙生人合格', verdict: '上格（亥宫·乙庚戊生人·乙合格）' },
  { star: '太阴', dizhi: ['亥'], needYearGan: ['丁'], quote: '最喜六壬戊生人在亥卯未宫立命合局乙庚戊生人居亥宫立命上格六丁生人次之六乙生人合格', verdict: '次之（亥宫·丁生人；化科权禄面照录）' },
  { star: '太阴', needGender: 'female', needXian: true, quote: '女命会太阳入庙封赠夫人若陷地伤夫克子妾妓之流', verdict: '伤夫克子妾妓之流（女命陷地）' },
  { star: '太阴', dizhi: ['子', '丑', '寅'], needYearGan: ['丁', '戊'], quote: '子丑寅宫入庙丁戊生人财官格', verdict: '财官格（子丑寅入庙·丁戊生人）' },
  { star: '太阴', dizhi: ['卯', '辰', '巳'], needXian: true, needYearGan: ['乙', '壬', '戊'], quote: '卯辰巳宫陷地乙壬戊生人孤寡不耐久', verdict: '孤寡不耐久（卯辰巳陷·乙壬戊生人）' },
  { star: '太阴', dizhi: ['午'], needXian: true, needYearGan: ['丁', '庚', '甲'], quote: '午宫陷未申宫利益丁庚甲入生人财官格', verdict: '财官格（午宫陷面照录·丁庚甲生人）' },
  { star: '太阴', dizhi: ['未', '申'], needYearGan: ['丁', '庚', '甲'], quote: '午宫陷未申宫利益丁庚甲入生人财官格', verdict: '财官格（未申利益·丁庚甲生人）' },
  { star: '太阴', dizhi: ['酉', '戌', '亥'], needMiaoWang: true, needYearGan: ['丙', '丁'], quote: '酉戌亥宫入庙丙丁生人财官格吉星众大贵', verdict: '财官格吉星众大贵（酉戌亥入庙·丙丁生人）' },
  // ===== B3179 批四续（贪狼/巨门）=====
  // 贪狼（亮度：巳/戌=陷；辰戌表「陷」与原文「辰戌宫入庙」矛盾→照录不挂亮度；丑未=旺庙）
  { star: '贪狼', needXian: true, quote: '陷地加羊陀化忌则孤贫破相残疾斑痕疤痣', verdict: '孤贫破相残疾斑痕疤痣（陷地加羊陀·needShaAny 近似化忌面照录）' },
  { star: '贪狼', needMiao: true, needSha: '火星', needYearGan: ['戊', '己'], quote: '入庙多居武艺之中遇火铃喜戊己生人合局不喜六癸生人不耐久长', verdict: '武艺合局（入庙遇火·戊己生人·六癸不耐久面照录）' },
  { star: '贪狼', needMiao: true, needSha: '铃星', needYearGan: ['戊', '己'], quote: '入庙多居武艺之中遇火铃喜戊己生人合局不喜六癸生人不耐久长', verdict: '武艺合局（入庙遇铃·戊己生人·六癸不耐久面照录）' },
  { star: '贪狼', needGender: 'female', quote: '女命平常若居陷地伤夫克子且不正大多为娼婢僧道亦不清洁', verdict: '平常（女命）' },
  { star: '贪狼', needGender: 'female', needXian: true, quote: '女命平常若居陷地伤夫克子且不正大多为娼婢僧道亦不清洁', verdict: '伤夫克子且不正大多为娼婢僧道亦不清洁（女命陷地）' },
  { star: '贪狼', dizhi: ['子', '午'], needYearGan: ['丁', '己'], quote: '子午宫旺地丁己生人福厚丙戊庚生寅申人下局', verdict: '福厚（子午旺地·丁己生人）' },
  { star: '贪狼', dizhi: ['子', '午'], needYearGan: ['丙', '戊', '庚'], quote: '子午宫旺地丁己生人福厚丙戊庚生寅申人下局', verdict: '下局（原文「丙戊庚生寅申人」句面照录）' },
  { star: '贪狼', dizhi: ['卯', '酉'], companion: '紫微', needYearGan: ['乙', '辛', '己'], quote: '卯酉宫利益与紫微同度见火星贵乙辛己生人宜之财官格', verdict: '财官格见火星贵（卯酉紫微·乙辛己生人·火星面照录）' },
  { star: '贪狼', dizhi: ['寅', '申'], needYearGan: ['庚'], quote: '寅申宫和平庚生人财官格', verdict: '财官格（寅申和平·庚生人）' },
  { star: '贪狼', dizhi: ['巳', '亥'], companion: '廉贞', needXian: true, needYearGan: ['丙', '戊', '壬'], quote: '巳亥宫陷地与廉贞同度丙戊壬生人为福不耐久', verdict: '为福不耐久（巳亥陷廉贞·丙戊壬生人）' },
  { star: '贪狼', dizhi: ['辰', '戌'], needYearGan: ['戊', '己'], quote: '辰戌宫入庙戊己生人财官格', verdict: '财官格（辰戌·戊己生人·表列陷与原文入庙矛盾照录）' },
  { star: '贪狼', dizhi: ['丑', '未'], companion: '武曲', needSha: '火星', needYearGan: ['戊', '己', '庚'], quote: '丑未宫入庙与武曲同度见火星戊己庚生人贵格', verdict: '贵格（丑未武曲见火·戊己庚生人）' },
  { star: '贪狼', dizhi: ['丑', '未'], companion: '武曲', needNoSha: true, needYearGan: ['戊', '己', '庚'], quote: '丑未宫入庙与武曲同度见火星戊己庚生人贵格', verdict: '贵格（丑未武曲·无火面 needNoSha 近似照录）' },
  // 巨门（亮度：子午旺✓；卯酉表「陷」与原文「卯酉宫入庙」矛盾→照录；巳亥旺✓；辰戌平；丑未利/得与「不得地」矛盾照录）
  { star: '巨门', companion: '左辅', dizhi: ['子', '卯'], needYearGan: ['癸', '辛'], quote: '喜左右禄存六癸六辛生人命坐子卯合局', verdict: '命坐子卯合局（喜左右禄存面·左辅·癸辛生人）' },
  { star: '巨门', companion: '右弼', dizhi: ['子', '卯'], needYearGan: ['癸', '辛'], quote: '喜左右禄存六癸六辛生人命坐子卯合局', verdict: '命坐子卯合局（喜左右禄存面·右弼·癸辛生人）' },
  { star: '巨门', companion: '禄存', dizhi: ['子', '卯'], needYearGan: ['癸', '辛'], quote: '喜左右禄存六癸六辛生人命坐子卯合局', verdict: '命坐子卯合局（喜左右禄存面·禄存·癸辛生人）' },
  { star: '巨门', dizhi: ['子', '午'], needYearGan: ['丙', '戊'], quote: '子午宫安命丙戊生人孤寡夭折', verdict: '孤寡夭折（子午·丙戊生人）' },
  { star: '巨门', dizhi: ['卯'], companion: '擎羊', needYearGan: ['甲'], quote: '六甲生人居卯宫虽入庙与擎羊同度破局平常论', verdict: '破局平常论（卯宫擎羊·甲生人·入庙面照录）' },
  { star: '巨门', dizhi: ['子', '午'], quote: '身命居子午宫为石中隐玉格更会科权禄终身福厚会羊陀火铃化忌若不夭折男盗女娼', verdict: '石中隐玉格（子午·会科权禄与化忌面 kernel 无照录）', shaVerdict: '若不夭折男盗女娼（会羊陀火铃化忌·needShaAny 近似）' },
  { star: '巨门', needGender: 'female', needMiaoWang: true, needYearGan: ['癸', '辛'], quote: '女命入庙六癸六辛生人享福陷地伤夫克子丁人遇极淫此星在女命多有瑕玷', verdict: '享福（女命入庙·癸辛生人·多有瑕玷面照录）' },
  { star: '巨门', needGender: 'female', needXian: true, quote: '女命入庙六癸六辛生人享福陷地伤夫克子丁人遇极淫此星在女命多有瑕玷', verdict: '伤夫克子（女命陷地·丁人遇极淫面照录）' },
  { star: '巨门', dizhi: ['子', '午'], needMiaoWang: true, needYearGan: ['丁', '己', '癸', '辛'], quote: '子午宫旺地丁己癸辛生人福厚丙戊生人主困', verdict: '福厚（子午旺地·丁己癸辛生人）' },
  { star: '巨门', dizhi: ['子', '午'], needYearGan: ['丙', '戊'], quote: '子午宫旺地丁己癸辛生人福厚丙戊生人主困', verdict: '主困（子午·丙戊生人）' },
  { star: '巨门', dizhi: ['卯', '酉'], companion: '天机', needYearGan: ['乙', '辛', '己', '丙', '丁', '戊'], quote: '卯酉宫入庙与天机同度乙辛己丙生人财官格丁戊生人有成败', verdict: '财官格（卯酉天机·乙辛己丙生人·丁戊有成败面照录·入庙面照录）' },
  { star: '巨门', dizhi: ['寅', '申'], companion: '太阳', needYearGan: ['庚', '癸', '辛'], quote: '寅申宫入庙与太阳同度庚癸辛生人财官格', verdict: '财官格（寅申太阳·庚癸辛生人·入庙面照录）' },
  { star: '巨门', dizhi: ['巳', '亥'], needMiaoWang: true, needYearGan: ['癸', '辛', '丙'], quote: '巳亥旺宫单守癸辛丙生人财官格', verdict: '财官格（巳亥旺宫单守·癸辛丙生人）' },
  { star: '巨门', dizhi: ['辰', '戌'], needYearGan: ['癸', '辛', '丁'], quote: '辰戌宫和平癸辛生人主贵丁生人困', verdict: '主贵（辰戌和平·癸辛生人）', shaVerdict: '丁生人困（辰戌·丁生人）' },
  { star: '巨门', dizhi: ['丑', '未'], needNoMiaoWang: true, needYearGan: ['癸', '辛', '丙'], quote: '丑未宫不得地癸辛丙生人财官格', verdict: '财官格（丑未不得地面 needNoMiaoWang 近似·癸辛丙生人）' },
  // ===== B3180 批五续（天相/天梁）=====
  // 天相（亮度：子午/寅申/丑=庙；卯酉=陷；辰戌/未/巳亥=得/利；安星律：紫微仅辰、武曲仅寅、廉贞仅午；府/日/月同宫永不可达删行照录）
  { star: '天相', companion: '紫微', quote: '紫府左右昌曲日月嘉会财官双美位至三公', verdict: '财官双美位至三公（嘉会面·紫微·府日月同宫不可达照录）' },
  { star: '天相', companion: '左辅', quote: '紫府左右昌曲日月嘉会财官双美位至三公', verdict: '财官双美位至三公（嘉会面·左辅）' },
  { star: '天相', companion: '右弼', quote: '紫府左右昌曲日月嘉会财官双美位至三公', verdict: '财官双美位至三公（嘉会面·右弼）' },
  { star: '天相', companion: '文昌', quote: '紫府左右昌曲日月嘉会财官双美位至三公', verdict: '财官双美位至三公（嘉会面·文昌）' },
  { star: '天相', companion: '文曲', quote: '紫府左右昌曲日月嘉会财官双美位至三公', verdict: '财官双美位至三公（嘉会面·文曲）' },
  { star: '天相', companion: '武曲', quote: '与武破羊陀同行则为巧艺更加火铃巨机则伤刑不善终天相又能化廉贞之恶', verdict: '巧艺（武曲同行·破军/巨机同宫不可达照录）' },
  { star: '天相', companion: '擎羊', quote: '与武破羊陀同行则为巧艺更加火铃巨机则伤刑不善终天相又能化廉贞之恶', verdict: '巧艺（羊陀面·擎羊）' },
  { star: '天相', companion: '火星', quote: '与武破羊陀同行则为巧艺更加火铃巨机则伤刑不善终天相又能化廉贞之恶', verdict: '伤刑不善终（火铃面·火星）' },
  { star: '天相', companion: '铃星', quote: '与武破羊陀同行则为巧艺更加火铃巨机则伤刑不善终天相又能化廉贞之恶', verdict: '伤刑不善终（火铃面·铃星）' },
  { star: '天相', companion: '廉贞', quote: '与武破羊陀同行则为巧艺更加火铃巨机则伤刑不善终天相又能化廉贞之恶', verdict: '天相能化廉贞之恶（化恶面照录）' },
  { star: '天相', needGender: 'female', needMiao: true, quote: '女命入庙性温和衣禄遂心僧道屯吉', verdict: '性温和衣禄遂心（女命入庙·僧道屯吉）' },
  { star: '天相', dizhi: ['午'], companion: '廉贞', needYearGan: ['丁', '己', '癸', '甲'], quote: '子午宫入庙与廉贞同度丁己癸甲生人财官格', verdict: '财官格（午宫廉贞·丁己癸甲生人·子宫面照录）' },
  { star: '天相', dizhi: ['卯', '酉'], needXian: true, needYearGan: ['乙', '辛'], quote: '卯酉宫陷地乙辛生人吉', verdict: '吉（卯酉陷·乙辛生人）' },
  { star: '天相', dizhi: ['卯', '酉'], needYearGan: ['甲', '庚'], quote: '卯酉宫陷地乙辛生人吉甲庚生人主困', verdict: '主困（卯酉·甲庚生人）' },
  { star: '天相', dizhi: ['辰'], companion: '紫微', needYearGan: ['甲', '庚', '壬'], quote: '辰戌宫得地与紫微同度财官格', verdict: '财官格（辰宫紫微·戌宫面不可达照录）' },
  { star: '天相', dizhi: ['丑', '未'], needNoSha: true, quote: '丑宫入庙未宫得地加吉星财官格', verdict: '财官格（丑入庙未得地·加吉星面 needNoSha 近似照录）' },
  { star: '天相', dizhi: ['寅'], companion: '武曲', needYearGan: ['丁', '甲', '庚'], quote: '寅申宫入庙与武曲同度丁甲庚生人财官格', verdict: '财官格（寅宫武曲·丁甲庚生人·申宫面照录）' },
  { star: '天相', dizhi: ['巳', '亥'], needYearGan: ['丙', '戊', '壬'], quote: '巳亥宫得地丙戊壬生人为福', verdict: '为福（巳亥得地·丙戊壬生人）' },
  // 天梁（亮度：申/亥=陷；其余庙旺；安星律：天机仅辰戌、太阳仅卯、天同寅申；酉太阳/申天同面照录）
  { star: '天梁', companion: '天机', quote: '与天机同行居翰苑善谈兵', verdict: '居翰苑善谈兵（天机同行）' },
  { star: '天梁', companion: '左辅', quote: '左右昌曲嘉会则出将入相', verdict: '出将入相（嘉会面·左辅）' },
  { star: '天梁', companion: '右弼', quote: '左右昌曲嘉会则出将入相', verdict: '出将入相（嘉会面·右弼）' },
  { star: '天梁', companion: '文昌', quote: '左右昌曲嘉会则出将入相', verdict: '出将入相（嘉会面·文昌）' },
  { star: '天梁', companion: '文曲', quote: '左右昌曲嘉会则出将入相', verdict: '出将入相（嘉会面·文曲）' },
  { star: '天梁', needMiao: true, quote: '要入庙方富贵陷地遇火羊破局则下贱孤寡夭折', verdict: '富贵（入庙面）' },
  { star: '天梁', needXian: true, needShaAny: true, quote: '要入庙方富贵陷地遇火羊破局则下贱孤寡夭折', verdict: '下贱孤寡夭折（陷地遇火羊破局·needShaAny 近似）' },
  { star: '天梁', dizhi: ['亥', '卯', '未'], needYearGan: ['壬'], quote: '逢天机耗杀清闲僧道受制诰六壬生人亥卯未宫安命者富贵双全', verdict: '富贵双全（亥卯未·壬生人·天机耗杀僧道面照录）' },
  { star: '天梁', needGender: 'female', needMiao: true, quote: '女命有男子之志入庙富贵陷地加杀伤夫克子又淫贱', verdict: '有男子之志入庙富贵（女命）' },
  { star: '天梁', needGender: 'female', needXian: true, needShaAny: true, quote: '女命有男子之志入庙富贵陷地加杀伤夫克子又淫贱', verdict: '伤夫克子又淫贱（女命陷加杀·needShaAny 近似）' },
  { star: '天梁', dizhi: ['子', '午'], needMiao: true, needYearGan: ['丁', '己', '癸'], quote: '子午宫入庙丁己癸生人福厚财格', verdict: '福厚财格（子午入庙·丁己癸生人）' },
  { star: '天梁', dizhi: ['卯'], companion: '太阳', needYearGan: ['乙', '壬', '辛'], quote: '卯宫入庙酉宫得地与太阳同度乙壬辛生人财官格', verdict: '财官格（卯宫太阳·乙壬辛生人·酉宫太阳面不可达照录）' },
  { star: '天梁', dizhi: ['辰', '戌'], companion: '天机', needYearGan: ['丁', '己', '壬', '庚'], quote: '辰戌宫入庙与天机同度丁己壬庚生人财官格', verdict: '财官格（辰戌天机·丁己壬庚生人）' },
  { star: '天梁', dizhi: ['丑', '未'], needYearGan: ['壬', '乙'], quote: '丑未宫入庙壬乙生人财官格六戊生人大贵', verdict: '财官格（丑未入庙·壬乙生人）' },
  { star: '天梁', dizhi: ['丑', '未'], needYearGan: ['戊'], quote: '丑未宫入庙壬乙生人财官格六戊生人大贵', verdict: '大贵（丑未入庙·戊生人）' },
  { star: '天梁', dizhi: ['寅'], companion: '天同', needMiao: true, needYearGan: ['丁', '己', '甲', '庚'], quote: '寅宫入庙申宫陷地与天同同度丁己甲庚生人财官格', verdict: '财官格（寅入庙天同·丁己甲庚生人）' },
  { star: '天梁', dizhi: ['申'], companion: '天同', needXian: true, needYearGan: ['丁', '己', '甲', '庚'], quote: '寅宫入庙申宫陷地与天同同度丁己甲庚生人财官格', verdict: '财官格（申宫陷地面照录·天同同度）' },
  // ===== B3181 批六续（七杀/破军·主星段收官 @56241）=====
  // 七杀（亮度：无陷（B3156 定谳）；安星律：紫微仅亥/武曲仅酉/廉贞仅丑）
  { star: '七杀', companion: '紫微', quote: '庙旺有谋略遇紫微掌生杀之权武职最利', verdict: '有谋略武职最利掌生杀之权（遇紫微）' },
  { star: '七杀', companion: '左辅', quote: '加左右昌曲魁钺会合位至极品', verdict: '位至极品（会合面 companion 近似照录·左辅）' },
  { star: '七杀', companion: '右弼', quote: '加左右昌曲魁钺会合位至极品', verdict: '位至极品（会合面 companion 近似照录·右弼）' },
  { star: '七杀', companion: '文昌', quote: '加左右昌曲魁钺会合位至极品', verdict: '位至极品（会合面 companion 近似照录·文昌）' },
  { star: '七杀', companion: '文曲', quote: '加左右昌曲魁钺会合位至极品', verdict: '位至极品（会合面 companion 近似照录·文曲）' },
  { star: '七杀', companion: '天魁', quote: '加左右昌曲魁钺会合位至极品', verdict: '位至极品（会合面 companion 近似照录·天魁）' },
  { star: '七杀', companion: '天钺', quote: '加左右昌曲魁钺会合位至极品', verdict: '位至极品（会合面 companion 近似照录·天钺）' },
  { star: '七杀', needShaAny: true, quote: '遇凶曜于生乡定为屠宰会刑囚伤克', verdict: '定为屠宰会刑囚伤克（遇凶曜·needShaAny 近似）' },
  { star: '七杀', dizhi: ['寅', '亥', '子', '午'], needYearGan: ['丁', '己'], quote: '安命寅亥子午宫丁己生人合局不喜壬癸午戌生人六丙六戊生人中平', verdict: '合局（寅亥子午·丁己生人·不喜壬癸午戌与丙戊中平面照录）' },
  { star: '七杀', dizhi: ['辰'], needYearGan: ['庚'], quote: '辰宫安命六庚生人吉利羊陀火铃冲会又在陷地残疾下局虽富贵不耐久', verdict: '吉利（辰宫·庚生人）', shaVerdict: '羊陀火铃冲会又在陷地残疾下局虽富贵不耐久（辰宫·needShaAny 近似）' },
  { star: '七杀', needGender: 'female', needMiao: true, quote: '女人入庙加权禄旺夫益子陷地遇羊火则以伤克下贱论', verdict: '旺夫益子（女命入庙加权禄面照录）' },
  { star: '七杀', needGender: 'female', needNoMiaoWang: true, needShaAny: true, quote: '女人入庙加权禄旺夫益子陷地遇羊火则以伤克下贱论', verdict: '伤克下贱论（女命陷遇羊火·needNoMiaoWang 近似·表无陷照录）' },
  { star: '七杀', dizhi: ['子', '午'], needYearGan: ['丁', '己', '甲'], quote: '子午宫旺地丁己甲生人财官格', verdict: '财官格（子午旺地·丁己甲生人）' },
  { star: '七杀', dizhi: ['卯', '酉'], companion: '武曲', needYearGan: ['乙', '辛'], quote: '卯酉宫旺地与武曲同度乙辛生人福厚财官格', verdict: '福厚财官格（卯酉武曲·乙辛生人）' },
  { star: '七杀', dizhi: ['辰', '戌'], needNoSha: true, quote: '辰戌宫入庙加吉星财官格', verdict: '财官格（辰戌入庙·加吉星面 needNoSha 近似照录）' },
  { star: '七杀', dizhi: ['丑', '未'], companion: '廉贞', needNoSha: true, quote: '丑未宫入庙与廉贞同度加吉星财官格', verdict: '财官格（丑未廉贞·加吉星面 needNoSha 近似照录）' },
  { star: '七杀', dizhi: ['寅', '申'], needYearGan: ['甲', '庚', '丁', '己'], quote: '寅申宫入庙甲庚丁己生人财官格', verdict: '财官格（寅申入庙·甲庚丁己生人）' },
  // 破军（亮度：子/寅/卯/午/申=庙旺、巳/酉/亥=得/旺、丑未=陷（原文「丑未宫旺地」矛盾照录）、辰戌=旺）
  { star: '破军', companion: '紫微', quote: '喜紫微有威权天梁天府能制其恶与文曲同度一生贫士更入水乡残疾虽富不久夭折', verdict: '有威权（喜紫微·天梁天府制恶面 kernel 无照录）' },
  { star: '破军', companion: '文曲', quote: '喜紫微有威权天梁天府能制其恶与文曲同度一生贫士更入水乡残疾虽富不久夭折', verdict: '一生贫士（文曲同度·入水乡残疾面照录）' },
  { star: '破军', dizhi: ['子', '午'], needYearGan: ['癸', '甲'], quote: '六癸甲生人坐子午宫者位至三公', verdict: '位至三公（子午·癸甲生人）' },
  { star: '破军', dizhi: ['子', '午'], needYearGan: ['丙', '戊'], quote: '若丙戊寅生人命坐子午宫则孤单残疾虽富贵不久夭折', verdict: '孤单残疾虽富贵不久夭折（子午·丙戊生人·寅生人面照录）' },
  { star: '破军', dizhi: ['丑'], companion: '紫微', needYearGan: ['丙', '戊'], quote: '丙戊生人命坐辰戌丑未与紫微同垣或对居富贵不小', verdict: '富贵不小（丑同垣·丙戊生人·辰戌对居面 kernel 无照录）' },
  { star: '破军', companion: '廉贞', quote: '遇廉贞羊陀火铃于陷宫争斗疾病', verdict: '争斗疾病（遇廉贞陷宫·羊陀火铃面）', shaVerdict: '争斗疾病（廉贞+羊陀火铃面 needShaAny 近似）' },
  { star: '破军', needShaAny: true, quote: '遇廉贞羊陀火铃于陷宫争斗疾病', verdict: '争斗疾病（羊陀火铃陷宫面·needShaAny 近似照录）' },
  { star: '破军', needGender: 'female', needMiao: true, quote: '僧道宜之女命子午入庙陷地加杀则残疾下贱淫欲', verdict: '僧道宜之（女命子午入庙面照录）' },
  { star: '破军', needGender: 'female', needNoMiaoWang: true, needShaAny: true, quote: '僧道宜之女命子午入庙陷地加杀则残疾下贱淫欲', verdict: '残疾下贱淫欲（女命陷加杀·needNoMiaoWang 近似照录）' },
  { star: '破军', dizhi: ['子', '午'], needMiao: true, needYearGan: ['丁', '己', '癸'], quote: '子午宫入庙丁己癸生人福厚丙戊生人主困', verdict: '福厚（子午入庙·丁己癸生人）' },
  { star: '破军', dizhi: ['子', '午'], needYearGan: ['丙', '戊'], quote: '子午宫入庙丁己癸生人福厚丙戊生人主困', verdict: '主困（子午·丙戊生人）' },
  { star: '破军', dizhi: ['卯', '酉'], companion: '廉贞', needXian: true, needYearGan: ['乙', '辛', '癸'], quote: '卯酉宫陷地与廉贞同度乙辛癸生人利甲庚丙生人不耐久', verdict: '利（卯酉陷廉贞·乙辛癸生人）', shaVerdict: '甲庚丙生人不耐久（卯酉陷廉贞）' },
  { star: '破军', dizhi: ['辰', '戌'], needMiaoWang: true, needYearGan: ['甲', '癸'], quote: '辰戌宫旺地甲癸生人为福', verdict: '为福（辰戌旺地·甲癸生人）' },
  { star: '破军', dizhi: ['丑', '未'], companion: '紫微', needYearGan: ['丙', '戊', '乙'], quote: '丑未宫旺地与紫微同度丙戊乙生人财官格', verdict: '财官格（丑未紫微·丙戊乙生人·表列陷与原文旺地矛盾照录）' },
  { star: '破军', dizhi: ['寅', '申'], needYearGan: ['甲', '庚', '丁', '己'], quote: '寅申宫得地甲庚丁己生人财官格', verdict: '财官格（寅申得地·甲庚丁己生人）' },
  { star: '破军', dizhi: ['巳', '亥'], companion: '武曲', needYearGan: ['戊'], quote: '巳亥宫与武曲同度戊生人福厚', verdict: '福厚（巳亥武曲·戊生人）' },
  // ===== B3182 批七续（文昌/文曲/左辅/右弼/禄存/魁钺·辅星段收官 @56241）=====
  // ★aux 亮度铁律：文昌/文曲/左辅/右弼/禄存/魁钺皆 aux——BRIGHTNESS_TABLE 仅 14 主星，亮度面一律照录不硬判
  // 文昌
  { star: '文昌', starClass: 'aux', companion: '太阳', quote: '会阳梁禄存财官昭卓富贵声扬', verdict: '财官昭卓富贵声扬（会阳梁禄存面 kernel 无·太阳代表照录）' },
  { star: '文昌', starClass: 'aux', quote: '陷地先难后易加擎羊火铃巧艺之人陷地独守加杀带疾亦能延寿旺有暗痣陷有斑痕', verdict: '先难后易（陷地面 aux 不可判照录）' },
  { star: '文昌', starClass: 'aux', needSha: '擎羊', quote: '陷地先难后易加擎羊火铃巧艺之人陷地独守加杀带疾亦能延寿旺有暗痣陷有斑痕', verdict: '巧艺之人（擎羊面·火铃同理）' },
  { star: '文昌', starClass: 'aux', needShaAny: true, quote: '陷地先难后易加擎羊火铃巧艺之人陷地独守加杀带疾亦能延寿旺有暗痣陷有斑痕', verdict: '带疾亦能延寿（独守加杀面·陷 aux 不可判照录）' },
  { star: '文昌', starClass: 'aux', needGender: 'female', quote: '女命入庙平常加吉曜富贵陷地遇羊火巨机杀忌则下贱淫娼使婢', verdict: '平常加吉曜富贵（女命入庙面·aux 不可判照录）' },
  { star: '文昌', starClass: 'aux', needGender: 'female', needShaAny: true, quote: '女命入庙平常加吉曜富贵陷地遇羊火巨机杀忌则下贱淫娼使婢', verdict: '下贱淫娼使婢（女命陷遇羊火巨机杀忌·needShaAny 近似照录）' },
  { star: '文昌', starClass: 'aux', dizhi: ['寅', '午', '戌'], needYearGan: ['丁', '己', '甲', '庚'], quote: '寅午戌宫得地丁己甲庚生人财官格', verdict: '财官格（寅午戌得地·丁己甲庚生人·得地面照录）' },
  { star: '文昌', starClass: 'aux', dizhi: ['申', '子', '辰'], needYearGan: ['癸', '甲', '庚'], quote: '申子辰宫得地癸甲庚生人贵格', verdict: '贵格（申子辰得地·癸甲庚生人）' },
  { star: '文昌', starClass: 'aux', dizhi: ['巳', '酉', '丑'], needYearGan: ['乙', '戊', '辛'], quote: '巳酉丑宫入庙乙戊辛生人大贵', verdict: '大贵（巳酉丑入庙面照录·乙戊辛生人）' },
  { star: '文昌', starClass: 'aux', dizhi: ['亥', '卯', '未'], needYearGan: ['乙', '戊'], quote: '亥卯未宫利益乙戊生人财官格', verdict: '财官格（亥卯未利益面照录·乙戊生人）' },
  // 文曲
  { star: '文曲', starClass: 'aux', companion: '文昌', quote: '与文昌逢吉主科第单居身命更逢恶杀凑合无名便佞之人喜六甲生人居巳酉丑宫侯伯官贵', verdict: '主科第（逢吉面·与文昌同宫）' },
  { star: '文曲', starClass: 'aux', needNoSha: true, quote: '与文昌逢吉主科第单居身命更逢恶杀凑合无名便佞之人喜六甲生人居巳酉丑宫侯伯官贵', verdict: '单居身命无名便佞之人（needNoSha 近似照录）' },
  { star: '文曲', starClass: 'aux', dizhi: ['巳', '酉', '丑'], needYearGan: ['甲'], quote: '与文昌逢吉主科第单居身命更逢恶杀凑合无名便佞之人喜六甲生人居巳酉丑宫侯伯官贵', verdict: '侯伯官贵（巳酉丑·六甲生人）' },
  // 【B3182 勘误】文曲×贪狼同垣 29 万盘探针不可达（安星律：文曲贪狼永不同宫）——「与贪狼火星同垣三合者将相之命」登记不装照录
  { star: '文曲', starClass: 'aux', needShaAny: true, quote: '武贞羊杀破狼居陷地则丧命夭折若与同梁武曲会旺宫聪明果决如羊陀火铃冲破只宜空门', verdict: '丧命夭折（武贞羊杀破狼陷地面 aux 不可判照录·companion 组 kernel 无·needShaAny 近似）' },
  { star: '文曲', starClass: 'aux', companion: '天同', quote: '武贞羊杀破狼居陷地则丧命夭折若与同梁武曲会旺宫聪明果决如羊陀火铃冲破只宜空门', verdict: '聪明果决（同梁武曲会旺宫面·天同代表照录）', shaVerdict: '羊陀火铃冲破只宜空门（needShaAny 近似）' },
  { star: '文曲', starClass: 'aux', needGender: 'female', quote: '女命入庙清秀陷地与巨火忌机会及贪狼破军同垣冲破则孤寒下贱淫欲论', verdict: '入庙清秀（女命·aux 不可判照录）' },
  { star: '文曲', starClass: 'aux', needGender: 'female', needShaAny: true, quote: '女命入庙清秀陷地与巨火忌机会及贪狼破军同垣冲破则孤寒下贱淫欲论', verdict: '孤寒下贱淫欲论（女命陷与巨火忌机会及贪狼破军同垣冲破·needShaAny 近似照录）' },
  { star: '文曲', starClass: 'aux', dizhi: ['寅', '午', '戌'], needYearGan: ['甲', '庚'], quote: '寅宫和平午戌陷地甲庚生人财官格', verdict: '财官格（寅和平午戌陷地面照录·甲庚生人）' },
  { star: '文曲', starClass: 'aux', dizhi: ['申', '子', '辰'], needYearGan: ['丁', '癸', '辛'], quote: '申子辰宫得地丁癸辛生人福厚', verdict: '福厚（申子辰得地面照录·丁癸辛生人）' },
  { star: '文曲', starClass: 'aux', dizhi: ['巳', '酉', '丑'], companion: '紫微', needYearGan: ['辛'], quote: '巳酉丑宫入庙辛生人遇紫微同宫大富贵格', verdict: '大富贵格（巳酉丑·辛生人·紫微同宫）' },
  { star: '文曲', starClass: 'aux', dizhi: ['亥', '卯', '未'], needYearGan: ['丙', '壬', '戊'], quote: '亥卯未宫旺地丙壬戊生人财官格', verdict: '财官格（亥卯未旺地面照录·丙壬戊生人）' },
  // 左辅（随生月安星）
  { star: '左辅', starClass: 'aux', companion: '右弼', quote: '若府相机昌贪狼武曲会再加右弼同垣富贵不小财官双美', verdict: '富贵不小财官双美（右弼同垣面·府相机昌贪狼武曲会面 kernel 无照录）' },
  { star: '左辅', starClass: 'aux', companion: '天府', quote: '若府相机昌贪狼武曲会再加右弼同垣富贵不小财官双美', verdict: '富贵不小财官双美（府相机昌贪狼武曲会面 kernel 无·天府代表照录）' },
  { star: '左辅', starClass: 'aux', needShaAny: true, quote: '若见羊陀火忌中局旺宫有暗痣三杀如陷地加巨门七杀天机下局', verdict: '中局（羊陀火忌面·needShaAny 近似照录）' },
  { star: '左辅', starClass: 'aux', needShaAny: true, needJi: true, quote: '若见羊陀火忌中局旺宫有暗痣三杀如陷地加巨门七杀天机下局', verdict: '下局（三杀如陷地加巨门七杀天机·needJi 近似化忌面·aux 陷不可判照录）' },
  { star: '左辅', starClass: 'aux', needGender: 'female', needNoSha: true, quote: '女命会吉星旺夫益子僧道清洁', verdict: '会吉星旺夫益子僧道清洁（needNoSha 近似会吉星面照录）' },
  // 右弼
  { star: '右弼', starClass: 'aux', quote: '入庙厚重清秀耿直心怀宽恕好施济有机谋', verdict: '厚重清秀耿直心怀宽恕好施济有机谋（入庙面 aux 不可判照录）' },
  { star: '右弼', starClass: 'aux', dizhi: ['辰', '戌', '丑', '未'], quote: '诸宫降福居四墓尤佳若会紫微天府天相昌曲终身福厚', verdict: '居四墓尤佳（辰戌丑未·会紫微天府天相昌曲面 kernel 无照录）' },
  { star: '右弼', starClass: 'aux', companion: '紫微', quote: '诸宫降福居四墓尤佳若会紫微天府天相昌曲终身福厚', verdict: '终身福厚（会紫微天府天相昌曲面 kernel 无·紫微代表照录）' },
  { star: '右弼', starClass: 'aux', needShaAny: true, quote: '若与诸杀同缠及羊陀火铃忌冲合者仅主福薄亦不为凶惟有斑痕暗痣或伤残带疾', verdict: '仅主福薄亦不为凶惟有斑痕暗痣或伤残带疾（诸杀同缠及羊陀火铃忌冲合面）' },
  { star: '右弼', starClass: 'aux', needGender: 'female', needNoSha: true, quote: '女命会吉星旺夫益子僧道清洁', verdict: '会吉星旺夫益子僧道清洁（needNoSha 近似会吉星面照录）' },
  // 禄存（随年干禄位安星）
  { star: '禄存', starClass: 'aux', quote: '老成持重心慈耿直有机变多学多能命遇主富贵文人有声名诸宫降福消灾', verdict: '命遇主富贵文人有声名诸宫降福消灾' },
  { star: '禄存', starClass: 'aux', needShaAny: true, quote: '老成持重心慈耿直有机变多学多能命遇主富贵文人有声名诸宫降福消灾逢诸杀弃祖重拜父母', verdict: '弃祖重拜父母（逢诸杀面）' },
  { star: '禄存', starClass: 'aux', companion: '紫微', quote: '喜紫府相同梁日月及武曲同宫为妙单守命身看财之奴', verdict: '为妙（同宫面·紫微）' },
  { star: '禄存', starClass: 'aux', companion: '天府', quote: '喜紫府相同梁日月及武曲同宫为妙单守命身看财之奴', verdict: '为妙（同宫面·天府）' },
  { star: '禄存', starClass: 'aux', companion: '天相', quote: '喜紫府相同梁日月及武曲同宫为妙单守命身看财之奴', verdict: '为妙（同宫面·天相）' },
  { star: '禄存', starClass: 'aux', companion: '天梁', quote: '喜紫府相同梁日月及武曲同宫为妙单守命身看财之奴', verdict: '为妙（同宫面·天梁）' },
  { star: '禄存', starClass: 'aux', companion: '太阳', quote: '喜紫府相同梁日月及武曲同宫为妙单守命身看财之奴', verdict: '为妙（同宫面·太阳）' },
  { star: '禄存', starClass: 'aux', companion: '太阴', quote: '喜紫府相同梁日月及武曲同宫为妙单守命身看财之奴', verdict: '为妙（同宫面·太阴）' },
  { star: '禄存', starClass: 'aux', companion: '武曲', quote: '喜紫府相同梁日月及武曲同宫为妙单守命身看财之奴', verdict: '为妙（同宫面·武曲）' },
  { star: '禄存', starClass: 'aux', needNoSha: true, quote: '喜紫府相同梁日月及武曲同宫为妙单守命身看财之奴', verdict: '单守命身看财之奴（needNoSha 近似单守面照录）' },
  { star: '禄存', starClass: 'aux', needShaAny: true, quote: '怕空劫火铃冲照则为下局巧艺多精之人陷地减福', verdict: '为下局巧艺多精之人（空劫火铃冲照面·needShaAny 近似照录）', shaVerdict: '陷地减福（aux 不可判照录）' },
  { star: '禄存', starClass: 'aux', needGender: 'female', quote: '女命清白秀丽有男子之志', verdict: '清白秀丽有男子之志（女命）' },
  // 魁钺（天魁/天钺，随年干贵人安星——kernel 无合星行，天魁代表照录）
  { star: '天魁', starClass: 'aux', needNoSha: true, quote: '若人身命逢之更得诸吉加临三合吉星守照必少年登科及第', verdict: '少年登科及第（身命逢之得诸吉加临三合吉星守照面·needNoSha 近似照录）' },
  { star: '天魁', starClass: 'aux', needShaAny: true, quote: '逢凶忌不为文章秀士可为弟子之师限步逢之必主清高名成利就', verdict: '不为文章秀士可为弟子之师（逢凶忌面）' },
  { star: '天魁', starClass: 'aux', quote: '大抵此星若身命逢之虽不富贵亦主聪明为人秀丽清白有威可畏有仪可象', verdict: '虽不富贵亦主聪明为人秀丽清白有威可畏有仪可象' },
  { star: '天魁', starClass: 'aux', needGender: 'female', quote: '女命逢吉多为宰相妇逢凶杀也主富贵', verdict: '多为宰相妇（女命逢吉·needNoSha 近似照录）', shaVerdict: '逢凶杀也主富贵（女命）' },
  // ===== B3183 批八续（擎羊/陀罗/火星/铃星/地劫·煞星段收官 @56241）=====
  // ★sha 亮度铁律同 aux：BRIGHTNESS_TABLE 仅 14 主星——擎羊/陀罗/火星/铃星/地劫亮度面一律照录不硬判
  // 天空=miscStars（kernel 无 misc 匹配→登记不装）；天伤/天使/天马/化禄/化权/化科/化忌同登记
  // 擎羊（sha 桶）
  { star: '擎羊', starClass: 'sha', dizhi: ['辰', '戌', '丑', '未'], quote: '入庙权贵身旺形粗破相刚强果决好勇斗狠机谋狡诈横立功名能夺君子之权喜西北生人为福宜命在四墓宫庙地亦喜四墓生人', verdict: '权贵横立功名能夺君子之权（四墓宫庙地面照录·四墓生人年支面 kernel 无）' },
  { star: '擎羊', starClass: 'sha', companion: '太阳', quote: '会日月男克妻而女克夫', verdict: '男克妻而女克夫（会日月面 kernel 无·太阳代表照录）' },
  { star: '擎羊', starClass: 'sha', companion: '文昌', quote: '会昌曲左右有暗痣斑痕', verdict: '有暗痣斑痕（会昌曲左右面 kernel 无·文昌代表照录）' },
  { star: '擎羊', starClass: 'sha', dizhi: ['卯', '酉'], quote: '居卯酉陷宫作祸兴殃伤残带疾目眇', verdict: '作祸兴殃伤残带疾目眇（卯酉陷宫面照录）' },
  { star: '擎羊', starClass: 'sha', needGender: 'female', quote: '女命入庙权贵陷地伤夫克子孤刑破相淫荡', verdict: '入庙权贵（女命·sha 亮度照录）', shaVerdict: '陷地伤夫克子孤刑破相淫荡（女命）' },
  { star: '擎羊', starClass: 'sha', dizhi: ['辰', '戌', '丑', '未'], quote: '辰戌丑未入庙亦宜辰戌丑未生人财官格', verdict: '财官格（辰戌丑未入庙·辰戌丑未生人年支面 kernel 无照录）' },
  { star: '擎羊', starClass: 'sha', dizhi: ['子', '午', '卯', '酉'], quote: '子午卯酉陷地', verdict: '陷地（子午卯酉·sha 亮度照录）' },
  // 陀罗（sha 桶）
  { star: '陀罗', starClass: 'sha', quote: '入庙身雄形粗赋性刚强破相气高横发横破不守祖业为人飘蓬不作本处居民作事退悔有始无终', verdict: '横发横破不守祖业为人飘蓬作事退悔有始无终（入庙面照录）' },
  { star: '陀罗', starClass: 'sha', companion: '太阳', quote: '会日月忌宿男克妻而女克夫加忌且损目', verdict: '男克妻而女克夫加忌损目（会日月忌宿面 kernel 无·太阳代表照录）' },
  { star: '陀罗', starClass: 'sha', companion: '文昌', quote: '会昌曲左右有暗痣斑痕', verdict: '有暗痣斑痕（会昌曲左右面 kernel 无·文昌代表照录）' },
  { star: '陀罗', starClass: 'sha', quote: '若无正星而独守命者孤单弃祖入赘二姓延生巧艺为活', verdict: '孤单弃祖入赘二姓延生巧艺为活（无正星独守命面 kernel 无照录）' },
  { star: '陀罗', starClass: 'sha', companion: '巨门', quote: '若居陷地逢巨杀必伤妻克子背六亲且伤残带疾', verdict: '伤妻克子背六亲且伤残带疾（陷地逢巨杀面照录·sha 亮度不可判）' },
  { star: '陀罗', starClass: 'sha', quote: '僧道吉利', verdict: '僧道吉利' },
  { star: '陀罗', starClass: 'sha', needGender: 'female', quote: '女命内狠外虚凌夫克子六亲不和又无廉耻', verdict: '内狠外虚凌夫克子六亲不和又无廉耻（女命）' },
  { star: '陀罗', starClass: 'sha', dizhi: ['辰', '戌', '丑', '未'], quote: '辰戌丑未入庙亦宜辰戌丑未生人利益', verdict: '利益（辰戌丑未入庙·辰戌丑未生人年支面 kernel 无照录）' },
  { star: '陀罗', starClass: 'sha', dizhi: ['寅', '申', '巳', '亥'], quote: '寅申巳亥陷地', verdict: '陷地（寅申巳亥·sha 亮度照录）' },
  // 火星（sha 桶）
  { star: '火星', starClass: 'sha', companion: '贪狼', quote: '诸宫不美惟贪狼庙旺同度指日立边功为财官格', verdict: '指日立边功为财官格（贪狼庙旺同度面·贪狼庙旺面照录）' },
  { star: '火星', starClass: 'sha', companion: '擎羊', quote: '更与擎羊同垣则襁褓灾厄孤克下局只宜过房由外家寄养或重拜父母方可', verdict: '襁褓灾厄孤克下局只宜过房由外家寄养或重拜父母方可（与擎羊同垣）' },
  { star: '火星', starClass: 'sha', needGender: 'female', quote: '女命心毒内狠外虚狡诈凌夫克子不守妇道多是非淫欲下贱', verdict: '心毒内狠外虚狡诈凌夫克子不守妇道多是非淫欲下贱（女命）' },
  { star: '火星', starClass: 'sha', quote: '寅午戌人宜申子辰人陷灾吝困顿巳酉丑人得地吉亥卯未人利益吉多发福', verdict: '宜（寅午戌人面·申子辰陷巳酉丑得地亥卯未利益同理·生年支面 kernel 无照录）' },
  // 铃星（sha 桶）
  { star: '铃星', starClass: 'sha', quote: '性毒形神破相胆大出众宜寅午戌人权贵亦利东南生人限行福厚西北生人限行成败虽富贵亦不耐久', verdict: '胆大出众宜寅午戌人权贵（生年支/方位面 kernel 无照录）' },
  { star: '铃星', starClass: 'sha', companion: '贪狼', quote: '入庙遇贪狼武曲威镇边夷更会紫府左右不贵即富', verdict: '威镇边夷（入庙遇贪狼面·会紫府左右不贵即富面 kernel 无照录）' },
  { star: '铃星', starClass: 'sha', companion: '武曲', quote: '入庙遇贪狼武曲威镇边夷更会紫府左右不贵即富', verdict: '威镇边夷（入庙遇武曲面·会紫府左右不贵即富面 kernel 无照录）' },
  { star: '铃星', starClass: 'sha', quote: '如居陷地夭折破相延寿或离祖重拜父母', verdict: '夭折破相延寿或离祖重拜父母（陷地面照录）' },
  { star: '铃星', starClass: 'sha', needGender: 'female', quote: '女命性刚背六亲伤夫克子遇吉始能丰足', verdict: '性刚背六亲伤夫克子遇吉始能丰足（女命）' },
  // 地劫（sha 桶；★古「天空」段=引擎 miscStars 天空 kernel 不可达→登记不装）
  { star: '地劫', starClass: 'sha', quote: '地劫火乃劫杀之神性恶作事疏狂动静增恶不行正道为邪僻之事有吉祸轻三方四正加杀多者夭寿论', verdict: '性恶作事疏狂不行正道为邪僻之事（有吉祸轻面照录）' },
  { star: '地劫', starClass: 'sha', needShaAny: true, quote: '三方四正加杀多者夭寿论', verdict: '夭寿论（三方四正加杀多者面·needShaAny 近似）' },
  { star: '地劫', starClass: 'sha', needGender: 'female', quote: '女命只可为偏房妓婢而已', verdict: '只可为偏房妓婢（女命）' },
  // 天马（aux 桶·命宫面仅「最喜会禄存」可判）
  { star: '天马', starClass: 'aux', companion: '禄存', quote: '天马火最喜会禄存极忌截路空亡', verdict: '最喜会禄存（极忌截路空亡 kernel 无照录）' },
  // ===== 登记不装清单（B3183）=====
  // 天空=miscStars（kernel inGong 仅 main/aux/sha 三桶匹配→不可达）：「天空乃空亡之神…名曰断桥」+女命偏房句
  // 天伤水/天使水=kernel 无此星（「天伤水乃虚耗之神」「天使水乃传使之星」）
  // 化禄/化权/化科/化忌=四化非星（kernel sihua 数组仅供参考，非独立星判据）
  // 擎羊/陀罗/火星/铃星/地劫 男女命诀诗+入限诀诗 全段登记（B3156 口径：格律判言诗无结构化判据面）


  // ===== 男女命诀诗/入限诀诗登记不装（B3156 口径：格律判言诗无结构化判据面）=====
  // 文昌入男命吉凶诀诗 2 首/入女命吉凶诀诗 2 首/入限吉凶诀诗 2 首
  // 文曲入男命吉凶诀诗 2 首/入女命吉凶诀诗 1 首/入限吉凶诀诗 2 首
  // 左辅入男命吉凶诀诗 2 首/入女命吉凶诀诗 2 首/入限吉凶诀诗 2 首
  // 右弼入男命吉凶诀诗 2 首/入限吉凶诀诗 2 首
  // 禄存入男命吉凶诀诗 2 首/入女命吉凶诀诗 3 首/入限吉凶诀诗 4 首
  // 魁钺入命限吉凶诀诗 1 首






];

/** B3176 命宫分论评估批一（古籍「命宫」=引擎「命宫」，注记级） */
export function assessMingFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '命宫', MING_TABLE);
}

export const MING_TABLE_SIZE = MING_TABLE.length;

/**
 * B3177 批二（@43800-45600 句 7-44；武曲/天同）续接上表：
 * - 实装面：组合句+干支格局句（needYearGan）+宫支限定句；形貌句登记不装；男/女/入限诀诗登记不装留后评。
 * - 亮度定谳：武曲表无「陷」→「陷地」面用 needNoMiaoWang 近似照录；天同巳/亥=庙子=旺午=陷辰戌=平丑未=「不」。
 * - 安星律照录：武曲天梁/武曲太阴永不同宫（会照面删行）；武曲廉贞永不同宫（冲破句廉贞面删行）；天马 miscStars 内核不可达照录。
 */


/**
 * B3175 官禄宫分论表（@62945-65034 51 句忠实拆行：句 1-23 分论）
 * 句 24 斗君流年域登记不装=B3156 口径；句 25-29 定官诗 5 首（定公卿/定两官府/定文官/定武官/定曹吏）格律判言登记不装留后评。
 * 「会」字面三方会照 kernel 无→同宫可达者照录合并行（句 2 会文曲/句 6 紫微会三方/句 8 会太阳昌曲左右/句 16 会紫府左右/句 22 会紫贪）；纯会照句（禄存会吉/左辅会吉）needJi 近似。
 * 排印照录：句 5「同权贵太阴同」/句 4「与安身七杀同」接排。aux/sha 亮度面（昌曲/禄存/擎羊/陀罗/火铃）不硬判照录。
 * 「左右昌曲魁钺」拆行（B3169 先例）。
 * 安星律定谳（B3175 探针 13 miss→删 12 行）：①武曲陷宫不可达（陀铃劫忌面随之）②天同太阳永不同宫③廉贞紫微永不同宫④文曲×天机/太阴陷宫同宫不可达⑤右弼文曲不同宫（辅弼不同宫+辰戌丑未分居）⑥右弼陷宫 aux 亮度不可达⑦擎羊/火星/铃星陷地 aux/sha 亮度不可达（B3170 铁律）；文曲庙旺/左辅入庙二行去亮度判据改纯照录。
 */
export const GUANLU_TABLE: TianzhaiRow[] = [
  { star: '紫微', needMiaoWang: true, quote: '紫微庙旺遇左右昌曲魁钺轩胜位至封候伯', verdict: '轩胜位至封候伯（庙旺遇左右昌曲魁钺）' },
  { star: '紫微', companion: '左辅', quote: '紫微庙旺遇左右昌曲魁钺轩胜位至封候伯', verdict: '轩胜位至封候伯（同左右面·左辅）' },
  { star: '紫微', companion: '右弼', quote: '紫微庙旺遇左右昌曲魁钺轩胜位至封候伯', verdict: '轩胜位至封候伯（同左右面·右弼）' },
  { star: '紫微', companion: '文昌', quote: '紫微庙旺遇左右昌曲魁钺轩胜位至封候伯', verdict: '轩胜位至封候伯（同昌曲面·文昌）' },
  { star: '紫微', companion: '文曲', quote: '紫微庙旺遇左右昌曲魁钺轩胜位至封候伯', verdict: '轩胜位至封候伯（同昌曲面·文曲）' },
  { star: '紫微', companion: '天魁', quote: '紫微庙旺遇左右昌曲魁钺轩胜位至封候伯', verdict: '轩胜位至封候伯（同魁钺面·天魁）' },
  { star: '紫微', companion: '天钺', quote: '紫微庙旺遇左右昌曲魁钺轩胜位至封候伯', verdict: '轩胜位至封候伯（同魁钺面·天钺）' },
  { star: '紫微', needShaAny: true, quote: '加羊陀火铃平常', verdict: '平常（加羊陀火铃）' },
  { star: '紫微', companion: '天府', quote: '天府同权贵名利两全', verdict: '权贵名利两全' },
  { star: '紫微', companion: '天相', quote: '天相加内外权贵清正', verdict: '内外权贵清正' },
  { star: '紫微', companion: '破军', quote: '破军同闹中安身', verdict: '闹中安身' },
  { star: '天机', needMiao: true, quote: '天机入庙权贵', verdict: '权贵（入庙）' },
  { star: '天机', companion: '文曲', quote: '会文曲为良巨', verdict: '为良巨（会照面不硬判照录）' },
  { star: '天机', needShaAny: true, quote: '见羊陀火铃方宜', verdict: '方宜（见羊陀火铃·语义反常照录）' },
  { star: '天机', companion: '天梁', quote: '天梁同文武之材', verdict: '文武之材' },
  { star: '天机', companion: '太阴', quote: '太阴同名振边夷', verdict: '名振边夷' },
  { star: '天机', needXian: true, quote: '陷宫退官失职吏员立脚', verdict: '退官失职吏员立脚（陷宫）' },
  { star: '太阳', needMiao: true, quote: '太阳入庙文武为良', verdict: '文武为良（入庙）' },
  { star: '太阳', needNoSha: true, quote: '不见羊陀火铃吉', verdict: '吉（不见羊陀火铃·needNoShaAny 近似）' },
  { star: '太阳', companion: '太阴', quote: '太阴同贵显', verdict: '贵显' },
  { star: '太阳', companion: '左辅', quote: '左右昌曲魁钺同更君科禄权定居一品之贵', verdict: '定居一品之贵（同面·左辅）' },
  { star: '太阳', companion: '右弼', quote: '左右昌曲魁钺同更君科禄权定居一品之贵', verdict: '定居一品之贵（同面·右弼）' },
  { star: '太阳', companion: '文昌', quote: '左右昌曲魁钺同更君科禄权定居一品之贵', verdict: '定居一品之贵（同面·文昌）' },
  { star: '太阳', companion: '文曲', quote: '左右昌曲魁钺同更君科禄权定居一品之贵', verdict: '定居一品之贵（同面·文曲）' },
  { star: '太阳', companion: '天魁', quote: '左右昌曲魁钺同更君科禄权定居一品之贵', verdict: '定居一品之贵（同面·天魁）' },
  { star: '太阳', companion: '天钺', quote: '左右昌曲魁钺同更君科禄权定居一品之贵', verdict: '定居一品之贵（同面·天钺）' },
  { star: '武曲', needMiao: true, quote: '武曲入庙与昌曲左右同宫武职峥嵘常人发福', verdict: '武职峥嵘常人发福（入庙）' },
  { star: '武曲', companion: '文昌', quote: '与昌曲左右同宫武职峥嵘', verdict: '武职峥嵘（同宫面·文昌）' },
  { star: '武曲', companion: '文曲', quote: '与昌曲左右同宫武职峥嵘', verdict: '武职峥嵘（同宫面·文曲）' },
  { star: '武曲', companion: '左辅', quote: '与昌曲左右同宫武职峥嵘', verdict: '武职峥嵘（同宫面·左辅）' },
  { star: '武曲', companion: '右弼', quote: '与昌曲左右同宫武职峥嵘', verdict: '武职峥嵘（同宫面·右弼）' },
  { star: '武曲', needJi: true, quote: '会科权禄为财富之官', verdict: '为财富之官（会科权禄·needJi 近似照录）' },
  { star: '武曲', companion: '贪狼', quote: '贪狼同为贪污之官', verdict: '为贪污之官' },
  { star: '武曲', companion: '破军', quote: '破军同军旅内出身', verdict: '军旅内出身' },
  { star: '武曲', companion: '七杀', quote: '与安身七杀同横立功名', verdict: '横立功名（排印「与安身」照录）' },
  { star: '天同', needMiao: true, quote: '天同入庙文武皆宜', verdict: '文武皆宜（入庙）' },
  { star: '天同', needNoSha: true, quote: '无羊陀火铃吉', verdict: '吉（无羊陀火铃·needNoShaAny 近似）' },
  { star: '天同', companion: '巨门', quote: '巨门同先小后大', verdict: '先小后大' },
  { star: '天同', companion: '文昌', quote: '太阳昌曲科权禄吉美天姿', verdict: '吉美天姿（昌曲面·文昌）' },
  { star: '天同', companion: '文曲', quote: '太阳昌曲科权禄吉美天姿', verdict: '吉美天姿（昌曲面·文曲）' },
  { star: '天同', companion: '太阴', quote: '同权贵太阴同陷宫胥更论', verdict: '同权贵（太阴同·排印照录）；陷宫胥更论面不拆照录' },
  { star: '廉贞', needMiao: true, quote: '廉贞入庙武职权贵不耐久', verdict: '武职权贵不耐久（入庙）' },
  { star: '廉贞', companion: '贪狼', quote: '贪狼同闹中权贵', verdict: '闹中权贵' },
  { star: '廉贞', companion: '七杀', quote: '七杀同军旅出身', verdict: '军旅出身' },
  { star: '廉贞', companion: '天相', quote: '天相天府同衣锦富贵', verdict: '衣锦富贵（天相同）' },
  { star: '廉贞', companion: '天府', quote: '天相天府同衣锦富贵', verdict: '衣锦富贵（天府同）' },
  { star: '天府', needMiao: true, quote: '天府入庙文武皆吉', verdict: '文武皆吉（入庙）' },
  { star: '天府', needNoSha: true, quote: '无羊陀火铃空耗全美', verdict: '全美（无羊陀火铃空耗·needNoShaAny 近似）' },
  { star: '天府', companion: '紫微', quote: '紫微同文武声名', verdict: '文武声名' },
  { star: '天府', companion: '廉贞', quote: '廉贞武曲同权贵', verdict: '权贵（廉贞同）' },
  { star: '天府', companion: '武曲', quote: '廉贞武曲同权贵', verdict: '权贵（武曲同）' },
  { star: '天府', needSha: '地空', quote: '见空劫平常', verdict: '平常（见空劫面·地空）' },
  { star: '天府', needSha: '地劫', quote: '见空劫平常', verdict: '平常（见空劫面·地劫）' },
  { star: '太阴', needMiao: true, quote: '太阴入庙多贵', verdict: '多贵（入庙）' },
  { star: '太阴', needXian: true, quote: '陷地气高横破难显达', verdict: '气高横破难显达（陷地）' },
  { star: '太阴', companion: '太阳', quote: '会太阳昌曲左右三品之贵', verdict: '三品之贵（会照面合并照录·太阳）' },
  { star: '太阴', companion: '文昌', quote: '会太阳昌曲左右三品之贵', verdict: '三品之贵（会照面合并照录·文昌）' },
  { star: '太阴', companion: '文曲', quote: '会太阳昌曲左右三品之贵', verdict: '三品之贵（会照面合并照录·文曲）' },
  { star: '太阴', companion: '左辅', quote: '会太阳昌曲左右三品之贵', verdict: '三品之贵（会照面合并照录·左辅）' },
  { star: '太阴', companion: '右弼', quote: '会太阳昌曲左右三品之贵', verdict: '三品之贵（会照面合并照录·右弼）' },
  { star: '太阴', companion: '天同', quote: '天同同文武皆宜', verdict: '文武皆宜' },
  { star: '太阴', companion: '天机', quote: '天机同闹中进身吏员立脚', verdict: '闹中进身吏员立脚' },
  { star: '贪狼', needMiao: true, needSha: '火星', quote: '贪狼入庙遇火铃武职掌大权', verdict: '武职掌大权（入庙遇火面）' },
  { star: '贪狼', needMiao: true, needSha: '铃星', quote: '贪狼入庙遇火铃武职掌大权', verdict: '武职掌大权（入庙遇铃面）' },
  { star: '贪狼', companion: '紫微', quote: '紫微同文武之职权贵非小', verdict: '文武之职权贵非小' },
  { star: '贪狼', needXian: true, quote: '陷宫贪污之官', verdict: '贪污之官（陷宫）' },
  { star: '贪狼', needShaAny: true, quote: '加羊陀空劫平常', verdict: '平常（加羊陀空劫）' },
  { star: '巨门', needMiao: true, quote: '巨门入庙武职权贵文人不耐久', verdict: '武职权贵文人不耐久（入庙）' },
  { star: '巨门', companion: '太阳', quote: '太阳同有进退', verdict: '有进退' },
  { star: '巨门', companion: '天机', dizhi: ['卯'], quote: '天机同在卯宫吉美', verdict: '吉美（天机同卯宫）' },
  { star: '巨门', companion: '天机', dizhi: ['酉'], quote: '在酉宫虽美无始终', verdict: '虽美无始终（天机同酉宫）' },
  { star: '巨门', needXian: true, quote: '陷宫遭悔吝', verdict: '遭悔吝（陷宫）' },
  { star: '巨门', needShaAny: true, quote: '加羊陀火铃空劫更不美退宫卸职', verdict: '更不美退宫卸职（加羊陀火铃空劫）' },
  { star: '天相', needMiao: true, quote: '天相入庙文武皆宜食禄千钟', verdict: '文武皆宜食禄千钟（入庙）' },
  { star: '天相', needXian: true, quote: '陷地成败', verdict: '成败（陷地）' },
  { star: '天相', companion: '紫微', quote: '紫微同权贵', verdict: '权贵' },
  { star: '天相', companion: '文昌', quote: '昌曲左右同权显荣贵', verdict: '权显荣贵（同面·文昌）' },
  { star: '天相', companion: '文曲', quote: '昌曲左右同权显荣贵', verdict: '权显荣贵（同面·文曲）' },
  { star: '天相', companion: '左辅', quote: '昌曲左右同权显荣贵', verdict: '权显荣贵（同面·左辅）' },
  { star: '天相', companion: '右弼', quote: '昌曲左右同权显荣贵', verdict: '权显荣贵（同面·右弼）' },
  { star: '天相', companion: '武曲', quote: '武曲同边夷之职', verdict: '边夷之职' },
  { star: '天相', companion: '廉贞', quote: '廉贞同峥嵘权贵', verdict: '峥嵘权贵' },
  { star: '天相', needShaAny: true, quote: '加羊陀火铃空劫有贬谪', verdict: '有贬谪（加羊陀火铃空劫）' },
  { star: '天梁', needMiaoWang: true, dizhi: ['午'], quote: '天梁庙午会左右魁钺文武之材', verdict: '文武之材（庙午）' },
  { star: '天梁', companion: '左辅', quote: '天梁庙午会左右魁钺文武之材', verdict: '文武之材（会左右面·左辅）' },
  { star: '天梁', companion: '右弼', quote: '天梁庙午会左右魁钺文武之材', verdict: '文武之材（会左右面·右弼）' },
  { star: '天梁', companion: '天魁', quote: '天梁庙午会左右魁钺文武之材', verdict: '文武之材（会魁钺面·天魁）' },
  { star: '天梁', companion: '天钺', quote: '天梁庙午会左右魁钺文武之材', verdict: '文武之材（会魁钺面·天钺）' },
  { star: '天梁', companion: '天同', quote: '天同同权贵不小', verdict: '权贵不小' },
  { star: '天梁', companion: '天机', quote: '天机同峥嵘贵显', verdict: '峥嵘贵显' },
  { star: '天梁', needShaAny: true, quote: '加羊陀火铃空劫平', verdict: '平（加羊陀火铃空劫）' },
  { star: '七杀', needMiaoWang: true, quote: '七杀庙旺武职峥嵘权贵非小不宜文人', verdict: '武职峥嵘权贵非小不宜文人（庙旺）' },
  { star: '七杀', companion: '武曲', quote: '武曲同权贵', verdict: '权贵' },
  { star: '七杀', companion: '廉贞', quote: '廉贞同功名显达', verdict: '功名显达' },
  { star: '破军', needMiaoWang: true, quote: '破军庙旺武职轩胜', verdict: '武职轩胜（庙旺）' },
  { star: '破军', companion: '武曲', needKeQuan: true, quote: '武曲同加权禄', verdict: '加权禄（武曲同）' },
  { star: '破军', companion: '文昌', quote: '文昌文曲显达', verdict: '显达（昌曲面·文昌）' },
  { star: '破军', companion: '文曲', quote: '文昌文曲显达', verdict: '显达（昌曲面·文曲）' },
  { star: '破军', needShaAny: true, quote: '加羊陀火铃平常', verdict: '平常（加羊陀火铃）' },
  { star: '破军', companion: '紫微', quote: '紫微同宫名振扬', verdict: '宫名振扬' },
  { star: '破军', companion: '廉贞', quote: '廉贞同文人不耐久胥吏最美', verdict: '文人不耐久胥吏最美' },
  { star: '文昌', starClass: 'aux', companion: '太阳', needJi: true, quote: '文昌入庙太阳同加吉科权禄文武之材', verdict: '文武之材（入庙太阳同加吉·科权禄面 needJi 近似照录）' },
  { star: '文昌', starClass: 'aux', companion: '天府', quote: '同天府文曲富贵双全', verdict: '富贵双全（天府同）' },
  { star: '文曲', starClass: 'aux', quote: '文曲庙旺文武皆宜', verdict: '文武皆宜（庙旺·aux 亮度不硬判照录）' },
  { star: '文曲', starClass: 'aux', companion: '紫微', quote: '会紫府左右近君频而执政', verdict: '近君频而执政（会照面合并照录·紫微）' },
  { star: '文曲', starClass: 'aux', companion: '天府', quote: '会紫府左右近君频而执政', verdict: '近君频而执政（会照面合并照录·天府）' },
  { star: '文曲', starClass: 'aux', companion: '左辅', quote: '会紫府左右近君频而执政', verdict: '近君频而执政（会照面合并照录·左辅）' },
  { star: '文曲', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃空劫平常', verdict: '平常（加羊陀火铃空劫）' },
  { star: '左辅', starClass: 'aux', quote: '左辅入庙文武之材武职最旺不利文人', verdict: '文武之材武职最旺不利文人（入庙·aux 亮度不硬判照录）' },
  { star: '左辅', starClass: 'aux', needJi: true, quote: '会吉星身中文武皆良', verdict: '身中文武皆良（会吉·needJi 近似）' },
  { star: '左辅', starClass: 'aux', needShaAny: true, quote: '见羊陀火铃空劫进退声名', verdict: '进退声名（见羊陀火铃空劫）' },
  { star: '右弼', starClass: 'aux', quote: '右弼宜居武职不和文人', verdict: '宜居武职不和文人' },
  { star: '右弼', starClass: 'aux', companion: '紫微', quote: '与紫府昌曲同财官双美', verdict: '财官双美（紫府昌曲面·紫微）' },
  { star: '右弼', starClass: 'aux', companion: '天府', quote: '与紫府昌曲同财官双美', verdict: '财官双美（紫府昌曲面·天府）' },
  { star: '右弼', starClass: 'aux', companion: '文昌', quote: '与紫府昌曲同财官双美', verdict: '财官双美（紫府昌曲面·文昌）' },
  { star: '右弼', starClass: 'aux', needShaAny: true, quote: '见美陀火铃空劫亦有黜降', verdict: '亦有黜降（见羊陀火铃空劫·「美」字排印照录）' },
  { star: '禄存', starClass: 'aux', needJi: true, quote: '禄存会吉文武皆良财官双美子孙爵秩诸宫为美', verdict: '文武皆良财官双美（会吉·needJi 近似）' },
  { star: '擎羊', starClass: 'sha', needJi: true, quote: '擎羊入庙最利武职同吉星权贵', verdict: '最利武职同吉星权贵（入庙·亮度面不硬判照录）' },
  { star: '陀罗', starClass: 'sha', quote: '陀罗独守平常', verdict: '独守平常' },
  { star: '陀罗', starClass: 'sha', needJi: true, quote: '加吉星亦虚名而已', verdict: '亦虚名而已（加吉星）' },
  { star: '火星', starClass: 'sha', quote: '火星晚年功名遂心早年成败', verdict: '晚年功名遂心早年成败' },
  { star: '火星', starClass: 'sha', companion: '紫微', quote: '会紫微贪狼吉', verdict: '吉（会照面合并照录·紫微）' },
  { star: '火星', starClass: 'sha', companion: '贪狼', quote: '会紫微贪狼吉', verdict: '吉（会照面合并照录·贪狼）' },
  { star: '铃星', starClass: 'sha', quote: '铃星独守旺宫吉', verdict: '独守旺宫吉（亮度面不硬判照录）' },
  { star: '铃星', starClass: 'sha', needJi: true, quote: '加诸吉星权贵', verdict: '权贵（加诸吉星）' },
];

/** B3175 官禄宫分论评估（注记级） */
export function assessGuanluFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '官禄', GUANLU_TABLE);
}

export const GUANLU_TABLE_SIZE = GUANLU_TABLE.length;

/**
 * B3174 奴仆宫分论表（@62080-62945 25 句忠实拆行）
 * 句 1 段名；句 24-25 斗君流年域登记不装=B3156 口径。
 * 排印疑讹照录：句 10「天同天一心」（疑衍文，companion 天同以「天同同末年招得」为准）；句 9「紫微同之奴婢」疑脱字照录；
 * 句 13「全，难招」逗号照录；句 3「有也怨主，会走」=「会走」排印照录。aux/sha 亮度面不硬判照录；「独守」needNoSha 近似。
 * 古籍宫名「奴仆」=引擎 ZiweiPalace.name「交友」（B3169 映射原则）。
 * 安星律定谳（B3174）：廉贞天同永不同宫（廉贞组合仅府/贪/相/杀/破/武）→删行登记；文曲 aux 无亮度→needMiao/needXian 二行删、合并照录行（B3170 复验铁律再验）。
 */
export const NUBU_TABLE: TianzhaiRow[] = [
  { star: '紫微', quote: '紫微成行得力旺主生财', verdict: '成行得力旺主生财' },
  { star: '紫微', companion: '破军', quote: '破军同先难后有招', verdict: '先难后有招' },
  { star: '紫微', companion: '天相', quote: '天相同得力', verdict: '得力' },
  { star: '紫微', needSha: '擎羊', quote: '加擎羊火铃陀罗欠力', verdict: '欠力（加擎羊面）' },
  { star: '紫微', needSha: '铃星', quote: '加擎羊火铃陀罗欠力', verdict: '欠力（加铃星面）' },
  { star: '紫微', needSha: '陀罗', quote: '加擎羊火铃陀罗欠力', verdict: '欠力（加陀罗面）' },
  { star: '紫微', needSha: '地空', quote: '加空劫招怨逃走', verdict: '招怨逃走（加空劫面）' },
  { star: '紫微', needSha: '地劫', quote: '加空劫招怨逃走', verdict: '招怨逃走（加空劫面）' },
  { star: '天机', needMiao: true, quote: '天机入庙得力', verdict: '得力（入庙）' },
  { star: '天机', needXian: true, quote: '陷空怨主', verdict: '怨主（陷空）' },
  { star: '天机', companion: '天梁', quote: '天梁同晚招', verdict: '晚招' },
  { star: '天机', companion: '太阴', quote: '太阴同欠力', verdict: '欠力' },
  { star: '天机', companion: '巨门', needJi: true, quote: '巨门加吉星有奴婢', verdict: '有奴婢（加吉星）' },
  { star: '太阳', needMiaoWang: true, quote: '太阳入庙旺主发', verdict: '旺主发（入庙旺）' },
  { star: '太阳', needXian: true, quote: '陷宫无分有也怨主会走', verdict: '无分有也怨主会走（陷宫）' },
  { star: '太阳', companion: '太阴', quote: '太阴同多招', verdict: '多招' },
  { star: '太阳', companion: '巨门', quote: '巨门同有多招怨', verdict: '多招怨' },
  { star: '太阳', needShaAny: true, quote: '加羊陀火铃奴则背主', verdict: '奴则背主（加羊陀火铃）' },
  { star: '武曲', needMiaoWang: true, quote: '武曲旺宫不少一呼百诺', verdict: '不少一呼百诺（旺宫）' },
  { star: '武曲', companion: '天府', quote: '天府同多奴多婢', verdict: '多奴多婢' },
  { star: '武曲', companion: '破军', quote: '破军同招怨会走末年有招', verdict: '招怨会走末年有招' },
  { star: '武曲', companion: '天相', quote: '天相同得力', verdict: '得力' },
  { star: '武曲', companion: '七杀', quote: '七杀同背主', verdict: '背主' },
  { star: '武曲', companion: '贪狼', quote: '贪狼同欠力', verdict: '欠力' },
  { star: '天同', quote: '天同得力旺相', verdict: '得力旺相' },
  { star: '天同', companion: '巨门', quote: '巨门先难后易', verdict: '先难后易' },
  { star: '天同', companion: '太阴', quote: '太阴同得力', verdict: '得力' },
  { star: '天同', companion: '天梁', quote: '天梁同助主', verdict: '助主' },
  { star: '天同', needShaAny: true, quote: '加羊陀火铃有背主之奴若见空劫怨主会走', verdict: '有背主之奴（加羊陀火铃）', shaVerdict: '若见空劫怨主会走' },
  { star: '廉贞', needXian: true, quote: '廉贞陷地奴背主晚年方招得', verdict: '奴背主晚年方招得（陷地）' },
  { star: '廉贞', needMiao: true, quote: '入庙一呼百诺', verdict: '一呼百诺（入庙）' },
  { star: '廉贞', companion: '贪狼', quote: '贪狼同欠力', verdict: '欠力' },
  { star: '廉贞', companion: '七杀', quote: '七杀同背主', verdict: '背主' },
  { star: '廉贞', needShaAny: true, quote: '加羊陀火铃不旺会走', verdict: '不旺会走（加羊陀火铃）' },
  { star: '天府', quote: '天府得力一呼百诺', verdict: '得力一呼百诺' },
  { star: '天府', companion: '紫微', quote: '紫微同助主天家', verdict: '助主天家' },
  { star: '天府', companion: '武曲', quote: '武曲同奴仆有', verdict: '奴仆有' },
  { star: '天府', needShaAny: true, quote: '加陀羊火铃空劫多背主逃走', verdict: '多背主逃走（加陀羊火铃空劫）' },
  { star: '太阴', needMiaoWang: true, quote: '太阴庙地得力成行', verdict: '庙地得力成行' },
  { star: '太阴', companion: '太阳', quote: '太阳同多奴多婢', verdict: '多奴多婢' },
  { star: '太阴', companion: '天机', quote: '天机同欠力', verdict: '欠力' },
  { star: '太阴', companion: '天同', quote: '天同同旺主', verdict: '旺主' },
  { star: '太阴', needShaAny: true, quote: '加羊陀火铃空劫虽有而走', verdict: '虽有而走（加羊陀火铃空劫）' },
  { star: '太阴', needXian: true, quote: '陷地全无', verdict: '全无（陷地）' },
  { star: '贪狼', quote: '贪狼初难招败主之奴', verdict: '初难招败主之奴' },
  { star: '贪狼', needXian: true, quote: '陷地全无', verdict: '全无（陷地）' },
  { star: '贪狼', companion: '廉贞', quote: '廉贞同亦少', verdict: '亦少' },
  { star: '贪狼', companion: '紫微', needShaAny: true, quote: '紫微同之奴婢加羊陀火铃空劫虽有难育', verdict: '之奴婢（紫微同·「之奴婢」疑脱字照录）', shaVerdict: '加羊陀火铃空劫虽有难育' },
  { star: '巨门', needMiao: true, quote: '巨门入庙早年不得力招是非不能久居', verdict: '早年不得力招是非不能久居（入庙）' },
  { star: '巨门', companion: '太阳', quote: '太阳同助主卫家', verdict: '助主卫家' },
  { star: '巨门', companion: '天同', quote: '天同天一心天同同末年招得', verdict: '末年招得（「天同天一心」排印疑讹照录）' },
  { star: '天相', quote: '天相末年招得', verdict: '末年招得' },
  { star: '天相', companion: '紫微', quote: '紫微同多奴多婢', verdict: '多奴多婢' },
  { star: '天相', companion: '武曲', quote: '武曲同怨主', verdict: '怨主' },
  { star: '天相', companion: '廉贞', quote: '廉贞同末年可招', verdict: '末年可招' },
  { star: '天相', needShaAny: true, quote: '加羊陀火铃空劫欠力逃走', verdict: '欠力逃走（加羊陀火铃空劫）' },
  { star: '天梁', quote: '天梁奴多旺主', verdict: '奴多旺主' },
  { star: '天梁', companion: '天同', quote: '天同同有卫家之奴', verdict: '有卫家之奴' },
  { star: '天梁', companion: '天机', quote: '天机同不一心', verdict: '不一心' },
  { star: '七杀', quote: '七杀欺主有刚强之仆多盗家财', verdict: '欺主有刚强之仆多盗家财' },
  { star: '七杀', companion: '武曲', quote: '武曲同背主廉贞欠力', verdict: '背主（武曲同·廉贞欠力面不拆照录）' },
  { star: '七杀', companion: '廉贞', quote: '武曲同背主廉贞欠力', verdict: '欠力（廉贞同）' },
  { star: '七杀', needShaAny: true, quote: '加羊陀火铃空劫全难招', verdict: '全难招（加羊陀火铃空劫）' },
  { star: '破军', needMiao: true, quote: '破军入庙得力', verdict: '得力（入庙）' },
  { star: '破军', needXian: true, quote: '陷宫招怨背主', verdict: '招怨背主（陷宫）' },
  { star: '破军', companion: '武曲', quote: '武曲同违背', verdict: '违背' },
  { star: '破军', companion: '紫微', quote: '紫微同得力', verdict: '得力' },
  { star: '破军', companion: '廉贞', quote: '廉贞同欠力', verdict: '欠力' },
  { star: '破军', needShaAny: true, quote: '加羊陀火铃空劫难招', verdict: '难招（加羊陀火铃空劫）' },
  { star: '文昌', starClass: 'aux', quote: '文昌入庙独守得力助主', verdict: '入庙独守得力助主（亮度/独守面不硬判照录）', shaVerdict: '加羊陀火铃空劫虽有背主' },
  { star: '文曲', starClass: 'aux', quote: '文曲入庙得力陷宫无分', verdict: '入庙得力陷宫无分（aux 无亮度→面不硬判照录合并）' },
  { star: '文曲', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃空劫怨主逃走', verdict: '怨主逃走（加羊陀火铃空劫）' },
  { star: '左辅', starClass: 'aux', needNoSha: true, quote: '左辅独守旺相一呼百诺', verdict: '独守旺相一呼百诺（独守面 needNoSha 近似）', shaVerdict: '加羊陀火铃空劫耗忌背主难招' },
  { star: '右弼', starClass: 'aux', needNoSha: true, quote: '右弼独守成行', verdict: '独守成行（独守面 needNoSha 近似）', shaVerdict: '加羊陀火铃空劫耗忌背主盗财而走' },
  { star: '禄存', starClass: 'aux', quote: '禄存奴仆多', verdict: '奴仆多' },
  { star: '禄存', starClass: 'aux', needJi: true, quote: '加吉星卫主起家', verdict: '卫主起家（加吉星）', shaVerdict: '见羊陀火铃耗忌欠力' },
  { star: '擎羊', starClass: 'sha', quote: '擎羊背主招怨不得力有也不长久入庙晚年方可招', verdict: '背主招怨不得力有也不长久入庙晚年方可招（亮度面不硬判照录）' },
  { star: '陀罗', starClass: 'sha', quote: '陀罗奴仆欠力怨主', verdict: '奴仆欠力怨主' },
  { star: '陀罗', starClass: 'sha', needJi: true, quote: '入庙加吉星有分', verdict: '有分（入庙加吉·亮度面不硬判照录）' },
  { star: '火星', starClass: 'sha', quote: '火星独守怨主不得力', verdict: '独守怨主不得力' },
  { star: '火星', starClass: 'sha', needJi: true, quote: '加吉星入庙可招一二', verdict: '可招一二（加吉星入庙·亮度面不硬判照录）' },
  { star: '铃星', starClass: 'sha', quote: '铃星独守不得力恨主', verdict: '独守不得力恨主' },
  { star: '铃星', starClass: 'sha', needJi: true, quote: '会吉星入庙助主卫家', verdict: '助主卫家（会吉星入庙·会照面不硬判照录）', shaVerdict: '加空劫耗忌全欠力' },
];

/** B3174 奴仆宫分论评估（古籍「奴仆」=引擎「交友」宫名，注记级） */
export function assessNubuFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '交友', NUBU_TABLE);
}

export const NUBU_TABLE_SIZE = NUBU_TABLE.length;

/**
 * B3173 迁移宫分论表（@61189-62080 24 句忠实拆行）
 * 句 24 斗君流年域登记不装=B3156 口径；「会」字面（破军句文昌文曲武曲相会优伶）三方会照 kernel 无→shaVerdict 照录标注；
 * 句 8「太阴同欠宁静」companion 自同宫安星律不可达→照录登记不装；句 7「持同紫微发福」=「同紫微发福」排印照录。
 * aux/sha 亮度面（擎羊入庙/陷地）不硬判 verdict 照录；「左右」拆行（B3169 魁钺先例）。
 */
export const QIANYI_TABLE: TianzhaiRow[] = [
  { star: '紫微', companion: '左辅', needJi: true, quote: '紫微同左右出外贵人扶持发福', verdict: '出外贵人扶持发福（同左右面·左辅）' },
  { star: '紫微', companion: '右弼', needJi: true, quote: '紫微同左右出外贵人扶持发福', verdict: '出外贵人扶持发福（同左右面·右弼）' },
  { star: '紫微', companion: '天府', quote: '天府同出入通达', verdict: '出入通达' },
  { star: '紫微', companion: '天相', quote: '天相同在外发财', verdict: '在外发财' },
  { star: '紫微', companion: '破军', quote: '破军同贵人见爱小人不足', verdict: '贵人见爱小人不足' },
  { star: '紫微', needShaAny: true, quote: '加羊陀火铃空劫在外不安静', verdict: '在外不安静（加羊陀火铃空劫）' },
  { star: '天机', quote: '天机出外遇贵居家有是非', verdict: '出外遇贵居家有是非' },
  { star: '天机', companion: '巨门', quote: '巨门同动中则吉', verdict: '动中则吉' },
  { star: '天机', companion: '天梁', quote: '天梁同出外称意', verdict: '出外称意' },
  { star: '天机', companion: '太阴', quote: '太阴同忙中吉', verdict: '忙中吉' },
  { star: '天机', needShaAny: true, quote: '加羊陀火铃在外多是非身不安静', verdict: '在外多是非身不安静（加羊陀火铃）' },
  { star: '太阳', quote: '太阳宜出外发福不耐静守', verdict: '宜出外发福不耐静守' },
  { star: '太阳', companion: '太阴', quote: '太阴同出外忙中吉', verdict: '出外忙中吉' },
  { star: '太阳', companion: '巨门', quote: '巨门劳心', verdict: '劳心' },
  { star: '太阳', needShaAny: true, quote: '加羊陀火铃空劫在外心身不清闲', verdict: '在外心身不清闲（加羊陀火铃空劫）' },
  { star: '武曲', quote: '武曲闹忙中进少不宜静守', verdict: '闹忙中进少不宜静守' },
  { star: '武曲', companion: '贪狼', quote: '贪狼同作巨商', verdict: '作巨商' },
  { star: '武曲', companion: '七杀', quote: '七杀破军同身心不得静守', verdict: '身心不得静守（七杀同）' },
  { star: '武曲', companion: '破军', quote: '七杀破军同身心不得静守', verdict: '身心不得静守（破军同）' },
  { star: '武曲', needShaAny: true, quote: '加羊陀火铃在外招是非', verdict: '在外招是非（加羊陀火铃）' },
  { star: '天同', quote: '天同出外遇贵人扶持', verdict: '出外遇贵人扶持' },
  { star: '天同', companion: '巨门', quote: '巨门同劳心', verdict: '劳心' },
  { star: '天同', companion: '太阴', quote: '太阴同辛苦', verdict: '辛苦' },
  { star: '天同', companion: '天梁', quote: '天梁同贵人见爱', verdict: '贵人见爱' },
  { star: '天同', needShaAny: true, quote: '加羊陀火铃空劫在外少遂志', verdict: '在外少遂志（加羊陀火铃空劫）' },
  { star: '廉贞', quote: '廉贞出外通达近贵在家日少', verdict: '出外通达近贵在家日少' },
  { star: '廉贞', companion: '贪狼', quote: '贪狼同闹中立脚', verdict: '闹中立脚' },
  { star: '廉贞', companion: '七杀', quote: '七杀同在外广招财', verdict: '在外广招财' },
  { star: '廉贞', companion: '天相', quote: '天相同动中则吉', verdict: '动中则吉' },
  { star: '廉贞', needShaAny: true, quote: '加羊陀并三方有凶杀死于外道', verdict: '加羊陀面验（三方有凶杀死于外道·会照面不硬判照录）' },
  { star: '天府', quote: '天府出外遇贵人扶', verdict: '出外遇贵人扶' },
  { star: '天府', companion: '紫微', quote: '持同紫微发福', verdict: '同紫微发福（排印照录）' },
  { star: '天府', companion: '廉贞', quote: '廉贞武曲闹中取财作巨商', verdict: '闹中取财作巨商（廉贞同）' },
  { star: '天府', companion: '武曲', quote: '廉贞武曲闹中取财作巨商', verdict: '闹中取财作巨商（武曲同）' },
  { star: '太阴', needMiao: true, quote: '太阴入庙出外遇贵发财', verdict: '出外遇贵发财（入庙）' },
  { star: '太阴', needXian: true, quote: '陷宫招是非', verdict: '招是非（陷宫）' },
  { star: '太阴', companion: '太阳', quote: '太阳同极美', verdict: '极美' },
  { star: '太阴', companion: '天同', needMiaoWang: true, quote: '天同同在庙旺地出外白手生财成家', verdict: '出外白手生财成家（天同同庙旺地）' },
  { star: '贪狼', quote: '贪狼独守在外劳碌闹中横进财', verdict: '独守在外劳碌闹中横进财' },
  { star: '贪狼', companion: '廉贞', needShaAny: true, quote: '廉贞同加四杀在外艰难', verdict: '在外艰难（廉贞同加四杀）' },
  { star: '贪狼', companion: '武曲', quote: '武曲同作巨商', verdict: '作巨商' },
  { star: '贪狼', needShaAny: true, quote: '加羊陀火铃空劫耗杀流年遭兵劫掠', verdict: '流年遭兵劫掠（加羊陀火铃空劫耗杀面）' },
  { star: '巨门', quote: '巨门出外劳心不安与人不足多是非', verdict: '出外劳心不安与人不足多是非', shaVerdict: '加羊陀火铃空劫愈甚' },
  { star: '天相', quote: '天相出外贵人提撕', verdict: '出外贵人提撕' },
  { star: '天相', companion: '紫微', quote: '紫微同吉利', verdict: '吉利' },
  { star: '天相', companion: '武曲', quote: '武曲同在外发财', verdict: '在外发财' },
  { star: '天相', companion: '廉贞', needShaAny: true, quote: '廉贞同加羊陀火铃招是非小人不足', verdict: '招是非小人不足（廉贞同加羊陀火铃）' },
  { star: '天梁', quote: '天梁出外近贵贵人成就', verdict: '出外近贵贵人成就' },
  { star: '天梁', companion: '天同', quote: '天同同福厚', verdict: '福厚' },
  { star: '天梁', companion: '天机', quote: '天机同艺术途中走', verdict: '艺术途中走' },
  { star: '七杀', quote: '七杀在外日多在家日少', verdict: '在外日多在家日少' },
  { star: '七杀', companion: '武曲', quote: '武曲同动中则吉', verdict: '动中则吉' },
  { star: '七杀', companion: '廉贞', quote: '廉贞同在外生财', verdict: '在外生财' },
  { star: '七杀', companion: '紫微', quote: '紫微同在外多遂志', verdict: '在外多遂志' },
  { star: '七杀', needShaAny: true, quote: '加羊陀火铃空劫又操心不宁或流荡天涯', verdict: '又操心不宁或流荡天涯（加羊陀火铃空劫）' },
  { star: '破军', quote: '破军出外劳心不宁', verdict: '出外劳心不宁' },
  { star: '破军', needMiao: true, quote: '入庙在外峥嵘', verdict: '在外峥嵘（入庙）' },
  { star: '破军', needShaAny: true, quote: '加羊陀火铃奔驰巧艺走途中', verdict: '奔驰巧艺走途中（加羊陀火铃）', shaVerdict: '加文昌文曲武曲相会优伶之人（会照面不硬判照录）' },
  { star: '文昌', starClass: 'aux', quote: '文昌出外遇贵发达小人不足', verdict: '出外遇贵发达小人不足', shaVerdict: '加羊陀火铃空劫在外欠安宁' },
  { star: '文曲', starClass: 'aux', needJi: true, quote: '文曲在外近贵加吉星得财', verdict: '在外近贵加吉星得财', shaVerdict: '加羊陀火铃少遂志' },
  { star: '左辅', starClass: 'aux', quote: '左辅动中贵人扶持发福', verdict: '动中贵人扶持发福', shaVerdict: '加羊陀火铃下人不足多招是非' },
  { star: '右弼', starClass: 'aux', quote: '右弼出外遇贵人扶持发达不宜静守', verdict: '出外遇贵人扶持发达不宜静守', shaVerdict: '加羊陀火铃空劫在外与人有争竞' },
  { star: '禄存', starClass: 'aux', quote: '禄存出外衣禄遂心', verdict: '出外衣禄遂心', shaVerdict: '会羊陀火铃空劫与人多不足意（会照面不硬判照录）' },
  { star: '擎羊', starClass: 'sha', quote: '擎羊入庙在外衣禄遂心加吉星闹中发财陷地有成下人多不足', verdict: '入庙在外衣禄遂心加吉星闹中发财陷地有成下人多不足（亮度面不硬判照录）' },
  { star: '陀罗', starClass: 'sha', needJi: true, quote: '陀罗会吉星在外遇贵得财', verdict: '会吉星在外遇贵得财（会照面不硬判照录）', shaVerdict: '陷地加羊火铃星空劫多招是非下人不足' },
  { star: '火星', starClass: 'sha', quote: '火星独守出外不安', verdict: '独守出外不安' },
  { star: '火星', starClass: 'sha', needJi: true, quote: '加吉星闹中进财', verdict: '闹中进财（加吉星）', shaVerdict: '加羊陀空劫招是非在外少遂志' },
  { star: '铃星', starClass: 'sha', needJi: true, quote: '铃星有吉星同在外吉', verdict: '有吉星同在外吉', shaVerdict: '加羊火铃空劫不足招是非' },
];

/** B3173 迁移宫分论评估（主星×宫名判据，注记级） */
export function assessQianyiFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '迁移', QIANYI_TABLE);
}

export const QIANYI_TABLE_SIZE = QIANYI_TABLE.length;

/**
 * B3172 疾厄宫分论表（@60383-61189 23 句忠实拆行）
 * 句 1 方法论（命宫+疾厄宫双看）登记不装；句 22-23 斗君流年域登记不装=B3156 口径。
 * 「独守」判据内核无→needNoSha 近似+verdict 标注；「加化忌/加忌」面 kernel 无化忌判据→verdict 照录标注；
 * 「羊铃」句=擎羊（sha）companion 铃星（allMine 三桶合集可达）；句 1 方法论与斗君不装。
 * 安星律定谳（B3172）：「如加破军血气不和」破军=主星不在 shaStars（紫相辰组合破军不可能同宫）→删行登记；「武贪陷地加四杀」武贪丑未皆「庙」needXian 永假（贪狼陷地不可能与武曲同宫）→删行登记。
 */
export const JIE_TABLE: TianzhaiRow[] = [
  { star: '紫微', quote: '紫微灾少', verdict: '灾少' },
  { star: '紫微', companion: '天府', quote: '天府同亦少', verdict: '灾少（天府同）' },
  { star: '紫微', companion: '天相', quote: '天相同皮胎劳', verdict: '皮胎劳' },
  { star: '紫微', companion: '天相', needSha: '铃星', quote: '同羊铃主有暗疾', verdict: '有暗疾（羊铃面近似·铃星）' },
  { star: '紫微', needShaAny: true, quote: '加空劫主疢疾心气疾', verdict: '主疢疾心气疾（加空劫面）' },
  { star: '天机', quote: '天机襁褓多灾', verdict: '襁褓多灾' },
  { star: '天机', needXian: true, quote: '陷地头面破相', verdict: '头面破相（陷地）' },
  { star: '天机', companion: '巨门', quote: '巨门同血气疾', verdict: '血气疾' },
  { star: '天机', companion: '天梁', quote: '天梁同下部疾', verdict: '下部疾' },
  { star: '天机', companion: '太阴', quote: '太阴同疮灾', verdict: '疮灾' },
  { star: '天机', needSha: '火星', quote: '加羊火陷宫有目疾四肢无力', verdict: '有目疾四肢无力（加羊火面·火星）' },
  { star: '太阳', quote: '太阳头风', verdict: '头风', shaVerdict: '太阴同加化忌羊陀主眼目有伤陷宫亦主目疾欠光明（化忌面不硬判照录）' },
  { star: '太阳', companion: '太阴', needShaAny: true, quote: '太阴同加化忌羊陀主眼目有伤', verdict: '主眼目有伤（太阴同加羊陀面·化忌面不硬判）' },
  { star: '太阳', needXian: true, quote: '陷宫亦主目疾欠光明', verdict: '主目疾欠光明（陷宫）' },
  { star: '武曲', quote: '武曲襁褓灾迍手足头面有伤', verdict: '襁褓灾迍手足头面有伤' },
  { star: '武曲', companion: '擎羊', quote: '羊陀同一生常有灾', verdict: '一生常有灾（羊陀面·擎羊）' },
  { star: '武曲', companion: '陀罗', quote: '羊陀同一生常有灾', verdict: '一生常有灾（羊陀面·陀罗）' },
  { star: '武曲', companion: '天相', quote: '天相同招暗疾', verdict: '招暗疾' },
  { star: '武曲', companion: '七杀', quote: '七杀同血疾', verdict: '血疾' },
  { star: '武曲', companion: '贪狼', needMiaoWang: true, quote: '贪狼同庙旺无疾', verdict: '无疾（贪狼同·庙旺）' },
  { star: '天同', needMiao: true, quote: '天同入庙灾少', verdict: '灾少（入庙）' },
  { star: '天同', companion: '巨门', quote: '巨门同心气疾', verdict: '心气疾' },
  { star: '天同', companion: '太阴', needSha: '火星', quote: '太阴同加羊火血气疾', verdict: '血气疾（太阴同加羊火面·火星）' },
  { star: '天同', companion: '天梁', needShaAny: true, quote: '天梁同加四杀心气疾', verdict: '心气疾（天梁同加四杀）' },
  { star: '廉贞', quote: '廉贞襁褓灾疮腰足之疾', verdict: '襁褓灾疮腰足之疾' },
  { star: '廉贞', needMiao: true, needJi: true, quote: '入庙加吉和平', verdict: '和平（入庙加吉）' },
  { star: '廉贞', companion: '贪狼', needXian: true, quote: '遇贪狼同陷地眼疾灾多', verdict: '眼疾灾多（贪狼同陷地）' },
  { star: '廉贞', companion: '七杀', quote: '七杀破军天府同灾少', verdict: '灾少（七杀同）' },
  { star: '廉贞', companion: '破军', quote: '七杀破军天府同灾少', verdict: '灾少（破军同）' },
  { star: '天府', quote: '天府灾少临灾有救', verdict: '灾少临灾有救' },
  { star: '天府', companion: '紫微', quote: '紫微同灾少', verdict: '灾少（紫微同）' },
  { star: '天府', needShaAny: true, quote: '加羊陀火铃空劫有疯疾', verdict: '有疯疾（加羊陀火铃空劫）' },
  { star: '天府', companion: '廉贞', needShaAny: true, quote: '廉贞同加劫杀空亡半途伤残', verdict: '半途伤残（廉贞同加劫杀空亡面）' },
  { star: '太阴', needMiaoWang: true, quote: '太阴庙旺无灾', verdict: '无灾（庙旺）' },
  { star: '太阴', needXian: true, quote: '陷地灾多主劳伤之症女人主大伤残', verdict: '灾多主劳伤之症女人主大伤残（陷地）' },
  { star: '太阴', companion: '太阳', needJi: true, quote: '若太阳同加吉美一生灾少', verdict: '一生灾少（太阳同加吉美）' },
  { star: '太阴', needShaAny: true, quote: '羊陀火铃眼目疾', verdict: '眼目疾（羊陀火铃）' },
  { star: '太阴', needSha: '地空', quote: '加空劫有疯疾', verdict: '有疯疾（加空劫面）' },
  { star: '太阴', companion: '天同', needNoMiaoWang: true, needShaAny: true, quote: '天同同加羊陀陷宫主加症同火铃多灾', verdict: '主加症（天同同加羊陀陷宫）', shaVerdict: '同火铃多灾' },
  { star: '巨门', quote: '巨门少年脓血之厄', verdict: '少年脓血之厄' },
  { star: '巨门', companion: '太阳', quote: '太阳同有头疯疽', verdict: '有头疯疽' },
  { star: '巨门', companion: '天同', quote: '天同同下部主有疯症', verdict: '下部主有疯症' },
  { star: '巨门', needSha: '火星', quote: '加羊火酒免之疾', verdict: '酒免之疾（加羊火面·火星）' },
  { star: '巨门', quote: '加忌有耳目之忧', verdict: '有耳目之忧（加忌面 kernel 无化忌判据不硬判照录）' },
  { star: '天相', quote: '天相灾少面皮黄肿血气之疾', verdict: '灾少面皮黄肿血气之疾' },
  { star: '天相', companion: '紫微', quote: '紫微同灾少', verdict: '灾少（紫微同）' },
  { star: '天相', companion: '武曲', needShaAny: true, quote: '武曲同加四杀破相', verdict: '破相（武曲同加四杀）' },
  { star: '天相', companion: '廉贞', needSha: '地劫', quote: '廉贞同加空劫手足伤', verdict: '手足伤（廉贞同加空劫面）' },
  { star: '七杀', quote: '七杀幼年多灾长主痔疾', verdict: '幼年多灾长主痔疾' },
  { star: '七杀', companion: '武曲', needShaAny: true, quote: '武曲同加四杀手足伤残', verdict: '手足伤残（武曲同加四杀）' },
  { star: '七杀', companion: '廉贞', quote: '廉贞同主目疾', verdict: '主目疾（廉贞同）' },
  { star: '七杀', needSha: '擎羊', quote: '加擎羊四肢有伤残', verdict: '四肢有伤残（加擎羊）' },
  { star: '破军', quote: '破军幼年疮癞浓血羸黄', verdict: '幼年疮癞浓血羸黄' },
  { star: '破军', companion: '武曲', quote: '武曲同目视疾', verdict: '目视疾（武曲同）' },
  { star: '破军', companion: '紫微', quote: '紫微同灾少', verdict: '灾少（紫微同）' },
  { star: '破军', companion: '廉贞', needSha: '火星', quote: '廉贞同加羊火四肢有伤残', verdict: '四肢有伤残（廉贞同加羊火面·火星）' },
  { star: '文昌', starClass: 'aux', needNoSha: true, quote: '文昌独守灾少', verdict: '灾少（独守面 needNoSha 近似）' },
  { star: '文昌', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃空劫灾多', verdict: '灾多（加羊陀火铃空劫）' },
  { star: '文昌', starClass: 'aux', needJi: true, quote: '同诸吉星一生无灾', verdict: '一生无灾（同诸吉星）' },
  { star: '文曲', starClass: 'aux', quote: '文曲灾少加吉星一世无灾', verdict: '灾少加吉星一世无灾' },
  { star: '文曲', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃空劫坐陷宫灾有', verdict: '灾有（加羊陀火铃空劫坐陷宫·陷地面不硬判照录）' },
  { star: '左辅', starClass: 'aux', needNoSha: true, quote: '左辅独守平和', verdict: '平和（独守面 needNoSha 近似）' },
  { star: '左辅', starClass: 'aux', needJi: true, quote: '加吉星灾少', verdict: '灾少（加吉星）' },
  { star: '左辅', starClass: 'aux', needShaAny: true, quote: '见羊陀火铃空劫常有灾', verdict: '常有灾（见羊陀火铃空劫）' },
  { star: '右弼', starClass: 'aux', needNoSha: true, quote: '右弼独守逢灾有救', verdict: '逢灾有救（独守面 needNoSha 近似）' },
  { star: '右弼', starClass: 'aux', needShaAny: true, quote: '见羊陀火铃空劫灾多', verdict: '灾多（见羊陀火铃空劫）' },
  { star: '禄存', starClass: 'aux', quote: '禄存少年多灾', verdict: '少年多灾' },
  { star: '禄存', starClass: 'aux', needJi: true, quote: '加吉星灾少', verdict: '灾少（加吉星）' },
  { star: '禄存', starClass: 'aux', needShaAny: true, quote: '见羊陀火铃四肢必伤残', verdict: '四肢必伤残（见羊陀火铃）', shaVerdict: '加空劫玫暗疾延生' },
  { star: '陀罗', starClass: 'sha', quote: '陀罗幼年灾磨唇齿头面有伤破方可延寿', verdict: '幼年灾磨唇齿头面有伤破方可延寿' },
  { star: '擎羊', starClass: 'sha', quote: '擎羊有头疯之症或四肢欠力头面破相延寿', verdict: '有头疯之症或四肢欠力头面破相延寿' },
  { star: '擎羊', starClass: 'sha', needJi: true, quote: '加吉星灾少', verdict: '灾少（加吉星）' },
  { star: '擎羊', starClass: 'sha', companion: '铃星', quote: '羊铃主一生灾少身体健旺伶俐', verdict: '一生灾少身体健旺伶俐（羊铃同宫）' },
];

/** B3172 疾厄宫分论评估（主星×宫名判据，注记级） */
export function assessJieFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '疾厄', JIE_TABLE);
}

export const JIE_TABLE_SIZE = JIE_TABLE.length;

/**
 * B3171 财帛宫分论表（@59339-60383 24 句忠实拆行）
 * 句 23-24 斗君流月域登记不装=B3156 口径；「耗/天空」面大耗在 miscStars 判据不可达→shaGroup 地空地劫近似+verdict 标注照录；
 * 文曲/铃星「入庙」aux/sha 亮度面不硬判 verdict 照录（BRIGHTNESS_TABLE 仅 14 主星=B3170 复验铁律）；
 * 「太阳同入庙」companion 亮度内核不查→照录不硬判；太阴天同午宫「不」归陷地面 needNoMiaoWang（B3170 复验先例）。
 */
export const CAIBO_TABLE: TianzhaiRow[] = [
  { star: '紫微', quote: '紫微丰足仓箱', verdict: '丰足仓箱', shaVerdict: '加羊陀火铃空劫不旺' },
  { star: '紫微', companion: '破军', quote: '破军同先难后易', verdict: '先难后易' },
  { star: '紫微', companion: '天相', quote: '天相同财帛蓄积', verdict: '财帛蓄积' },
  { star: '紫微', companion: '天府', quote: '天府同富足终身保守', verdict: '富足终身保守' },
  { star: '紫微', companion: '天府', needJi: true, quote: '加左右为财富之官', verdict: '为财富之官（加左右）' },
  { star: '紫微', companion: '七杀', needJi: true, quote: '七杀同加吉财帛横发', verdict: '财帛横发（加吉）' },
  { star: '天机', quote: '天机劳心费力生财', verdict: '劳心费力生财', shaVerdict: '加羊陀火铃空劫一生有成有败' },
  { star: '天机', companion: '巨门', quote: '巨门同闹中求取', verdict: '闹中求取' },
  { star: '天机', companion: '天梁', quote: '天梁同机关巧计生外财', verdict: '机关巧计生外财' },
  { star: '天机', companion: '太阴', needNoMiaoWang: true, quote: '太阴同陷宫成败', verdict: '陷宫成败（太阴同·「不」归陷地面 needNoMiaoWang）' },
  { star: '太阳', needMiao: true, quote: '太阳入庙丰足', verdict: '丰足（入庙）' },
  { star: '太阳', needXian: true, quote: '陷宫劳碌不遂', verdict: '劳碌不遂（陷宫）' },
  { star: '太阳', companion: '太阴', needJi: true, quote: '太阴同加左右吉星发财不小', verdict: '发财不小（加左右吉星）' },
  { star: '太阳', companion: '禄存', quote: '禄存同操心得财玫大富', verdict: '操心得财玫大富' },
  { star: '太阳', companion: '巨门', quote: '巨门同早年成败中未充盈', verdict: '早年成败中未充盈' },
  { star: '武曲', needJi: true, quote: '武曲丰足化吉有巨万家资', verdict: '丰足化吉有巨万家资（化吉）', shaVerdict: '无吉加闹中进财加羊陀火铃不聚极怕空亡' },
  { star: '武曲', companion: '破军', quote: '破军同东来西去先无后有', verdict: '东来西去先无后有' },
  { star: '武曲', companion: '天相', quote: '天相同财帛丰盈遇贵生财成家', verdict: '财帛丰盈遇贵生财成家' },
  { star: '武曲', companion: '七杀', quote: '七杀同白手生财成家', verdict: '白手生财成家' },
  { star: '武曲', companion: '贪狼', quote: '贪狼同三十年后方发财', verdict: '三十年后方发财' },
  { star: '武曲', needShaAny: true, quote: '加羊陀火铃不聚极怕空亡', verdict: '不聚极怕空亡（加羊陀火铃）' },
  { star: '天同', quote: '天同白手生财晚发', verdict: '白手生财晚发' },
  { star: '天同', companion: '巨门', quote: '巨门同财气进退', verdict: '财气进退' },
  { star: '天同', companion: '天梁', quote: '天梁同财大旺', verdict: '财大旺' },
  { star: '天同', needShaAny: true, quote: '加四杀空劫或九流人生财成家', verdict: '九流人生财成家（加四杀空劫面）' },
  { star: '廉贞', dizhi: ['申', '寅'], quote: '廉贞在申寅宫闹中生财', verdict: '闹中生财（申寅宫）' },
  { star: '廉贞', needXian: true, quote: '陷宫先难后易', verdict: '先难后易（陷宫）' },
  { star: '廉贞', companion: '贪狼', quote: '贪狼生横发横破', verdict: '生横发横破' },
  { star: '廉贞', needSha: '火星', quote: '见羊火极生横进之财', verdict: '生横进之财（见羊火）' },
  { star: '廉贞', companion: '七杀', quote: '七杀同闹中取', verdict: '闹中取' },
  { star: '廉贞', companion: '天相', quote: '天相同富足仓箱', verdict: '富足仓箱' },
  { star: '廉贞', needShaAny: true, quote: '如耗劫天空常在官府中破财', verdict: '常在官府中破财（耗劫天空面·shaGroup 地空地劫近似标注）' },
  { star: '天府', quote: '天府富足', verdict: '富足', shaVerdict: '见羊陀火铃空劫有成败' },
  { star: '天府', companion: '紫微', quote: '紫微同巨积', verdict: '巨积' },
  { star: '天府', companion: '廉贞', needKeQuan: true, quote: '廉贞武曲同加权禄为富奢翁', verdict: '为富奢翁（加权禄面 needKeQuan 近似）' },
  { star: '太阴', needMiao: true, quote: '太阴入庙富足仓箱', verdict: '富足仓箱（入庙）' },
  { star: '太阴', needXian: true, quote: '陷宫成败不聚', verdict: '成败不聚（陷宫）' },
  { star: '太阴', companion: '太阳', quote: '太阳同先少后多', verdict: '先少后多' },
  { star: '太阴', companion: '天机', quote: '天机同白手生财成家', verdict: '白手生财成家' },
  { star: '太阴', companion: '天同', quote: '天同同财旺生身', verdict: '财旺生身' },
  { star: '太阴', companion: '禄存', needJi: true, quote: '禄存兼左右同主大富', verdict: '主大富（禄存兼左右）' },
  { star: '贪狼', needMiaoWang: true, quote: '贪狼庙旺横发', verdict: '横发（庙旺）' },
  { star: '贪狼', needXian: true, quote: '陷地贫穷', verdict: '贫穷（陷地）' },
  { star: '贪狼', companion: '紫微', quote: '紫微同守现成家计自后更丰盈', verdict: '守现成家计自后更丰盈' },
  { star: '贪狼', needSha: '火星', quote: '见火星三十年前成败三十年后横发', verdict: '三十年前成败三十年后横发（见火星）' },
  { star: '巨门', quote: '巨门白手生财成家宜闹中取气高之人横破', verdict: '白手生财成家宜闹中取气高之人横破', shaVerdict: '加羊陀火铃空劫破财多端' },
  { star: '巨门', companion: '太阳', quote: '太阳同入庙守见成家计', verdict: '入庙守见成家计（太阳亮度不硬判照录）' },
  { star: '巨门', companion: '天机', quote: '天机同财气生身所作不一', verdict: '财气生身所作不一' },
  { star: '巨门', companion: '天同', quote: '天同同白手成家九流人吉', verdict: '白手成家九流人吉' },
  { star: '天相', quote: '天相富足', verdict: '富足' },
  { star: '天相', companion: '紫微', quote: '紫微同财气横进', verdict: '财气横进' },
  { star: '天相', companion: '武曲', needShaAny: true, quote: '武曲同加四杀百工生财', verdict: '百工生财（加四杀）' },
  { star: '天相', companion: '廉贞', quote: '廉贞同商贾生财', verdict: '商贾生财' },
  { star: '天相', needShaAny: true, quote: '加羊陀火铃空劫耗忌成败无积聚', verdict: '成败无积聚（加羊陀火铃空劫耗忌）' },
  { star: '天梁', needMiao: true, quote: '天梁富足入庙上等富贵', verdict: '富足入庙上等富贵（入庙）' },
  { star: '天梁', needXian: true, quote: '陷宫辛勤求财度日', verdict: '辛勤求财度日（陷宫）' },
  { star: '天梁', companion: '天同', quote: '天同同白手生财胜祖', verdict: '白手生财胜祖' },
  { star: '天梁', companion: '天机', quote: '天机同劳心用力发财不多更改方见成家', verdict: '劳心用力发财不多更改方见成家' },
  { star: '天梁', needShaAny: true, quote: '加羊陀火铃空劫先难后易仅足度日', verdict: '先难后易仅足度日（加羊陀火铃空劫）' },
  { star: '破军', dizhi: ['子', '午'], quote: '破军在子午宫多有金银宝贝蓄积', verdict: '多有金银宝贝蓄积（子午宫）' },
  { star: '破军', dizhi: ['辰', '戌'], quote: '辰戌旺宫亦财盛', verdict: '亦财盛（辰戌宫）' },
  { star: '破军', needXian: true, quote: '陷宫破不祖聚', verdict: '破不祖聚（陷宫）' },
  { star: '破军', companion: '武曲', dizhi: ['巳', '亥'], quote: '武曲同守巳亥宫东来西去', verdict: '东来西去（武曲同·巳亥宫）' },
  { star: '破军', companion: '紫微', quote: '紫微同先去后生', verdict: '先去后生' },
  { star: '破军', companion: '廉贞', quote: '廉贞同劳碌生财先难后遂', verdict: '劳碌生财先难后遂', shaVerdict: '加空劫极贫' },
  { star: '文昌', starClass: 'aux', quote: '文昌富足仓箱', verdict: '富足仓箱', shaVerdict: '陷地将同陀火铃空败寒儒辈（不硬判照录）' },
  { star: '文昌', starClass: 'aux', needJi: true, quote: '加吉星财气旺', verdict: '财气旺（加吉星）' },
  { star: '文昌', starClass: 'aux', companion: '巨门', quote: '巨门同富', verdict: '富（巨门同）' },
  { star: '文曲', starClass: 'aux', quote: '文曲入庙富足', verdict: '入庙富足（不硬判照录）', shaVerdict: '加羊陀火铃空劫家忌东来西去成败不遂' },
  { star: '文曲', starClass: 'aux', needJi: true, quote: '加吉星得贵人财', verdict: '得贵人财（加吉星）' },
  { star: '左辅', starClass: 'aux', quote: '左辅右弼诸宫富足', verdict: '诸宫富足', shaVerdict: '加羊陀火铃空劫耗忌主成败而不聚' },
  { star: '右弼', starClass: 'aux', quote: '左辅右弼诸宫富足', verdict: '诸宫富足', shaVerdict: '加羊陀火铃空劫耗忌主成败而不聚' },
  { star: '左辅', starClass: 'aux', needJi: true, quote: '会诸吉星得贵人财', verdict: '得贵人财（会诸吉星）' },
  { star: '右弼', starClass: 'aux', needJi: true, quote: '会诸吉星得贵人财', verdict: '得贵人财（会诸吉星）' },
  { star: '禄存', starClass: 'aux', quote: '禄存富足仓箱堆金积玉', verdict: '富足仓箱堆金积玉' },
  { star: '禄存', starClass: 'aux', needJi: true, quote: '加吉美不待劳而财自加', verdict: '不待劳而财自加（加吉美）', shaVerdict: '羊陀火铃空劫耗忌先无后有' },
  { star: '擎羊', starClass: 'sha', dizhi: ['辰', '戌', '丑', '未'], quote: '擎羊辰戌丑未宫闹中生财', verdict: '闹中生财（辰戌丑未宫）' },
  { star: '擎羊', starClass: 'sha', quote: '陷地破祖不聚终不能发达只鱼盐污垢中生财', verdict: '陷地破祖不聚终不能发达只鱼盐污垢中生财（不硬判照录）' },
  { star: '陀罗', starClass: 'sha', quote: '陀罗闹中生财陷宫辛勤求财度日', verdict: '闹中生财陷宫辛勤求财度日（不硬判照录）', shaVerdict: '加空劫东来西去' },
  { star: '火星', starClass: 'sha', quote: '火星独守横发横破陷宫辛勤', verdict: '独守横发横破陷宫辛勤（不硬判照录）' },
  { star: '火星', starClass: 'sha', needJi: true, quote: '加吉星财多遂志', verdict: '财多遂志（加吉星）' },
  { star: '铃星', starClass: 'sha', quote: '铃星入庙独守横发陷地孤寒辛苦度日', verdict: '入庙独守横发陷地孤寒辛苦度日（不硬判照录）' },
  { star: '天魁', starClass: 'aux', quote: '魁钺主清高中生财一生遂意', verdict: '主清高中生财一生遂意' },
  { star: '天钺', starClass: 'aux', quote: '魁钺主清高中生财一生遂意', verdict: '主清高中生财一生遂意' },
];

/** B3171 财帛宫分论评估（主星×宫名判据，注记级） */
export function assessCaiboFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '财帛', CAIBO_TABLE);
}

export const CAIBO_TABLE_SIZE = CAIBO_TABLE.length;

/**
 * B3170 子女宫分论表（@58063-59339 33 句忠实拆行）
 * 句 1-9 方法论 9 句（本宫星宿/对宫冲刑/三方四正南北斗/太阳阳宫太阴阴宫/刑杀无制绝祀/日夜生太阴太阳）=三方四正与日夜生判据内核无→登记不装；
 * 句 33 斗君流年域登记不装=B3156 口径。对宫吉星冲面（羊陀句 29/铃星句 31）内核仅同宫判据→照录不硬判。
 * 「入庙二入」=原文讹字（二人）照录；破军「见羊陀相生有制无制见空劫火陀少子」整句 shaVerdict 照录。
 * aux 亮度不可判定谳（B3170 复验）：文曲不在 BRIGHTNESS_TABLE（getBrightness 兜底「平」）→「庙旺有四人/陷地有二三人」两行 0 触达删除登记不装；「天同同五人庙地无克陷宫有克」同句在天同/太阴双视角重复实装勘误合并为一行，且同阴组合安星律仅午宫、太阴午亮度「不」非「陷」→判据改 needNoMiaoWang（非庙旺面，B3166 先例），太阴视角 MW/X 两行不可达删除。
 * 安星律定谳（B3170）：「天梁同在寅宫/守在申宫」面机梁同宫引擎安星律仅戌（24 组合全集）→寅/申二行 0 触达删除登记不装（B3165 先例）。
 */
export const ZINV_TABLE: TianzhaiRow[] = [
  { star: '紫微', needMiaoWang: true, quote: '紫微庙旺男三女二', verdict: '男三女二（庙旺）', shaVerdict: '加羊陀火铃空劫只一双不然偏室生者多或招祀子居长' },
  { star: '紫微', needJi: true, quote: '加左右昌曲有五人', verdict: '有五人（加左右昌曲）' },
  { star: '紫微', companion: '破军', quote: '破军同三人', verdict: '三人' },
  { star: '紫微', companion: '天府', needJi: true, quote: '天府同加吉星四五人', verdict: '四五人（加吉星）' },
  { star: '紫微', companion: '天府', needJi: true, quote: '加昌曲左右有贵子', verdict: '有贵子（加昌曲左右）' },
  { star: '天机', needMiaoWang: true, quote: '天机庙旺二人或庶生多', verdict: '二人或庶生多（庙旺）' },
  { star: '天机', companion: '巨门', quote: '巨门一人', verdict: '一人' },
  { star: '天机', companion: '太阴', quote: '太阴同二三人', verdict: '二三人', shaVerdict: '加羊陀火铃空劫全无子' },
  { star: '太阳', needMiao: true, quote: '太阳入庙男三女二晚子贵', verdict: '男三女二晚子贵（入庙）' },
  { star: '太阳', companion: '巨门', quote: '巨门同三人', verdict: '三人' },
  { star: '太阳', companion: '太阴', quote: '太阴同五人', verdict: '五人' },
  { star: '太阳', needXian: true, quote: '陷地有三子不成盖', verdict: '有三子不成盖（陷地）', shaVerdict: '再加羊陀火铃空劫止留一子送终' },
  { star: '武曲', quote: '武曲主一子或成至生者多', verdict: '主一子或成至生者多' },
  { star: '武曲', companion: '破军', quote: '破军同主刑止有一人', verdict: '主刑止有一人', shaVerdict: '加羊陀火铃空劫绝祀' },
  { star: '武曲', companion: '贪狼', quote: '贪狼晚招二子', verdict: '晚招二子' },
  { star: '武曲', companion: '天相', quote: '天相同先招外子后亲生一子', verdict: '先招外子后亲生一子' },
  { star: '武曲', companion: '七杀', quote: '七杀同主孤或伤残之子', verdict: '主孤或伤残之子' },
  { star: '天同', needMiaoWang: true, quote: '天同庙旺五子有贵', verdict: '五子有贵（庙旺）' },
  { star: '天同', companion: '巨门', quote: '巨门同三人', verdict: '三人' },
  { star: '天同', companion: '太阴', quote: '太阴同五人', verdict: '五人' },
  { star: '天同', companion: '太阴', dizhi: ['午'], needNoMiaoWang: true, quote: '天同同五人庙地无克陷宫有克在午宫陷地减半', verdict: '减半有克（太阴同·午宫陷地·亮度「不」归陷地面 needNoMiaoWang）' },
  { star: '天同', companion: '天梁', quote: '天梁同先女后男有二子', verdict: '先女后男有二子' },
  { star: '天同', companion: '天梁', dizhi: ['申'], quote: '守在申宫只可留一子送终', verdict: '只可留一子送终（申宫）' },
  { star: '天同', companion: '天梁', dizhi: ['寅'], needJi: true, quote: '在寅宫加吉星有三子', verdict: '有三子（寅宫加吉星）' },
  { star: '天同', needShaAny: true, quote: '加羊陀火铃空劫见刑克子少送终', verdict: '见刑克子少送终（加羊陀火铃空劫）' },
  { star: '廉贞', quote: '廉贞一人', verdict: '一人' },
  { star: '廉贞', companion: '天府', quote: '天府同主贵子三人', verdict: '主贵子三人' },
  { star: '廉贞', companion: '贪狼', quote: '贪狼同主孤', verdict: '主孤' },
  { star: '廉贞', companion: '破军', quote: '破军同主孤', verdict: '主孤' },
  { star: '廉贞', companion: '七杀', quote: '七杀同主孤', verdict: '主孤' },
  { star: '廉贞', needShaAny: true, quote: '再加羊陀火铃空劫全无', verdict: '全无（再加羊陀火铃空劫）' },
  { star: '廉贞', companion: '天相', quote: '天相同有二子', verdict: '有二子' },
  { star: '天府', quote: '天府五人', verdict: '五人', shaVerdict: '加羊陀火铃空劫止三人' },
  { star: '天府', companion: '武曲', quote: '武曲同二人', verdict: '二人' },
  { star: '天府', companion: '紫微', quote: '紫微同四五人', verdict: '四五人' },
  { star: '天府', companion: '廉贞', quote: '廉贞同三人', verdict: '三人' },
  { star: '太阴', quote: '太阴女三男二先女后男', verdict: '女三男二先女后男' },
  { star: '太阴', needMiaoWang: true, quote: '庙旺有贵子', verdict: '有贵子（庙旺）' },
  { star: '太阴', needXian: true, quote: '陷地减半招软弱之子或虚花不成器', verdict: '减半招软弱之子或虚花不成器（陷地）' },
  { star: '太阴', companion: '太阳', quote: '太阳同五人', verdict: '五人' },
  { star: '太阴', companion: '天机', quote: '天机同二人', verdict: '二人' },
  { star: '太阴', needShaAny: true, quote: '加羊陀火铃空劫子少', verdict: '子少（加羊陀火铃空劫）' },
  { star: '贪狼', needMiaoWang: true, quote: '贪狼庙旺二人早有刑克', verdict: '二人早有刑克（庙旺）' },
  { star: '贪狼', companion: '紫微', quote: '紫微同二人', verdict: '二人' },
  { star: '贪狼', companion: '廉贞', quote: '廉贞同子少如占星二人', verdict: '子少如占星二人' },
  { star: '贪狼', companion: '武曲', quote: '武曲同三人先难后易', verdict: '三人先难后易' },
  { star: '巨门', needMiao: true, quote: '巨门入庙二入先难后易', verdict: '二入先难后易（入庙·原文「二入」照录）' },
  { star: '巨门', companion: '太阳', quote: '太阳同居一二子易养', verdict: '居一二子易养', shaVerdict: '加羊陀火铃子少' },
  { star: '巨门', companion: '天机', needJi: true, quote: '天机同一人有吉星同二人', verdict: '一人有吉星同二人' },
  { star: '巨门', needShaAny: true, quote: '加空劫全无', verdict: '全无（加空劫）' },
  { star: '天相', needNoSha: true, quote: '天相无羊陀火铃同有二子成器', verdict: '有二子成器（无羊陀火铃）' },
  { star: '天相', needShaAny: true, quote: '有杀先招祀子居长亲生一二子', verdict: '先招祀子居长亲生一二子（有杀）' },
  { star: '天相', companion: '紫微', needJi: true, quote: '紫微同如昌曲左右有三四人', verdict: '有三四人（紫微同昌曲左右）' },
  { star: '天相', companion: '武曲', quote: '武曲同有三人', verdict: '有三人' },
  { star: '天相', needShaAny: true, quote: '见羊陀火铃空劫必克宜偏室生', verdict: '必克宜偏室生（见羊陀火铃空劫）' },
  { star: '天梁', needMiaoWang: true, quote: '天梁庙旺二人', verdict: '二人（庙旺）', shaVerdict: '加羊陀火铃空劫早克' },
  { star: '天梁', companion: '天同', needJi: true, quote: '天同同加昌曲左右吉星有三人', verdict: '有三人（天同同加昌曲左右吉星）' },
  { star: '天梁', companion: '天机', quote: '天机同有二人', verdict: '有二人', shaVerdict: '加羊陀火铃空劫全无' },
  { star: '七杀', quote: '七杀主孤一人之分', verdict: '主孤一人之分' },
  { star: '七杀', companion: '紫微', needJi: true, quote: '紫微同再吉星有三人', verdict: '有三人（紫微同再吉星）', shaVerdict: '见羊陀火铃空劫全无纵有不成器必强横败家之子' },
  { star: '破军', needMiao: true, quote: '破军入庙三人刚强之子', verdict: '三人刚强之子（入庙）' },
  { star: '破军', companion: '紫微', quote: '紫微同三人', verdict: '三人' },
  { star: '破军', companion: '武曲', needJi: true, quote: '武曲同加昌曲左右有三人', verdict: '有三人（武曲同加昌曲左右）' },
  { star: '破军', companion: '廉贞', quote: '廉贞同一人', verdict: '一人', shaVerdict: '见羊陀相生有制无制见空劫火陀少子' },
  { star: '左辅', starClass: 'aux', quote: '左辅单居男三女一', verdict: '男三女一' },
  { star: '左辅', starClass: 'aux', companion: '紫微', quote: '见紫微天府诸吉星主贵子', verdict: '主贵子（见紫微）' },
  { star: '左辅', starClass: 'aux', companion: '天府', quote: '见紫微天府诸吉星主贵子', verdict: '主贵子（见天府）' },
  { star: '左辅', starClass: 'aux', needShaAny: true, quote: '见破杀羊陀火铃空劫止二人有也不成器', verdict: '止二人有也不成器（见破杀羊陀火铃空劫）' },
  { star: '右弼', starClass: 'aux', quote: '右弼三人加吉星有贵子', verdict: '三人加吉星有贵子', shaVerdict: '见羊陀火铃空劫减半' },
  { star: '文昌', starClass: 'aux', quote: '文昌三人加吉星更多', verdict: '三人加吉星更多', shaVerdict: '有擎陀火铃空劫只可一子之分' },
  { star: '文曲', starClass: 'aux', needShaAny: true, quote: '加擎羊罗陀火铃子少', verdict: '子少（加擎羊罗陀火铃）' },
  { star: '禄存', starClass: 'aux', quote: '禄存主孤宜庶出一螟蛉之子', verdict: '主孤宜庶出一螟蛉之子' },
  { star: '禄存', starClass: 'aux', needJi: true, quote: '加吉星有一人', verdict: '有一人（加吉星）', shaVerdict: '加火星诸杀孤刑' },
  { star: '擎羊', starClass: 'sha', quote: '羊陀陷宫孤单', verdict: '陷宫孤单（不硬判照录）', shaVerdict: '见耗杀忌在本宫绝嗣' },
  { star: '陀罗', starClass: 'sha', quote: '羊陀陷宫孤单', verdict: '陷宫孤单（不硬判照录）', shaVerdict: '见耗杀忌在本宫绝嗣' },
  { star: '擎羊', starClass: 'sha', needJi: true, quote: '加吉星庙旺有一人对宫有吉星多无杀冲亦有三四人', verdict: '有一人（加吉星·对宫冲面不硬判照录）' },
  { star: '陀罗', starClass: 'sha', needJi: true, quote: '加吉星庙旺有一人对宫有吉星多无杀冲亦有三四人', verdict: '有一人（加吉星·对宫冲面不硬判照录）' },
  { star: '火星', starClass: 'sha', needJi: true, quote: '火星逢吉同不孤', verdict: '逢吉同不孤（加吉）', shaVerdict: '陷宫加杀刑伤' },
  { star: '铃星', starClass: 'sha', quote: '铃星独守孤单', verdict: '独守孤单' },
  { star: '铃星', starClass: 'sha', needJi: true, quote: '加吉星入庙可许庶出看对宫吉多二三人', verdict: '可许庶出（加吉星·对宫面不硬判照录）' },
  { star: '天魁', starClass: 'aux', quote: '魁钺单守主有贵子', verdict: '主有贵子' },
  { star: '天钺', starClass: 'aux', quote: '魁钺单守主有贵子', verdict: '主有贵子' },
];

/** B3170 子女宫分论评估（主星×宫名判据，注记级） */
export function assessZinvFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '子女', ZINV_TABLE);
}

export const ZINV_TABLE_SIZE = ZINV_TABLE.length;

/**
 * B3169 妻妾宫分论表（@57147-58063 22 句忠实拆行；古籍段名「妻妾」=引擎宫名「夫妻」，gong 参数用引擎名）
 * 句 22 斗君流年域登记不装=B3156 口径；句 3「遇耗非礼成婚」大耗在 miscStars 非 shaStars 判据不可达登记不装。
 * 文曲「会太阴」为三方会照（内核 companion 仅同宫）→照录不硬判；魁钺/羊陀/火铃/左辅右弼拆两行=B3167 先例。
 * 羊陀火铃入庙陷地亮度面不硬判（aux/sha 无亮度表=B3166 先例），verdict 照录原文并标注。
 */
export const QIQIE_TABLE: TianzhaiRow[] = [
  { star: '紫微', quote: '紫微晚聘谐老性刚', verdict: '晚聘谐老性刚' },
  { star: '紫微', companion: '天府', quote: '天府同谐老', verdict: '谐老' },
  { star: '紫微', companion: '天相', quote: '天相同年少', verdict: '年少' },
  { star: '紫微', companion: '破军', quote: '破军同刑剋', verdict: '刑剋', shaVerdict: '加羊陀火铃亦刑' },
  { star: '紫微', companion: '贪狼', needJi: true, quote: '贪狼同有吉星免刑', verdict: '有吉星免刑' },
  { star: '天机', quote: '天机宜年少刚强之妻可配夫宜长', verdict: '宜年少刚强之妻可配夫宜长', shaVerdict: '加羊陀火铃主生离晚娶吉' },
  { star: '天机', companion: '天梁', quote: '天梁同宜年长', verdict: '宜年长' },
  { star: '天机', companion: '太阴', quote: '太阴同内助美容', verdict: '内助美容' },
  { star: '太阳', needMiaoWang: true, quote: '太阳庙旺迟娶吉早娶克因妻得贵', verdict: '迟娶吉早娶克因妻得贵（庙旺）' },
  { star: '太阳', companion: '天梁', needJi: true, quote: '与天梁同加左右招贤明之妻', verdict: '招贤明之妻（加左右）' },
  { star: '太阳', companion: '太阴', quote: '太阴同内助', verdict: '内助' },
  { star: '太阳', companion: '巨门', needNoSha: true, quote: '巨门同无羊陀火铃空劫不克', verdict: '不克（无羊陀火铃空劫）' },
  { star: '太阳', companion: '巨门', needShaAny: true, quote: '有此四杀反空劫定克', verdict: '定克（有此四杀反空劫）' },
  { star: '武曲', quote: '武曲背克宜迟娶同年夫妇也相当', verdict: '背克宜迟娶同年夫妇也相当' },
  { star: '武曲', needJi: true, quote: '加吉星因妻得财', verdict: '因妻得财（加吉星）' },
  { star: '武曲', companion: '贪狼', quote: '贪狼同招迟无刑', verdict: '招迟无刑' },
  { star: '武曲', companion: '七杀', quote: '七杀同克二三妻', verdict: '克二三妻' },
  { star: '武曲', needShaAny: true, quote: '加羊陀火铃空劫更克', verdict: '更克（加羊陀火铃空劫）' },
  { star: '天同', quote: '天同迟娶谐老夫宜长妻宜少', verdict: '迟娶谐老夫宜长妻宜少', shaVerdict: '加四杀欠和生离' },
  { star: '天同', companion: '巨门', quote: '巨门同加四杀亦克', verdict: '加四杀亦克' },
  { star: '天同', companion: '太阴', quote: '太阴同助美容', verdict: '助美容' },
  { star: '天同', companion: '天梁', quote: '天梁同极美夫妇', verdict: '极美夫妇' },
  { star: '廉贞', quote: '廉贞三度作新郎', verdict: '三度作新郎' },
  { star: '廉贞', companion: '贪狼', quote: '即贪狼同愈克', verdict: '愈克' },
  { star: '廉贞', companion: '七杀', quote: '七杀同亦刑且欠和', verdict: '亦刑且欠和' },
  { star: '廉贞', needShaAny: true, quote: '加羊陀火铃主生离', verdict: '主生离（加羊陀火铃）' },
  { star: '廉贞', companion: '天府', quote: '府谐老性刚者无克', verdict: '谐老性刚者无克' },
  { star: '天府', quote: '天府相生宠爱夫主贵', verdict: '相生宠爱夫主贵', shaVerdict: '见羊陀火铃空劫迟娶免刑晚娶得谐老' },
  { star: '太阴', needMiao: true, quote: '太阴入庙男女皆贵美夫妇', verdict: '男女皆贵美夫妇（入庙）' },
  { star: '太阴', needJi: true, quote: '加昌曲极美', verdict: '极美（加昌曲）' },
  { star: '太阴', needShaAny: true, quote: '加羊陀火铃空劫耗忌不克主生离', verdict: '不克主生离（加羊陀火铃空劫耗忌）' },
  { star: '太阴', companion: '太阳', quote: '太阳同谐老', verdict: '谐老' },
  { star: '太阴', companion: '天机', quote: '天机同美好宜少年', verdict: '美好宜少年' },
  { star: '贪狼', quote: '贪狼男女不得美三次作新郎', verdict: '男女不得美三次作新郎' },
  { star: '贪狼', needMiao: true, quote: '入庙宜迟娶', verdict: '宜迟娶（入庙）' },
  { star: '贪狼', companion: '廉贞', quote: '廉贞同主克', verdict: '主克' },
  { star: '贪狼', needShaAny: true, quote: '加羊陀火铃主生离', verdict: '主生离（加羊陀火铃）' },
  { star: '贪狼', companion: '紫微', quote: '紫微同年长方可对', verdict: '年长方可对' },
  { star: '巨门', quote: '巨门宜年长定克欠和', verdict: '宜年长定克欠和' },
  { star: '巨门', companion: '太阳', needNoSha: true, quote: '太阳同无四杀加谐老', verdict: '谐老（无四杀加）' },
  { star: '巨门', companion: '天机', quote: '天机同内助美貌', verdict: '内助美貌' },
  { star: '巨门', companion: '天同', quote: '天同同性聪之妻并头', verdict: '性聪之妻并头' },
  { star: '巨门', needShaAny: true, quote: '加羊陀火铃空劫定克二妻或主生离', verdict: '定克二妻或主生离（加羊陀火铃空劫）' },
  { star: '天相', quote: '天相貌美贤淑夫宜年长亲上成亲', verdict: '貌美贤淑夫宜年长亲上成亲' },
  { star: '天相', companion: '紫微', quote: '紫微同谐老', verdict: '谐老' },
  { star: '天相', companion: '武曲', quote: '武曲少和', verdict: '少和' },
  { star: '天相', companion: '廉贞', needMiao: true, quote: '廉贞同入庙免刑', verdict: '入庙免刑' },
  { star: '天相', needShaAny: true, quote: '加羊陀火铃空劫刑克', verdict: '刑克（加羊陀火铃空劫）' },
  { star: '天梁', quote: '天梁妻宜大美容', verdict: '妻宜大美容' },
  { star: '天梁', companion: '天同', quote: '天同同和气', verdict: '和气' },
  { star: '天梁', companion: '天机', quote: '天机招美淑', verdict: '招美淑' },
  { star: '天梁', needShaAny: true, quote: '加羊陀火铃空劫朵不和顺', verdict: '不和顺（加羊陀火铃空劫）' },
  { star: '七杀', quote: '七杀早克', verdict: '早克' },
  { star: '七杀', companion: '武曲', quote: '武曲同亦克或迟娶免刑', verdict: '亦克或迟娶免刑' },
  { star: '七杀', companion: '廉贞', quote: '廉贞主生离', verdict: '主生离' },
  { star: '七杀', needShaAny: true, quote: '加羊陀火铃空劫克三妻', verdict: '克三妻（加羊陀火铃空劫）' },
  { star: '破军', quote: '破军男女俱克别聚主生离', verdict: '男女俱克别聚主生离' },
  { star: '破军', companion: '武曲', quote: '武曲同克三', verdict: '克三' },
  { star: '破军', companion: '廉贞', quote: '廉贞亦克且欠和', verdict: '亦克且欠和' },
  { star: '破军', companion: '紫微', quote: '紫微同宜年长之妻', verdict: '宜年长之妻' },
  { star: '文昌', starClass: 'aux', quote: '文昌妻少内助聪明', verdict: '妻少内助聪明', shaVerdict: '加羊陀火铃空劫深忌' },
  { star: '文昌', starClass: 'aux', companion: '天机', quote: '天机太阴同主美容不宜陷地', verdict: '主美容不宜陷地（天机同）' },
  { star: '文昌', starClass: 'aux', companion: '太阴', quote: '天机太阴同主美容不宜陷地', verdict: '主美容不宜陷地（太阴同）' },
  { star: '文曲', starClass: 'aux', quote: '文曲相生会太阴诸吉星谐老', verdict: '相生会太阴诸吉星谐老（会照面不硬判）' },
  { star: '文曲', starClass: 'aux', companion: '文昌', quote: '同昌曲妻妾多', verdict: '妻妾多（同昌曲）' },
  { star: '文曲', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃空劫忌星有克', verdict: '有克（加羊陀火铃空劫忌星）' },
  { star: '禄存', starClass: 'aux', quote: '禄存相生无克妻宜年少并头迟娶者', verdict: '相生无克妻宜年少并头迟娶者', shaVerdict: '加羊陀火铃空劫见截路空亡孤单' },
  { star: '左辅', starClass: 'aux', quote: '左辅右弼谐老', verdict: '谐老', shaVerdict: '加羊陀火铃空劫贪廉同宜年长刚强之妻' },
  { star: '右弼', starClass: 'aux', quote: '左辅右弼谐老', verdict: '谐老', shaVerdict: '加羊陀火铃空劫贪廉同宜年长刚强之妻' },
  { star: '擎羊', starClass: 'sha', quote: '羊陀入庙加吉星迟娶免刑或久和', verdict: '迟娶免刑或久和（入庙加吉·不硬判）', shaVerdict: '陷地早克加日月巨机火铃武杀主生离（不硬判照录）' },
  { star: '陀罗', starClass: 'sha', quote: '羊陀入庙加吉星迟娶免刑或久和', verdict: '迟娶免刑或久和（入庙加吉·不硬判）', shaVerdict: '陷地早克加日月巨机火铃武杀主生离（不硬判照录）' },
  { star: '火星', starClass: 'sha', quote: '火星铃星入庙加吉无刑', verdict: '入庙加吉无刑（不硬判）', shaVerdict: '陷地刑克' },
  { star: '铃星', starClass: 'sha', quote: '火星铃星入庙加吉无刑', verdict: '入庙加吉无刑（不硬判）', shaVerdict: '陷地刑克' },
  { star: '天魁', starClass: 'aux', quote: '天魁天钺多主夫妇美丽坐妻宫必主得妻财', verdict: '多主夫妇美丽坐妻宫必主得妻财' },
  { star: '天钺', starClass: 'aux', quote: '天魁天钺多主夫妇美丽坐妻宫必主得妻财', verdict: '多主夫妇美丽坐妻宫必主得妻财' },
];

/** B3169 妻妾宫分论评估（主星×宫名判据，注记级） */
export function assessQiqieFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '夫妻', QIQIE_TABLE);
}

export const QIQIE_TABLE_SIZE = QIQIE_TABLE.length;

/**
 * B3168 兄弟宫分论表（@56241-57147 23 句忠实拆行）
 * 句 7 兄弟感情融洽但兄弟不多=总评句（无主星判据）登记不装；句 23 斗君流年域登记不装=B3156 口径。
 * 安星律前置审查（24 组合全集探针定谳）：武曲×七杀（酉宫）真实可达——B3166 手推「不存在」勘误；廉武仍不同宫。
 * 「方有」句=needNoMiao + dizhi 限定（七杀子午寅申）；「科权同」=needKeQuan（palace.sihua）。
 * 羊玲/昌曲庙旺陷宫面不硬判（aux/sha 无亮度表=B3166/B3167 先例），verdict 照录原文并标注。
 * 注：兄弟宫位随年支与月变——探针须扩月维度（B3166 教训）。
 */
export const XIONGDI_TABLE: TianzhaiRow[] = [
  { star: '紫微', quote: '紫微有倚靠年长之兄', verdict: '有倚靠年长之兄', shaVerdict: '加羊陀火铃空劫克害有则欠和' },
  { star: '紫微', companion: '天府', quote: '天府同三人', verdict: '三人' },
  { star: '紫微', companion: '天相', quote: '天相同三四人', verdict: '三四人' },
  { star: '紫微', companion: '破军', quote: '破军同亦有三人或各胞生', verdict: '亦有三人或各胞生' },
  { star: '天机', needMiaoWang: true, quote: '天机庙旺有二人', verdict: '有二人（庙旺）' },
  { star: '天机', companion: '巨门', quote: '与巨门同二人', verdict: '二人' },
  { star: '天机', needXian: true, quote: '陷地相背不一心', verdict: '相背不一心（陷地）' },
  { star: '天机', companion: '天梁', quote: '天梁同二人', verdict: '二人' },
  { star: '天机', companion: '太阴', quote: '太阴同二三人', verdict: '二三人', shaVerdict: '见羊陀火铃虽有而克害' },
  { star: '太阳', needMiaoWang: true, quote: '太阳庙旺三人', verdict: '三人（庙旺）' },
  { star: '太阳', companion: '巨门', needNoSha: true, quote: '与巨门同无杀加有三人', verdict: '有三人（无杀加）' },
  { star: '太阳', companion: '太阴', quote: '太阴同五人', verdict: '五人', shaVerdict: '陷地不和欠力加羊陀火铃空劫更克减半' },
  { star: '太阳', needXian: true, quote: '陷地不和欠力', verdict: '不和欠力（陷地）' },
  { star: '太阳', needShaAny: true, quote: '加羊陀火铃空劫更克减半', verdict: '更克减半（加煞）' },
  { star: '武曲', needMiaoWang: true, quote: '武曲庙旺有二人不合', verdict: '有二人不合（庙旺）' },
  { star: '武曲', needXian: true, needShaAny: true, quote: '陷宫加杀只一人', verdict: '只一人（陷宫加杀）' },
  { star: '武曲', companion: '天相', quote: '天相同二人', verdict: '二人' },
  { star: '武曲', companion: '七杀', quote: '破军七杀同有一人不和睦', verdict: '有一人不和睦' },
  { star: '武曲', companion: '破军', quote: '破军七杀同有一人不和睦', verdict: '有一人不和睦' },
  { star: '武曲', needJi: true, quote: '加昌曲左右有三人', verdict: '有三人（加昌曲左右）', shaVerdict: '见羊陀火铃空劫孤单' },
  { star: '天同', needMiao: true, quote: '天同入庙四五人', verdict: '四五人（入庙）' },
  { star: '天同', companion: '天梁', quote: '天梁同二三人', verdict: '二三人' },
  { star: '天同', companion: '巨门', needNoSha: true, quote: '巨门同无杀三人', verdict: '三人（无杀）' },
  { star: '天同', companion: '太阴', quote: '太阴同四五人', verdict: '四五人', shaVerdict: '陷地只二人见羊陀火铃空劫忌少宜分居不和' },
  { star: '天同', needXian: true, quote: '陷地只二人', verdict: '只二人（陷地）' },
  { star: '天同', needShaAny: true, quote: '见羊陀火铃空劫忌少宜分居不和', verdict: '忌少宜分居不和（见煞）' },
  { star: '廉贞', needMiao: true, quote: '廉贞入庙二人', verdict: '二人（入庙）' },
  { star: '廉贞', companion: '贪狼', quote: '贪狼同招怨', verdict: '招怨' },
  { star: '廉贞', companion: '天相', quote: '天相同二人', verdict: '二人' },
  { star: '廉贞', companion: '七杀', quote: '七杀同一人', verdict: '一人' },
  { star: '廉贞', companion: '天府', needJi: true, quote: '天府同加左右昌曲有三人', verdict: '有三人（加左右昌曲）', shaVerdict: '见羊陀火铃空劫有克且不和' },
  { star: '天府', quote: '天府有五人', verdict: '有五人', shaVerdict: '见羊陀火铃空劫只二人' },
  { star: '天府', companion: '紫微', needJi: true, quote: '紫微同加左右昌曲有六七人', verdict: '有六七人（加左右昌曲）' },
  { star: '天府', companion: '廉贞', quote: '廉贞同三人', verdict: '三人' },
  { star: '太阴', needMiao: true, quote: '太阴入庙兄弟五人', verdict: '兄弟五人（入庙）' },
  { star: '太阴', companion: '太阳', quote: '太阳同亦五六人', verdict: '亦五六人' },
  { star: '太阴', companion: '天机', quote: '天机同二人', verdict: '二人' },
  { star: '太阴', needKeQuan: true, quote: '科权同四五人', verdict: '四五人（科权同）', shaVerdict: '见羊陀火铃空劫减半且克宜分居相背' },
  { star: '太阴', needShaAny: true, quote: '见羊陀火铃空劫减半且克宜分居相背', verdict: '减半且克宜分居相背（见煞）' },
  { star: '贪狼', needMiaoWang: true, quote: '贪狼庙旺二人', verdict: '二人（庙旺）' },
  { star: '贪狼', needXian: true, quote: '陷地宜各胞', verdict: '宜各胞（陷地）' },
  { star: '贪狼', companion: '廉贞', quote: '廉贞同不和', verdict: '不和' },
  { star: '贪狼', companion: '紫微', quote: '紫微同有三人', verdict: '有三人', shaVerdict: '加羊陀火铃空劫孤单' },
  { star: '巨门', needMiaoWang: true, quote: '巨门庙旺二人', verdict: '二人（庙旺）' },
  { star: '巨门', needXian: true, quote: '陷地各胞有宜分居', verdict: '各胞有宜分居（陷地）' },
  { star: '巨门', companion: '太阳', needJi: true, quote: '太阳同加左右昌曲有三人', verdict: '有三人（加左右昌曲）' },
  { star: '巨门', companion: '天机', quote: '天机同有二人更乖违不一心', verdict: '有二人更乖违不一心' },
  { star: '巨门', companion: '天同', quote: '天同二三人', verdict: '二三人', shaVerdict: '加羊陀火铃空劫孤克' },
  { star: '天相', quote: '天相和平有二三人', verdict: '和平有二三人', shaVerdict: '见杀全无' },
  { star: '天相', companion: '紫微', quote: '紫微同有三四人', verdict: '有三四人' },
  { star: '天相', companion: '武曲', quote: '武曲同二人', verdict: '二人' },
  { star: '天相', companion: '廉贞', quote: '廉贞同二人', verdict: '二人' },
  { star: '天梁', needMiaoWang: true, quote: '天梁庙旺二人和顺或多不同胞且不和', verdict: '二人和顺或多不同胞且不和（庙旺）' },
  { star: '天梁', needXian: true, quote: '陷宫全无', verdict: '全无（陷宫）' },
  { star: '天梁', companion: '天同', quote: '天同同三人', verdict: '三人' },
  { star: '天梁', companion: '天机', quote: '天机同二人', verdict: '二人', shaVerdict: '见羊陀火铃空劫少' },
  { star: '七杀', quote: '七杀主孤克', verdict: '主孤克' },
  { star: '七杀', needNoMiao: true, dizhi: ['子', '午', '寅', '申'], quote: '在子午寅申宫方有三人也不和宜各人', verdict: '方有三人也不和宜各人（子午寅申）' },
  { star: '七杀', needJi: true, quote: '加昌曲左右更好', verdict: '更好（加昌曲左右）' },
  { star: '破军', needMiao: true, quote: '破军入庙三人', verdict: '三人（入庙）' },
  { star: '破军', needXian: true, needShaAny: true, quote: '陷地加杀孤单', verdict: '孤单（陷地加杀）' },
  { star: '破军', companion: '武曲', quote: '武曲同二人', verdict: '二人' },
  { star: '破军', companion: '紫微', quote: '紫微同二人', verdict: '二人' },
  { star: '破军', companion: '廉贞', quote: '廉贞同一人', verdict: '一人' },
  { star: '破军', needJi: true, quote: '加昌曲左右有三人和睦', verdict: '有三人和睦（加昌曲左右）', shaVerdict: '加羊陀火铃空劫孤单' },
  { star: '文昌', starClass: 'aux', quote: '文昌诸宫皆有三人', verdict: '诸宫皆有三人', shaVerdict: '见羊陀火铃庙旺不克陷宫孤单加空劫全无' },
  { star: '文曲', starClass: 'aux', quote: '文曲诸宫皆有三人', verdict: '诸宫皆有三人', shaVerdict: '见羊陀火铃庙旺不克陷宫孤单加空劫全无' },
  { star: '左辅', starClass: 'aux', quote: '左辅有三人', verdict: '有三人', shaVerdict: '加羊陀火铃二人有空劫欠力不和' },
  { star: '左辅', starClass: 'aux', companion: '天同', needJi: true, quote: '同天同昌曲有四五人', verdict: '有四五人（同天同昌曲）' },
  { star: '右弼', starClass: 'aux', quote: '右弼三人', verdict: '三人', shaVerdict: '加羊陀火铃二人有空劫欠力不和睦' },
  { star: '右弼', starClass: 'aux', companion: '天府', needJi: true, quote: '同府相紫微昌曲有四五人', verdict: '有四五人（同府相紫微昌曲）' },
  { star: '禄存', starClass: 'aux', quote: '禄存相生有兄弟', verdict: '相生有兄弟', shaVerdict: '见杀克害招怨' },
  { star: '擎羊', starClass: 'sha', quote: '羊玲克害入庙一人', verdict: '克害（入庙一人）', shaVerdict: '众吉星加有二三人陷地全无' },
  { star: '火星', starClass: 'sha', quote: '火星入庙逢有吉星有一二人', verdict: '有一二人（入庙逢吉星）', shaVerdict: '加廉杀破铃孤克' },
  { star: '铃星', starClass: 'sha', quote: '铃星入庙相生有兄弟', verdict: '入庙相生有兄弟', shaVerdict: '加羊陀火空劫全无' },
];

/** B3168 兄弟宫分论评估（主星×宫名判据，注记级） */
export function assessXiongdiFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '兄弟', XIONGDI_TABLE);
}

export const XIONGDI_TABLE_SIZE = XIONGDI_TABLE.length;

/**
 * B3167 父母宫分论表（@65929-67043 33 句忠实拆行）
 * 总纲 6 句：太阳父/太阴母陷宫克 2 句装机（needXian）；昼夜生反背判据 3 句模糊（反背定义无权威量化+日/夜生判定引擎无此字段）登记不装；方法论句 7 登记。
 * 斗君 2 句（32-33）流年域登记不装=B3156 口径。
 * 分论 24 句拆行 95 行；安星律前置审查：「廉贞武曲同在庙旺无刑」廉武同宫不可达（B3166 定谳组合律——廉武永不同宫）不装登记（不得偷换为府廉组合）。
 * 新判据：needXian（陷宫）/needNoMiaoWang（陷地面=非庙非旺）/companion 扩三表并查（左辅+文昌 aux 星）。昌曲入庙不硬判（辅星亮度无权威表=B3166 先例）。
 */
export const FUMU_TABLE: TianzhaiRow[] = [
  { star: '太阳', needXian: true, quote: '太阳在陷宫主先克父', verdict: '先克父（陷宫）' },
  { star: '太阴', needXian: true, quote: '太阴星在陷宫主先克母', verdict: '先克母（陷宫）' },
  { star: '紫微', quote: '紫微无克', verdict: '无克' },
  { star: '紫微', companion: '天府', quote: '天府同亦无刑', verdict: '无刑' },
  { star: '紫微', needShaAny: true, quote: '加羊陀火铃空劫亦克', verdict: '亦克（加煞）' },
  { star: '紫微', companion: '天相', quote: '天相同无刑', verdict: '无刑' },
  { star: '紫微', companion: '贪狼', quote: '贪狼同无杀加亦无刑', verdict: '无刑（无煞加）' },
  { star: '紫微', companion: '破军', quote: '破军同早克', verdict: '早克' },
  { star: '天机', needMiaoWang: true, quote: '天机庙旺无刑', verdict: '无刑（庙旺）' },
  { star: '天机', needNoMiaoWang: true, needShaAny: true, quote: '陷地逢羊陀火铃空劫二姓寄居重拜父母或过房入赘', verdict: '二姓寄居重拜父母或过房入赘（陷地加煞）' },
  { star: '天机', companion: '太阴', quote: '太阴同免刑', verdict: '免刑' },
  { star: '天机', companion: '天梁', needNoSha: true, quote: '天梁同无刑俱要无杀', verdict: '无刑（无杀）' },
  { star: '天机', companion: '天梁', needShaAny: true, quote: '加有杀加也不免刑伤', verdict: '不免刑伤（加杀）' },
  { star: '天机', companion: '巨门', quote: '巨门早刑', verdict: '早刑' },
  { star: '太阳', needMiao: true, quote: '太阳入庙无克', verdict: '无克（入庙）' },
  { star: '太阳', needXian: true, quote: '陷地克父', verdict: '克父（陷地）' },
  { star: '太阳', needShaAny: true, quote: '加羊陀火铃空劫克父母早', verdict: '克父母早（加煞）' },
  { star: '太阳', companion: '太阴', needShaAny: true, quote: '羊陀凑父母全迟刑', verdict: '父母全迟刑（羊陀凑）' },
  { star: '太阳', companion: '巨门', needShaAny: true, quote: '巨门同加四杀空劫早克', verdict: '早克（加四杀空劫）' },
  { star: '太阳', companion: '天梁', quote: '天梁同无刑', verdict: '无刑' },
  { star: '武曲', quote: '武曲克早退祖业不刑', verdict: '克早退祖业' },
  { star: '武曲', companion: '贪狼', quote: '贪狼同刑克', verdict: '刑克' },
  { star: '武曲', companion: '七杀', quote: '七杀同有刑', verdict: '有刑' },
  { star: '武曲', companion: '天相', needShaAny: true, quote: '天相同加羊陀火铃空劫刑伤', verdict: '刑伤（加煞）' },
  { star: '天同', needMiaoWang: true, quote: '天同独守庙旺无刑', verdict: '无刑（庙旺独守）' },
  { star: '天同', needShaAny: true, quote: '加四杀重拜父母', verdict: '重拜父母（加四杀）' },
  { star: '天同', companion: '巨门', quote: '巨门同欠和', verdict: '欠和' },
  { star: '天同', companion: '太阴', quote: '太阴同父母双全', verdict: '父母双全' },
  { star: '天同', companion: '天梁', quote: '天梁同无刑或退祖业', verdict: '无刑或退祖业' },
  { star: '天同', companion: '天梁', needShaAny: true, quote: '加羊陀火铃空劫父母不全', verdict: '父母不全（加煞）' },
  { star: '廉贞', quote: '廉贞难为父母祖重拜', verdict: '难为父母祖重拜' },
  { star: '廉贞', companion: '贪狼', quote: '贪狼同早刑', verdict: '早刑' },
  { star: '廉贞', companion: '七杀', quote: '七杀孤克', verdict: '孤克' },
  { star: '廉贞', companion: '天府', quote: '天府同免刑', verdict: '免刑' },
  { star: '廉贞', companion: '破军', quote: '破军同早刑', verdict: '早刑' },
  { star: '廉贞', needShaAny: true, quote: '加羊陀火铃空劫父母不周全', verdict: '父母不周全（加煞）' },
  { star: '天府', quote: '天府父母双全', verdict: '父母双全' },
  { star: '天府', companion: '紫微', quote: '紫微同亦无刑', verdict: '无刑' },
  { star: '天府', needShaAny: true, quote: '加羊陀火铃空劫主伤', verdict: '主伤（加煞）' },
  { star: '太阴', needMiao: true, quote: '太阴入庙无克', verdict: '无克（入庙）' },
  { star: '太阴', needShaAny: true, quote: '加羊陀火铃克母不然过房弃祖', verdict: '克母不然过房弃祖（加煞）' },
  { star: '太阴', companion: '太阳', needNoSha: true, quote: '太阳同无四杀父母双全', verdict: '父母双全（无四杀）' },
  { star: '太阴', companion: '天机', quote: '天机同无刑', verdict: '无刑' },
  { star: '太阴', companion: '天同', quote: '天同同极美', verdict: '极美' },
  { star: '贪狼', needXian: true, quote: '贪狼陷地早弃祖重拜过房入赘', verdict: '早弃祖重拜过房入赘（陷地）' },
  { star: '贪狼', companion: '廉贞', quote: '廉贞同早刑主孤单', verdict: '早刑主孤单' },
  { star: '贪狼', companion: '紫微', needNoSha: true, quote: '紫微同无杀加双全', verdict: '双全（无杀加）' },
  { star: '巨门', needXian: true, quote: '巨门陷地伤克弃祖过房', verdict: '伤克弃祖过房（陷地）' },
  { star: '巨门', companion: '太阳', quote: '太阳同少和', verdict: '少和' },
  { star: '巨门', companion: '天机', quote: '天机同重拜', verdict: '重拜' },
  { star: '巨门', companion: '天同', quote: '天同同或退祖无刑', verdict: '或退祖无刑' },
  { star: '巨门', needShaAny: true, quote: '加羊陀火铃空劫父母不周全', verdict: '父母不周全（加煞）' },
  { star: '天相', needMiaoWang: true, quote: '天相庙旺无刑', verdict: '无刑（庙旺）' },
  { star: '天相', companion: '紫微', quote: '紫微同无刑克', verdict: '无刑克' },
  { star: '天相', companion: '廉贞', quote: '廉贞同亦刑', verdict: '亦刑' },
  { star: '天相', needShaAny: true, quote: '加羊陀火铃空劫早刑', verdict: '早刑（加煞）' },
  { star: '天梁', needXian: true, needShaAny: true, quote: '天梁陷地加羊陀火铃孤克弃祖入赘更名寄人保养免刑', verdict: '孤克弃祖入赘更名寄人（陷地加煞）' },
  { star: '天梁', companion: '天同', needShaAny: true, quote: '天同同加四杀有刑', verdict: '有刑（加四杀）' },
  { star: '天梁', companion: '天同', needNoSha: true, quote: '无杀无刑', verdict: '无刑（无杀）' },
  { star: '天梁', companion: '天机', quote: '天机同无刑', verdict: '无刑' },
  { star: '天梁', companion: '太阳', quote: '太阳同克迟', verdict: '克迟' },
  { star: '天梁', companion: '太阳', needShaAny: true, quote: '加四杀空劫亦克早', verdict: '克早（加四杀空劫）' },
  { star: '七杀', quote: '七杀克早离祖六亲骨肉孤独', verdict: '克早离祖六亲骨肉孤独' },
  { star: '七杀', companion: '武曲', quote: '武曲同亦刑', verdict: '亦刑' },
  { star: '七杀', companion: '廉贞', quote: '廉贞同刑早', verdict: '刑早' },
  { star: '七杀', companion: '紫微', needJi: true, quote: '紫微同加吉星无刑', verdict: '无刑（加吉星）' },
  { star: '七杀', needShaAny: true, quote: '加羊陀火铃空劫父母不周全', verdict: '父母不周全（加煞）' },
  { star: '破军', quote: '破军克早离祖更名寄养免刑', verdict: '克早离祖更名寄养免刑' },
  { star: '破军', companion: '武曲', quote: '武曲同克早', verdict: '克早' },
  { star: '破军', companion: '廉贞', quote: '廉贞同亦早克', verdict: '亦早克' },
  { star: '破军', companion: '紫微', quote: '紫微同无刑', verdict: '无刑' },
  { star: '文昌', starClass: 'aux', needJi: true, quote: '文昌加吉星入庙无刑', verdict: '无刑（加吉·入庙不硬判）' },
  { star: '文昌', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃有刑或退祖二姓延生', verdict: '有刑或退祖二姓延生（加煞）' },
  { star: '文曲', starClass: 'aux', quote: '文曲独守入庙无刑', verdict: '无刑（独守·入庙不硬判）' },
  { star: '文曲', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃空劫父母俱不周全', verdict: '父母俱不周全（加煞）' },
  { star: '左辅', starClass: 'aux', quote: '左辅独守无刑', verdict: '无刑（独守）' },
  { star: '左辅', starClass: 'aux', companion: '廉贞', quote: '廉贞同早刑', verdict: '早刑' },
  { star: '左辅', starClass: 'aux', companion: '文昌', quote: '加文昌相生无刑', verdict: '无刑（加文昌相生）' },
  { star: '左辅', starClass: 'aux', needShaAny: true, quote: '加羊陀火铃刑伤退祖二姓延生', verdict: '刑伤退祖二姓延生（加煞）' },
  { star: '右弼', starClass: 'aux', quote: '右弼独守无刑', verdict: '无刑（独守）' },
  { star: '右弼', starClass: 'aux', needJi: true, quote: '加吉星得父母庇荫', verdict: '得父母庇荫（加吉）' },
  { star: '右弼', starClass: 'aux', needShaAny: true, quote: '见羊陀火铃凑离祖二姓安居', verdict: '离祖二姓安居（见煞凑）' },
  { star: '禄存', starClass: 'aux', quote: '禄存无克', verdict: '无克' },
  { star: '禄存', starClass: 'aux', needShaAny: true, quote: '加空劫羊陀火铃早年有破父财且刑伤中不自成家计', verdict: '早年破父财刑伤中不自成家计（加煞）' },
  { star: '擎羊', starClass: 'sha', quote: '擎羊刑克早', verdict: '刑克早' },
  { star: '擎羊', starClass: 'sha', needShaAny: true, quote: '会日月重重退祖', verdict: '重重退祖（会日月）' },
  { star: '擎羊', starClass: 'sha', needJi: true, quote: '加吉星众免刑', verdict: '免刑（加吉星）' },
  { star: '陀罗', starClass: 'sha', quote: '陀罗幼年刑伤', verdict: '幼年刑伤' },
  { star: '陀罗', starClass: 'sha', needShaAny: true, quote: '会日月重重退祖二姓安居', verdict: '重重退祖二姓安居（会日月）' },
  { star: '陀罗', starClass: 'sha', needJi: true, quote: '加吉星入赘过房或重拜二姓延生', verdict: '入赘过房或重拜二姓延生（加吉）' },
  { star: '火星', starClass: 'sha', quote: '火星独守孤克二姓延生', verdict: '孤克二姓延生（独守）' },
  { star: '火星', starClass: 'sha', needJi: true, quote: '加吉星平和', verdict: '平和（加吉）' },
  { star: '铃星', starClass: 'sha', quote: '铃星刑克孤单二姓安居重拜父母入赘过房', verdict: '刑克孤单二姓安居重拜父母入赘过房' },
  { star: '天魁', starClass: 'aux', quote: '魁钺主父母荣贵同吉星双全', verdict: '父母荣贵（同吉星双全）' },
  { star: '天钺', starClass: 'aux', quote: '魁钺主父母荣贵同吉星双全', verdict: '父母荣贵（同吉星双全）' },
];

/** B3167 父母宫分论评估（主星×宫名判据，注记级） */
export function assessFumuFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '父母', FUMU_TABLE);
}

export const FUMU_TABLE_SIZE = FUMU_TABLE.length;

/** 通用宫名分论评估（田宅/福德共用内核） */
function assessGongFenlun(chart: ZiweiChart, gongName: string, table: TianzhaiRow[]): GongmingFenlunNote[] {
  const notes: GongmingFenlunNote[] = [];
  const gongIdx = chart.palaces.findIndex((p) => p.name === gongName);
  if (gongIdx < 0) return notes;
  const pal = chart.palaces[gongIdx] as any;
  const allMine = [...(pal.mainStars ?? []), ...(pal.auxStars ?? []), ...(pal.shaStars ?? [])];
  const hasSha = SHA_SET.some((s) => allMine.includes(s));
  for (const row of table) {
    const inGong = row.starClass === 'aux'
      ? (pal.auxStars ?? []).includes(row.star)
      : row.starClass === 'sha'
        ? (pal.shaStars ?? []).includes(row.star)
        : (pal.mainStars ?? []).includes(row.star);
    if (!inGong) continue;
    if (row.companion && !allMine.includes(row.companion)) continue;
    if (row.dizhi && !row.dizhi.includes(pal.dizhi)) continue;
    if (row.needSha && !(pal.shaStars ?? []).includes(row.needSha)) continue;
    if (row.shaGroup && !row.shaGroup.some((s) => (pal.shaStars ?? []).includes(s))) continue;
    if (row.needShaAny && !hasSha) continue;
    if (row.needNoSha && hasSha) continue;
    if (row.needGender && chart.gender !== row.needGender) continue;
    if (row.needYearGan && !row.needYearGan.some((g) => (chart.yearGanzhi ?? '').startsWith(g))) continue;
    const br = getBrightness(row.star, gongIdx);
    if (row.needMiao && !br.includes('庙')) continue;
    if (row.needMiaoWang && !(br.includes('庙') || br.includes('旺'))) continue;
    if (row.needNoMiao && br.includes('庙')) continue;
    if (row.needXian && !br.includes('陷')) continue;
    if (row.needNoMiaoWang && (br.includes('庙') || br.includes('旺'))) continue;
    if (row.needKeQuan && !(pal.sihua ?? []).some((s: string) => s === '化科' || s === '化权')) continue;
    if (row.needJi && !hasJi(chart, gongIdx)) continue;
    const verdictText = row.shaVerdict && hasSha ? `${row.verdict}；${row.shaVerdict}` : row.verdict;
    notes.push({
      gong: gongName,
      star: row.companion ? `${row.star}+${row.companion}` : row.star,
      quote: row.quote,
      note: `${gongName}宫${row.star}${row.companion ? `与${row.companion}同度` : ''}${row.shaGroup ? `（见${row.shaGroup.join('或')}）` : ''}${row.needSha ? `（见${row.needSha}）` : ''}${row.needGender ? `（女命）` : ''}${br ? `（${br}）` : ''}：${verdictText}（《全书》卷二${gongName}宫：${row.quote}）`,
    });
  }
  return notes;
}

/** B3165 田宅宫分论评估（主星×宫名判据，注记级） */
export function assessTianzhaiFenlun(chart: ZiweiChart): GongmingFenlunNote[] {
  return assessGongFenlun(chart, '田宅', TIANZHAI_TABLE);
}

export const TIANZHAI_TABLE_SIZE = TIANZHAI_TABLE.length;
