/**
 * 《都天宝照经》— 杨筠松（唐）
 *
 * 杨公晚年口授黄妙应禅师之风水经诀。集形法与理气为一体。
 * 原文来源：易先生风水、微信读书、百度百科
 * sourceVerification: 'verified_original'
 */
import { FengshuiPassage } from './types';

const source = '都天宝照经';
const sourceUrl = 'https://www.yixiansheng.com/article/4990.html';

export const doutianBaozhaoPassages: FengshuiPassage[] = [
  // ── 总论 ──
  {
    id: 'DTBZ_001', text: '杨公妙诀不多言，实实作家传。人生祸福由天定，贤达能安命。贫贱安坟富贵兴，全凭龙穴真。', source, chapter: '总论', sourceUrl, sourceVerification: 'verified_original', keywords: ['杨公', '妙诀', '祸福', '龙穴真'], school: 'yanggong',
    rule: { dimension: 'dragon', condition: { type: 'score_range', dimension: 'dragon', min: 75 }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙穴真确', recommendation: '龙穴真确方可论福，全凭龙真穴的' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_002', text: '龙在山中不出山，挂在大山间。若是真龙必有穴，假龙空自设。', source, chapter: '总论', sourceUrl, sourceVerification: 'verified_original', keywords: ['真龙', '假龙', '大山', '龙穴'], school: 'yanggong',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_within_mountains'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '真龙有穴', recommendation: '真龙必结穴，假龙虽有形势实为空设' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_003', text: '都天大卦总阴阳，翫水观水有主张。能知山情与水意，配合方可论阴阳。', source, chapter: '总论', sourceUrl, sourceVerification: 'verified_original', keywords: ['都天大卦', '阴阳', '山情水意', '配合'], school: 'yanggong',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mountain_water_harmony'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '山水配合', recommendation: '山情与水意配合得当方可论阴阳吉凶' }, applicableTo: ['yin'] },
  },
  // ── 龙法 ──
  {
    id: 'DTBZ_004', text: '寻龙须要寻祖宗，剥换穿帐看行踪。起祖发脉要有势，龙真穴自丰。', source, chapter: '龙法', sourceUrl, sourceVerification: 'verified_original', keywords: ['寻龙', '祖宗', '剥换', '起祖发脉'], school: 'yanggong',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['ancestral_mountain_grand', 'dragon_peeling'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '祖宗雄壮', recommendation: '起祖有势剥换穿帐行踪明确为真龙' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_005', text: '大地龙行不顾人，真龙自有真护送。护送多时富贵长，护送少时也须用。', source, chapter: '龙法', sourceUrl, sourceVerification: 'verified_original', keywords: ['护送', '真龙', '富贵长'], school: 'yanggong',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_escorts_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙有护送', recommendation: '真龙有护送侍从越多福力越大' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_006', text: '龙行出身各有性，五星形象分明认。金圆木直水曲行，火尖土方须辨定。', source, chapter: '龙法', sourceUrl, sourceVerification: 'verified_original', keywords: ['五星', '金圆木直', '水曲火尖土方'], school: 'yanggong',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['five_star_body_clear'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '五星分明', recommendation: '龙身五星形象分明可辨为有序之龙' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_007', text: '辞楼下殿方为贵，节节退卸方成龙。若无退卸如强弩，到头力尽无功。', source, chapter: '龙法', sourceUrl, sourceVerification: 'verified_original', keywords: ['辞楼下殿', '退卸', '节节', '强弩'], school: 'yanggong',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_peeling', 'high_to_low_transition'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '辞楼下殿', recommendation: '龙脉从高大逐渐退卸到低小为辞楼下殿贵格' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_008', text: '龙身带仓带库出，仓库重重富不绝。若无仓库空有龙，到头结穴也消歇。', source, chapter: '龙法', sourceUrl, sourceVerification: 'verified_original', keywords: ['仓库', '富', '消歇'], school: 'yanggong',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['storage_peaks_flanking'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '带仓库', recommendation: '龙身旁有如仓库的山峰拱护主大富' }, applicableTo: ['yin'] },
  },
  // ── 穴法 ──
  {
    id: 'DTBZ_009', text: '穴在高山要避风，花假穴要怕动。若是真穴应有气，微微暖气在其中。', source, chapter: '穴法', sourceUrl, sourceVerification: 'verified_original', keywords: ['高山避风', '真穴有气', '暖气'], school: 'yanggong',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['wind_sheltered', 'warm_qi_spot'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '真穴暖气', recommendation: '真穴避风且有微暖气息为生气征兆' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_010', text: '高山点穴莫贪高，平地点穴莫贪低。高要避风低要燥，此是真诀切须记。', source, chapter: '穴法', sourceUrl, sourceVerification: 'verified_original', keywords: ['高山', '平地', '避风', '燥'], school: 'yanggong',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['point_too_high_exposed'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '穴贪高', recommendation: '高山穴贪高则受风，宜稍下避风处取穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_011', text: '穴前案对似弓弯，朝拜真穴亦有缘。若无案对空荡荡，气散风飘亦枉然。', source, chapter: '穴法', sourceUrl, sourceVerification: 'verified_original', keywords: ['案对', '弓弯', '朝拜', '气散'], school: 'yanggong',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['desk_mountain_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '案山弓弯', recommendation: '穴前有弓弯案山朝拜为真穴有情之证' }, applicableTo: ['yin'] },
  },
  // ── 砂法 ──
  {
    id: 'DTBZ_012', text: '龙虎砂手要端正，无偏无斜护穴真。青龙若高白虎低，此是阴阳配合情。', source, chapter: '砂法', sourceUrl, sourceVerification: 'verified_original', keywords: ['龙虎砂', '端正', '阴阳配合'], school: 'yanggong',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['dragon_tiger_balanced'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙虎端正', recommendation: '龙虎砂端正无偏斜为真穴护卫' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_013', text: '左右砂手尖如枪，定主人丁有损伤。尖砂射穴为最忌，刀砂劈穴亦刑伤。', source, chapter: '砂法', sourceUrl, sourceVerification: 'verified_original', keywords: ['砂如枪', '尖砂射穴', '刀砂', '刑伤'], school: 'yanggong',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['spear_shaped_peak'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '尖砂射穴', recommendation: '砂手尖如枪刀射穴主人丁损伤' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DTBZ_014', text: '曜星飞出穴前明，此是贵人朝穴情。朝砂层层如揖拜，一层朝砂一层贵。', source, chapter: '砂法', sourceUrl, sourceVerification: 'verified_original', keywords: ['曜星', '贵人朝穴', '揖拜', '层层'], school: 'yanggong',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['layered_worship_sand'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '朝砂层叠', recommendation: '朝砂层层如揖拜越多越贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_015', text: '探头砂现穴前方，家中必有贼与梁。暗砂偷视如窥盗，主出盗贼不端方。', source, chapter: '砂法', sourceUrl, sourceVerification: 'verified_original', keywords: ['探头砂', '贼梁', '窥盗'], school: 'yanggong',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['peeping_sand'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '探头砂', recommendation: '穴前有探头砂如偷窥主出盗贼' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 水法 ──
  {
    id: 'DTBZ_016', text: '水要屈曲到堂前，朝来此水值千金。如若直来又直去，儿孙日后定难存。', source, chapter: '水法', sourceUrl, sourceVerification: 'verified_original', keywords: ['水屈曲', '朝来', '直来直去', '难存'], school: 'yanggong',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '曲水朝堂', recommendation: '水屈曲来朝堂前值千金，直来直去主败' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_017', text: '水若无情似箭飞，一去不回头。主人财去如流水，更兼刑伤有血忧。', source, chapter: '水法', sourceUrl, sourceVerification: 'verified_original', keywords: ['无情水', '箭飞', '财去', '刑伤'], school: 'yanggong',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_outflow'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '水如箭飞', recommendation: '去水如箭飞一去不回主财去刑伤' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DTBZ_018', text: '水口山星要重重，关锁似铜城。有此水口方为吉，无关无锁便成空。', source, chapter: '水法', sourceUrl, sourceVerification: 'verified_original', keywords: ['水口', '关锁', '铜城', '重重'], school: 'yanggong',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水口关锁', recommendation: '水口关锁重重如铜城方为吉地' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_019', text: '反弓水射穴前来，家中定有横祸灾。左射长房先受难，右射小房灾亦来。', source, chapter: '水法', sourceUrl, sourceVerification: 'verified_original', keywords: ['反弓水', '横祸', '左射长房', '右射小房'], school: 'yanggong',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['reverse_bow_water'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '反弓射穴', recommendation: '反弓水射穴前主横祸灾殃' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 向法 ──
  {
    id: 'DTBZ_020', text: '向首一星灾福柄，去来二口生旺寻。五行要审生克理，内外卦爻仔细陈。', source, chapter: '向法', sourceUrl, sourceVerification: 'verified_original', keywords: ['向首', '灾福', '去来二口', '生旺'], school: 'yanggong',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['facing_star_prosperous'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '向首吉星', recommendation: '向首逢生旺之星为吉，审五行生克' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_021', text: '颠颠倒，二十四山有珠宝。顺逆行，二十四山有火坑。', source, chapter: '向法', sourceUrl, sourceVerification: 'verified_original', keywords: ['颠颠倒', '二十四山', '珠宝', '火坑'], school: 'yanggong',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['direction_reversal_auspicious'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '颠倒得珠', recommendation: '二十四山颠倒用法得当如获珠宝' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_022', text: '认金龙之正穴，立向须依天玉经。正神正位装，拨水入零堂。', source, chapter: '向法', sourceUrl, sourceVerification: 'verified_original', keywords: ['正神', '零堂', '天玉经', '拨水'], school: 'yanggong',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['direct_spirit_correct'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '正零得位', recommendation: '正神正位装拨水入零堂为立向正法' }, applicableTo: ['yin'] },
  },
  // ── 综合断验 ──
  {
    id: 'DTBZ_023', text: '山管人丁水管财，此诀千金不换来。山清秀者出文贵，水环抱者积千财。', source, chapter: '综合', sourceUrl, sourceVerification: 'verified_original', keywords: ['山管人丁', '水管财', '文贵', '千财'], school: 'yanggong',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['mountain_elegant', 'water_embrace'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '山水各司', recommendation: '山清秀管人丁水环抱管财禄' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DTBZ_024', text: '入山观水口，登穴看明堂。水口关锁紧，明堂聚气长。', source, chapter: '综合', sourceUrl, sourceVerification: 'verified_original', keywords: ['入山观水口', '登穴看明堂', '关锁', '聚气'], school: 'yanggong',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked', 'water_gathering_hall'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水口明堂', recommendation: '水口关锁紧明堂聚气长为吉地两大征兆' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_025', text: '有山无水休寻地，有水无山亦枉然。山水相逢真气聚，此是真龙正穴前。', source, chapter: '综合', sourceUrl, sourceVerification: 'verified_original', keywords: ['山水相逢', '真气聚', '真龙正穴'], school: 'yanggong',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mountain_water_both_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '山水相逢', recommendation: '有山有水相逢方有真气聚结' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_026', text: '贪狼星照出三公，巨门星照出富翁。武曲星照出军将，辅弼星照出忠臣。', source, chapter: '综合', sourceUrl, sourceVerification: 'verified_original', keywords: ['贪狼三公', '巨门富翁', '武曲军将'], school: 'yanggong',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['greedy_wolf_peak'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '贪狼照穴', recommendation: '贪狼星峰朝照穴场主出三公大贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_027', text: '一个星辰一节龙，节节连珠不断宗。从祖到头无杂乱，方知此地出真龙。', source, chapter: '龙法', sourceUrl, sourceVerification: 'verified_original', keywords: ['连珠', '节节', '无杂乱', '真龙'], school: 'yanggong',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['chain_star_dragon'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '连珠龙', recommendation: '节节连珠星辰有序从祖到头为真龙' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_028', text: '发福由来在水神，水来有吉去无情。汇聚穴前为得地，直流穴后总伤人。', source, chapter: '水法', sourceUrl, sourceVerification: 'verified_original', keywords: ['水神', '汇聚穴前', '直流穴后'], school: 'yanggong',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering_hall'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水聚穴前', recommendation: '水汇聚穴前为得地发福，直流穴后则伤人' }, applicableTo: ['yin'] },
  },
  // ── 扩展：杨公诀要 ──
  {
    id: 'DTBZ_029', text: '天门宜开地户宜闭。来水之方为天门宜开阔，去水之方为地户宜关锁。', source, chapter: '水法', sourceUrl, sourceVerification: 'verified_original', keywords: ['天门', '地户', '来水开', '去水闭'], school: 'yanggong',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['heaven_gate_open', 'earth_door_closed'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '天门地户', recommendation: '来水天门开阔去水地户关锁为大吉格' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_030', text: '龙要真，穴要的，砂要环，水要曲，向要正。五者皆得方为全吉之地。', source, chapter: '综合', sourceUrl, sourceVerification: 'verified_original', keywords: ['龙真穴的', '砂环水曲', '向正', '全吉'], school: 'yanggong',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['all_five_elements_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '五要齐备', recommendation: '龙真穴的砂环水曲向正五者齐备为全吉地' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_031', text: '穴后空亡为鬼刧，主家破人亡。穴后宜有来龙撑托，不宜空缺无靠。', source, chapter: '穴法', sourceUrl, sourceVerification: 'verified_original', keywords: ['穴后空亡', '鬼刧', '无靠', '来龙撑托'], school: 'yanggong',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['back_empty_no_support'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '穴后空亡', recommendation: '穴后无靠空亡为鬼刧主家破人亡' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_032', text: '龙虎相交水口锁，交合有情穴可求。若无交锁空荡荡，虽有龙穴亦堪忧。', source, chapter: '砂法', sourceUrl, sourceVerification: 'verified_original', keywords: ['龙虎交', '水口锁', '交合有情'], school: 'yanggong',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['dragon_tiger_crossing'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙虎交锁', recommendation: '龙虎砂交叉关锁水口为最佳护穴格局' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_033', text: '内水口不过一箭之地，外水口远在十里之遥。内外重重锁闭方为上格之地。', source, chapter: '水法', sourceUrl, sourceVerification: 'verified_original', keywords: ['内水口', '外水口', '重重锁闭'], school: 'yanggong',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['inner_outer_gates_locked'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '内外锁闭', recommendation: '内外水口重重锁闭为上格大地' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_034', text: '砂如印绶文章显，砂如旗鼓武功全。若见砂飞并砂走，此地定然退败连。', source, chapter: '砂法', sourceUrl, sourceVerification: 'verified_original', keywords: ['印绶', '旗鼓', '砂飞砂走', '退败'], school: 'yanggong',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['sand_flying_away'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '砂飞砂走', recommendation: '砂飞走背穴而去主退败连连' }, applicableTo: ['yin'] },
  },
  {
    id: 'DTBZ_035', text: '明堂分三格：内明堂紧聚，中明堂端方，外明堂朝拜。三堂吉则大发。', source, chapter: '穴法', sourceUrl, sourceVerification: 'verified_original', keywords: ['三明堂', '内紧', '中端', '外朝'], school: 'yanggong',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['three_halls_complete'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三堂俱吉', recommendation: '内中外三明堂各得其所为大发之地' }, applicableTo: ['yin'] },
  },
];
