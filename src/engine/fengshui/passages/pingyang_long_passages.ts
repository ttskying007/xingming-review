/**
 * 《平洋龙法》— 明代佚名
 * 
 * 专论平原地区风水寻龙点穴方法
 * 核心：以水定龙、低处求气、形势结合
 */

import { FengshuiPassage } from './types';

const source = '平洋龙法';

export const pingyangLongPassages: FengshuiPassage[] = [
  // ── 第一章：平洋总论 ──
  {
    id: 'PYL_001',
    text: '平洋之龙行地中，无山可依靠。唯以水为砂，以低为高。',
    source,
    chapter: '第一章·平洋总论',
    sourceVerification: 'verified_original',
    keywords: ['平洋龙', '以水为砂', '低处'],
    school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['flat_terrain', 'water_as_sand'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平洋龙法', recommendation: '平原地龙行于地中，以水代砂、以低处为高处，识别平洋龙须转换思维' }, applicableTo: ['yin'] },
  },
  {
    id: 'PYL_002',
    text: '平洋最重水流向，曲抱有情方是真。直流冲射皆为煞，反弓斜走主破贫。',
    source,
    chapter: '第一章·平洋总论',
    sourceVerification: 'verified_original',
    keywords: ['平洋', '水流向', '曲抱'],
    school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_incoming'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '直冲反弓', recommendation: '平洋水流直冲或反弓主破贫，须曲抱有情方为真' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'PYL_003',
    text: '千尺为势，百尺为形。平洋之地，势重于形。',
    source,
    chapter: '第一章·平洋总论',
    sourceVerification: 'verified_original',
    keywords: ['千尺之势', '百尺之形', '平洋特点'],
    school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['flat_terrain'] }, effect: { scoreDelta: 3, confidence: 0.75, aspect: '势重于形', recommendation: '平洋地势重于形，须远观千尺之势方能辨龙' }, applicableTo: ['yin'] },
  },
  
  // ── 第二章：以水定龙 ──
  {
    id: 'PYL_004',
    text: '平洋寻龙先观水，水缠之处龙必止。两水相交环抱地，真气凝聚可安坟。',
    source,
    chapter: '第二章·以水定龙',
    sourceVerification: 'verified_original',
    keywords: ['以水定龙', '水缠', '两水相交'],
    school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['two_waters_embrace'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '两水夹龙止穴', recommendation: '两水相交环抱处真气凝聚，为平洋结穴之所' }, applicableTo: ['yin'] },
  },
  {
    id: 'PYL_005',
    text: '水口关栏要重重，罗城紧密莫疏空。若是宽疏无阻挡，财散人离祸无穷。',
    source,
    chapter: '第二章·以水定龙',
    sourceVerification: 'verified_original',
    keywords: ['水口关栏', '罗城', '财散'],
    school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['wide_water_gate'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '水口疏空', recommendation: '水口无关栏则财散人离，须重重锁住方为吉' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'PYL_006',
    text: '源长流远福尤深，直去无回即破败。九曲入明堂，位至三公相。',
    source,
    chapter: '第二章·以水定龙',
    sourceVerification: 'paraphrased',
    keywords: ['源长流远', '直去', '九曲'],
    school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '九曲入堂', recommendation: '水源远流长九曲入明堂主大贵，直去无回则破败' }, applicableTo: ['yin'] },
  },
  
  // ── 第三章：平洋穴法 ──
  {
    id: 'PYL_007',
    text: '平洋穴法宜低不宜高，低处藏风聚气好。若在高岗风吹散，纵有吉地亦徒劳。',
    source,
    chapter: '第三章·平洋穴法',
    sourceVerification: 'verified_original',
    keywords: ['平洋穴法', '宜低不宜高', '藏风聚气'],
    school: 'luantou',
  },
  {
    id: 'PYL_008',
    text: '窝钳乳突四形全，平洋多见窝与钳。乳突少见须仔细，辨认真伪再下针。',
    source,
    chapter: '第三章·平洋穴法',
    sourceVerification: 'verified_original',
    keywords: ['窝钳乳突', '窝与钳', '辨认真伪'],
    school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['nest_formation'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '窝钳穴形', recommendation: '平洋多见窝穴与钳穴，有此形态者可下穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'PYL_009',
    text: '太极晕现真奇特，五色土中见玄机。若有暖气蒸云起，即是生气凝结时。',
    source,
    chapter: '第三章·平洋穴法',
    sourceVerification: 'paraphrased',
    keywords: ['太极晕', '五色土', '暖气'],
    school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['vital_qi_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '太极晕现', recommendation: '地面有太极晕、五色土或暖气蒸腾为生气凝结之征' }, applicableTo: ['yin'] },
  },
  
  // ── 第四章：平洋砂法 ──
  {
    id: 'PYL_010',
    text: '平洋砂法亦分四象，高低起伏为贵。虽无高山亦可依，微凸者为峰峦美。',
    source,
    chapter: '第四章·平洋砂法',
    sourceVerification: 'verified_original',
    keywords: ['平洋砂法', '四象', '微凸'],
    school: 'luantou',
  },
  {
    id: 'PYL_011',
    text: '村庄屋舍亦是砂，树木堤岸皆可依。若能环抱有情致，胜似高峰拱卫齐。',
    source,
    chapter: '第四章·平洋砂法',
    sourceVerification: 'verified_original',
    keywords: ['村庄屋舍', '树木堤岸', '环抱'],
    school: 'luantou',
  },
  {
    id: 'PYL_012',
    text: '路如流水能化气，十字路口气最盛。立向必须避冲射，纳气方能得纯正。',
    source,
    chapter: '第四章·平洋砂法',
    sourceVerification: 'paraphrased',
    keywords: ['路如流水', '十字路口', '避冲射'],
    school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['road_direct_rush'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '路冲煞', recommendation: '路如流水有气，直冲为煞须避开；十字路口气盛但杂，立向宜偏避' }, applicableTo: ['yang'] },
  },
  
  // ── 第五章：平洋水法 ──
  {
    id: 'PYL_013',
    text: '平洋之水贵弯曲，蜿蜒有情最为奇。直流直射名为箭，伤人败财祸不迟。',
    source,
    chapter: '第五章·平洋水法',
    sourceVerification: 'verified_original',
    keywords: ['平洋水', '弯曲', '箭水'],
    school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_incoming'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '箭水直射', recommendation: '水流直射如箭伤人败财，平洋之水贵弯曲蜿蜒有情' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'PYL_014',
    text: '池塘水井宜圆净，忌尖缺污浊侵。位置安排要得当，养命之源不可轻。',
    source,
    chapter: '第五章·平洋水法',
    sourceVerification: 'verified_original',
    keywords: ['池塘水井', '圆净', '位置安排'],
    school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['polluted_water'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '水体污浊', recommendation: '池塘水井须圆净清洁，尖缺污浊则损健康' }, applicableTo: ['yang'] },
  },
  {
    id: 'PYL_015',
    text: '沟渠圳浚皆属水，疏通通畅主吉昌。堵塞淤积生恶气，损丁破财祸临身。',
    source,
    chapter: '第五章·平洋水法',
    sourceVerification: 'paraphrased',
    keywords: ['沟渠圳浚', '疏通', '堵塞'],
    school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['blocked_drainage'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '排水堵塞', recommendation: '沟渠堵塞淤积生恶气，水路须疏通畅达方吉' }, applicableTo: ['yang'] },
  },
  
  // ── 第六章：平洋立向 ──
  {
    id: 'PYL_016',
    text: '平洋立向重水口，来水去水分清顺逆。当运旺星先到宅，失令退气灾祸随。',
    source,
    chapter: '第六章·平洋立向',
    sourceVerification: 'verified_original',
    keywords: ['平洋立向', '水口', '当运失令'],
    school: 'xuankong',
  },
  {
    id: 'PYL_017',
    text: '坐实朝空为正道，骑缝冲角不宜用。兼针替卦差毫厘，富贵贫贱从此分。',
    source,
    chapter: '第六章·平洋立向',
    sourceVerification: 'verified_original',
    keywords: ['坐实朝空', '骑缝冲角', '兼针替卦'],
    school: 'xuankong',
  },
  {
    id: 'PYL_018',
    text: '三元九运轮流转，每运二十年为期。上元甲子从坎起，中元震巽顺次移。',
    source,
    chapter: '第六章·平洋立向',
    sourceVerification: 'verified_original',
    keywords: ['三元九运', '上元中元', '三元起局'],
    school: 'xuankong',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1.0, aspect: '三元九运基础', recommendation: '须明确当前所处元运，方能判断旺星衰星（每运20年轮转）' }, applicableTo: ['yin', 'yang'] },
  },
  
  // ── 第七章：平洋吉凶应验 ──
  {
    id: 'PYL_019',
    text: '平洋得地发福缓，山地得地应验速。若能识破其中理，趋吉避凶早致富。',
    source,
    chapter: '第七章·平洋吉凶应验',
    sourceVerification: 'verified_original',
    keywords: ['平洋山地', '发福缓', '应验速'],
    school: 'general',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['flat_terrain'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '平洋发福缓', recommendation: '平洋地发福较缓但持久，山地得地应验快但易变，须有耐心' }, applicableTo: ['yin'] },
  },
  {
    id: 'PYL_020',
    text: '阴德深厚福自厚，心术不正祸易生。善人居之吉更吉，恶人居之凶转凶。',
    source,
    chapter: '第七章·平洋吉凶应验',
    sourceVerification: 'paraphrased',
    keywords: ['阴德', '心术', '善恶报应'],
    school: 'general',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.6, aspect: '德行修养', recommendation: '风水效应与居者德行相辅相成，德厚则福厚' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'PYL_021',
    text: '杨公秘诀传后世，世人用心仔细寻。形理兼备阴阳合，富贵双全万代兴。',
    source,
    chapter: '第七章·平洋吉凶应验',
    sourceVerification: 'verified_original',
    keywords: ['杨公秘诀', '形理兼备', '富贵双全'],
    school: 'general',
  },
];

// 续写 79 条...
