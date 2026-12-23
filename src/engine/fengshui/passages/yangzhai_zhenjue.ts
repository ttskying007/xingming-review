/**
 * 《阳宅真诀》— 陈时旸（明）著，陈泰运补，四卷，一鹿斋藏板明天启四年刊本
 *
 * 独有内容：阴阳二宅根枝一气论（墓主阴体合固、宅主阳体舒展）、
 * 八宅气口化吉凶诀（以坐宅卦与气口卦相合成卦断吉凶）。
 * 原文来源：本地扫描 116 页（补充资料_提取/阳宅真诀.四卷*.ocr.txt）。
 * 木刻竖排 OCR 讹字较多，条文为逐段释义校对稿，标 paraphrased。
 */
import { FengshuiPassage } from './types';

const source = '阳宅真诀';

export const yangzhaiZhenjuePassages: FengshuiPassage[] = [
  {
    id: 'YZZJ_001', text: '阴宅阳宅之理虽同，然墓地主乎阴，其体合固周密，如花未开而瓣敛；宅地主乎阳，其体舒展发露，如花已开而片舒。阴阳异体，藏与露之分也。', source, chapter: '卷一·阴阳二宅论', sourceVerification: 'paraphrased', keywords: ['阴宅合固', '阳宅舒展', '藏露之分', '二宅异体'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.8, aspect: '二宅体性', recommendation: '阴宅取藏聚周密之局，阳宅取舒展开阳之局，评判标准不可互混' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'YZZJ_002', text: '祖宗者子孙之根本，墓之所以受地之气以滋养枝叶；子孙者祖宗之枝叶，居宅之所以受天之气以发露。譬之于树：根本盛则伏受地气，枝叶茂则发露天光，二者不可缺一。缺乎一者福必偏，兼全者富贵悠久。', source, chapter: '卷一·根枝一气', sourceVerification: 'paraphrased', keywords: ['根本枝叶', '地气天光', '阴阳并重', '一气相通'], school: '阳宅派',
  },
  {
    id: 'YZZJ_003', text: '宅为阳，夫道也；墓为阴，妻道也。夫为妻纲，故阴宅虽重而阳宅亦重。夫道盛必得妻贤以兴家，妻道盛必倚夫纲以成势，二者相济则生贤子，偏废者反是。', source, chapter: '卷一·夫妻之喻', sourceVerification: 'paraphrased', keywords: ['宅阳墓阴', '夫妻之道', '二宅相济'], school: '阳宅派',
  },
  {
    id: 'YZZJ_004', text: '八宅气口化吉凶诀：以坐宅之卦与气口（门）之卦相合成卦断之。乾宅坎门合天水讼，口舌官事多发；乾宅艮门合天山遁、大畜，资财荣贵；乾宅震门合无妄、大壮，惊蛇入宅；乾宅兑门合天泽履、夬，五子三贵。卦象相生比和则吉，相战相反则凶。', source, chapter: '卷三·八宅气口', sourceVerification: 'paraphrased', keywords: ['气口成卦', '门宅合卦', '乾宅变化歌', '卦象生克'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'score_range', dimension: 'facing', min: 55 }, effect: { scoreDelta: 2, confidence: 0.6, aspect: '气口合卦', recommendation: '宅卦与门卦相合成卦，取比和相生之象，避讼、遁、无妄等战克之卦' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZZJ_005', text: '乘气之要：不可借他人之虚势而不论气脉之真受。气脉真受者，虽小地亦发；气脉不真，纵大局无不败绝。此阳基之切要也。', source, chapter: '卷二·乘气', sourceVerification: 'paraphrased', keywords: ['气脉真受', '乘气切要', '虚势不足恃'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'score_range', dimension: 'dragon', max: 45 }, effect: { scoreDelta: -2, confidence: 0.65, aspect: '气脉不真', recommendation: '阳基气脉不真则纵有大局亦难久，先验来脉真受再论格局' }, applicableTo: ['yang'] },
  },
];
