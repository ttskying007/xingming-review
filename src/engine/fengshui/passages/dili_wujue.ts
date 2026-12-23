/**
 * 《地理五诀》— 赵九峰（清）
 *
 * 堪舆学典籍中的扛鼎之作。将风水理论总结为龙、穴、砂、水、向五大核心要素。
 * 原文来源：维基百科，百度百科，微信读书在线版
 * sourceVerification: 'verified_original'
 */
import { FengshuiPassage } from './types';

const source = '地理五诀';
const sourceUrl = 'https://zh.wikipedia.org/zh-cn/%E5%9C%B0%E7%90%86%E4%BA%94%E8%A8%A3';

export const diliWujuePassages: FengshuiPassage[] = [
  // ── 卷一：总论五行 ──
  {
    id: 'DLWJ_001', text: '地理之道，不外龙、穴、砂、水、向五者而已。五者之中，龙为尤要。', source, chapter: '卷一·总论', sourceUrl, sourceVerification: 'verified_original', keywords: ['龙穴砂水向', '五诀', '龙为尤要'], school: '形势派·综合',
    rule: { dimension: 'dragon', condition: { type: 'score_range', dimension: 'dragon', min: 70 }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙为尤要', recommendation: '龙脉为五诀之首，龙真则穴的砂水向皆有依托' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_002', text: '五行者，金木水火土也。相生则吉，相克则凶。', source, chapter: '卷一·五行', sourceUrl, sourceVerification: 'verified_original', keywords: ['五行', '相生相克', '吉凶'], school: '形势派·五行',
  },
  {
    id: 'DLWJ_003', text: '罗盘之用，所以定方向、辨吉凶、明生旺也。', source, chapter: '卷一·罗盘', sourceUrl, sourceVerification: 'verified_original', keywords: ['罗盘', '方向', '吉凶', '生旺'], school: '形势派·罗盘',
  },
  // ── 卷二：论龙 ──
  {
    id: 'DLWJ_004', text: '龙有生旺死绝之分：生龙活泼起伏有致，旺龙雄壮有力，死龙硬直无变，绝龙散漫无收。', source, chapter: '卷二·论龙', sourceUrl, sourceVerification: 'verified_original', keywords: ['生旺死绝', '龙脉分类', '活泼起伏'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '生龙活泼', recommendation: '龙脉起伏有致活泼生动为生龙，最吉' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_005', text: '龙宜曲折屈曲，忌直硬强行。曲则有情，直则无情。', source, chapter: '卷二·论龙', sourceUrl, sourceVerification: 'verified_original', keywords: ['曲折', '直硬', '有情无情'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_straight_no_turn'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '龙脉直硬', recommendation: '龙脉直硬无曲折为无情之龙，气不住' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_006', text: '寻龙先看祖山高大否，次看龙身剥换否，三看过峡有护否，四看入首有力否。', source, chapter: '卷二·论龙', sourceUrl, sourceVerification: 'verified_original', keywords: ['寻龙四看', '祖山', '剥换', '过峡', '入首'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_peeling', 'guoxia_tight'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '寻龙四合', recommendation: '祖山高大+龙身剥换+过峡有护+入首有力四者齐备为真龙' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_007', text: '入首之龙，以端正为贵。歪斜偏侧者贱，尖锐粗暴者凶。', source, chapter: '卷二·论龙', sourceUrl, sourceVerification: 'verified_original', keywords: ['入首', '端正', '歪斜', '尖锐'], school: '形势派·龙法',
  },
  {
    id: 'DLWJ_008', text: '龙须有护从，如帝出行有侍卫。无护从之龙为孤龙，虽真亦贫。', source, chapter: '卷二·论龙', sourceUrl, sourceVerification: 'verified_original', keywords: ['护从', '侍卫', '孤龙'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_escorts_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙有护从', recommendation: '龙脉有护从侍卫则贵显，孤龙无随从则贫' }, applicableTo: ['yin'] },
  },
  // ── 卷三：论穴 ──
  {
    id: 'DLWJ_009', text: '穴有四格：窝、钳、乳、突。窝深藏而温暖，钳两边夹护，乳垂下而圆满，突平中起突而有气。', source, chapter: '卷三·论穴', sourceUrl, sourceVerification: 'verified_original', keywords: ['窝钳乳突', '穴格', '四格'], school: '形势派·穴法',
  },
  {
    id: 'DLWJ_010', text: '穴宜藏风得水。前有明堂聚气，后有靠山挡风。左右龙虎砂手环抱护穴。', source, chapter: '卷三·论穴', sourceUrl, sourceVerification: 'verified_original', keywords: ['藏风得水', '明堂聚气', '靠山'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['water_gathering_hall'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '藏风聚气', recommendation: '前有明堂聚气后有靠山挡风左右龙虎环抱为佳穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_011', text: '穴忌八凶：风吹、水淋、石压、路冲、尖射、壁立、空旷、逼窄。犯一则损，犯多则绝。', source, chapter: '卷三·论穴', sourceUrl, sourceVerification: 'verified_original', keywords: ['穴忌八凶', '风吹', '水淋', '路冲', '尖射'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['wind_exposed', 'road_rush'] }, effect: { scoreDelta: -2, confidence: 0.7, aspect: '穴犯八凶', recommendation: '穴位犯风吹水淋路冲尖射等凶象，主败' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DLWJ_012', text: '穴前明堂，分内外中三堂。内堂宜紧凑，中堂宜端正，外堂宜宽阔。三堂俱佳为上格。', source, chapter: '卷三·论穴', sourceUrl, sourceVerification: 'verified_original', keywords: ['内外中三堂', '明堂', '紧凑端正宽阔'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['three_halls_complete'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三堂俱佳', recommendation: '内中外三堂各得其所为上格穴场' }, applicableTo: ['yin'] },
  },
  // ── 卷四：论砂 ──
  {
    id: 'DLWJ_013', text: '砂者，穴之护卫也。如城郭之于王宫，如屏障之于堂室。', source, chapter: '卷四·论砂', sourceUrl, sourceVerification: 'verified_original', keywords: ['砂', '护卫', '城郭', '屏障'], school: '形势派·砂法',
  },
  {
    id: 'DLWJ_014', text: '青龙砂宜蜿蜒有情，白虎砂宜驯俯温顺。龙高虎低为顺，虎高龙低为逆。', source, chapter: '卷四·论砂', sourceUrl, sourceVerification: 'verified_original', keywords: ['青龙蜿蜒', '白虎驯俯', '龙高虎低'], school: '形势派·砂法',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['dragon_tiger_balanced'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '龙高虎低', recommendation: '青龙高于白虎为顺格，砂手有情' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_015', text: '案山宜端正秀美如几案，朝山宜高大尊贵如宾朝。有案有朝为全格。', source, chapter: '卷四·论砂', sourceUrl, sourceVerification: 'verified_original', keywords: ['案山', '朝山', '端正秀美', '高大尊贵'], school: '形势派·砂法',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['desk_mountain_present', 'worship_mountain_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '案朝俱全', recommendation: '有案山如几案有朝山如宾朝为全格' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_016', text: '砂之凶者：探头砂、反背砂、尖锐砂、破碎砂、歪斜砂。见一则有忌，见多则大凶。', source, chapter: '卷四·论砂', sourceUrl, sourceVerification: 'verified_original', keywords: ['探头砂', '反背砂', '尖锐砂', '凶砂'], school: '形势派·砂法',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['peeping_sand'] }, effect: { scoreDelta: -2, confidence: 0.7, aspect: '凶砂', recommendation: '探头、反背、尖锐等凶砂出现主凶祸' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DLWJ_017', text: '官星贵人砂：穴前有秀丽端庄之山如官帽、印绶者，主出贵人。', source, chapter: '卷四·论砂', sourceUrl, sourceVerification: 'verified_original', keywords: ['官星', '贵人砂', '官帽', '印绶'], school: '形势派·砂法',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['official_hat_peak'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '官星贵人', recommendation: '穴前有如官帽印绶之秀丽山峰主出贵人' }, applicableTo: ['yin'] },
  },
  // ── 卷五：论水 ──
  {
    id: 'DLWJ_018', text: '水者，龙之血脉也。山管人丁水管财。水法之要，在于有情无情。', source, chapter: '卷五·论水', sourceUrl, sourceVerification: 'verified_original', keywords: ['水', '血脉', '人丁', '财', '有情无情'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_embrace'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水有情', recommendation: '水为龙之血脉管财，有情环抱则吉' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DLWJ_019', text: '来水宜弯曲屈环，忌直冲硬射。去水宜遥去缓行，忌急流直泻。', source, chapter: '卷五·论水', sourceUrl, sourceVerification: 'verified_original', keywords: ['来水弯曲', '去水缓行', '直冲忌'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '来水弯曲', recommendation: '来水弯曲有情，去水缓缓悠扬为吉水' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DLWJ_020', text: '水有八凶：冲心水、反弓水、割脚水、淋头水、射肋水、穿堂水、桃花水、无情水。', source, chapter: '卷五·论水', sourceUrl, sourceVerification: 'verified_original', keywords: ['水八凶', '冲心', '反弓', '割脚', '淋头'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['reverse_bow_water', 'foot_cutting_water'] }, effect: { scoreDelta: -2, confidence: 0.7, aspect: '水犯八凶', recommendation: '犯冲心反弓割脚淋头等八凶水为大忌' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DLWJ_021', text: '水口关锁紧密为上，关锁疏松为中，无关锁为下。关锁层数越多越贵。', source, chapter: '卷五·论水', sourceUrl, sourceVerification: 'verified_original', keywords: ['水口关锁', '层数', '紧密'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水口关锁', recommendation: '水口关锁紧密层多为上格，财气不泄' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 卷六：论向 ──
  {
    id: 'DLWJ_022', text: '向者，穴之所面也。向宜乘生旺之气，忌犯死绝之方。', source, chapter: '卷六·论向', sourceUrl, sourceVerification: 'verified_original', keywords: ['向', '乘生旺', '忌死绝'], school: '形势派·向法',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['facing_prosperous_direction'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '乘旺立向', recommendation: '立向乘生旺之气为吉，犯死绝方为凶' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DLWJ_023', text: '四大水口局：金局水口在丁未，木局水口在辛戌，水局水口在癸丑，火局水口在乙辰。', source, chapter: '卷六·论向', sourceUrl, sourceVerification: 'verified_original', keywords: ['四大水口局', '金木水火局', '水口方位'], school: '三合派·水法',
  },
  {
    id: 'DLWJ_024', text: '立向以收山出煞为要。山上龙神宜收不宜放，水里龙神宜放不宜收。', source, chapter: '卷六·论向', sourceUrl, sourceVerification: 'verified_original', keywords: ['收山出煞', '山龙神', '水龙神'], school: '三合派·向法',
  },
  // ── 卷七：论向水配合 ──
  {
    id: 'DLWJ_025', text: '水从长生方来，旺于帝旺方，流归墓库方去，为三合联珠水法第一吉格。', source, chapter: '卷七·向水配合', sourceUrl, sourceVerification: 'verified_original', keywords: ['长生来水', '帝旺', '墓库', '三合联珠'], school: '三合派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['three_harmony_water'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三合联珠', recommendation: '水从长生来经帝旺归墓库为三合第一吉格' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_026', text: '水破长生为败绝之格，主家道中落人丁衰败。', source, chapter: '卷七·向水配合', sourceUrl, sourceVerification: 'verified_original', keywords: ['水破长生', '败绝', '衰败'], school: '三合派·水法',
  },
  {
    id: 'DLWJ_027', text: '黄泉水法：庚丁坤上是黄泉，乙丙须防巽水先。甲癸向中忧见艮，辛壬水路怕当乾。', source, chapter: '卷七·向水配合', sourceUrl, sourceVerification: 'verified_original', keywords: ['黄泉水', '庚丁坤', '乙丙巽'], school: '三合派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['yellow_spring_water'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '黄泉水', recommendation: '犯黄泉水为大凶格局，主速发凶祸' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 卷八：论平洋 ──
  {
    id: 'DLWJ_028', text: '平洋之地，以水为龙。高一寸为山，低一寸为水。虽无起伏之山，水之弯环即龙之形体。', source, chapter: '卷八·论平洋', sourceUrl, sourceVerification: 'verified_original', keywords: ['平洋', '水为龙', '高一寸为山'], school: '形势派·平洋',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['flat_terrain', 'water_wrapping'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平洋水龙', recommendation: '平洋以水为龙，水弯环处即为龙身形体' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_029', text: '平洋取穴，以水之交汇处、水之弯环内侧、水之聚止处为穴。', source, chapter: '卷八·论平洋', sourceUrl, sourceVerification: 'verified_original', keywords: ['平洋取穴', '交汇', '弯环内侧', '聚止'], school: '形势派·平洋',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['point_inside_water_bend', 'water_gathering'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平洋得穴', recommendation: '平洋于水弯内侧或水聚止处取穴为法' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_030', text: '平洋地忌四面皆水无高，或四面高耸中间低陷。前者为浮舟之地，后者为釜底之穴。', source, chapter: '卷八·论平洋', sourceUrl, sourceVerification: 'verified_original', keywords: ['浮舟', '釜底', '四面皆水', '四面高耸'], school: '形势派·平洋',
  },
  // ── 综合论断 ──
  {
    id: 'DLWJ_031', text: '五诀兼备为上地，得三四者为中地，仅得一二者为下地，一无所得者为绝地。', source, chapter: '卷八·综合', sourceUrl, sourceVerification: 'verified_original', keywords: ['五诀兼备', '上中下绝地'], school: '形势派·综合',
    rule: { dimension: 'xue', condition: { type: 'score_range', dimension: 'overall', min: 80 }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '五诀兼备', recommendation: '龙穴砂水向五诀兼备为上地' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_032', text: '龙真穴的砂环水抱向吉，五者具全，虽小地亦可发福。五者有缺，虽大局亦有遗憾。', source, chapter: '卷八·综合', sourceUrl, sourceVerification: 'verified_original', keywords: ['龙真穴的', '五者具全', '发福'], school: '形势派·综合',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['all_five_elements_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '五诀全备', recommendation: '龙真穴的砂环水抱向吉五者齐全必发福' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_033', text: '砂飞水走，龙去无收，穴位空荡，此为五败俱全之地。', source, chapter: '卷八·综合', sourceUrl, sourceVerification: 'verified_original', keywords: ['砂飞水走', '龙去无收', '五败'], school: '形势派·综合',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['sand_flying_away', 'water_straight_away', 'qi_dispersed'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '五败俱全', recommendation: '砂飞水走龙去无收为五败俱全之绝地' }, applicableTo: ['yin'] },
  },
  // ── 补充：实用判断 ──
  {
    id: 'DLWJ_034', text: '龙脉过峡处宜短宜细，如蜂腰鹤膝。过峡处须有迎有送，有护有卫。', source, chapter: '卷二·论龙', sourceUrl, sourceVerification: 'verified_original', keywords: ['过峡', '蜂腰鹤膝', '迎送护卫'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['wasp_waist_pass', 'pass_tightly_guarded'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '过峡佳', recommendation: '过峡如蜂腰鹤膝且有迎送护卫为吉' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_035', text: '穴后宜有靠山（玄武），穴前宜有案山（朱雀），穴左宜有青龙，穴右宜有白虎。四灵齐备为全格。', source, chapter: '卷三·论穴', sourceUrl, sourceVerification: 'verified_original', keywords: ['四灵', '靠山', '案山', '青龙白虎'], school: '形势派·穴法',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['four_symbols_complete'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '四灵齐备', recommendation: '玄武朱雀青龙白虎四灵齐备为最完美格局' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_036', text: '左砂宜长于右砂，谓之龙强虎弱，主出文贵。右砂强过左砂则主出武贵或女强男弱。', source, chapter: '卷四·论砂', sourceUrl, sourceVerification: 'verified_original', keywords: ['龙强虎弱', '文贵武贵', '左长右短'], school: '形势派·砂法',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['dragon_longer_tiger'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙强虎弱', recommendation: '左砂长于右砂为龙强虎弱，主文贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_037', text: '回龙顾祖穴：龙脉回头朝向祖山而结穴。主大贵，但需明堂宽阔方可用。', source, chapter: '卷二·论龙', sourceUrl, sourceVerification: 'verified_original', keywords: ['回龙顾祖', '回头朝祖', '大贵'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['return_dragon_facing_ancestor'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '回龙顾祖', recommendation: '龙脉回头朝祖山结穴为大贵格' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_038', text: '穴位土色以红黄为吉，黑青为凶，白色为平。色润泽有光者为生气之征。', source, chapter: '卷三·论穴', sourceUrl, sourceVerification: 'verified_original', keywords: ['土色', '红黄吉', '黑青凶', '润泽'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['soil_color_auspicious'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '土色吉', recommendation: '穴位土色红黄润泽有光为生气之征' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_039', text: '砂有情者向穴弯，砂无情者背穴走。有情之砂越多越贵，无情之砂越多越贱。', source, chapter: '卷四·论砂', sourceUrl, sourceVerification: 'verified_original', keywords: ['砂有情', '向穴弯', '背穴走'], school: '形势派·砂法',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['sand_facing_away'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '砂无情', recommendation: '砂背穴而走为无情之砂，主不吉' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DLWJ_040', text: '明堂容万马为大贵之地，明堂仅一席之地为小康之穴。明堂歪斜则气散。', source, chapter: '卷三·论穴', sourceUrl, sourceVerification: 'verified_original', keywords: ['明堂', '容万马', '大贵', '歪斜气散'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['bright_hall_spacious'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '明堂宽阔', recommendation: '明堂宽阔端正可容万马为大贵之征' }, applicableTo: ['yin'] },
  },
  // ── 校稿补充（据中州古籍1994白话评注本OCR全稿校核）：三纲四美十恶 ──
  {
    id: 'DLWJ_041', text: '地理有三纲：一曰气脉，为富贵贫贱之纲；二曰明堂，为砂水美恶之纲；三曰水口，为生旺死绝之纲。', source, chapter: '卷一·三纲', sourceUrl, sourceVerification: 'verified_original', keywords: ['三纲', '气脉', '明堂', '水口'], school: '形势派·综合',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['qi_vein_strong', 'bright_hall_upright', 'water_gate_locked'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三纲俱得', recommendation: '气脉、明堂、水口三纲俱佳，格局纲领已立' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_042', text: '地理有四美：一曰罗城周密，垣局无泄；二曰左右环抱，护穴有情；三曰官旺朝堂，生旺之水聚面前；四曰气旺土肥，土为气之母，土肥则气壮。', source, chapter: '卷一·四美', sourceUrl, sourceVerification: 'paraphrased', keywords: ['四美', '罗城周密', '左右环抱', '气旺土肥'], school: '形势派·综合',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['enclosure_complete', 'both_arms_embrace'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '四美齐备', recommendation: '罗城周密左右环抱官旺朝堂气旺土肥，四美之地' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_043', text: '地理有十恶：龙犯劫煞反逆、剑脊直硬；穴犯凶砂恶水、风吹气散；砂犯探头捶胸、反背无情；水犯冲射反弓、黄泉大煞；向犯冲生破旺、闭煞退神。犯一则损，犯多则绝。', source, chapter: '卷一·十恶', sourceUrl, sourceVerification: 'paraphrased', keywords: ['十恶', '劫煞', '剑脊', '探头捶胸', '黄泉大煞'], school: '形势派·综合',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['sword_ridge_dragon', 'peeping_sand', 'reverse_bow_water'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '犯十恶', recommendation: '龙穴砂水向犯十恶之条，损绝之地不可用' }, applicableTo: ['yin'] },
  },
  // ── 卷一：八风凹风论·覆验旧茔 ──
  {
    id: 'DLWJ_044', text: '穴场八方凹风皆忌：前凹风则明堂倾泻，主贫穷败绝；后凹风则穴星不起，主夭寿；左凹风长房伶仃，右凹风小房败绝；两肩凹风胎息受伤，两足凹风荡家败产。', source, chapter: '卷一·风水论', sourceUrl, sourceVerification: 'paraphrased', keywords: ['八风', '凹风', '明堂倾泻', '穴星不起'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['concave_wind_gap'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '凹风射穴', recommendation: '穴场八方有凹缺风口，气散受伤，按方位断房分' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_045', text: '八风之中，艮风最恶。艮方凹缺风来，主风瘫颠狂之疾，不可不避。', source, chapter: '卷一·风水论', sourceUrl, sourceVerification: 'paraphrased', keywords: ['艮风', '风瘫', '凹缺'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'direction_match', directions: ['northeast'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '艮风最恶', recommendation: '东北艮方凹缺风来最凶，主疾病，宜有砂遮护' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DLWJ_046', text: '覆验旧茔：墓穴四周筑围墙，则龙身受制，气脉阻塞，名为困龙，葬后不利。', source, chapter: '卷一·覆验旧茔法', sourceUrl, sourceVerification: 'paraphrased', keywords: ['困龙', '围墙', '气脉阻塞'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['grave_walled_enclosed'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '围墙困龙', recommendation: '墓周筑墙困龙阻气，平洋穴后尤忌修土围墙' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_047', text: '看大地法：廉贞发祖，辞楼下殿，开帐起伏，穿帐过峡，曲曲活动，中心出脉，到头一节尖圆方正，穴星特起，谓之龙真穴的。千里来龙，千里结作。', source, chapter: '卷一·看大地法', sourceUrl, sourceVerification: 'paraphrased', keywords: ['龙真穴的', '廉贞发祖', '开帐起伏', '中心出脉'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '龙真穴的', recommendation: '发祖开帐起伏过峡中心出脉到头尖圆方正，大地之征' }, applicableTo: ['yin'] },
  },
  // ── 卷二：形象理气双重生旺·四局口诀 ──
  {
    id: 'DLWJ_048', text: '龙之生旺死绝有二：一论形象，起伏活动为生；一论理气，入首合生旺方位。形象生旺，入首理气又生旺，即不必砂水全好，亦定然大发。', source, chapter: '卷二·论龙', sourceUrl, sourceVerification: 'paraphrased', keywords: ['形象生旺', '理气生旺', '入首', '双重生旺'], school: '三合派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating', 'entry_direction_prosperous'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '形气双旺', recommendation: '形象活动且入首理气生旺，双重生旺定然大发' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_049', text: '四局龙水口诀：乙丙交而趋戌，辛壬会而聚辰，斗牛纳丁庚之气，金羊收癸甲之灵。龙水阴阳交会，方成一局。', source, chapter: '卷二·论龙', sourceUrl, sourceVerification: 'verified_original', keywords: ['四局', '乙丙趋戌', '辛壬聚辰', '龙水配合'], school: '三合派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['dragon_water_same_bureau'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙水合局', recommendation: '龙与水口同归一局阴阳交会，为三合正法' }, applicableTo: ['yin'] },
  },
  // ── 卷三：富贵贫贱穴·怪穴 ──
  {
    id: 'DLWJ_050', text: '富穴如大堂暖阁，藏聚温暖，四面凶风不见，明堂聚蓄如锅底；贵穴气度昂昂，旗鼓贵人分列左右，秀峰朝拱。', source, chapter: '卷三·论穴', sourceUrl, sourceVerification: 'paraphrased', keywords: ['富穴', '贵穴', '暖阁', '旗鼓贵人'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_present'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '富贵穴形', recommendation: '明堂如锅底聚蓄为富穴之形，穴场藏聚温暖' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_051', text: '贫穴砂水直去不弯环，贱穴水反弓桃花射肋。砂飞水直，纵有龙脉亦主贫贱。', source, chapter: '卷三·论穴', sourceUrl, sourceVerification: 'paraphrased', keywords: ['贫穴', '贱穴', '砂水直去', '反弓射肋'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['water_straight_away', 'reverse_bow_water'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '贫贱穴形', recommendation: '砂水直去无环抱或水反弓射肋，贫贱之穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_052', text: '砂证明堂水证穴，真龙定有真怪穴。怪穴人多不识，须以砂之朝拱、明堂之聚、水之交会证之。', source, chapter: '卷三·怪穴法', sourceUrl, sourceVerification: 'paraphrased', keywords: ['怪穴', '砂证明堂', '水证穴'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['sand_facing_point', 'water_confluence_proof'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '砂水证穴', recommendation: '穴形怪异时以砂之朝拱与水之交会反证穴之真假' }, applicableTo: ['yin'] },
  },
  // ── 卷四：砂之形情 ──
  {
    id: 'DLWJ_053', text: '看砂之法，首辨其形，次审其情。光华秀丽、向我迎我为有情之砂；斜侧丑恶、背我逼我为无情之砂。', source, chapter: '卷四·砂法指明', sourceUrl, sourceVerification: 'paraphrased', keywords: ['砂形', '砂情', '向我迎我', '背我逼我'], school: '形势派·砂法',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['sand_facing_point'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '砂形情俱佳', recommendation: '砂光华秀丽且向穴有情，形情两得为吉砂' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 卷五：水法三戒·血脉精 ──
  {
    id: 'DLWJ_054', text: '水是山家血脉精，利人害人速如神。龙穴与砂各有用，都于水口定假真。', source, chapter: '卷五·水诀歌', sourceUrl, sourceVerification: 'verified_original', keywords: ['血脉精', '水口定真假', '利人害人'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_identified'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水口定局', recommendation: '水之吉凶应验最速，以水口定全局真假' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DLWJ_055', text: '看水三要：第一要取近穴之水，第二要用外盘缝针，第三放水要出天干不出地支。天干放水有吉无凶，地支上去水主凶。', source, chapter: '卷五·水法指明', sourceUrl, sourceVerification: 'paraphrased', keywords: ['近穴水', '缝针', '天干放水', '地支去水'], school: '三合派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_exit_heavenly_stem'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '天干放水', recommendation: '放水出天干字为吉，出地支字主凶，以近穴水为准' }, applicableTo: ['yin'] },
  },
  // ── 卷六：向为大都会·十二向 ──
  {
    id: 'DLWJ_056', text: '向者，龙穴砂水之大都会也。千里江山一向间，向立得法则龙穴砂水皆为我用，向立失宜则吉地反成凶局。', source, chapter: '卷六·向诀', sourceUrl, sourceVerification: 'paraphrased', keywords: ['大都会', '千里江山一向间', '立向'], school: '三合派·向法',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['facing_prosperous_direction'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '向为都会', recommendation: '立向为收拾龙穴砂水之总枢，务乘生旺合局' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'DLWJ_057', text: '四局各有六图十二向皆发：正生、正旺、正墓、正养、自生、自旺。其余沐浴、冠带、临官、衰、病、死、绝、胎等十退神向不立。', source, chapter: '卷六·四局向法', sourceUrl, sourceVerification: 'paraphrased', keywords: ['十二向', '正生正旺', '自生自旺', '十退神'], school: '三合派·向法',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['facing_retreat_god'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '退神向', recommendation: '立向犯沐浴冠带临官衰病死绝胎十退神，不立此向' }, applicableTo: ['yin'] },
  },
  // ── 卷七：十二水口吉凶断法要旨 ──
  {
    id: 'DLWJ_058', text: '水出向上临官方，为冲破向上临官，犯杀人大黄泉。必丧成才之子，立主败绝，官词卖产。水之至凶者，莫过于此。', source, chapter: '卷七·十二水口断法', sourceUrl, sourceVerification: 'paraphrased', keywords: ['杀人大黄泉', '冲破临官', '败绝'], school: '三合派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_breaks_linguan'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '杀人大黄泉', recommendation: '水出向上临官方犯杀人大黄泉，至凶不可用' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_059', text: '自生自旺之向，从衰方或沐浴方借库消水，合禄存流尽佩金鱼，富贵双全，人丁兴旺。惟稍犯地支字即凶，不可乱用。', source, chapter: '卷七·十二水口断法', sourceUrl, sourceVerification: 'paraphrased', keywords: ['禄存流尽佩金鱼', '借库消水', '自生自旺'], school: '三合派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['borrowed_treasury_drain'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '借库消水', recommendation: '自生自旺向借库消水合禄存流尽佩金鱼，须不犯地支字' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_060', text: '胎向胎方去水，须水倒左从向上天干流出、不犯地支字，且百步转栏方可。若非龙真穴的，不败即绝，不可轻用。', source, chapter: '卷七·十二水口断法', sourceUrl, sourceVerification: 'paraphrased', keywords: ['胎向胎方', '百步转栏', '不可轻用'], school: '三合派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['fetal_direction_drain'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '胎向胎方', recommendation: '胎向胎方去水为险格，须百步转栏且龙真穴的方可' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_061', text: '水出病死方为交如不及，犯颜回短命水，主夭亡败绝、福禄寿不能相兼；水出过宫方为情过而亢，有寿无财，水不归库故也。', source, chapter: '卷七·十二水口断法', sourceUrl, sourceVerification: 'paraphrased', keywords: ['交如不及', '短命水', '过宫水', '水不归库'], school: '三合派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_not_returning_treasury'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '水不归库', recommendation: '水出病死方或过宫方不归库，主夭寿乏财' }, applicableTo: ['yin'] },
  },
  // ── 卷八：平洋要诀（校稿补充） ──
  {
    id: 'DLWJ_062', text: '山地属阴，平洋属阳。山地要坐实朝空，平洋要坐空朝满。山地以山作主，穴后宜高；平洋以水作主，穴后宜低。', source, chapter: '卷八·山地平洋总论', sourceUrl, sourceVerification: 'verified_original', keywords: ['坐实朝空', '坐空朝满', '山地平洋'], school: '形势派·平洋',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['flat_terrain', 'back_low_front_full'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '坐空朝满', recommendation: '平洋之穴坐空朝满穴后宜低，与山地坐实朝空相反' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_063', text: '山上龙神不下水，水里龙神不上山。山地只要龙真穴的气脉雄壮，水法稍差初年亦发；平洋只要四面水统归一处水神合法，龙穴不真亦发富贵。', source, chapter: '卷八·山地平洋总论', sourceUrl, sourceVerification: 'verified_original', keywords: ['山上龙神', '水里龙神', '阴阳各主'], school: '形势派·平洋',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['flat_terrain', 'water_gathering'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平洋重水', recommendation: '平洋断局以水法为主，山地以龙脉为主，权重各异' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_064', text: '平洋莫问龙，水绕是真踪。水自左来龙从左，水自右来龙从右；两水相近处即是过峡束气，两水交合处即是结作。', source, chapter: '卷八·平洋穴论', sourceUrl, sourceVerification: 'verified_original', keywords: ['平洋莫问龙', '水绕真踪', '两水交合'], school: '形势派·平洋',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['flat_terrain', 'two_waters_converge'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水绕真踪', recommendation: '平洋以两水交合处认龙之结作，水绕即龙踪' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_065', text: '平洋明堂要内低外高：明堂低外高，长次两房足富饶；明堂如掌心，家富斗量金。若明堂低又低，万两黄金也化灰。', source, chapter: '卷八·平洋穴论', sourceUrl, sourceVerification: 'verified_original', keywords: ['明堂低外高', '掌心', '明堂倾泻'], school: '形势派·平洋',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['flat_terrain', 'hall_low_inside_high_outside'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平洋明堂', recommendation: '平洋穴前明堂内低外高层层渐起为吉，一泻无收为凶' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_066', text: '平洋穴后一尺低，个个儿孙会读书；平洋坟后高压穴，各房退败人丁绝。平洋穴后忌高压、忌筑围墙。', source, chapter: '卷八·平洋穴论', sourceUrl, sourceVerification: 'verified_original', keywords: ['穴后宜低', '坟后高压', '平洋忌'], school: '形势派·平洋',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['flat_terrain', 'rear_high_pressing'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '穴后高压', recommendation: '平洋穴后高起压穴主退败，穴后宜低宜空' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_067', text: '平洋补砂法：贵人方缺陷则宜补修，或土堆、房屋、庙宇、高塔，主速发科甲。穴前无案，于正穴前百步外添修土案，如玉几眠弓，必发科甲。', source, chapter: '卷八·补砂案贵人法', sourceUrl, sourceVerification: 'paraphrased', keywords: ['补砂', '土堆高塔', '添修土案'], school: '形势派·平洋',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['flat_terrain', 'noble_direction_gap'] }, effect: { scoreDelta: -3, confidence: 0.7, aspect: '贵人方缺', recommendation: '平洋贵人方缺陷可以土堆房屋高塔补修，穴前可添修土案' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_068', text: '平洋天罡水最凶：辰戌丑未四字上有水照穴，或去或来或停蓄，俱主不吉，主败绝夭寿刑戮。于不远不近处添修墙屋或堆土拦挡即可免。', source, chapter: '卷八·平洋水法', sourceUrl, sourceVerification: 'paraphrased', keywords: ['天罡水', '辰戌丑未', '四墓水'], school: '三合派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['flat_terrain', 'four_tomb_water_strike'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '天罡水', recommendation: '辰戌丑未四字方位有水冲照为天罡水最凶，宜遮挡' }, applicableTo: ['yin'] },
  },
  {
    id: 'DLWJ_069', text: '平洋真穴何处逢？坐空朝满倒骑龙。能将生旺拨归库，万代子孙俱兴隆。', source, chapter: '卷八·平洋真诀', sourceUrl, sourceVerification: 'verified_original', keywords: ['平洋真诀', '倒骑龙', '拨水归库'], school: '形势派·平洋',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['flat_terrain', 'back_low_front_full', 'water_returning_treasury'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平洋真诀', recommendation: '坐空朝满倒骑龙且生旺水拨归墓库，平洋第一心法' }, applicableTo: ['yin'] },
  },
];
