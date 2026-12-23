/**
 * 《紫白诀》— 作者佚名，玄空飞星核心典籍
 *
 * 分上下两篇。上篇论河图运与洛书运、三元九运、统临专临之法；
 * 下篇论紫白九星飞布组合之吉凶断法。为研习玄空飞星必读经典。
 * 原文来源：第一风水网、知乎专栏、Scribd
 * sourceVerification: 'verified_original'（广为引用的原文段落）
 */
import { FengshuiPassage } from './types';

const source = '紫白诀';
const sourceUrl = 'https://fs.qqqs.org/yzfs/200.html';

export const zibaiJuePassages: FengshuiPassage[] = [
  // ── 上篇：总论 ──
  {
    id: 'ZBJ_001',
    text: '紫白飞宫，辨生旺退煞之用。三元分运，判盛衰兴废之时。',
    source, chapter: '上篇·总论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['紫白飞宫', '生旺退煞', '三元分运'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_002',
    text: '生旺宜兴，运未来而仍替。退煞当废，运方交而尚荣。总以气运为之君，而吉凶随之变化。',
    source, chapter: '上篇·总论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['生旺', '退煞', '气运', '吉凶'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_003',
    text: '以图之运论体，书之运论用，此法之常也。以图运参书，书运参图，此法之变也。',
    source, chapter: '上篇·河洛理数', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['河图', '洛书', '体用', '常变'],
    school: 'xuankong',
  },
  // ── 上篇：河图运 ──
  {
    id: 'ZBJ_004',
    text: '河图之运，以甲丙戊庚壬五子，配水火木金土五行，五子分元，五行定运，秩然不紊。',
    source, chapter: '上篇·河图运', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['河图', '五子', '五行', '五子分元'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_005',
    text: '生运发丁而渐荣，旺运发禄而骤富，退运必冷退绝嗣，杀则横祸官灾，死主损丁，吉凶常半。',
    source, chapter: '上篇·河图运', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['生运', '旺运', '退运', '杀运', '死运'],
    school: 'xuankong',
  },
  // ── 上篇：洛书运 ──
  {
    id: 'ZBJ_006',
    text: '洛书之运，上元一白、中元四绿、下元七赤，各管六十年，谓之大运。',
    source, chapter: '上篇·洛书运', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['洛书', '上元一白', '中元四绿', '下元七赤', '大运'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_007',
    text: '上元一、二、三，中元四、五、六，下元七、八、九，各管二十年，谓之小运。',
    source, chapter: '上篇·洛书运', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['小运', '二十年', '三元九运'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_008',
    text: '一白司上元，而六白同旺。四绿主中元，而九紫俱兴。七赤居下元，而二黑并废。',
    source, chapter: '上篇·洛书运', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['一白', '六白', '四绿', '九紫', '七赤'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_009',
    text: '此即河图一六共宗、二七同道、三八为朋、四九为友之义，图可参书，不信然乎？',
    source, chapter: '上篇·洛书运', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['一六共宗', '二七同道', '三八为朋', '四九为友'],
    school: 'xuankong',
  },
  // ── 上篇：统临专临 ──
  {
    id: 'ZBJ_010',
    text: '统临专临皆善，吉莫大焉。统临不善而专临善，不失为吉。统临善而专临不善，不免于凶。',
    source, chapter: '上篇·统临专临', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['统临', '专临', '吉凶'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_011',
    text: '若统临专临皆不善，斯凶祸之来，莫可救也。',
    source, chapter: '上篇·统临专临', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['统临', '专临', '凶祸'],
    school: 'xuankong',
  },
  // ── 上篇：六事 ──
  {
    id: 'ZBJ_012',
    text: '或局未得运，而局之生旺财方，有六事得地者，发福亦同。水为上，山次之，高楼殿塔亭台之属，又其次也。',
    source, chapter: '上篇·六事', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['六事', '水', '山', '高楼殿塔'],
    school: 'xuankong',
  },
  // ── 上篇：八门加临 ──
  {
    id: 'ZBJ_013',
    text: '八门加临者，乾山起艮，坎山起震，艮则加巽，震则从离，巽从震，离从乾，坤从坤，兑从兑，以起休门，顺行八宫。',
    source, chapter: '上篇·八门加临', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['八门加临', '休门', '八宫'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_014',
    text: '分房安床，独取开休生为三吉。',
    source, chapter: '上篇·八门加临', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['开休生', '三吉', '分房安床'],
    school: 'xuankong',
  },
  // ── 上篇：九星吊替 ──
  {
    id: 'ZBJ_015',
    text: '九星吊替者，如三元九星入中飞布，均谓之吊。而年替年，月替月，层替方，门替间，皆以替名。',
    source, chapter: '上篇·九星吊替', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['九星吊替', '入中飞布', '年月层门'],
    school: 'xuankong',
  },
  // ── 下篇：飞星组合 ──
  {
    id: 'ZBJ_016',
    text: '四一同宫，准发科名之显。',
    source, chapter: '下篇·飞星组合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['四一同宫', '科名'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_017',
    text: '一四同宫，准发科名之显。二七同宫，主出寡妇。',
    source, chapter: '下篇·飞星组合', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['一四同宫', '二七同宫', '科名', '寡妇'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_018',
    text: '三七同宫，主出盗贼。六八同宫，主武科发迹。',
    source, chapter: '下篇·飞星组合', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['三七同宫', '盗贼', '六八同宫', '武科'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_019',
    text: '二五交加，罹死亡并生疾病。一六共宗，发丁财而有文章。',
    source, chapter: '下篇·飞星组合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['二五交加', '疾病', '一六共宗', '丁财'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_020',
    text: '七九穿途，常遭回禄之灾。八逢紫曜，婚喜重来。',
    source, chapter: '下篇·飞星组合', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['七九', '回禄', '八紫', '婚喜'],
    school: 'xuankong',
    rule: {
      dimension: 'facing',
      condition: { type: 'feature_match', features: ['star_79_combo'] },
      effect: { scoreDelta: -8, confidence: 0.85, aspect: '七九回禄火灾', recommendation: '七九穿途常遭回禄之灾，火气太旺主火患' },
      applicableTo: ['yin', 'yang'],
    },
  },
  {
    id: 'ZBJ_021',
    text: '五黄正煞，无论生克皆凶。宜静不宜动，动则灾祸立至。',
    source, chapter: '下篇·五黄煞', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['五黄', '正煞', '宜静不宜动'],
    school: 'xuankong',
    rule: {
      dimension: 'facing',
      condition: { type: 'feature_match', features: ['five_yellow_active'] },
      effect: { scoreDelta: -10, confidence: 0.9, aspect: '五黄正煞动土', recommendation: '五黄正煞无论生克皆凶，宜静不宜动，动则灾祸立至' },
      applicableTo: ['yin', 'yang'],
    },
  },
  {
    id: 'ZBJ_022',
    text: '二黑病符，遇凶煞则病灾缠绵。宜用金化泄，不可直克。',
    source, chapter: '下篇·二黑病符', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['二黑', '病符', '金化泄'],
    school: 'xuankong',
    rule: {
      dimension: 'facing',
      condition: { type: 'feature_match', features: ['two_black_affliction'] },
      effect: { scoreDelta: -7, confidence: 0.85, aspect: '二黑病符', recommendation: '二黑病符遇凶煞则病灾缠绵，宜用金化泄不可直克' },
      applicableTo: ['yin', 'yang'],
    },
  },
  {
    id: 'ZBJ_023',
    text: '凡屋层与间，值水数者，喜金水运。值木数者，嫌金火运。火金土数依此类推。',
    source, chapter: '上篇·层间', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['屋层', '水数', '木数', '金火运'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_024',
    text: '至于流年干支，亦入中宫顺飞，以考八山生旺。如其年不得九星之吉，而得岁音之生旺，则修动亦获吉征。',
    source, chapter: '上篇·流年', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['流年', '中宫顺飞', '八山', '岁音'],
    school: 'xuankong',
  },
  {
    id: 'ZBJ_025',
    text: '此河图之妙用，运令之灾祥，无不可以预决矣。',
    source, chapter: '上篇·结语', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['河图', '妙用', '灾祥', '预决'],
    school: 'xuankong',
  },
];
