/**
 * 分金格龙方法论(含操作步骤)
 * 基于古籍方法论生成 — 含识别法/计算法/断法
 */
import { FengshuiPassage } from '../types';
const src = (s: string, v: 'verified_original'|'paraphrased'|'inferred' = 'paraphrased') => ({ source: s, sourceUrl: 'https://ctext.org', sourceVerification: v });

export const genFenjinMethodPassages: FengshuiPassage[] = [
  { id: 'GEN_FENJINMETHOD_001', text: '【一百二十分金用法】每山15度分为5格，每格3度。中间一格为正线（旺相），左右各一格为兼线（可用），最外两格为空亡线（凶不可用）。具体操作：用罗盘一百二十分金层（在二十四山外一圈），将指针对准所定坐向后，查看指针是否落在该山的正线格内。若落在正线格=分金正确可用；落在兼线格=略偏但可用需注意；落在空亡线=此向不可立必须调整。据《催官篇》「分金差一线，富贵不相见」。空亡线之度数为大空亡小空亡（孤虚之位）。', ...src('催官篇','paraphrased'), chapter: '分金法', keywords: ["一百二十分金","正线兼线空亡","罗盘层","三度一格"], school: '理气派·分金',
    rule: { dimension: 'facing', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '分金法', recommendation: '罗盘120分金层：正线(中3度)可用，兼线(左右各3度)次之，空亡(最外各3度)不可用' }, applicableTo: ['yin'] } },
  { id: 'GEN_FENJINMETHOD_002', text: '【七十二龙格龙法】七十二龙为罗盘天盘之一层，每山分三龙（上中下或左中右）。用法：以罗盘对准来龙入首处测量，查七十二龙层落在哪一龙上。若落在中龙（正龙）上为最吉，来龙纯正有力；落在旁龙上为次吉，力量稍减。七十二龙以六十甲子纳音配合：甲子金龙、丙寅火龙等，查龙属何五行，与穴之五行论生克。据《地理五诀》「格龙须用七十二龙，定穴须用一百二十分金」。操作：将罗盘圆心对准穴位，指针对准来龙方向读取七十二龙层之字。', ...src('地理五诀','paraphrased'), chapter: '格龙法', keywords: ["七十二龙","格龙法","中龙正龙","纳音五行"], school: '理气派·分金',
    rule: { dimension: 'facing', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '七十二龙', recommendation: '罗盘对来龙读取72龙层：中龙为正配最吉' }, applicableTo: ['yin'] } },
];
