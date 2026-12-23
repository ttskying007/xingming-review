/**
 * 八宅法方法论体系(含命卦推算游年翻卦法)
 * 基于古籍方法论生成 — 含识别法/计算法/断法
 */
import { FengshuiPassage } from '../types';
const src = (s: string, v: 'verified_original'|'paraphrased'|'inferred' = 'paraphrased') => ({ source: s, sourceUrl: 'https://ctext.org', sourceVerification: v });

export const genBazhaiMethodPassages: FengshuiPassage[] = [
  { id: 'GEN_BAZHAIMETHOD_001', text: '【八宅命卦推算法】男命公式：(100-出生年后两位数)÷9取余数为命卦数（余0作9）。女命公式：(出生年后两位数-4)÷9取余数为命卦数（余0作9）。命卦数对应：1坎、2坤、3震、4巽、5男归坤女归艮、6乾、7兑、8艮、9离。东四命：坎(1)震(3)巽(4)离(9)。西四命：坤(2)乾(6)兑(7)艮(8)。识别法：知道出生年即可算出命卦。如1990年男性：(100-90)÷9=1余1，命卦为1=坎命=东四命。据《八宅明镜》卷一命卦论。', ...src('八宅明镜','paraphrased'), chapter: '命卦推算', keywords: ["命卦推算","男命公式","女命公式","东四命西四命"], school: '八宅派',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '命卦推算法', recommendation: '男(100-年尾)÷9余数=命卦数，女(年尾-4)÷9余数=命卦数' }, applicableTo: ['yang'] } },
  { id: 'GEN_BAZHAIMETHOD_002', text: '【八宅宅卦确定法】以大门所朝方向定宅卦（非坐山）：门朝北=坎宅，朝西南=坤宅，朝东=震宅，朝东南=巽宅，朝西北=乾宅，朝西=兑宅，朝东北=艮宅，朝南=离宅。东四宅：坎宅震宅巽宅离宅。西四宅：坤宅乾宅兑宅艮宅。配合法则：东四命宜住东四宅，西四命宜住西四宅，命宅相配为吉，相错为凶。识别法：用罗盘测量大门朝向确定属何宅。据《八宅明镜》「宅之八方各有吉凶」。', ...src('八宅明镜','paraphrased'), chapter: '宅卦法', keywords: ["宅卦确定","大门朝向","东四宅西四宅","命宅配合"], school: '八宅派',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '宅卦确定法', recommendation: '以大门朝向定宅卦，东四命配东四宅，西四命配西四宅' }, applicableTo: ['yang'] } },
  { id: 'GEN_BAZHAIMETHOD_003', text: '【游年翻卦法推八方吉凶】确定宅卦后用翻卦法排八方吉凶。翻卦口诀：上翻下翻中翻（指上中下三爻分别变）得八游星。八星排列：生气贪狼木（大吉）→天医巨门土（大吉）→延年武曲金（大吉）→伏位辅弼木（小吉）→绝命破军金（大凶）→五鬼廉贞火（大凶）→六煞文曲水（次凶）→祸害禄存土（小凶）。计算法：以宅卦为伏位，翻卦法顺序排布其余七方。如坎宅：坎为伏位（北），翻得离为延年（南），震为天医（东），巽为生气（东南）等。据《八宅明镜》卷二游年歌诀。', ...src('八宅明镜','paraphrased'), chapter: '游年翻卦', keywords: ["游年翻卦","八星排列","生气天医延年伏位","绝命五鬼六煞祸害"], school: '八宅派',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '游年翻卦法', recommendation: '以宅卦为伏位翻卦排八方：生气天医延年为三吉方' }, applicableTo: ['yang'] } },
  { id: 'GEN_BAZHAIMETHOD_004', text: '【生气方(贪狼木)应事与运用】此方效应：旺丁旺财事业突破贵人扶助。实际运用：宜开门安床设客厅。识别法：通过游年翻卦法确定宅中何方为生气位后，检查该方位的实际使用功能。若大门或主卧在生气方则全宅得此吉气。化解/催旺：此方宜多使用多活动催旺吉气。据《八宅明镜》各方位论。', ...src('八宅明镜','paraphrased'), chapter: '八方应事', keywords: ["生气","贪狼木","旺丁旺财事业","宜开门安床设"], school: '八宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ["bazhai_生气"] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '生气方', recommendation: '生气方宜开门安床设客厅' }, applicableTo: ['yang'] } },
  { id: 'GEN_BAZHAIMETHOD_005', text: '【天医方(巨门土)应事与运用】此方效应：健康长寿病愈财利医药。实际运用：宜安床设厨房病人宜住此方。识别法：通过游年翻卦法确定宅中何方为天医位后，检查该方位的实际使用功能。若大门或主卧在天医方则全宅得此吉气。化解/催旺：此方宜多使用多活动催旺吉气。据《八宅明镜》各方位论。', ...src('八宅明镜','paraphrased'), chapter: '八方应事', keywords: ["天医","巨门土","健康长寿病愈","宜安床设厨房"], school: '八宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ["bazhai_天医"] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '天医方', recommendation: '天医方宜安床设厨房病人宜住此方' }, applicableTo: ['yang'] } },
  { id: 'GEN_BAZHAIMETHOD_006', text: '【延年方(武曲金)应事与运用】此方效应：感情和合婚姻美满长寿。实际运用：宜设夫妻房利感情和谐。识别法：通过游年翻卦法确定宅中何方为延年位后，检查该方位的实际使用功能。若大门或主卧在延年方则全宅得此吉气。化解/催旺：此方宜多使用多活动催旺吉气。据《八宅明镜》各方位论。', ...src('八宅明镜','paraphrased'), chapter: '八方应事', keywords: ["延年","武曲金","感情和合婚姻","宜设夫妻房利"], school: '八宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ["bazhai_延年"] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '延年方', recommendation: '延年方宜设夫妻房利感情和谐' }, applicableTo: ['yang'] } },
  { id: 'GEN_BAZHAIMETHOD_007', text: '【伏位方(辅弼木)应事与运用】此方效应：安稳平顺守成利小孩读书。实际运用：宜设书房儿童房利稳定。识别法：通过游年翻卦法确定宅中何方为伏位位后，检查该方位的实际使用功能。若大门或主卧在伏位方则全宅得此吉气。化解/催旺：此方宜多使用多活动催旺吉气。据《八宅明镜》各方位论。', ...src('八宅明镜','paraphrased'), chapter: '八方应事', keywords: ["伏位","辅弼木","安稳平顺守成","宜设书房儿童"], school: '八宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ["bazhai_伏位"] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '伏位方', recommendation: '伏位方宜设书房儿童房利稳定' }, applicableTo: ['yang'] } },
  { id: 'GEN_BAZHAIMETHOD_008', text: '【绝命方(破军金)应事与运用】此方效应：绝嗣破财大凶血光横祸。实际运用：宜设厕所储藏室忌开门安床。识别法：通过游年翻卦法确定宅中何方为绝命位后，检查该方位的实际使用功能。若大门或主卧在绝命方则全宅受此凶气影响。化解/催旺：此方宜少用或放置化解物品压制凶性。据《八宅明镜》各方位论。', ...src('八宅明镜','paraphrased'), chapter: '八方应事', keywords: ["绝命","破军金","绝嗣破财大凶","宜设厕所储藏"], school: '八宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ["bazhai_绝命"] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '绝命方', recommendation: '绝命方宜设厕所储藏室忌开门安床' }, applicableTo: ['yang'] } },
  { id: 'GEN_BAZHAIMETHOD_009', text: '【五鬼方(廉贞火)应事与运用】此方效应：火灾盗贼官讼是非不断。实际运用：宜设厕所忌设厨房（火上加火）。识别法：通过游年翻卦法确定宅中何方为五鬼位后，检查该方位的实际使用功能。若大门或主卧在五鬼方则全宅受此凶气影响。化解/催旺：此方宜少用或放置化解物品压制凶性。据《八宅明镜》各方位论。', ...src('八宅明镜','paraphrased'), chapter: '八方应事', keywords: ["五鬼","廉贞火","火灾盗贼官讼","宜设厕所忌设"], school: '八宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ["bazhai_五鬼"] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '五鬼方', recommendation: '五鬼方宜设厕所忌设厨房（火上加火）' }, applicableTo: ['yang'] } },
  { id: 'GEN_BAZHAIMETHOD_010', text: '【六煞方(文曲水)应事与运用】此方效应：桃花纠纷婚变漏财感情不稳。实际运用：忌设卧室恐主人烂桃花。识别法：通过游年翻卦法确定宅中何方为六煞位后，检查该方位的实际使用功能。若大门或主卧在六煞方则全宅受此凶气影响。化解/催旺：此方宜少用或放置化解物品压制凶性。据《八宅明镜》各方位论。', ...src('八宅明镜','paraphrased'), chapter: '八方应事', keywords: ["六煞","文曲水","桃花纠纷婚变","忌设卧室恐主"], school: '八宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ["bazhai_六煞"] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '六煞方', recommendation: '六煞方忌设卧室恐主人烂桃花' }, applicableTo: ['yang'] } },
  { id: 'GEN_BAZHAIMETHOD_011', text: '【祸害方(禄存土)应事与运用】此方效应：口舌疾病小人暗害慢性衰败。实际运用：宜设无关紧要之空间。识别法：通过游年翻卦法确定宅中何方为祸害位后，检查该方位的实际使用功能。若大门或主卧在祸害方则全宅受此凶气影响。化解/催旺：此方宜少用或放置化解物品压制凶性。据《八宅明镜》各方位论。', ...src('八宅明镜','paraphrased'), chapter: '八方应事', keywords: ["祸害","禄存土","口舌疾病小人","宜设无关紧要"], school: '八宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ["bazhai_祸害"] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '祸害方', recommendation: '祸害方宜设无关紧要之空间' }, applicableTo: ['yang'] } },
];
