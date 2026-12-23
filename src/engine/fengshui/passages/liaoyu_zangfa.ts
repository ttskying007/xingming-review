/**
 * 《廖禹十六葬法》— 廖禹（宋·廖金精），录自《古今图书集成·艺术典》堪舆集成·汇考十七
 *
 * 脉息窝突四象，各配四法：脉之盖粘倚撞、息之斩截吊坠、
 * 窝之正求架折、突之挨并斜插，四四一十六，葬法大纲。
 * 与现库杨公倒杖十二法互补（现库"斩截吊坠"等 0 覆盖）。
 * 原文来源：1994 重庆出版社《中国神秘文化典籍类编·堪舆集成》排印本
 * （OCR：补充资料_提取/类编_04堪舆集成2，p7-11，排印清晰）。
 * 引文经校对明显 OCR 讹字（尘→生、氙→气、卜→下 等），
 * 全文直录段标 verified_original，浓缩转述段标 paraphrased。
 */
import { FengshuiPassage } from './types';

const source = '堪舆集成2';

export const liaoyuZangfaPassages: FengshuiPassage[] = [
  // ── 总论 ──
  {
    id: 'LYZF_001', text: '盖、粘、倚、撞，脉之四穴；斩、截、吊、坠，息之四穴；正、求、架、折，窝之四穴；挨、并、斜、插，突之四穴。四四一十六，葬法大纲。星体穴情既有主见，入手工夫自有定法。一法可配四法，四法总归一法。', source, chapter: '汇考十七·十六葬法总论', sourceVerification: 'verified_original', keywords: ['十六葬法', '脉息窝突', '盖粘倚撞', '斩截吊坠'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.85, aspect: '葬法大纲', recommendation: '先辨穴星四象（脉息窝突），再于各象四法中随形取用，星体穴情为主、作法为从' }, applicableTo: ['yin'] },
  },
  // ── 脉之四穴：盖粘倚撞 ──
  {
    id: 'LYZF_002', text: '盖者盖也，有如合盘之形。盖小盖大则伤其元气，盖大盖小则泄其元气；盖上盖下则脱其来气，盖下盖上则失其止气；盖左盖右或犯其剥气，盖右盖左或受其冷气。纵得龙穴之妙，必遭横逆之祸。顶薄舍盖。', source, chapter: '汇考十七·脉之四穴·盖', sourceVerification: 'verified_original', keywords: ['盖穴', '合盘之形', '顶薄舍盖', '脉穴'], school: '形势派',
  },
  {
    id: 'LYZF_003', text: '粘者沾也，如沾恩宠之义。粘之脉自来而止于止，粘之法自止而止于尽。粘上粘下则脱其来气，粘下粘上则失其止气；粘左粘右则左死而右亦伤。纵得砂水之美，终有殆辱之危。下薄莫粘，弃之不用。粘之真诀虽临长江大河尤碍工巧。', source, chapter: '汇考十七·脉之四穴·粘', sourceVerification: 'verified_original', keywords: ['粘穴', '下薄莫粘', '止气', '脉穴'], school: '形势派',
  },
  {
    id: 'LYZF_004', text: '倚者依也，如倚屏之义。倚之脉自上而临于下，倚之穴自旁附依于正。切不可骑脉而扦，亦不可脱穴而靠。倚左倚右则失正而就于偏，倚右倚左则犯刚而投于燥；倚上倚下谓之脱脉，倚下倚上谓之冲杀。挨法施于突之平，倚法用于脉之直。', source, chapter: '汇考十七·脉之四穴·倚', sourceVerification: 'verified_original', keywords: ['倚穴', '骑脉', '脱脉', '脉穴'], school: '形势派',
  },
  {
    id: 'LYZF_005', text: '撞者抵也，如斗斧之义。撞之脉自旁而就于正，撞之穴从正而就于旁。切不可过脉而扦，亦不可离脉而撞。撞上而失之下则气从下散，撞下而失之上则气因上浮；撞深而失之浅则生气虚行，撞浅而失之深则生气枉泄。斜插施于突之直，撞法施于脉之斜。', source, chapter: '汇考十七·脉之四穴·撞', sourceVerification: 'verified_original', keywords: ['撞穴', '过脉', '生气虚行', '脉穴'], school: '形势派',
  },
  {
    id: 'LYZF_006', text: '盖、粘、倚、撞，四大作用也。盖似天穴，粘似地穴，倚撞似人穴，统同也；似天非天，似地非地，似人非人，辨异也。大抵天地人，大纲也；盖粘倚撞，大领也。纲领既知，则万目斯举。', source, chapter: '汇考十七·脉之四穴·结', sourceVerification: 'verified_original', keywords: ['盖粘倚撞', '天地人三穴', '纲领', '脉穴'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'score_range', dimension: 'xue', min: 55 }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '脉穴作法', recommendation: '穴星见脉（阴脊显露）者，依脉之高下斜正取盖粘倚撞：顶厚用盖、脉尽用粘、脉直用倚、脉斜用撞' }, applicableTo: ['yin'] },
  },
  // ── 息之四穴：斩截吊坠 ──
  {
    id: 'LYZF_007', text: '斩者断也，斩截其生气。生气见于息之横，高不可侵顶，晕薄也；低不可近足，底寒也。斩上恐失下，斩下恐失上，斩中心恐失左右。细观息象明白，次观穴情的当，然后以斩法施之。息象用斩，其息必小。', source, chapter: '汇考十七·息之四穴·斩', sourceVerification: 'verified_original', keywords: ['斩穴', '息穴', '生气之横', '晕薄'], school: '形势派',
  },
  {
    id: 'LYZF_008', text: '截者剖也，剖辟其生气。生气露于息之直。高若侵顶谓之剖首，低若沾麓谓之剖足。截上恐遗于下，截下恐遗于上；偏左而截失之右，偏右而截失之左。横土用斩，直木用截。脉息之穴不可双葬，宁失之小、毋失之大。', source, chapter: '汇考十七·息之四穴·截', sourceVerification: 'verified_original', keywords: ['截穴', '息穴', '剖首剖足', '不可双葬'], school: '形势派',
  },
  {
    id: 'LYZF_009', text: '吊者悬也，悬提其生气。生气奔于息之下，上不可过高恐漏其气，下不可过低恐脱其脉。生气半在息体之足，半在息体之衬。一阴既盛，一阳复生，气交感而成形，形既完而成穴。吊与粘相似，吊之垂乃粘之起。', source, chapter: '汇考十七·息之四穴·吊', sourceVerification: 'verified_original', keywords: ['吊穴', '息穴', '悬提生气', '气交感'], school: '形势派',
  },
  {
    id: 'LYZF_010', text: '坠者落也，落其滴露。坠高则就其偏枯，坠下则入于偏驳。上不可顶脉而扦，下不可离脉而就；顶不离弦来意专一，足不离褥生意直遂。坠与粘穴相似，粘乃坠之全，坠乃粘之半。息体丰肥、褥弦出转、穴星轩昂、出口吐脉，尽是吐落之情。', source, chapter: '汇考十七·息之四穴·坠', sourceVerification: 'verified_original', keywords: ['坠穴', '息穴', '滴露', '出口吐脉'], school: '形势派',
  },
  {
    id: 'LYZF_011', text: '斩、截、吊、坠四大作法，吊似天穴，坠似地穴，斩截似人穴，统同也；似天非天，似地非地，似人非人，辨异也。大抵天地人，大经也；斩截吊坠，大法也。经法既明，则得手应心。', source, chapter: '汇考十七·息之四穴·结', sourceVerification: 'verified_original', keywords: ['斩截吊坠', '息穴', '大经大法', '天地人'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'score_range', dimension: 'xue', min: 50, max: 80 }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '息穴作法', recommendation: '穴星见息（微起之泡）者，横息用斩、直息用截、气奔于下用吊、滴露垂尽用坠，息体微茫切勿轻举' }, applicableTo: ['yin'] },
  },
  // ── 窝之四穴：正求架折 ──
  {
    id: 'LYZF_012', text: '正者整也，整肃其身体，收敛其心志也。窝象既小，生气初凝。过于大未免伤其元神之真，入于深岂不坏其细嫩之体。阴阳妙合归于中正之天，刚柔相济止于中正之地。见阴正于阳，见阳正于阴；见显正于微，见柔正于刚。', source, chapter: '汇考十七·窝之四穴·正', sourceVerification: 'verified_original', keywords: ['正穴', '窝穴', '中正', '阴阳妙合'], school: '形势派',
  },
  {
    id: 'LYZF_013', text: '求者度也，度量其大之止、追求其止之真。窝象既大，生气弥漫。过于大则生气流而不专，过于小则生气游而不息。虽见窝象明白，求之未切则下后百无一发。一真吐露，六义勾停，自然高不容下、低不必上矣。', source, chapter: '汇考十七·窝之四穴·求', sourceVerification: 'verified_original', keywords: ['求穴', '窝穴', '生气弥漫', '度量'], school: '形势派',
  },
  {
    id: 'LYZF_014', text: '架者加也，加于本，故名架。窝象深下，下有阴杀。上而畏风故气聚于下，下而畏湿故气薄于上，上下受敌故气凝于中。须先用木以渗其暴败之情，然后棺以避其滋溢之气。架左当其右，必左来脉而以右为界限；架高不三分，架低不过三分。', source, chapter: '汇考十七·窝之四穴·架', sourceVerification: 'verified_original', keywords: ['架穴', '窝穴', '阴杀', '界限'], school: '形势派',
  },
  {
    id: 'LYZF_015', text: '折者裁也，以斤断木，故名曰折。窝象既浅，四顾茫然，杀乘风旺，气随风散。故生气之避杀气，犹君子之避小人，默聚于一穴。立于上要砂水均应，立于下必龙虎勾朝。是法深不过五，浅不失三。折与架相似而架则求之深，折与求相似而折则求之阔。', source, chapter: '汇考十七·窝之四穴·折', sourceVerification: 'verified_original', keywords: ['折穴', '窝穴', '乘风', '砂水均应'], school: '形势派',
  },
  {
    id: 'LYZF_016', text: '正、求、架、折四大作用，求似天穴，折似地穴，正架似人穴，统同也；似天非天，似地非地，似人非人，辨异也。大抵天地人，大节也；正求架折，大目也。节目既审，则随施随应。', source, chapter: '汇考十七·窝之四穴·结', sourceVerification: 'verified_original', keywords: ['正求架折', '窝穴', '节目', '天地人'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'score_range', dimension: 'xue', min: 50, max: 80 }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '窝穴作法', recommendation: '穴星见窝（凹钳开口）者，窝小用正、窝大用求、窝深用架、窝浅用折，务求生气聚于中正而不随风散' }, applicableTo: ['yin'] },
  },
  // ── 突之四穴：挨并斜插 ──
  {
    id: 'LYZF_017', text: '挨者傍也，傍就其生气，故名曰挨。突象既彰，阴脉微现。求其来处又急，止其止处又缓；乘其中犹恐伤顶，跨其脊切虑难骑。故步其微突之脉、折其曲直之宗而挨之。挨与倚相似而挨则倚之切，可挨处如种之方芽、龙之将鳌。', source, chapter: '汇考十七·突之四穴·挨', sourceVerification: 'verified_original', keywords: ['挨穴', '突穴', '阴脉', '难骑'], school: '形势派',
  },
  {
    id: 'LYZF_018', text: '并者合也，合并其生气，故名曰并。突象两彰，阴脉双现，如浮鸥傍母之形，若嘉粟吐华之势。投其左则情意不专，投其右则生意不固。生意不固直亡阳之杀，情意不专直阴驳之祸。故乘其短而小者穴之，合其大而长者并之，则理气合一而不散。', source, chapter: '汇考十七·突之四穴·并', sourceVerification: 'verified_original', keywords: ['并穴', '突穴', '双突', '浮鸥傍母'], school: '形势派',
  },
  {
    id: 'LYZF_019', text: '斜者切也，斜切其生气，故名之以斜。凡见突脉之横，下棺定体，切莫受首。挨其弦则脉落不到，就其顶则脉势专强。不到之处谓之退落，专强之中谓之刚雄。故斜而切之，斜则不直受其暴气，切则不疏远其真情。可斜处两金扭水、一线穿珠。', source, chapter: '汇考十七·突之四穴·斜', sourceVerification: 'verified_original', keywords: ['斜穴', '突穴', '退落', '刚雄'], school: '形势派',
  },
  {
    id: 'LYZF_020', text: '插者下也，下插其生气，故名之以插。凡见突脉之斜，须详作穴之义。迎其来则去处牵扯，就其止则来处悠长。故乘其过续之中而插之以枯朽之骨，庶来气磅礴源源不绝、转气充盛浩浩难尽。可插处脉见活动如横抛之势，当插处穴情昭著似直撞之形。', source, chapter: '汇考十七·突之四穴·插', sourceVerification: 'verified_original', keywords: ['插穴', '突穴', '过续', '横抛'], school: '形势派',
  },
  {
    id: 'LYZF_021', text: '挨、并、斜、插四大作法，挨似天穴，并似地穴，斜插似人穴，统同也；似天非天，似地非地，似人非人，辨异也。大抵天地人，天本也；挨并斜插，大原也。本原既立，则辄行辄效。地理由于一元、本于五行、根于太极、判于阴阳，是生两仪；脉息窝突是生四象，十六作用倍于八卦，每一法变四，四四一十六。', source, chapter: '汇考十七·突之四穴·结', sourceVerification: 'verified_original', keywords: ['挨并斜插', '突穴', '一元五行', '四象十六作用'], school: '形势派',
    rule: { dimension: 'xue', condition: { type: 'score_range', dimension: 'xue', min: 55 }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '突穴作法', recommendation: '穴星见突（阳泡凸起）者，单突微者用挨、双突并者用并、突横者用斜、突斜者用插，切莫骑脊伤顶' }, applicableTo: ['yin'] },
  },
];
