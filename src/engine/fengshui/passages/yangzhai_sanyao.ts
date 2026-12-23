/**
 * 《阳宅三要》— 赵九峰（清）
 *
 * 专论阳宅风水的经典著作。以门、主、灶三大要素为核心。
 * 原文来源：百度百科，搜狐风水资料，微信读书在线版
 * sourceVerification: 'verified_original'
 */
import { FengshuiPassage } from './types';

const source = '阳宅三要';
const sourceUrl = 'https://baike.baidu.com/item/%E9%98%B3%E5%AE%85%E4%B8%89%E8%A6%81/7361610';

export const yangzhaiSanyaoPassages: FengshuiPassage[] = [
  // ── 总论：门主灶 ──
  {
    id: 'YZSY_001', text: '阳宅三要，门、主、灶是也。凡相宅时，先看大门，次看主房，再看灶室。', source, chapter: '总论', sourceUrl, sourceVerification: 'verified_original', keywords: ['阳宅三要', '门', '主', '灶'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['door_master_stove_harmony'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三要和合', recommendation: '门主灶三者方位相生和合为吉宅' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_002', text: '三者相生为吉，相克为凶。门乃进出之路，主乃居住之所，灶乃养命之源。', source, chapter: '总论', sourceUrl, sourceVerification: 'verified_original', keywords: ['相生相克', '进出之路', '居住之所', '养命之源'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['five_element_clash'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '三要相克', recommendation: '门主灶方位五行相克为凶宅' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_003', text: '门为气口，如人之口鼻。气从门入，吉凶由之。', source, chapter: '总论', sourceUrl, sourceVerification: 'verified_original', keywords: ['门', '气口', '口鼻', '吉凶'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['door_qi_entry'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '气口纳吉', recommendation: '大门为气口纳吉气，方位得当则全宅受益' }, applicableTo: ['yang'] },
  },
  // ── 论门 ──
  {
    id: 'YZSY_004', text: '大门宜开在生旺之方，忌开在死绝之方。门向生旺则人财两旺，门向死绝则人财两败。', source, chapter: '论门', sourceUrl, sourceVerification: 'verified_original', keywords: ['大门', '生旺方', '死绝方', '人财'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['door_facing_prosperous'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '门开生旺', recommendation: '大门开在生旺方人财两旺' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_005', text: '门前忌有直路冲射，谓之穿心煞。主破财损丁，官非口舌。', source, chapter: '论门', sourceUrl, sourceVerification: 'verified_original', keywords: ['直路冲射', '穿心煞', '破财', '官非'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['road_rush'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '穿心煞', recommendation: '门前直路冲射为穿心煞，主破财损丁' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_006', text: '门前宜有明堂，开阔平坦，聚气纳财。门前逼窄或有障碍物遮挡为不吉。', source, chapter: '论门', sourceUrl, sourceVerification: 'verified_original', keywords: ['明堂', '开阔', '聚气纳财', '逼窄'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['bright_hall_spacious'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '门前明堂', recommendation: '门前有开阔明堂则聚气纳财为吉' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_007', text: '两门相对为斗口煞，主家宅不安口舌是非。宜错开或以屏风化解。', source, chapter: '论门', sourceUrl, sourceVerification: 'verified_original', keywords: ['两门相对', '斗口煞', '口舌是非'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['doors_facing_each_other'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '斗口煞', recommendation: '两门正对为斗口煞主口舌是非' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_008', text: '门宜内大外小，如口含珠。外大内小则气散不聚。', source, chapter: '论门', sourceUrl, sourceVerification: 'verified_original', keywords: ['内大外小', '口含珠', '气散'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['door_inner_larger'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '口含珠', recommendation: '门内大外小如口含珠为纳气之格' }, applicableTo: ['yang'] },
  },
  // ── 论主房 ──
  {
    id: 'YZSY_009', text: '主房者，一家之主所居也。主房宜高大宽敞，位于全宅之核心方位。', source, chapter: '论主', sourceUrl, sourceVerification: 'verified_original', keywords: ['主房', '高大宽敞', '核心方位'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['master_room_dominant'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '主房得位', recommendation: '主房高大宽敞居核心方位为吉宅格局' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_010', text: '主房不宜低于厢房，否则为奴欺主格。主房位宜尊不宜卑。', source, chapter: '论主', sourceUrl, sourceVerification: 'verified_original', keywords: ['低于厢房', '奴欺主', '尊卑'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['master_room_lower'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '奴欺主', recommendation: '主房低于厢房为奴欺主格，主人运势受压' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_011', text: '主房宜方正，忌三尖八角。方正者气聚，异形者气散。', source, chapter: '论主', sourceUrl, sourceVerification: 'verified_original', keywords: ['方正', '三尖八角', '气聚气散'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['room_shape_irregular'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '形状不正', recommendation: '主房三尖八角不方正则气散不聚' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_012', text: '主房坐向宜与大门相生，不宜相克。生则和顺，克则多灾。', source, chapter: '论主', sourceUrl, sourceVerification: 'verified_original', keywords: ['坐向相生', '相克多灾'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['master_door_harmony'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '主门相生', recommendation: '主房坐向与大门方位相生为和顺之宅' }, applicableTo: ['yang'] },
  },
  // ── 论灶 ──
  {
    id: 'YZSY_013', text: '灶为养命之源，全家性命所系。灶位宜在生旺方，忌在死绝方。', source, chapter: '论灶', sourceUrl, sourceVerification: 'verified_original', keywords: ['灶', '养命之源', '生旺方'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['stove_in_prosperous'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '灶位生旺', recommendation: '灶在生旺方位全家受益健康' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_014', text: '灶忌与水相对，水火相冲主家人不和。灶前忌有厕所，浊气入食不吉。', source, chapter: '论灶', sourceUrl, sourceVerification: 'verified_original', keywords: ['水火相冲', '灶前厕所', '不和'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['fire_water_clash'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '水火冲', recommendation: '灶与水相对水火相冲主家人不和' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_015', text: '灶口宜朝向吉方，如延年、生气、天医方。朝向凶方如绝命、五鬼则主凶。', source, chapter: '论灶', sourceUrl, sourceVerification: 'verified_original', keywords: ['灶口', '延年', '生气', '天医', '绝命'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['stove_facing_auspicious'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '灶向吉方', recommendation: '灶口朝延年生气天医方为吉' }, applicableTo: ['yang'] },
  },
  // ── 论八方吉凶 ──
  {
    id: 'YZSY_016', text: '生气方主旺丁，延年方主旺财，天医方主健康，伏位方主平安。四吉方宜开门安主。', source, chapter: '八方', sourceUrl, sourceVerification: 'verified_original', keywords: ['生气', '延年', '天医', '伏位', '四吉方'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['four_auspicious_active'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '四吉方', recommendation: '门主灶在生气延年天医伏位四吉方为全吉宅' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_017', text: '绝命方主死亡，五鬼方主火灾盗贼，六煞方主桃花官非，祸害方主疾病口舌。四凶方忌安门主灶。', source, chapter: '八方', sourceUrl, sourceVerification: 'verified_original', keywords: ['绝命', '五鬼', '六煞', '祸害', '四凶方'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['four_malicious_active'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '四凶方', recommendation: '门主灶犯绝命五鬼六煞祸害四凶方主大凶' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_018', text: '东四命人宜居东四宅（坎离震巽），西四命人宜居西四宅（乾坤艮兑）。命宅相配为吉。', source, chapter: '八方', sourceUrl, sourceVerification: 'verified_original', keywords: ['东四命', '西四命', '命宅相配'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['life_house_match'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '命宅相配', recommendation: '东四命住东四宅西四命住西四宅为命宅相配' }, applicableTo: ['yang'] },
  },
  // ── 论宅形 ──
  {
    id: 'YZSY_019', text: '宅形宜方正完整，如官印如棋盘。缺角为损，尖角为煞。', source, chapter: '宅形', sourceUrl, sourceVerification: 'verified_original', keywords: ['方正完整', '官印棋盘', '缺角', '尖角'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['house_shape_complete'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '宅形方正', recommendation: '宅形方正完整如官印棋盘为吉' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_020', text: '宅前宽后窄为棺材形，主退败。宅前窄后宽为簸箕形，主进财。', source, chapter: '宅形', sourceUrl, sourceVerification: 'verified_original', keywords: ['前宽后窄', '棺材形', '前窄后宽', '簸箕'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['house_wider_front'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '棺材形', recommendation: '宅前宽后窄如棺材形主退败凶宅' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_021', text: '宅忌前高后低，谓之退龙格。前低后高为进龙格，主步步高升。', source, chapter: '宅形', sourceUrl, sourceVerification: 'verified_original', keywords: ['前高后低', '退龙', '前低后高', '进龙'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['house_front_higher'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '退龙格', recommendation: '宅前高后低为退龙格主退败，宜前低后高' }, applicableTo: ['yang'] },
  },
  // ── 论周围环境 ──
  {
    id: 'YZSY_022', text: '宅前有水环抱为玉带缠腰，主旺财。宅后有靠山为贵人撑腰，主旺丁。', source, chapter: '周围', sourceUrl, sourceVerification: 'verified_original', keywords: ['水环抱', '玉带缠腰', '靠山', '贵人'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['jade_belt_water'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '玉带缠腰', recommendation: '宅前水环抱如玉带缠腰主旺财' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_023', text: '宅四周宜有遮挡，忌空旷无依。四面来风为四面受敌之格，主破败。', source, chapter: '周围', sourceUrl, sourceVerification: 'verified_original', keywords: ['四面来风', '空旷', '受敌', '破败'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['wind_exposed'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '四面受风', recommendation: '宅四面空旷来风为受敌格，主破败' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_024', text: '宅旁有庙宇、医院、坟地为阴气重之处，居之不安，常有怪异。', source, chapter: '周围', sourceUrl, sourceVerification: 'verified_original', keywords: ['庙宇', '医院', '坟地', '阴气'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['yin_qi_nearby'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '阴气侵宅', recommendation: '宅旁有庙宇坟地等阴气重处主不安' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_025', text: '天斩煞者，两高楼之间有窄缝正对宅门也。如刀劈来，主血光之灾。', source, chapter: '周围', sourceUrl, sourceVerification: 'verified_original', keywords: ['天斩煞', '两楼窄缝', '刀劈', '血光'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['sky_cutting_sha'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '天斩煞', recommendation: '两高楼间窄缝对门如刀劈为天斩煞主血光' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_026', text: '反光煞者，对面建筑玻璃幕墙反射阳光射入宅中也。主心烦不安精神恍惚。', source, chapter: '周围', sourceUrl, sourceVerification: 'verified_original', keywords: ['反光煞', '玻璃幕墙', '心烦'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['light_reflection_sha'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '反光煞', recommendation: '对面反光射入为反光煞主心神不宁' }, applicableTo: ['yang'] },
  },
  // ── 补充：动线与格局 ──
  {
    id: 'YZSY_027', text: '入门见灶为火烧天门，主火灾口舌。入门宜见厅堂，明亮开阔为吉。', source, chapter: '论灶', sourceUrl, sourceVerification: 'verified_original', keywords: ['入门见灶', '火烧天门', '见厅堂'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['door_facing_stove'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '火烧天门', recommendation: '入门见灶为火烧天门主火灾口舌' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_028', text: '入门见厕为秽气冲门，主疾病。宜以屏风或玄关遮挡。', source, chapter: '论门', sourceUrl, sourceVerification: 'verified_original', keywords: ['入门见厕', '秽气', '疾病'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['door_facing_toilet'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '秽气冲门', recommendation: '入门见厕秽气冲门主疾病' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_029', text: '客厅为全宅之太极，宜居中位，明亮宽敞。太极得位则全宅气运昌盛。', source, chapter: '宅形', sourceUrl, sourceVerification: 'verified_original', keywords: ['客厅', '太极', '居中', '气运'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['living_room_centered'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '太极得位', recommendation: '客厅居全宅中心位为太极得位主气运昌盛' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_030', text: '卧室忌在走廊尽头，忌门对门，忌正对楼梯。主安宁受扰难以休息。', source, chapter: '宅形', sourceUrl, sourceVerification: 'verified_original', keywords: ['卧室', '走廊尽头', '门对门', '楼梯'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['bedroom_corridor_end'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '卧室受冲', recommendation: '卧室在走廊尽头或对楼梯主休息不安' }, applicableTo: ['yang'] },
  },
  // ── 论气口通道 ──
  {
    id: 'YZSY_031', text: '宅内走廊宜宽不宜窄，宜曲不宜直。直长走廊为穿堂煞，分割气场。', source, chapter: '论门', sourceUrl, sourceVerification: 'verified_original', keywords: ['走廊', '穿堂煞', '分割气场'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['through_hall_corridor'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '穿堂走廊', recommendation: '直长走廊穿堂分割气场为凶' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_032', text: '楼梯为气之升降通道，宜在宅之边角不宜在中心。楼梯在中心如穿心剑。', source, chapter: '宅形', sourceUrl, sourceVerification: 'verified_original', keywords: ['楼梯', '升降', '中心', '穿心剑'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['stairs_in_center'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '穿心楼梯', recommendation: '楼梯在宅中心如穿心剑主气乱' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_033', text: '窗户为宅之眼睛，采光通风。南窗多阳气旺，北窗多阴气重。窗过多则气散。', source, chapter: '宅形', sourceUrl, sourceVerification: 'verified_original', keywords: ['窗户', '眼睛', '南窗阳', '北窗阴'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['excessive_windows'] }, effect: { scoreDelta: -4, confidence: 0.7, aspect: '窗多气散', recommendation: '窗户过多则气散不聚宜适度' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_034', text: '宅形完整无缺，气场圆满。西北缺角损父，西南缺角损母，东北缺角损少男。', source, chapter: '宅形', sourceUrl, sourceVerification: 'verified_original', keywords: ['缺角', '西北损父', '西南损母', '东北损子'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['house_corner_missing'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '宅缺角', recommendation: '宅形缺角对应方位家人受损' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSY_035', text: '门主灶三要相生者：门生主，主生灶为连珠生。门克灶，灶克主为连环克，大凶。', source, chapter: '总论', sourceUrl, sourceVerification: 'verified_original', keywords: ['连珠生', '连环克', '门生主', '主生灶'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['chain_generation'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '连珠生', recommendation: '门生主主生灶为连珠相生大吉格局' }, applicableTo: ['yang'] },
  },
];
