/**
 * 阳宅三要方法论体系(含门主灶断法)
 * 基于古籍方法论生成 — 含识别法/计算法/断法
 */
import { FengshuiPassage } from '../types';
const src = (s: string, v: 'verified_original'|'paraphrased'|'inferred' = 'paraphrased') => ({ source: s, sourceUrl: 'https://ctext.org', sourceVerification: v });

export const genYangzhaiMethodPassages: FengshuiPassage[] = [
  { id: 'GEN_YANGZHAIMETHOD_001', text: '【阳宅三要断法】赵九峰《阳宅三要》以门、主、灶三要素定阳宅吉凶。门——宅之门户纳气之口决定宅运根本。主——主卧室（一家之主睡觉之处）决定人运。灶——厨房灶台之火口朝向（灶口即进柴或进气的方向）决定健康财运。断法核心：门主灶三者须以八卦生克论。门生主为吉主克门为凶；灶口方向宜克（灶向克者为吉因火需制伏）。识别法：以罗盘分别测门向、主卧方位、灶口朝向，纳入八卦属性后论生克关系。', ...src('阳宅三要','paraphrased'), chapter: '三要总论', keywords: ["阳宅三要","门主灶","八卦生克","赵九峰"], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '阳宅三要法', recommendation: '阳宅以门(纳气)、主(卧位)、灶(火口)三要素八卦生克定吉凶' }, applicableTo: ['yang'] } },
  { id: 'GEN_YANGZHAIMETHOD_002', text: '【门向与宅运关系】门为宅之咽喉一切气口所入之处。识别法：以罗盘站在大门内向外测量，指针所指方向即为门向。门向所纳之卦气决定宅运。东四门(坎震巽离)配东四命人吉，西四门(乾坤艮兑)配西四命人吉。断法：门向五行生宅卦五行为吉(如门朝南离火生宅卦坤土)；门向克宅卦为凶。据《阳宅三要》「门为宅之骨气之口也」。实操：若门向不吉可在门内设玄关以转化气场。', ...src('阳宅三要','paraphrased'), chapter: '门向论', keywords: ["门向","纳气","罗盘测量","门生宅吉"], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '门向断法', recommendation: '罗盘测门向定卦属，门生宅吉门克宅凶' }, applicableTo: ['yang'] } },
];
