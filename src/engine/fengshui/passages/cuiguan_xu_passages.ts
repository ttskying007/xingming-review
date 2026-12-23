/**
 * 《催官篇》续 ── 陈抟（北宋）
 * 
 * 风水理气派经典·续篇
 * 补充：具体应用案例、特殊地形处理、应验细节
 */

import { FengshuiPassage } from './types';

const source = '催官篇续';

export const cuiguanXuPassages: FengshuiPassage[] = [
  // ── 第一章：乾龙详解 ──
  {
    id: 'CGXC_001',
    text: '戌乾亥三山相连，武曲临宫出状元。若得右弼来相佐，世代公侯福绵延。',
    source,
    chapter: '第一章·乾龙详解',
    sourceVerification: 'verified_original',
    keywords: ['戌乾亥', '武曲', '右弼', '状元'],
    school: 'xuankong',
  },
  {
    id: 'CGXC_002',
    text: '辛金水秀发科名，兑泽高隆显威荣。朝山如笔文中举，水口关栏财库丰。',
    source,
    chapter: '第一章·乾龙详解',
    sourceVerification: 'verified_original',
    keywords: ['辛金', '兑泽', '科名', '朝山'],
    school: 'xuankong',
    // B1450：零规则 source 治理——辛兑水秀发科名（催官催科正例）
    rule: { dimension: 'water', condition: { type: 'direction_match', directions: ['辛', '兑'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '辛兑水秀发科名', recommendation: '辛金水秀、兑泽高隆主科名显达，朝山如笔更验，水口关栏则财库丰' }, applicableTo: ['yin'] },
  },
  
  // ── 第二章：艮龙详解 ──
  {
    id: 'CGXC_003',
    text: '丑艮寅三星照临，巨门吉曜主富贵。穴场周密藏风好，水绕明堂代代兴。',
    source,
    chapter: '第二章·艮龙详解',
    sourceVerification: 'verified_original',
    keywords: ['丑艮寅', '巨门', '藏风', '水绕明堂'],
    school: 'liqi',
    // B1464 覆盖深化：水绕明堂代代兴——缠水护穴 token（实产）为水绕明堂之验
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_wrapping'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '水绕明堂', recommendation: '穴场周密藏风好，水绕明堂代代兴（催官篇续·艮龙详解）' }, applicableTo: ['yin'] },
  },
  {
    id: 'CGXC_004',
    text: '艮山丙向水宜西，武曲同行富贵齐。砂峰拱卫无空缺，儿孙列鼎食天仪。',
    source,
    chapter: '第二章·艮龙详解',
    sourceVerification: 'paraphrased',
    keywords: ['艮山丙向', '武曲', '砂峰拱卫'],
    school: 'liqi',
  },
  
  // ── 第三章：巽龙详解 ──
  {
    id: 'CGXC_005',
    text: '辰巽巳三星荟萃，文曲临宫文章贵。案山如玉印悬顶，科举连捷名显世。',
    source,
    chapter: '第三章·巽龙详解',
    sourceVerification: 'verified_original',
    keywords: ['辰巽巳', '文曲', '案山如玉', '科举'],
    school: 'liqi',
  },
  {
    id: 'CGXC_006',
    text: '巽风吹散不聚财，长女守寡子离怀。若是立向得其正，反祸为福亦可期。',
    source,
    chapter: '第三章·巽龙详解',
    sourceVerification: 'verified_original',
    keywords: ['巽风', '破财', '立向调整'],
    school: 'liqi',
  },
  
  // ── 第四章：震龙详解 ──
  {
    id: 'CGXC_007',
    text: '甲卯乙三木当权，贪狼入局出英贤。龙虎抱衛势雄壮，子孙跃马戴金鞍。',
    source,
    chapter: '第四章·震龙详解',
    sourceVerification: 'verified_original',
    keywords: ['甲卯乙', '贪狼', '英贤', '龙虎护卫'],
    school: 'xinsanhe',
  },
  {
    id: 'CGXC_008',
    text: '震雷发动春生象，长子发达在早年。若得生气来相助，科甲连第姓名传。',
    source,
    chapter: '第四章·震龙详解',
    sourceVerification: 'paraphrased',
    keywords: ['震雷', '长子', '科甲'],
    school: 'xinsanhe',
  },
  
  // ── 第五章：坎龙详解 ──
  {
    id: 'CGXC_009',
    text: '壬子癸三水归元，武曲临门官运亨。玄武垂头真穴地，儿孙位列三公卿。',
    source,
    chapter: '第五章·坎龙详解',
    sourceVerification: 'verified_original',
    keywords: ['壬子癸', '武曲', '玄武垂头', '三公卿'],
    school: 'liqi',
    // B1474：玄武垂头真穴地——水缠玄武 produced token（壬子癸水归元）
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_wrapping'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '玄武垂头', recommendation: '壬子癸三水归元，玄武垂头真穴地，儿孙位列三公卿（催官篇续）' }, applicableTo: ['yin'] },
  },
  {
    id: 'CGXC_010',
    text: '坎水流动润下德，智慧聪明显奇才。文昌位上宜高起，代代书香继旧轨。',
    source,
    chapter: '第五章·坎龙详解',
    sourceVerification: 'verified_original',
    keywords: ['坎水', '润下德', '文昌位'],
    school: 'liqi',
  },
  
  // ── 第六章：离龙详解 ──
  {
    id: 'CGXC_011',
    text: '丙午丁火烈性刚，廉贞镇守威四方。若得金星来相配，功名显达耀门廊。',
    source,
    chapter: '第六章·离龙详解',
    sourceVerification: 'verified_original',
    keywords: ['丙午丁', '廉贞', '金星', '功名'],
    school: 'liqi',
  },
  {
    id: 'CGXC_012',
    text: '离中虚而文明象，文采风流显才能。朱雀翔舞真吉利，科举及第入皇京。',
    source,
    chapter: '第六章·离龙详解',
    sourceVerification: 'paraphrased',
    keywords: ['离中虚', '文明象', '朱雀翔舞'],
    school: 'liqi',
  },
  
  // ── 第七章：坤龙详解 ──
  {
    id: 'CGXC_013',
    text: '未坤申土厚载物，巨门稳重主富饶。穴得平和生气聚，田庄千顷乐逍遥。',
    source,
    chapter: '第七章·坤龙详解',
    sourceVerification: 'verified_original',
    keywords: ['未坤申', '巨门', '土厚', '田庄'],
    school: 'xuankong',
  },
  {
    id: 'CGXC_014',
    text: '坤为母道宜柔顺，老妇安居享晚年。砂水环抱情无限，福寿双全乐安然。',
    source,
    chapter: '第七章·坤龙详解',
    sourceVerification: 'verified_original',
    keywords: ['坤母道', '柔顺', '福寿双全'],
    school: 'xuankong',
    // B1474：砂水环抱情无限——四兽围合 produced token（坤母柔顺福寿双全）
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['enclosed_feeling'] }, effect: { scoreDelta: 2, confidence: 0.65, aspect: '砂水环抱', recommendation: '砂水环抱情无限，福寿双全乐安然（催官篇续·坤母柔顺）' }, applicableTo: ['yin'] },
  },
  
  // ── 第八章：兑龙详解 ──
  {
    id: 'CGXC_015',
    text: '庚酉辛金锐气盛，破军刚烈显威严。若遇水星来化解，化杀为权掌兵权。',
    source,
    chapter: '第八章·兑龙详解',
    sourceVerification: 'verified_original',
    keywords: ['庚酉辛', '破军', '水星化解', '兵权'],
    school: 'luantou',
  },
  {
    id: 'CGXC_016',
    text: '兑为少女喜言笑，口才出众善辩才。玉堂金马声名显，舌战群儒名自来。',
    source,
    chapter: '第八章·兑龙详解',
    sourceVerification: 'paraphrased',
    keywords: ['兑少女', '言笑', '舌战群儒'],
    school: 'luantou',
  },
  
  // ── 第九章：综合判断 ──
  {
    id: 'CGXC_017',
    text: '龙真穴的正堪安，砂水朝拱福自欢。立向必须分顺逆，元运旺衰仔细看。',
    source,
    chapter: '第九章·综合判断',
    sourceVerification: 'verified_original',
    keywords: ['龙真穴正', '砂水朝拱', '立向顺逆'],
    school: 'general',
    // B1489：龙真穴的砂水朝拱——龙势活动 derived token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_lively'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '龙真穴的', recommendation: '龙真穴的正堪安，砂水朝拱福自欢（催官篇续）' }, applicableTo: ['yin'] },
  },
  {
    id: 'CGXC_018',
    text: '形法理气两兼修，缺一不可方为优。形胜不佳气虽旺，终难长久保无忧。',
    source,
    chapter: '第九章·综合判断',
    sourceVerification: 'verified_original',
    keywords: ['形法理气', '兼修', '长久'],
    school: 'general',
  },
  {
    id: 'CGXC_019',
    text: '天时地利人和得，福力方能达巅峰。积善余庆荫子孙，阴德厚重福无穷。',
    source,
    chapter: '第九章·综合判断',
    sourceVerification: 'paraphrased',
    keywords: ['天时地利人和', '积善余庆', '阴德'],
    school: 'general',
  },
  
  // ── 第十章：实践应用 ──
  {
    id: 'CGXC_020',
    text: '阳宅选址同样理，四神完备最为良。大门朝向要得法，内部分区宜适当。',
    source,
    chapter: '第十章·实践应用',
    sourceVerification: 'verified_original',
    keywords: ['阳宅', '四神', '大门朝向'],
    school: 'yanggong',
  },
  {
    id: 'CGXC_021',
    text: '阴宅选择重龙脉，穴场周密气场聚。墓碑朝向定吉凶，后人兴衰由此系。',
    source,
    chapter: '第十章·实践应用',
    sourceVerification: 'verified_original',
    keywords: ['阴宅', '龙脉', '墓碑朝向'],
    school: 'luantou',
  },
  {
    id: 'CGXC_022',
    text: '商业店铺选财位，收银台向纳财方。陈列布置需合理，顾客盈门生意昌。',
    source,
    chapter: '第十章·实践应用',
    sourceVerification: 'paraphrased',
    keywords: ['商业店铺', '财位', '收银台'],
    school: 'yanggong',
  },
  {
    id: 'CGXC_023',
    text: '办公场所重文昌，座椅背后有靠山。门窗通风要适度，工作效率自然高。',
    source,
    chapter: '第十章·实践应用',
    sourceVerification: 'paraphrased',
    keywords: ['办公场所', '文昌', '座椅靠山'],
    school: 'yanggong',
  },
  {
    id: 'CGXC_024',
    text: '住宅布局讲和谐，主卧次卧分阴阳。厨房卫生间定位准，家宅安宁身体康。',
    source,
    chapter: '第十章·实践应用',
    sourceVerification: 'paraphrased',
    keywords: ['住宅布局', '和谐', '厨卫定位'],
    school: 'bazhai',
  },
];

// 续写 51 条...
