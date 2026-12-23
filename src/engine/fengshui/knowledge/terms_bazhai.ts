/**
 * 八宅术语（K.2 terms_bazhai）
 * 出处以《八宅明镜》《阳宅三要》义理为准，逐条标注核实等级。
 */
import type { FengshuiTerm } from './types';

export const BAZHAI_TERMS: FengshuiTerm[] = [
  {
    id: 'bazhai_dongxisi', name: '东四西四', aliases: ['东四宅', '西四宅', '东四命', '西四命'],
    category: 'bazhai',
    definition: '八宅派将宅与命各分两组：坎离震巽为东四，乾坤艮兑为西四。宅以坐山卦定，命以生年三元卦定。',
    judgement: '东四命居东四宅、西四命居西四宅为宅命相配，吉星得位；宅命相违则吉凶颠倒，宜以门床灶调整补救。',
    source: '八宅明镜·卷上', sourceVerification: 'paraphrased',
    relatedTermIds: ['bazhai_dayounian', 'bazhai_sijixing'], detectable: true,
  },
  {
    id: 'bazhai_dayounian', name: '大游年', aliases: ['游年八星', '翻卦掌'],
    category: 'bazhai',
    definition: '自宅卦（或命卦）起翻卦，将生气、天医、延年、伏位、绝命、五鬼、六煞、祸害八星分布八方的排盘法。',
    judgement: '门床灶位落四吉星方则吉应，落四凶星方则凶应；歌诀"乾六天五祸绝延生"等八句定各卦游年次序。',
    source: '八宅明镜·卷上', sourceVerification: 'paraphrased',
    relatedTermIds: ['bazhai_sijixing', 'bazhai_sixiongxing', 'form_sanyao'], detectable: true,
  },
  {
    id: 'bazhai_sijixing', name: '四吉星', aliases: ['生气', '天医', '延年', '伏位'],
    category: 'bazhai',
    definition: '游年八星中的四颗吉星：生气（贪狼木）大吉主旺丁、天医（巨门土）主健康、延年（武曲金）主寿婚、伏位（辅弼木）小吉主平稳。',
    judgement: '大门宜开生气延年方，床宜天医延年方，神位书房宜伏位方；吉星方宜高大洁净、常用常动。',
    source: '八宅明镜·卷上', sourceVerification: 'paraphrased',
    relatedTermIds: ['bazhai_sixiongxing', 'bazhai_dayounian'], detectable: true,
  },
  {
    id: 'bazhai_sixiongxing', name: '四凶星', aliases: ['绝命', '五鬼', '六煞', '祸害'],
    category: 'bazhai',
    definition: '游年八星中的四颗凶星：绝命（破军金）大凶主损丁、五鬼（廉贞火）主口舌火灾、六煞（文曲水）主是非桃花、祸害（禄存土）主疾病官非。',
    judgement: '凶星方宜安灶厕以厌镇（火燃凶星、污秽压凶），忌开门安床；凶方宜低矮安静。',
    source: '八宅明镜·卷上', sourceVerification: 'paraphrased',
    relatedTermIds: ['bazhai_sijixing', 'form_liushi'], detectable: true,
  },
];
