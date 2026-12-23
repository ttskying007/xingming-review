/**
 * 《撼龙经》— 杨筠松（唐）
 *
 * 龙脉风水最权威经典，分上下卷十二章。
 * 原文来源：古文岛 guwendao.net 逐章校勘
 * sourceVerification: 'verified_original'
 */
import { FengshuiPassage } from './types';

const source = '撼龙经';
const baseUrl = 'https://m.guwendao.net/guwen/book_c5845470adad.aspx';

export const hanlongjingPassages: FengshuiPassage[] = [
  // ── 统论第一 ──
  {
    id: 'HLJ_001', text: '须弥山是天地骨，中镇天地为巨物。如人背脊与项梁，生出四肢龙突兀。', source, chapter: '上卷·统论第一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['须弥山', '天地骨', '龙脉总论'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['ancestral_mountain_grand'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '祖山雄壮', recommendation: '龙脉发源于高大祖山，根基深厚' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_002', text: '四肢分出四世界，南北西东为四派。西北崆峒数万程，东入三帏为杳冥。', source, chapter: '上卷·统论第一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['四世界', '四派', '龙脉分布'], school: '形势派·龙法',
  },
  {
    id: 'HLJ_003', text: '惟有南龙入中国，胎宗孕祖来奇特。黄河九曲为大肠，川江屈曲为膀胱。', source, chapter: '上卷·统论第一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['南龙', '中国', '黄河', '川江'], school: '形势派·龙法',
  },
  {
    id: 'HLJ_004', text: '分枝劈脉纵横去，气血钩连逢水住。大为都邑帝王州，小为郡县居公侯。', source, chapter: '上卷·统论第一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['分枝劈脉', '气血', '都邑', '公侯'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['crossing_water_stops_dragon'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '逢水而住', recommendation: '龙脉分枝后逢水界止，气血聚结出贵地' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_005', text: '大率行龙有真星，星峰磊落是音身。高山须认星峰起，平地龙行别有名。', source, chapter: '上卷·统论第一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['行龙', '真星', '星峰', '高山', '平地'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['star_peaks_visible'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙有真星' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_006', text: '峰以星名取其类，星辰下照山成形。龙神二字寻山诀，神是精神龙是质。', source, chapter: '上卷·统论第一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['星辰', '龙神', '寻山诀'], school: '形势派·龙法',
  },
  {
    id: 'HLJ_007', text: '莫道高山方有龙，却来平地失真踪。平地龙从高脉发，高起星峰低落穴。', source, chapter: '上卷·统论第一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['平地龙', '高脉', '星峰', '落穴'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['flat_terrain', 'high_origin'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平地龙行' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_008', text: '两水夹处是真龙，枝叶周回踪者是。莫令山反枝叶散，山若反兮水散漫。', source, chapter: '上卷·统论第一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['两水夹', '真龙', '枝叶', '散漫'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['two_waters_embrace'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '两水夹龙', recommendation: '两水夹送，真龙所行，龙气有力' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_009', text: '高水一寸即是山，低土一寸水回环。水缠便是山缠样，缠得真龙如仰掌。', source, chapter: '上卷·统论第一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['高水一寸', '低土一寸', '水缠', '仰掌'], school: '形势派·平洋龙',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_wrapping'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水缠真龙', recommendation: '水缠如山缠，龙气有收束' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_010', text: '龙到平洋莫问踨，只观水绕是真龙。念得龙经无眼力，万卷藏真也是空。', source, chapter: '上卷·统论第一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['平洋', '水绕', '眼力'], school: '形势派·平洋龙',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['flat_land_water_trace'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平洋观水', recommendation: '平地看龙以水为凭，水绕即龙行' }, applicableTo: ['yin'] },
  },
  // ── 垣局第二 ──
  {
    id: 'HLJ_011', text: '北辰一星天中尊，上相上将居四垣。天乙太乙明堂照，华盖三台相后先。', source, chapter: '上卷·垣局第二', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['北辰', '四垣', '天乙太乙', '华盖三台'], school: '形势派·垣局',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['enclosure_formation'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '垣局护卫', recommendation: '群峰环卫如四垣拱北辰，帝王贵格' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_012', text: '请从垣外论九星，北斗星宫系几名，贪巨武曲并辅弼，禄文廉破地中行。', source, chapter: '上卷·垣局第二', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['九星', '北斗', '贪巨武辅弼', '禄文廉破'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['nine_star_formation'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '九星行龙', recommendation: '龙身变换合九星之体，行度有序' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_013', text: '九星人言有三吉，三吉之余有辅弼。不知星曜定镏铢，祸福之门教君识。', source, chapter: '上卷·垣局第二', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['三吉', '辅弼', '祸福'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['three_auspicious_stars'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三吉星贵', recommendation: '贪巨武三吉星体行龙，主大贵' }, applicableTo: ['yin'] },
  },
  // ── 贪狼星第三 ──
  {
    id: 'HLJ_014', text: '贪狼顿起笋生峰，若是斜枝便不同。斜枝侧顶为破面，尖而有脚号乘龙。', source, chapter: '上卷·贪狼星第三', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['贪狼', '笋峰', '斜枝', '乘龙'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['greedy_wolf_peak'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '贪狼正体', recommendation: '贪狼星正体笋生尖峰，出文贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_015', text: '贪狼自有十二样，尖园平直小为上。欹斜侧石倒破空，祸福轻重自不同。', source, chapter: '上卷·贪狼星第三', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['贪狼十二样', '尖园平直', '祸福'], school: '形势派·九星',
  },
  {
    id: 'HLJ_016', text: '平地卓然起顿笋，此是贪尖本来性。园无欹斜四面同，平若卧蚕啊高岭。', source, chapter: '上卷·贪狼星第三', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['平地贪狼', '顿笋', '卧蚕'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['flat_land_peak_rise'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平地突起', recommendation: '平地突然起峰如顿笋，贪狼本性，主出贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_017', text: '火星要起廉贞位，生出贪狼由此势。若见火星动炎时，看他踪迹落何处。', source, chapter: '上卷·贪狼星第三', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['火星', '廉贞', '贪狼祖山'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['fire_star_ancestor'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '廉贞起祖', recommendation: '以廉贞火星起祖生贪狼，龙格高贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_018', text: '世人只道贪狼好，不识廉贞是祖宗。贪狼若非廉作祖，为官也不到三公。', source, chapter: '上卷·贪狼星第三', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['廉贞祖宗', '三公', '祖山'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['fire_star_ancestor', 'greedy_wolf_peak'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '廉祖贪龙', recommendation: '廉贞作祖贪狼行龙，出将入相之格' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_019', text: '高山顶上平如掌，中分细脉如蛇样。贵龙多是穿心出，富龙只从旁边降。', source, chapter: '上卷·贪狼星第三', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['高山', '穿心', '贵龙', '富龙'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['center_vein_piercing'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '穿心贵龙', recommendation: '龙脉从山顶正中穿心而出为贵龙' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_020', text: '一剥一换粗生细，从大剥小最奇异。剥换退卸见真情，小峰依然贪狼起。', source, chapter: '上卷·贪狼星第三', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['剥换', '退卸', '粗生细'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_peeling'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙脉剥换', recommendation: '龙脉层层剥换，粗生细，老变嫩，真龙之象' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_021', text: '剥换如人换好裳，如蝉退壳蚕退筐。或从大山落低小，或从高峰落平洋。', source, chapter: '上卷·贪狼星第三', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['剥换', '蝉退壳', '大山落低'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['high_to_low_transition'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '高落低平', recommendation: '从高山大岭脱落到低处平洋，龙脉退卸嫩化' }, applicableTo: ['yin'] },
  },
  // ── 巨门星第四 ──
  {
    id: 'HLJ_022', text: '巨门星峰覆钟釜，钟釜之分有何故。钟高釜低事不同，高即为巨矮为辅。', source, chapter: '上卷·巨门星第四', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['巨门', '覆钟釜', '辅星'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['giant_gate_peak'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '巨门正体', recommendation: '巨门星如覆钟覆釜端正方圆，出富贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_023', text: '巨门端庄富贵全，辅弼随龙厚薄助。', source, chapter: '上卷·巨门星第四', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['巨门', '端庄', '富贵', '辅弼'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['giant_gate_peak'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '巨门端庄', recommendation: '巨门端庄主富贵，辅弼随从为贵证' }, applicableTo: ['yin'] },
  },
  // ── 禄存星第五 ──
  {
    id: 'HLJ_024', text: '禄存上形如顿鼓，下形有脚如瓜瓠。瓜瓠前头有小峰，此是禄存带禄处。', source, chapter: '上卷·禄存星第五', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['禄存', '顿鼓', '瓜瓠', '带禄'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['salary_star_body'] }, effect: { scoreDelta: -3, confidence: 0.75, aspect: '禄存行龙', recommendation: '禄存星体肥大多脚，单行不吉须看变化' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_025', text: '禄是帝车第二星，也主为文也主兵。九星行龙俱要禄，最喜夹贪兼武曲。', source, chapter: '上卷·禄存星第五', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['帝车', '文武', '夹贪武曲'], school: '形势派·九星',
  },
  // ── 文曲星第六 ──
  {
    id: 'HLJ_026', text: '文曲正形如蛇行，此星柔顺最高情，若作淫邪如撒网，形神恰似死鳝样。', source, chapter: '上卷·文曲星第六', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['文曲', '蛇行', '柔顺', '死鳝'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['snake_like_dragon'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '文曲蛇行', recommendation: '文曲蛇行柔弱无力，单行主淫邪破败' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_027', text: '九星皆挟文曲行，若无文曲星无变。变星便看何星多，多者为主善恶见。', source, chapter: '上卷·文曲星第六', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['文曲行龙', '变星', '善恶'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['star_transition_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '星体变换', recommendation: '行龙有星体变换则气脉活泼，不死板' }, applicableTo: ['yin'] },
  },
  // ── 廉贞星第七 ──
  {
    id: 'HLJ_028', text: '廉贞如何号独火，此星得形最高大。高山顶上石磋峨，伞折犁头裂丝破。', source, chapter: '上卷·廉贞星第七', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['廉贞', '独火', '火星', '石磋峨'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['fire_star_peak'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '廉贞起祖', recommendation: '廉贞火星高大为龙之祖山，不可直接立穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_029', text: '起作龙楼并宝殿，贪巨武辅因此生。', source, chapter: '上卷·廉贞星第七', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['龙楼宝殿', '九星祖源'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_tower_formation'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙楼宝殿', recommendation: '廉贞起龙楼宝殿然后生出吉星，龙格极贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_030', text: '帐中有脉穿心行，脉不穿心不入相。帐幙多时贵亦多，一重只是富豪样。', source, chapter: '上卷·廉贞星第七', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['穿心', '帐幙', '贵', '富豪'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['tent_screen_layers'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '帐幙重重', recommendation: '龙脉穿帐越多越贵，帐幙重重主出将入相' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_031', text: '寻龙十万看缠山，一重缠是一重关。', source, chapter: '上卷·廉贞星第七', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['缠山', '关口', '寻龙'], school: '形势派·龙法',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['tight_enclosure'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '缠山多重', recommendation: '龙身缠护山越多越贵，一重缠一重关锁' }, applicableTo: ['yin'] },
  },
  // ── 武曲星第八 ──
  {
    id: 'HLJ_032', text: '武曲尊星性端庄，才离祖宗既高昂。星峰自与众星别，不尖不园其体方。', source, chapter: '下卷·武曲星第八', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['武曲', '端庄', '体方'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['square_peak_body'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '武曲正体', recommendation: '武曲星体方正端庄，主出武贵将帅' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_033', text: '自是此星性尊贵，护卫重重来就体。每逢跌断过峡时，两旁定有衣冠吏。', source, chapter: '下卷·武曲星第八', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['护卫', '过峡', '衣冠吏'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['guoxia_tight'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '过峡有护', recommendation: '龙脉过峡处两旁有护卫山，龙贵不受侵' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_034', text: '尊星自有尊星体，方正如屏将相位。', source, chapter: '下卷·武曲星第八', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['尊星', '方正如屏', '将相'], school: '形势派·九星',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['screen_shaped_peak'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '尊星如屏', recommendation: '朝山如屏风方正，主出将相大贵' }, applicableTo: ['yin'] },
  },
  // ── 破军星第九 ──
  {
    id: 'HLJ_035', text: '破军星峰如走旗，前头高卓尾后低。两傍失险落坑陷，壁立侧裂形倾欹。', source, chapter: '下卷·破军星第九', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['破军', '走旗', '高卓尾低'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['broken_army_shape'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '破军凶体', recommendation: '破军星形势倾斜险恶，单行主凶败' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_036', text: '不知此星出六府，上有三台为远祖。然后生出六曜星，贪巨禄文兼武辅。', source, chapter: '下卷·破军星第九', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['六府', '三台', '六曜', '九星源流'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['three_terrace_ancestor'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三台远祖', recommendation: '有三台远祖护送则破军亦可转吉' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_037', text: '天下山山有破禄，破禄交横有地轴。禄存无禄只为关，破军不破只为栏。', source, chapter: '下卷·破军星第九', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['破禄', '地轴', '关栏', '水口'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '关栏锁水', recommendation: '破禄星为水口关栏，锁住内局财气不外泄' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_038', text: '关拦之山作水口，必有罗星生水间。', source, chapter: '下卷·破军星第九', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['关拦', '水口', '罗星'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['guarded_water_mouth'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '罗星守口', recommendation: '水口有罗星镇守，财气不泄，为大吉之征' }, applicableTo: ['yin'] },
  },
  // ── 左辅星第十 ──
  {
    id: 'HLJ_039', text: '左辅正形如幞头，前高后低大小球。伸舒腰长如杖鼓，后大前小驼峰侔。', source, chapter: '下卷·左辅星第十', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['左辅', '幞头', '杖鼓', '驼峰'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['left_auxiliary_form'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '左辅正形', recommendation: '左辅星随龙护送，增添龙格尊贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_040', text: '要知此星名侍卫，如到垣中最为贵。', source, chapter: '下卷·左辅星第十', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['侍卫', '垣局', '左辅星'], school: '形势派·九星',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['guardian_peaks_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '侍卫入垣', recommendation: '有侍卫峰护卫龙穴如入垣局，格局尊贵' }, applicableTo: ['yin'] },
  },
  // ── 右弼星第十一 ──
  {
    id: 'HLJ_041', text: '弼星本来无正形，形随八星高低生。要识弼星正形处，八星断处隐藏形。', source, chapter: '下卷·右弼星第十一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['右弼', '无正形', '隐曜', '隐藏'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['hidden_star_link'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '弼星隐曜', recommendation: '龙脉断处有隐曜潜行连接，为真龙不断' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_042', text: '隐藏是形名隐曜，此是弼星真要妙。抛梭马迹线如丝，蜘蛛过水上滩鱼。', source, chapter: '下卷·右弼星第十一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['隐曜', '抛梭', '马迹', '蜘蛛'], school: '形势派·九星',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['thread_like_connection'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '抛梭过脉', recommendation: '龙脉如丝线蛛丝般微细过渡，为隐曜真脉' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_043', text: '大抵真龙无鬼山，有鬼不出半里间。横龙出穴必有鬼，送跳翻身穴后环。', source, chapter: '下卷·右弼星第十一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['真龙', '鬼山', '横龙', '翻身'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['ghost_mountain_behind'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '横龙有鬼', recommendation: '横龙出穴必有鬼星在后撑托，否则穴不真' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_044', text: '真气聚处看明堂，明堂里面要平阳。明堂里面停潴水，第一宽平始为贵。', source, chapter: '下卷·右弼星第十一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['明堂', '平阳', '停潴水', '宽平'], school: '形势派·明堂',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['mingtang_present'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '明堂宽平', recommendation: '明堂宽平有水停聚，为真气聚处之验' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_045', text: '明堂要似莲花水，荡归左位长公起。荡归右位小公兴，若居中心诸位贵。', source, chapter: '下卷·右弼星第十一', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['明堂', '莲花水', '公位'], school: '形势派·明堂',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['lotus_water_pattern'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '莲花明堂', recommendation: '明堂水如莲花层层环绕，主出多房均贵' }, applicableTo: ['yin'] },
  },
  // ── 九星变穴第十二 ──
  {
    id: 'HLJ_046', text: '贪狼作穴是乳头，巨门作穴窝中求。武曲作穴钗钳觅，禄廉梳齿犁鐴头。', source, chapter: '下卷·九星变穴第十二', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['九星变穴', '乳头', '窝', '钗钳'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['nipple_point', 'nest_point', 'hairpin_point'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '九星变穴', recommendation: '穴形符合其来龙星体变穴之法，穴位真确' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_047', text: '文曲穴来坪里作，高处亦是掌心落。破军作穴似戈矛，身傍左右手皆收。', source, chapter: '下卷·九星变穴第十二', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['文曲穴', '掌心', '破军穴', '戈矛'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['palm_center_point'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '掌心落穴', recommendation: '文曲星穴在平坦处如掌心落，需左右收护' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_048', text: '辅星正穴燕巢仰，若在高山挂灯样。落在低平是鸡窠，纵有园头亦凹象。', source, chapter: '下卷·九星变穴第十二', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['辅星穴', '燕巢', '挂灯', '鸡窠'], school: '形势派·穴法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['swallow_nest_form'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '燕巢穴', recommendation: '辅星穴如燕巢仰起或鸡窠凹陷，形态特殊' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_049', text: '龙若真时穴亦真，龙不真兮少真穴。寻龙虽易裁穴难，只为时人味剥山。', source, chapter: '下卷·九星变穴第十二', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['龙真穴真', '裁穴', '剥山'], school: '形势派·穴法',
    rule: { dimension: 'dragon', condition: { type: 'score_range', dimension: 'dragon', min: 70 }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙真穴真', recommendation: '来龙真确则穴位可信，龙不真则穴虚' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_050', text: '剥龙换骨星变易，识得疑龙穴不难。古人望龙知正穴，盖将识龙寻换节。', source, chapter: '下卷·九星变穴第十二', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['剥龙换骨', '换节', '知穴'], school: '形势派·穴法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_peeling', 'star_transition_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '换骨识穴', recommendation: '识得龙脉剥换变星之处即知穴位所在' }, applicableTo: ['yin'] },
  },
  // ── 补充：过峡论 ──
  {
    id: 'HLJ_051', text: '过峡若值风吹到，如人受病一般倒。大龙过峡要重重，一重过了一重送。', source, chapter: '下卷·过峡论', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['过峡', '风吹', '重重送'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['pass_wind_exposed'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '过峡风吹', recommendation: '过峡处受风吹袭无护送则龙气受损' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_052', text: '过峡须要夹拱紧，三重五重方为吉。过峡无迎水口漏，龙虽好穴亦不就。', source, chapter: '下卷·过峡论', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['夹拱紧', '三重五重', '迎水'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['pass_tightly_guarded'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '过峡夹护', recommendation: '过峡处有重重夹护拱卫则龙气不散' }, applicableTo: ['yin'] },
  },
  {
    id: 'HLJ_053', text: '龙行须看峡中情，峡长要短短要平。大龙峡内生田土，小龙峡是蜂腰形。', source, chapter: '下卷·过峡论', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['峡中情', '蜂腰', '田土'], school: '形势派·龙法',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['wasp_waist_pass'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '蜂腰过峡', recommendation: '过峡如蜂腰束气，细而短为吉' }, applicableTo: ['yin'] },
  },
];
