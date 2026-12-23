/**
 * 流年术语（K.2 terms_liunian）
 * 出处以《紫白诀》《协纪辨方书》义理为准，逐条标注核实等级。
 */
import type { FengshuiTerm } from './types';

export const LIUNIAN_TERMS: FengshuiTerm[] = [
  {
    id: 'liunian_zibai', name: '紫白九星', aliases: ['九宫飞星', '紫白飞星'],
    category: 'liunian',
    definition: '一白至九紫九颗星曜按洛书轨迹随年月日时飞布九宫，以一白六白八白为三吉、九紫为次吉。',
    judgement: '一白官星利文职、六白武星利权贵、八白财星利置业、九紫喜星主庆事；二黑病符、五黄廉贞为大凶，三碧是非、七赤破损宜避。',
    source: '紫白诀·上篇', sourceVerification: 'paraphrased',
    relatedTermIds: ['liunian_sanyuanjiuyun', 'liunian_siliu', 'liunian_wuhuang'], detectable: true,
  },
  {
    id: 'liunian_sanyuanjiuyun', name: '三元九运', aliases: ['元运', '三元', '九运'],
    category: 'liunian',
    definition: '以180年为正元，分上中下三元，每元三运、每运20年，配一至九紫轮值的时空周期体系。',
    judgement: '当运之星为旺、将来者为生、已过者为退死；2024-2043为下元九运，九紫当旺、一白次吉。',
    source: '沈氏玄空学·卷一', sourceVerification: 'paraphrased',
    relatedTermIds: ['liunian_zibai', 'xuankong_yunshanxiang'], detectable: true,
  },
  {
    id: 'liunian_siliu', name: '四流飞星', aliases: ['流年飞星', '流月飞星', '流日飞星', '流时飞星'],
    category: 'liunian',
    definition: '流年、流月、流日、流时四个时间尺度的紫白飞星盘，逐层叠加于宅盘判断短期吉凶。',
    judgement: '年月日时多星汇聚之宫吉凶应验最速；凶星叠临（如五黄叠二黑）之方忌动土安床，吉星叠至之方宜催旺。',
    source: '紫白诀（义理归纳）', sourceVerification: 'inferred',
    relatedTermIds: ['liunian_zibai', 'liunian_wuhuang', 'liunian_taisui'], detectable: true,
  },
  {
    id: 'liunian_taisui', name: '太岁三煞', aliases: ['太岁', '岁破', '三煞'],
    category: 'liunian',
    definition: '太岁为流年地支所在方位，其对冲方为岁破；三煞为流年三合局对冲的劫煞、灾煞、岁煞三方。',
    judgement: '太岁方忌动土（可坐不可向），岁破方大凶忌修造，三煞方忌坐（可向不可坐）；犯者主破财伤灾。',
    source: '协纪辨方书·义例', sourceVerification: 'paraphrased',
    relatedTermIds: ['liunian_wuhuang', 'liunian_dutian'], detectable: true,
  },
  {
    id: 'liunian_wuhuang', name: '五黄煞', aliases: ['五黄', '戊己大煞', '正关煞'],
    category: 'liunian',
    definition: '流年五黄廉贞星所飞临之方，为诸凶星之首，性属大凶戊己土。',
    judgement: '五黄方切忌动土修造开门，犯之主病灾横祸；宜静不宜动，以六帝钱、金属之音泄化。',
    source: '紫白诀·下篇', sourceVerification: 'paraphrased',
    relatedTermIds: ['liunian_zibai', 'liunian_taisui', 'liunian_siliu'], detectable: true,
  },
  {
    id: 'liunian_dutian', name: '都天煞', aliases: ['戊己都天', '夹都天', '五虎遁'],
    category: 'liunian',
    definition: '以五虎遁排流年十二月干，戊己二干所临的两个地支方位为戊己都天煞，两支所夹之山为夹都天。',
    judgement: '都天煞方忌动土兴工，与五黄并临（都天夹五黄）凶性倍增；夹都天之山尤须回避。',
    source: '协纪辨方书（义理归纳）', sourceVerification: 'inferred',
    relatedTermIds: ['liunian_taisui', 'liunian_wuhuang'], detectable: true,
  },
];
