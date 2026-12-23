/**
 * 《青乌经》补遗 — 樗里子（秦）
 *
 * B1431 比对审计结论：主体条文已由 qingwu_zangjing.ts（青乌先生葬经，
 * 堪舆集成·汇考五本，QWZJ_001-016）覆盖，但与殆知阁底本（ctp:wb257847）
 * 逐段比对缺失以下 4 段。本文件仅收补遗段，与 QWZJ 互补不重复。
 * 原文来源：殆知阁中华古籍库（docs/gj/txt/qingwu_jing.txt）
 * sourceVerification: 'verified_original'（脚本逐字切分，锚序定位，零臆改）
 */
import { FengshuiPassage } from './types';

const source = '青乌经';
const sourceUrl = 'https://daizhige.org/易藏/术数/青乌经.html';

export const qingwuJingSuppPassages: FengshuiPassage[] = [
  {
    id: 'QWJ_001',
    // 议论总纲（休咎杳冥辞理）
    text: '无其始也，无有议焉。不能无也，吉凶形焉。曷如其无，何恶于有。藏于杳冥，实关休咎。以言谕之，似若非是。其于末也，一无外此。其若可忽，何假于予。辞之庞矣，理无越斯',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['无其始也无有议', '焉不能无也吉凶'],
    school: 'luantou',
  },
  {
    id: 'QWJ_002',
    // 虾蟆老蚌市井人烟探源
    text: '虾蟆老蚌，市井人烟，隐隐隆隆，孰探其源',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['虾蟆老蚌市井人', '烟隐隐隆隆孰探'],
    school: 'luantou',
    // B1450：零规则 source 治理——平洋微形隐隆探源（虾蟆老蚌喻平洋气脉）
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['flat_terrain'] }, effect: { scoreDelta: 2, confidence: 0.65, aspect: '平洋隐隐隆隆', recommendation: '平洋之地气脉隐隐隆隆，如虾蟆老蚌市井人烟，须细探其源（青乌经）' }, applicableTo: ['yin'] },
  },
  {
    id: 'QWJ_003',
    // 折藕贯丝真机落莫障空补缺
    text: '折藕贯丝，真机落莫。临穴坦然，形难扪度。障空补缺，天造地设，留与至人，前贤难说',
    source, chapter: '下篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['折藕贯丝真机落', '莫临穴坦然形难'],
    school: 'luantou',
  },
  {
    id: 'QWJ_004',
    // 公侯宰相外台官贵文士大富贫贱诸地品目
    text: '公侯之地，龙马腾起。面对玉圭，小而首锐。更遇本方，不学而至。宰相之地，绣墩伊迩，大水洋朝，无极之贵。空阔平夷，生气秀丽。外台之地，捍门高峙，屯军排迎，周回数里，笔大横椽，足判生死。此低彼昂，诚难摹拟。官贵之地，文笔插耳，鱼袋双连，庚金之位，南火东木，北水鄙技。地有佳气，随土而起，山有吉气，因方所止。文士之地，笔尖而细，诸水不随，虚驰名誉。大富之地，圆峰金柜。贝宝沓来，如川之至。小秀清贵，圆重富厚。贫贱之地，乱如散钱，达人大观，如示诸指。幽阴之宫，神灵所主',
    source, chapter: '下篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['公侯之地龙马腾', '起面对玉圭小而'],
    school: 'luantou',
    // B1458 覆盖深化：公侯之地龙马腾起——龙起伏 token（dragon_classify 实产）为行龙腾跥之验
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '龙马腾起', recommendation: '公侯之地龙马腾起；龙脉起伏腾跥方有结作（青乌经·下篇）' }, applicableTo: ['yin'] },
  },
];

/** 防伪锚点（每处正文唯一，见 tests/engine/b1431_qingwu_jing_supp.test.ts） */
export const QINGWU_JING_SUPP_ANCHORS: string[] = ['无其始也', '虾蟆老蚌', '折藕贯丝', '公侯之地'];
