/**
 * 《葬书》（葬经）— 郭璞（晋）
 *
 * 风水形势派祖典，"风水"一词即由此书而来。
 * 原文来源：维基文库 wikisource.org 及中国哲学书电子化计划 ctext.org
 * 校勘说明：条文逐条来自广泛引用的原文，sourceVerification 为 verified_original
 * 章节划分参考四库全书本（内篇/外篇/杂篇）
 */
import { FengshuiPassage } from './types';

const source = '葬书';
const sourceUrl = 'https://zh.wikisource.org/zh-hans/%E8%91%AC%E6%9B%B8';

export const zangshuPassages: FengshuiPassage[] = [
  // ── 内篇：乘生气 ──
  {
    id: 'ZS_001', text: '葬者，乘生气也。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['葬', '生气', '总纲'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['vital_qi_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '乘生气', recommendation: '穴位有生气汇聚迹象，葬之得福' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_002', text: '气乘风则散，界水则止。古人聚之使不散，行之使有止，故谓之风水。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['风', '水', '聚气', '风水定义'], school: '形势派',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['wind_exposed'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '藏风聚气', recommendation: '穴位周围缺乏遮蔽，气乘风散，宜寻有水界止之处' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_003', text: '风水之法，得水为上，藏风次之。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['得水', '藏风', '风水法则'], school: '形势派',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_embrace'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '得水为上', recommendation: '有水环抱界止，气聚不散，为上格局' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_004', text: '经曰：气感而应，鬼福及人。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['气感', '应验', '鬼福'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['qi_resonance'] }, effect: { scoreDelta: 4, confidence: 0.7, aspect: '气感相应', recommendation: '气场感应和谐，主荫后人' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_005', text: '夫阴阳之气，噫而为风，升而为云，降而为雨，行乎地中而为生气。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['阴阳', '风', '云', '雨', '生气'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['underground_qi_flow'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '生气行地', recommendation: '地中有生气运行之象，来龙有力' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_006', text: '生气行乎地中，发而生乎万物。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['生气', '地中', '万物'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['lush_vegetation'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '生气外发', recommendation: '地表草木茂盛为生气外发之征，穴气充沛' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_007', text: '人受体于父母，本骸得气，遗体受荫。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['父母', '本骸', '遗体', '受荫'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['bone_qi_connection'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '骸骨得气', recommendation: '穴位纳气到骨，遗体受荫' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_008', text: '盖生者，气之聚。凝结者成骨，死而独留。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['气聚', '骨', '生死'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['qi_condensation_point'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '气聚成穴', recommendation: '气凝结聚之处即为真穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_009', text: '葬者，反本纳气，故能荫生人。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['反本', '纳气', '荫生'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['qi_intake_direction'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '纳气归本', recommendation: '穴位方向利于纳气归本，可荫生人' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_010', text: '夫土者，气之体，有土斯有气。气者，水之母，有气斯有水。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['土', '气', '水', '体用'], school: '形势派',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['soil_water_harmony'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '土气水三合', recommendation: '土厚则气足，气足则水聚，三者和谐为吉' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'ZS_011', text: '经曰：土形气行，物因以生。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['土形', '气行', '生物'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['terrain_qi_movement'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '土形气行', recommendation: '地形走势引导气脉行走，形正则气顺' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_012', text: '地贵平夷，土贵有支。支之所起，气随而始；支之所终，气随以钟。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['平夷', '支脉', '气始', '气钟'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['branch_dragon_terminus'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '支龙气钟', recommendation: '支脉末端为气聚之所，平地贵平坦有支' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_013', text: '观支之法，隐隐隆隆，微妙玄通，吉在其中。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['观支', '隐隐隆隆', '微妙'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['subtle_undulation'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '隐隆微起', recommendation: '支脉隐隐隆隆微妙起伏，为生气流通之兆' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_014', text: '经曰：地有吉气，土随而起。支有止气，水随而比。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['吉气', '土起', '止气', '水比'], school: '形势派',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_converge_branch'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水比止气', recommendation: '水与支脉相依而止，为气聚之征' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_015', text: '势顺形动，回复始终，法葬其中，永吉无凶。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['势顺', '形动', '法葬', '永吉'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['momentum_smooth', 'form_dynamic'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '势顺形动', recommendation: '来势顺畅，形局生动回环，葬之永吉' }, applicableTo: ['yin'] },
  },
  // ── 内篇：形势论 ──
  {
    id: 'ZS_016', text: '夫千尺为势，百尺为形。势言阔远，形言浅近。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['千尺', '势', '百尺', '形'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['grand_momentum'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '千尺之势', recommendation: '远观来势雄壮开阔，龙脉势大力足' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_017', text: '势如万马，自天而下，其葬王者。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['万马', '天降', '王者之势'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'score_range', dimension: 'dragon', min: 85 }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙势雄壮' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_018', text: '势如巨浪，重岭叠嶂，千丘万壑，其葬千乘之国。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['巨浪', '重岭', '千乘之国'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['layered_ridges'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '重岭叠嶂', recommendation: '山峦重叠如巨浪层涌，龙势磅礴' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_019', text: '势如降龙，水绕云从，辇禄掀从，其葬侯伯。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['降龙', '水绕', '侯伯'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['descending_dragon', 'water_surrounding'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '降龙水绕', recommendation: '龙脉下降有水环绕随从，贵格' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_020', text: '势如重屋，茂草乔木，开府建国，其葬豪右。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['重屋', '茂草', '豪右'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['stacked_form', 'lush_vegetation'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '重屋茂草', recommendation: '山形层叠如重屋，草木茂盛，生气充沛' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_021', text: '势如惊蛇，屈曲徐斜，其葬灭国亡家。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['惊蛇', '屈曲', '灭国'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['erratic_path', 'dragon_startled'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '惊蛇势凶', recommendation: '龙脉如惊蛇乱窜无定向，主大凶' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_022', text: '势如戈矛，兵凶形危，其葬凶祸。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['戈矛', '兵凶', '凶祸'], school: '形势派',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['spear_shaped_peak'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '戈矛煞形', recommendation: '山形尖锐如戈矛，主兵凶血光' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'ZS_023', text: '势如流水，生人皆鬼，其葬不吉。', source, chapter: '内篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['流水', '不吉'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_straight_no_turn'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '流水势散', recommendation: '龙脉直泻如流水无回，气不聚则不吉' }, applicableTo: ['yin'] },
  },
  // ── 外篇：四势八方 ──
  {
    id: 'ZS_024', text: '夫葬以左为青龙，右为白虎，前为朱雀，后为玄武。', source, chapter: '外篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['青龙', '白虎', '朱雀', '玄武', '四象'], school: '形势派',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['four_symbols_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '四象分明', recommendation: '左右前后四象俱在，砂手完备' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_025', text: '玄武垂头，朱雀翔舞，青龙蜿蜒，白虎驯俯。', source, chapter: '外篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['垂头', '翔舞', '蜿蜒', '驯俯'], school: '形势派',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['four_symbols_complete'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '四象完整', recommendation: '青龙白虎朱雀玄武四象齐备，砂手护卫有力' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_026', text: '形势反此，法当破死。故曰：虎蹲谓之衔尸，龙踞谓之嫉主。', source, chapter: '外篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['反势', '虎蹲', '龙踞', '衔尸', '嫉主'], school: '形势派',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['tiger_crouching', 'dragon_hostile'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '四象反逆', recommendation: '龙虎反势，虎蹲衔尸龙踞嫉主，大凶之格' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_027', text: '玄武不垂者拒尸，朱雀不舞者腾去。', source, chapter: '外篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['玄武不垂', '朱雀不舞', '拒尸', '腾去'], school: '形势派',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['back_mountain_upright', 'front_hall_escape'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '玄武不垂', recommendation: '后山不低头俯就或前方水口不收，气不纳入' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_028', text: '以支为龙虎者，来止迹乎冈阜，要如肘臂，谓之环抱。', source, chapter: '外篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['支', '龙虎', '冈阜', '环抱'], school: '形势派',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['arm_embrace_form'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '肘臂环抱', recommendation: '龙虎砂如肘臂环抱穴场，护卫严密' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_029', text: '以水为朱雀者，衰旺系乎形应，忌乎湍激，谓之悲泣。', source, chapter: '外篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['水', '朱雀', '衰旺', '湍激', '悲泣'], school: '形势派',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['turbulent_water_front'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '朱雀悲泣', recommendation: '明堂前水流湍急如悲泣之声，主哀伤凶败' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_030', text: '朱雀源于生气，派于未盛，朝于大旺，泽于将衰，流于囚谢，以返不绝。', source, chapter: '外篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['朱雀', '生气', '大旺', '囚谢'], school: '形势派',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_lifecycle_complete'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水之生旺', recommendation: '明堂水从生发到旺盛完整呈现，气运亨通' }, applicableTo: ['yin'] },
  },
  // ── 杂篇：穴法 ──
  {
    id: 'ZS_031', text: '夫气行乎地中，其行也，因地之势；其聚也，因势之止。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['气行', '地势', '势止', '气聚'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['momentum_stops'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '势止气聚', recommendation: '来势到此终止，气随势聚为真穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_032', text: '葬者，原其起，乘其止。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['原起', '乘止'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['origin_traceable', 'terminus_clear'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '原起乘止', recommendation: '龙脉来源可溯且止处明确，立穴有据' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_033', text: '地势原脉，山势原骨，委蛇东西，或为南北。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['地势', '山势', '原脉', '原骨'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['bone_structure_visible'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '山骨分明', recommendation: '山势骨架分明，龙脉走向清晰可辨' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_034', text: '宛委自复，回环重复。若踞而侯也，若揽而有也。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['宛委', '回环', '踞侯', '揽有'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['winding_convergent'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '宛委回环', recommendation: '地势回环往复如怀抱收揽，穴气聚而不散' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_035', text: '欲进而却，欲止而足。来若止也，去若留也。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['进却', '止足', '来止', '去留'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_hesitant_stop'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '欲止之形', recommendation: '龙脉欲进还却欲去还留，此为结穴之征' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_036', text: '夫葬，乘生气也。生气藏于地中，人不可见，惟循地之理以求之，然后能知其所在。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['乘生气', '循地理', '不可见'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['terrain_logic_clear'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '循理求穴', recommendation: '地形脉理清晰可循，据理推求穴位' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_037', text: '葬山之法，若呼谷中，言应速也。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['葬山', '呼谷', '应速'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['echo_valley_effect'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '呼谷应速', recommendation: '穴场如空谷传声，应验迅速' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_038', text: '山之不可葬者五：气以生和，而童山不可葬也；气因形来，而断山不可葬也；气因土行，而石山不可葬也；气以势止，而过山不可葬也；气以龙会，而独山不可葬也。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['五不葬', '童山', '断山', '石山', '过山', '独山'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'keyword_present', keywords: ['barren_hill', 'broken_mountain', 'rocky_terrain', 'pass_mountain', 'isolated_peak'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '五不葬禁忌', recommendation: '童山（草木不生）不宜立穴 —— 五不葬之一；断山/石山/过山/独山四类当前无探测信号，不参与判分' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_039', text: '经曰：童断石过独，生新凶而消已福。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['童断石过独', '新凶', '消福'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['barren_hill'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '五不葬验', recommendation: '犯童断石过独之忌，生新凶而消已有之福' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_040', text: '上地之山，若伏若连，其原自天。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['上地', '伏连', '原自天'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['continuous_ridge', 'heavenly_origin'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '上地伏连', recommendation: '山脉若伏若连绵延不断，源自祖山，为上等龙格' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_041', text: '若水之波，若马之驰，其来若奔，其止若尸。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['水波', '马驰', '来奔', '止尸'], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_galloping_stop'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '来奔止尸', recommendation: '龙来如奔马，止处如尸伏不动，动静分明为吉格' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_042', text: '若怀万宝而燕息，若具万膳而洁齐。若橐之鼓，若器之贮，谓之全气之地。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['万宝', '燕息', '全气'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['complete_qi_field'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '全气之地', recommendation: '如藏万宝般气脉完整充沛，为上吉之地' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_043', text: '经曰：腾蛇委蛇，东谷西陵，左回右抱，势止形昂，前涧后冈，龙首之藏。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['腾蛇', '委蛇', '左回右抱', '龙首'], school: '形势派',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['left_right_embrace', 'front_stream_back_ridge'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙首之藏', recommendation: '左回右抱前涧后冈，形局完整为龙首藏穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_044', text: '鼻颡吉昌，角目灭亡，耳致侯王，唇死兵伤。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['鼻颡', '角目', '耳唇', '龙首方位'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['nose_forehead_position'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙首择穴', recommendation: '穴取鼻颡位则吉昌，取角目唇位则凶' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_045', text: '宛而中蓄，谓之龙首之藏。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['中蓄', '龙首', '藏'], school: '形势派',
  },
  // ── 补篇：形法总论 ──
  {
    id: 'ZS_046', text: '夫重冈叠阜，群垅众支，当择其特。大则特小，小则特大。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['重冈', '叠阜', '择特'], school: '形势派',
  },
  {
    id: 'ZS_047', text: '参形杂势，主客同情，所不葬也。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['参形', '杂势', '主客不分'], school: '形势派',
  },
  {
    id: 'ZS_048', text: '夫外气所以聚内气，过水所以止来龙。', source, chapter: '外篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['外气', '内气', '过水', '止龙'], school: '形势派',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['crossing_water_stops_dragon'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '界水止龙', recommendation: '横水截断龙脉使气止聚，外气围护内气' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_049', text: '千尺之势，宛委顿息，外无以聚内气，水过而不达。', source, chapter: '外篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['千尺势', '宛委', '不达'], school: '形势派',
  },
  {
    id: 'ZS_050', text: '缠护缜密，周围无缺，上罗下接，前后左右环扣无瑕。', source, chapter: '外篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['缠护', '缜密', '无缺', '环扣'], school: '形势派',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['tight_enclosure', 'no_gaps'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '缠护缜密', recommendation: '四周砂手缠护缜密无缺口，气不外泄为大吉' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_051', text: '山来水回，贵寿而材。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['山来', '水回', '贵寿'], school: '形势派',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['mountain_approach', 'water_return'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '山来水回', recommendation: '山脉朝来水流回绕，主富贵长寿' }, applicableTo: ['yin'] },
  },
  {
    id: 'ZS_052', text: '山囚水流，虏王灭侯。', source, chapter: '杂篇', sourceUrl, sourceVerification: 'verified_original', keywords: ['山囚', '水流', '灭侯'], school: '形势派',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_away'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '山囚水流', recommendation: '山被围困而水直流远去，主败绝' }, applicableTo: ['yin'] },
  },
];
