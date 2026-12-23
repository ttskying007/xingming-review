/**
 * 《罗经解定》— 胡国桢（清）撰，七卷附录一卷
 *
 * 罗盘逐层解（本书特色在透地六十龙/盈缩六十龙/浑天二十八宿界限/
 * 本山墓爻黄泉说，与《罗经透解》三盘三用互补）。
 * 原文来源：清同治年间埽叶山房刊本（本地扫描 206 页
 * OCR：补充资料_提取/罗经解定*.ocr.txt）。
 * 木刻竖排 OCR 讹字较多（羅→罹、層→唇、凶→卤），
 * 全部条文为逐段释义校对稿，标 paraphrased。
 */
import { FengshuiPassage } from './types';

const source = '罗经解定';

export const luojingJiedingPassages: FengshuiPassage[] = [
  // ── 卷一 · 罗经形制 ──
  {
    id: 'LJJD_001', text: '罗经古制：径必尺有二寸者应十二月也，圈必三尺六寸零者应周天三百六十五度也，层必二十有四者应岁时二十四气也，中开天池太极也。天池为经之髓，外具二十四层器之妙用。', source, chapter: '卷一·罗经古制', sourceVerification: 'paraphrased', keywords: ['罗经形制', '天池太极', '周天度数', '二十四气'], school: '罗盘派',
  },
  {
    id: 'LJJD_002', text: '罗经者，以其搜罗天地之蕴，上稽星辰之度，下察山水之形。天池中开一井为天地乃罗经之太极，内含金水动静互用，此即理气之源也。盖天一生水，水为气母，注水于池中分毫厘之流，以形定气，以数合理，无不森罗密布，而阴阳二宅斯得吉。', source, chapter: '卷一·天池论', sourceVerification: 'paraphrased', keywords: ['天池', '太极', '金水互用', '理气之源'], school: '罗盘派',
    rule: { dimension: 'facing', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.8, aspect: '罗经理气之源', recommendation: '罗经以天池太极为体，以形定气、以数合理，定向前须校准磁针静止居中' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 卷三 · 穿山透地 ──
  {
    id: 'LJJD_003', text: '上古但有穿山七十二龙并盈缩龙六十。穿山之制列于正针之下，透地与缝针相参伴用。穿透相串本无差舛，后人以穿山格龙、透地附于缝针，其误盖由于此。穿山格来龙之入首，透地乘气脉之行度，各司其职不可混。', source, chapter: '卷三·穿山透地辨', sourceVerification: 'paraphrased', keywords: ['穿山七十二龙', '透地六十龙', '格龙', '乘气'], school: '罗盘派',
    rule: { dimension: 'dragon', condition: { type: 'score_range', dimension: 'dragon', min: 60 }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '穿透相参', recommendation: '穿山格入首之龙，透地乘入穴之气，两层相串验龙气不差' }, applicableTo: ['yin'] },
  },
  {
    id: 'LJJD_004', text: '透地六十龙者，盖以气求龙，细察分数之多少而权衡之。戊子、壬子、丙子、庚子、甲子分五子气，各配纳音五行，推其行度之生克旺泄以断吉凶。凡阴龙阳龙转换传变，皆当参之透地六十龙，察其行度生旺则吉，克泄则凶。', source, chapter: '卷三·透地六十龙', sourceVerification: 'paraphrased', keywords: ['透地六十龙', '五子气', '纳音五行', '行度生克'], school: '罗盘派',
  },
  {
    id: 'LJJD_005', text: '八干四维之空位，但可用以立穴定向，而行龙取一气之贯。若龙自空亡差错之位而来，则气杂不纯，虽穴场端正亦减力。故格龙必归穿山七十二位，验其珠宝火坑，勿使犯于龟甲空亡。', source, chapter: '卷三·空亡辨', sourceVerification: 'paraphrased', keywords: ['空亡', '差错', '龟甲空亡', '珠宝火坑'], school: '罗盘派',
    rule: { dimension: 'facing', condition: { type: 'score_range', dimension: 'facing', max: 45 }, effect: { scoreDelta: -3, confidence: 0.7, aspect: '空亡差错', recommendation: '坐向落于两山夹界空亡之位则气杂不纯，宜微调分金归于旺相珠宝之位' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 卷四 · 分金坐度 ──
  {
    id: 'LJJD_006', text: '百二十分金精究其孤虚生旺之方。丙丁庚辛为旺相分金可用，甲乙壬癸为孤虚，戊己为龟甲空亡不可用。更参之七十二分金，坐穴不犯克战，则为全美。', source, chapter: '卷四·百二十分金', sourceVerification: 'paraphrased', keywords: ['百二十分金', '孤虚', '旺相', '龟甲空亡'], school: '罗盘派',
    rule: { dimension: 'facing', condition: { type: 'score_range', dimension: 'facing', min: 65 }, effect: { scoreDelta: 2, confidence: 0.75, aspect: '分金坐度', recommendation: '坐向既定，再以丙丁庚辛旺相分金精调坐度，避孤虚空亡' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'LJJD_007', text: '连山周易卦分金：值乾坤坎离而成卦者，老亢不安而居；儒者取九六冲和，更得分金坐穴不犯克战则为全美。若犯克泄冲破，虽形势可观，理气已伤。', source, chapter: '卷四·卦分金', sourceVerification: 'paraphrased', keywords: ['连山周易', '九六冲和', '老亢不安', '克战'], school: '罗盘派',
  },
  // ── 卷五 · 黄泉曜煞 ──
  {
    id: 'LJJD_008', text: '本山之墓爻为黄泉，阴阳二宅切宜谨慎，乃开门立向放水之大忌。周易卦爻取以定本山之黄泉曜煞，胎沐之位、衰败之方皆宜慎避，庶乎分金无犯空亡差错之弊。', source, chapter: '卷五·黄泉曜煞', sourceVerification: 'paraphrased', keywords: ['黄泉', '曜煞', '墓爻', '开门放水'], school: '罗盘派',
    rule: { dimension: 'water', condition: { type: 'score_range', dimension: 'water', max: 50 }, effect: { scoreDelta: -3, confidence: 0.7, aspect: '黄泉忌向', recommendation: '水局不佳时须核对本山黄泉方位，开门立向放水切忌犯之' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'LJJD_009', text: '立向之法参平沙玉尺：收众山于生旺之方，拨去水于休囚之位。向之所配合既善，阴阳无差，然后参之七十二分金、百二十分金精究坐度，此立向收山出煞之全功。', source, chapter: '卷五·收山出煞', sourceVerification: 'paraphrased', keywords: ['收山出煞', '生旺', '休囚', '立向'], school: '罗盘派',
    rule: { dimension: 'facing', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.8, aspect: '立向次第', recommendation: '先以向收山出煞（生旺收山、休囚去水），再以分金精调坐度' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 卷六 · 浑天星度 ──
  {
    id: 'LJJD_010', text: '浑天二十八宿分属十二支：四正皆三宿，余皆二宿。辰分角亢，卯分氐房心，寅分尾箕，丑分斗牛，子分女虚危，亥分室壁，周天星度以界二十四山之疆。', source, chapter: '卷六·二十八宿界限', sourceVerification: 'paraphrased', keywords: ['二十八宿', '十二支分属', '浑天星度', '宿度界限'], school: '罗盘派',
  },
  {
    id: 'LJJD_011', text: '盈缩六十龙皆取纳音与本宫五行论生克旺泄。纳音凡六十而星度五行则六十有一，故戊寅一位独占其二。盈缩龙与天星度五行相合，取相生比和为吉，克泄冲破为凶，此天纪盈缩龙之要。', source, chapter: '卷六·盈缩六十龙', sourceVerification: 'paraphrased', keywords: ['盈缩六十龙', '纳音', '星度五行', '生克旺泄'], school: '罗盘派',
  },
  // ── 附录 · 骑龙断法 ──
  {
    id: 'LJJD_012', text: '龙头有一节阳龙，名真龙假落，用骑龙斩关法裁之。凡阴龙转换传变，或一节阴又转之以阳，运行至阴则阴、阳则吉，又当参之透地六十龙，察其行度生克旺泄以断吉凶。', source, chapter: '附录·骑龙斩关', sourceVerification: 'paraphrased', keywords: ['骑龙斩关', '真龙假落', '阴阳转换', '行度断吉凶'], school: '罗盘派',
  },
];
