/**
 * 形法术语（K.2 terms_form）
 * 六事三要/五虚五实/形家四兽五败/冲煞等，出处以《阳宅三要》《阳宅十书》义理为准。
 * liushi_* / xingjia_* / sha_* id 与 liushi_annotator.ts、xingjia_environs.ts、
 * road_sha_analysis.ts 产出标注的 termId 一一对应。
 */
import type { FengshuiTerm } from './types';

export const FORM_TERMS: FengshuiTerm[] = [
  // ── 三要六事 ──
  {
    id: 'form_sanyao', name: '阳宅三要', aliases: ['三要', '门主灶'],
    category: 'form',
    definition: '阳宅三大关键：门（气口）、主（主卧/高大主屋）、灶（饮食之源），三者卦位生克定宅吉凶。',
    judgement: '门主灶三者卦气相生、同属东四或西四则宅吉；门克主、灶压吉方则凶，须调整方位化解。',
    source: '阳宅三要·卷一', sourceVerification: 'paraphrased',
    relatedTermIds: ['form_liushi', 'liushi_door', 'liushi_stove', 'bazhai_dayounian'], detectable: true,
  },
  {
    id: 'form_liushi', name: '阳宅六事', aliases: ['六事', '内外六事'],
    category: 'form',
    definition: '宅内外六项要素：门、路、灶、井、坑（厕）、碓磨（今泛指床灶卫等设施），各有宜忌方位。',
    judgement: '六事各安其位：门路宜吉方引气、灶厕宜压凶方、井宜吉方清洁；六事错乱则宅运不齐。',
    source: '阳宅十书·卷三', sourceVerification: 'paraphrased',
    relatedTermIds: ['form_sanyao', 'liushi_road', 'liushi_well', 'liushi_toilet'], detectable: true,
  },
  {
    id: 'liushi_door', name: '门（六事）', aliases: ['大门', '气口'],
    category: 'form',
    definition: '六事之首，全宅纳气之口，气之吉凶由门而入。',
    judgement: '门开生气、延年、天医吉方大吉；开绝命五鬼方大凶；门宜明亮开阔，忌冲忌堵。',
    source: '阳宅三要·卷一', sourceVerification: 'paraphrased',
    relatedTermIds: ['form_sanyao', 'liushi_road', 'sha_luchong'], detectable: true,
  },
  {
    id: 'liushi_road', name: '路（六事）', aliases: ['内路', '路气'],
    category: 'form',
    definition: '宅内外通行动线（含次门/通道），引导气流走向，为动气之所。',
    judgement: '路从吉方来朝为进气吉；路直冲门户为煞；曲折有情之路藏风聚气。',
    source: '阳宅十书·卷三', sourceVerification: 'paraphrased',
    relatedTermIds: ['liushi_door', 'sha_luchong'], detectable: true,
  },
  {
    id: 'liushi_stove', name: '灶（六事）', aliases: ['灶位', '厨灶'],
    category: 'form',
    definition: '饮食之源、养命之本，三要之一，火之所居。',
    judgement: '灶宜坐凶向吉：压凶星方（火燃凶星）而灶口朝吉方纳气；灶压吉方则火烧吉星主损福。',
    source: '阳宅三要·卷三', sourceVerification: 'paraphrased',
    relatedTermIds: ['form_sanyao', 'bazhai_sixiongxing'], detectable: true,
  },
  {
    id: 'liushi_well', name: '井（六事）', aliases: ['水井', '水景', '鱼缸'],
    category: 'form',
    definition: '取水之处（今泛指鱼缸/水景），水主财，其位关乎财禄与健康。',
    judgement: '井宜吉方洁净、忌五鬼方（五鬼临井主疾）；水景置旺气方可催财，置凶方反激凶性。',
    source: '阳宅十书·卷三', sourceVerification: 'paraphrased',
    relatedTermIds: ['form_liushi', 'bazhai_sixiongxing'], detectable: true,
  },
  {
    id: 'liushi_toilet', name: '坑厕（六事）', aliases: ['厕所', '卫生间', '坑'],
    category: 'form',
    definition: '污秽排泄之所，宜隐蔽压凶，为六事中唯一宜居凶方者。',
    judgement: '厕压绝命五鬼等凶方以秽镇凶为吉；厕居吉方污秽吉星，主福泽受损；忌居中宫与宅之文昌。',
    source: '阳宅十书·卷三', sourceVerification: 'paraphrased',
    relatedTermIds: ['form_liushi', 'bazhai_sixiongxing'], detectable: true,
  },
  {
    id: 'liushi_bed', name: '床（六事）', aliases: ['床位', '主卧'],
    category: 'form',
    definition: '人一生三分之一时间所居，与主卧同为"主"之要素，关乎健康子嗣。',
    judgement: '床宜天医延年方安置、床头实墙有靠；床落六煞祸害方主是非疾病；床头忌对门对镜。',
    source: '阳宅三要·卷二', sourceVerification: 'paraphrased',
    relatedTermIds: ['form_sanyao', 'bazhai_sijixing'], detectable: true,
  },
  // ── 五虚五实 ──
  {
    id: 'form_wuxu_wushi', name: '五虚五实', aliases: ['宅五虚', '宅五实'],
    category: 'form',
    definition: '宅之虚实判据。五虚：宅大人少、门大内小、墙院不完、井灶不处、宅地多屋少庭院广。五实：宅小人多、宅大门小、墙院完全、宅小六畜多、宅水沟东南流。',
    judgement: '"宅有五虚令人贫耗，五实令人富贵"；虚则气散，实则气聚，装修布局以充实聚气为要。',
    source: '黄帝宅经', sourceVerification: 'paraphrased',
    relatedTermIds: ['form_liushi', 'xingjia_sibeast'], detectable: false,
  },
  // ── 形家四兽 ──
  {
    id: 'xingjia_sibeast', name: '形家四兽', aliases: ['四兽格局', '前朱雀后玄武'],
    category: 'form',
    definition: '以宅为中心的四方环境格局：左青龙、右白虎、前朱雀、后玄武，今以周边建筑高低远近论。',
    judgement: '玄武有靠、青龙昂扬、白虎驯伏、朱雀开阔为四兽得位；四兽缺位或倒置则该方人事有损。',
    source: '葬书·内篇（阳宅引申）', sourceVerification: 'paraphrased',
    relatedTermIds: ['xingjia_qinglong', 'xingjia_baihu', 'xingjia_zhuque', 'xingjia_xuanwu'], detectable: true,
  },
  {
    id: 'xingjia_qinglong', name: '青龙（左）', aliases: ['青龙方', '龙边'],
    category: 'form',
    definition: '宅左侧（立于宅内面向大门之左）区域，主贵人、男丁、事业助力。',
    judgement: '青龙方有秀丽建筑略高于白虎为吉，主贵人相助；龙边低陷空缺主助力不足。',
    source: '阳宅十书（义理归纳）', sourceVerification: 'inferred',
    relatedTermIds: ['xingjia_sibeast', 'xingjia_baihu'], detectable: true,
  },
  {
    id: 'xingjia_baihu', name: '白虎（右）', aliases: ['白虎方', '虎边'],
    category: 'form',
    definition: '宅右侧区域，性刚主武，宜伏不宜昂。',
    judgement: '白虎驯伏（低于青龙）为吉；虎强龙弱、虎昂头（右侧过高）主口舌是非、阴人当权。',
    source: '阳宅十书（义理归纳）', sourceVerification: 'inferred',
    relatedTermIds: ['xingjia_sibeast', 'xingjia_baihu_kaikou', 'xingjia_qinglong'], detectable: true,
  },
  {
    id: 'xingjia_zhuque', name: '朱雀（前）', aliases: ['朱雀方', '明堂'],
    category: 'form',
    definition: '宅前方区域，即阳宅之明堂，主前景财禄。',
    judgement: '朱雀宜开阔明亮（明堂容万马）主前程远大；前方逼压高楼则朱雀受制，主发展受阻。',
    source: '阳宅十书（义理归纳）', sourceVerification: 'inferred',
    relatedTermIds: ['xingjia_sibeast', 'sha_tianzhan'], detectable: true,
  },
  {
    id: 'xingjia_xuanwu', name: '玄武（后）', aliases: ['玄武方', '靠山'],
    category: 'form',
    definition: '宅后方区域，主靠山、贵人、根基稳固。',
    judgement: '玄武垂头有靠（后方有稳重建筑）为吉；玄武空陷（后无靠、低洼）主根基不稳、贵人不助。',
    source: '阳宅十书（义理归纳）', sourceVerification: 'inferred',
    relatedTermIds: ['xingjia_sibeast', 'sand_leshan'], detectable: true,
  },
  {
    id: 'xingjia_baihu_kaikou', name: '白虎开口', aliases: ['虎口煞', '白虎张牙'],
    category: 'form',
    definition: '宅右侧两建筑之间的开口/缺口正对本宅，如虎张口相向。',
    judgement: '白虎开口主血光是非、小人暗害；开口愈近愈窄凶性愈烈，宜植树立墙遮挡化解。',
    source: '形家阳宅（现代整理）', sourceVerification: 'modern_composition',
    relatedTermIds: ['xingjia_baihu', 'sha_tianzhan'], detectable: true,
  },
  {
    id: 'xingjia_wubai', name: '形家五败', aliases: ['五败', '破伤散断害'],
    category: 'form',
    definition: '周边环境五种败象：破（残破建筑）、伤（断壁烂尾）、散（四周无围合气散）、断（四兽缺位）、害（污秽恶邻如垃圾场坟场）。',
    judgement: '五败居周边主宅运受损：破伤主病灾、散主财不聚、断主无依、害主秽气侵宅；宜迁避或屏障化解。',
    source: '形家阳宅（现代整理）', sourceVerification: 'modern_composition',
    relatedTermIds: ['xingjia_sibeast', 'form_wuxu_wushi'], detectable: true,
  },
  // ── 冲煞 ──
  {
    id: 'sha_luchong', name: '路冲煞', aliases: ['路冲', '直冲煞', '一箭穿心'],
    category: 'form',
    definition: '道路直线冲向宅门或宅体，气流直射如箭，冲散宅气。',
    judgement: '路冲主血光破财、居者不安；路愈直愈近车流愈急则煞愈重；以影壁、植栽、改门化解。',
    source: '阳宅十书·卷一', sourceVerification: 'paraphrased',
    relatedTermIds: ['sha_fangong', 'liushi_door', 'liushi_road'], detectable: true,
  },
  {
    id: 'sha_fangong', name: '反弓煞', aliases: ['反弓路', '镰刀煞'],
    category: 'form',
    definition: '弯曲道路（或河流）的弧形凸面朝向宅体，如弓背反张、镰刀割宅。',
    judgement: '反弓无情主退财离散、人事乖违；弧顶愈近凶性愈烈；宜以围墙绿篱缓冲。',
    source: '雪心赋（阳宅引申）', sourceVerification: 'paraphrased',
    relatedTermIds: ['sha_luchong', 'water_fangong'], detectable: true,
  },
  {
    id: 'sha_bidao', name: '壁刀煞', aliases: ['壁刀', '刀劈煞'],
    category: 'form',
    definition: '邻近建筑的墙角/侧立面如刀刃正对本宅，墙面切线直劈宅体。',
    judgement: '壁刀所向主意外血光，正对门窗尤忌；以凸镜、遮挡物化解，或避开开窗。',
    source: '形家阳宅（现代整理）', sourceVerification: 'modern_composition',
    relatedTermIds: ['sha_tianzhan', 'sha_luchong'], detectable: false,
  },
  {
    id: 'sha_tianzhan', name: '天斩煞', aliases: ['天斩', '楼缝煞'],
    category: 'form',
    definition: '前方两栋高楼之间的狭窄缝隙正对本宅，狭管风疾气锐如刀斩来。',
    judgement: '天斩煞主血光手术、事业挫败；缝愈窄楼愈高愈近则凶愈烈；宜植树、屏风或凸镜化解。',
    source: '形家阳宅（现代整理）', sourceVerification: 'modern_composition',
    relatedTermIds: ['xingjia_baihu_kaikou', 'sha_bidao', 'xingjia_zhuque'], detectable: true,
  },
  // ── 吉神方位 ──
  {
    id: 'form_guiren_luma', name: '贵人禄马文昌', aliases: ['贵人方', '禄马', '文昌位'],
    category: 'form',
    definition: '据宅坐向或宅主生辰推得的吉神方位：天乙贵人主助力、禄存马星主财禄升迁、文昌主学业功名。',
    judgement: '贵人方宜洁净供奉、禄马方宜动（门路）催发、文昌位宜设书桌书房；吉神方受污损则吉应减。',
    source: '协纪辨方书（义理归纳）', sourceVerification: 'inferred',
    relatedTermIds: ['bazhai_sijixing', 'liushi_bed'], detectable: true,
  },
];
