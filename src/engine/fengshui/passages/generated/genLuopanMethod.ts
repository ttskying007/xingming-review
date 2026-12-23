/**
 * 罗盘实操方法论(三盘测量法)
 * 基于古籍方法论生成 — 含识别法/计算法/断法
 */
import { FengshuiPassage } from '../types';
const src = (s: string, v: 'verified_original'|'paraphrased'|'inferred' = 'paraphrased') => ({ source: s, sourceUrl: 'https://ctext.org', sourceVerification: v });

export const genLuopanMethodPassages: FengshuiPassage[] = [
  { id: 'GEN_LUOPANMETHOD_001', text: '【罗盘三大盘用法区分】地盘正针——以磁北为基准（指南针所指），用于定坐山朝向（立向）。识别：罗盘最内一圈二十四山即为地盘。天盘缝针——比地盘顺时针偏7.5度（半山），用于消砂纳水（测来水去水方位）。识别：地盘外移半格的一圈。人盘中针——比地盘逆时针偏7.5度（半山），用于拨砂（测砂之方位判断砂之吉凶）。识别：在天盘地盘之间的一圈。实操：测坐向用地盘，测水用天盘，测砂用人盘。据《罗经透解》「三盘三用不可混」。', ...src('罗经透解','paraphrased'), chapter: '三盘法', keywords: ["三盘用法","地盘正针","天盘缝针","人盘中针"], school: '罗盘派',
    rule: { dimension: 'facing', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '罗盘三盘', recommendation: '定向用地盘(正针)，消水用天盘(缝针)，拨砂用人盘(中针)' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_LUOPANMETHOD_002', text: '【罗盘使用实操步骤】第一步：将罗盘托于胸前双手平端保持水平。第二步：身体面向测量方向站定。第三步：等待磁针完全静止不再摆动。第四步：转动内盘使天池中磁针的红色尖端对准天池底部的红线（即子午线）。第五步：此时以十字线的前方（远离身体方向）所压的二十四山字读取朝向。注意事项：远离金属物、电磁干扰、带有铁质的建筑；手机须关机或远离罗盘一米以上。据《罗经透解》操作篇。若磁针反复摆动不停，该处可能有地磁异常不宜立穴。', ...src('罗经透解','paraphrased'), chapter: '实操步骤', keywords: ["罗盘操作","五步法","磁针静止","避免干扰"], school: '罗盘派',
    rule: { dimension: 'facing', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '罗盘操作', recommendation: '五步：平托→面向→等静→对针→读数。避开金属电磁干扰' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_LUOPANMETHOD_003', text: '【坐向精确测量法】测阳宅坐向：站在大门内向外看，以罗盘地盘正针读取前方方位=朝向，身后方位=坐山。测阴宅坐向：站在墓碑前方面向墓碑，以罗盘读取墓碑面所朝方向=朝向。兼向判定：若指针压在两山之间的分界线附近（差2-3度内），则为"兼向"需要特殊处理。纯卦判定：指针落在一山的正中区域（离分界线5度以上）为纯卦可放心立向。据《地理五诀》「兼向须查是否出卦犯阴阳差错」。空亡判定：指针正好落在两山分界线上为大空亡不可用。', ...src('地理五诀','paraphrased'), chapter: '测量法', keywords: ["测坐向","阳宅阴宅","兼向判定","空亡"], school: '罗盘派',
    rule: { dimension: 'facing', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '坐向测量', recommendation: '阳宅门内向外测，阴宅墓碑面朝方向测；注意兼向空亡' }, applicableTo: ['yin','yang'] } },
];
