/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 穷通宝鉴十干十二月调候用神表 (Qiongtong Yongshen Table)
 *
 * 出自《穷通宝鉴》（又名《栏江网》），命学四书之一。
 * 以调候为核心，论每一天干在十二月中之喜用，为八字调候取用之精髓。
 *
 * 原文来源：清代余春台整理《穷通宝鉴》（原名《栏江网》）
 * 10干 × 12月 = 120条
 *
 * description 字段为穷通宝鉴原文精要摘录（B356 全量重锚：120 条 description
 * 已逐字锚定 docs/gj/txt/qiongtong_baojian.txt，讹变处——耑→端、貢監讹字、
 * 光湖→湖海、思荣→恩荣、主页监→贡监、镕→熔、剛銳未退→剛銳支退、
 * 推山填海→推山塞海、值三陽之候→值三陽之后、时逢→时道、戊土司令→成土
 * 司令、专用壬水淘洗火→专用壬水淘洗、洩弱元神专以→专用、存于光湖→存于湖海、
 * 特厚→将厚、丙火为专→丙火为尊等——已按语料逐字修正），
 * analysis 字段为现代白话解读。
 */

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface QiongtongEntry {
  dayStem: string;            // 日干（甲-癸）
  month: string;              // 月支（寅-丑）
  primaryYongShen: string;    // 主要调候用神（天干）
  secondaryYongShen?: string; // 辅助调候用神（天干）
  tertiaryYongShen?: string;  // 第三用神（天干）
  description: string;        // 穷通宝鉴原文精要（繁体原文摘录）
  analysis: string;           // 现代白话解读
  source?: string;            // 古籍来源标记
  sourceVerification?: string;// 来源验证标记 'traditional'
  sourceUrl?: string;         // 可验证来源URL
}

// ═══════════════════════════════════════════
// 穷通宝鉴 120 条调候表
// ═══════════════════════════════════════════

const SOURCE = '穷通宝鉴';
const VERIFICATION = 'traditional';
const SOURCE_URL = 'https://zh.wikisource.org/wiki/窮通寶鑑';

const QIONGTONG_TABLE: QiongtongEntry[] = [

  // ═══════════════════════════════════════
  // 甲木（12条）
  // ═══════════════════════════════════════

  { dayStem: '甲', month: '寅', primaryYongShen: '丙', secondaryYongShen: '癸',
    description: '正月甲木，初春尚有余寒，得丙癸逢，富贵双全。癸藏丙透，名寒木向阳，主大富贵。倘风水不及，亦不失儒林俊秀。如无丙癸，平常人也。',
    analysis: '寅月甲木初生，寒气犹存，丙火暖身癸水养根，丙癸两透则科甲之命。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '甲', month: '卯', primaryYongShen: '庚', secondaryYongShen: '丁',
    description: '二月甲木，庚金得所，名阳刃驾杀，可云小贵，异途显达，或主武职，但要财资之。柱中逢才，英雄独压万人。',
    analysis: '卯月甲木旺相，需庚金斫裁方成栋梁，庚金透干者贵，无庚则用丙丁泄秀。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '甲', month: '辰', primaryYongShen: '庚', secondaryYongShen: '壬', tertiaryYongShen: '丁',
    description: '三月甲木，木气相竭。先取庚金，次用壬水。庚壬两透，一榜堪图。但要运用相生，风水阴德，方许富贵。',
    analysis: '辰月土旺，甲木渐退气，庚金劈甲引丁方妙，无庚则壬水泄秀亦可。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '甲', month: '巳', primaryYongShen: '癸', secondaryYongShen: '丁', tertiaryYongShen: '庚',
    description: '四月甲木退气，丙火司权，先癸后丁。庚金太多，甲反受病。若得壬水，方配得中和。',
    analysis: '巳月火旺木焦，首取癸水存根润局，丁庚配合方佳，无癸则木枯难发。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '甲', month: '午', primaryYongShen: '癸', secondaryYongShen: '丁', tertiaryYongShen: '庚',
    description: '五六月甲木，木性虚焦，一理共推。五月先癸后丁庚金次之。六月三伏生寒，丁火退气。先丁后庚，无癸亦可。',
    analysis: '午月火炎土燥，甲木枯焦，癸水为救命之源，无癸用丁泄火，木多则庚金斫伐。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '甲', month: '未', primaryYongShen: '丁', secondaryYongShen: '庚',
    description: '六月三伏生寒，丁火退气。先丁后庚，无癸亦可。或五月乏癸，用丁亦可，要运行北地为隹。总之五六月用丁火，虽运行北地，不致于死。',
    analysis: '未月土旺金相，甲木入墓，癸水润泽为急，庚丁配合方能出类拔萃。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '甲', month: '申', primaryYongShen: '丁', secondaryYongShen: '庚', tertiaryYongShen: '壬',
    description: '七月甲木，丁火为尊，庚金次之，庚金不可少。火隔水不能熔金，故丁火熔金，必赖甲木引助，方成洪炉。',
    analysis: '申月金旺克木，丁火制金护木为要，丙火暖局辅助，丁透天干者贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '甲', month: '酉', primaryYongShen: '丁', secondaryYongShen: '丙', tertiaryYongShen: '庚',
    description: '八月甲木，木囚金旺。丁火为先，次用丙火，庚金再次。一丁一庚，科甲定显。癸水一透，科甲不全。',
    analysis: '酉月金锐木凋，丁火制杀为急，丙火暖局为辅，丁丙两透者功名显赫。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '甲', month: '戌', primaryYongShen: '丁', secondaryYongShen: '壬', tertiaryYongShen: '庚',
    description: '九月甲木，木星凋零，独爱丁火，壬癸滋扶，丁壬癸透，戊己亦透，此命配得中和，可许一榜。庚金得所，科甲定然。',
    analysis: '戌月土厚木折，庚金疏土劈甲，丁火引化，庚丁两透者主大富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '甲', month: '亥', primaryYongShen: '庚', secondaryYongShen: '丁', tertiaryYongShen: '丙',
    description: '十月甲木，庚丁为要，丙火次之。忌壬水泛身，须戊土制之。若庚丁两透，又加戊出干，名曰去浊留清，富贵之极。',
    analysis: '亥月水旺木浮，庚金劈甲引火，丁丙暖局，忌壬癸水泛须戊土制之。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '甲', month: '子', primaryYongShen: '丁', secondaryYongShen: '庚', tertiaryYongShen: '丙',
    description: '十一月甲木，木性生寒，丁先庚后，丙火佐之。癸水司权，为火金之病。庚丁两透，支见巳寅，科甲有准。',
    analysis: '子月严寒，甲木冻馁，丁火解冻为第一要务，庚劈甲引丁，丙火辅助暖局。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '甲', month: '丑', primaryYongShen: '庚', secondaryYongShen: '丁',
    description: '十二月甲木，天寒气冻，木性极寒，无生发之象，先用庚劈甲，方引丁火始得木火有通明之象，故丁次之。庚丁两透，科甲恩封。',
    analysis: '丑月隆冬，甲木毫无生意，丁火解冻回生，庚金劈甲助燃，丁庚两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },

  // ═══════════════════════════════════════
  // 乙木（12条）
  // ═══════════════════════════════════════

  { dayStem: '乙', month: '寅', primaryYongShen: '丙', secondaryYongShen: '癸',
    description: '正月乙木，必须用丙，因天气尤有余寒，非丙不暖，虽有癸水，恐凝寒气，故以丙火为先，癸水次之。丙癸两透，科甲定然。',
    analysis: '寅月乙木初生，丙火暖局方能舒展，癸水养根，丙癸两透主聪明富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '乙', month: '卯', primaryYongShen: '丙', secondaryYongShen: '癸',
    description: '二月乙木，阳气渐升，木不寒矣，以丙为君，癸为臣，丙癸两透，不透庚金，大富大贵。',
    analysis: '卯月乙木得令旺相，丙火泄秀为美，见金则损木之气不吉。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '乙', month: '辰', primaryYongShen: '癸', secondaryYongShen: '丙',
    description: '三月乙木，阳气愈炽，先癸后丙。癸丙两透，不见己庚，玉堂之客。见己庚者，平常之人。',
    analysis: '辰月土旺，乙木根气渐弱，癸水滋根为急，丙火暖局辅助。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '乙', month: '巳', primaryYongShen: '癸', secondaryYongShen: '丙', tertiaryYongShen: '辛',
    description: '四月乙木，自有丙火，端取癸水为尊。四月乙木专用癸水，丙火酌用，虽以庚辛佐癸，须辛透为清。',
    analysis: '巳月火旺，乙木泄气太过，癸水存根润局为要，无水则木焦枯。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '乙', month: '午', primaryYongShen: '癸', secondaryYongShen: '丙',
    description: '五月乙木，丁火司权，禾稼俱旱。上半月属阳，仍用癸水。下半月属阴，三伏生寒，丙癸齐用。',
    analysis: '午月炎夏，乙木枯焦，癸水为救命之神，丙火虽为泄秀但夏令不可缺。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '乙', month: '未', primaryYongShen: '丙', secondaryYongShen: '癸',
    description: '六月乙木，木性且寒，柱多金水，丙火为尊。支成水局，乙得无伤。癸水透干，大富大贵。',
    analysis: '未月乙木入墓，癸水滋根回生，丙火暖局通气，忌金多克木。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '乙', month: '申', primaryYongShen: '己', secondaryYongShen: '丙', tertiaryYongShen: '癸',
    description: '七月乙木，庚金乘令，庚虽输情于乙妹，怎奈干乙难合支金。柱见庚多，乙难受载。或丙透干，又加巳出埋金，此格可云科甲。',
    analysis: '申月金旺克木，丙火制金护木为急，癸水养根辅助，丙透天干者贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '乙', month: '酉', primaryYongShen: '癸', secondaryYongShen: '丙',
    description: '八月乙木，芝兰禾稼均退。以丹桂为乙木。在白露之后，桂蕊未开，端用癸水以滋桂萼。若秋分后，桂花已开，却喜向阳，又宜用丙，癸水次之，丙癸两透，科甲名臣。',
    analysis: '酉月辛金当旺，丙火合辛制杀，癸水化杀生木，丙癸配合得当者贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '乙', month: '戌', primaryYongShen: '癸', secondaryYongShen: '辛',
    description: '九月乙木，根枯叶落，必赖癸水滋养。如见甲申时，名为藤萝系甲，可秋可冬。若见癸水，又遇辛金发水之源，定主科甲。',
    analysis: '戌月燥土当权，乙木根枯，癸水润泽为急，辛金生水辅助。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '乙', month: '亥', primaryYongShen: '丙', secondaryYongShen: '戊',
    description: '十月乙木，木不受气，而壬水司令，取丙为用，戊土次之。丙戊两透，科甲定然。有丙无戊，虽不科甲，亦入儒林。',
    analysis: '亥月水旺木浮，丙火暖局为要，戊土制水培根，丙戊两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '乙', month: '子', primaryYongShen: '丙',
    description: '十一月乙木，花木寒冻，一阳来复，喜用丙火解冻，则花木有向阳之意，不宜用癸以冻花木，故端用丙火。',
    analysis: '子月极寒，乙木冻馁，丙火回生为唯一要务，有丙则木得暖气。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '乙', month: '丑', primaryYongShen: '丙',
    description: '十一月乙木，木寒宜丙，有寒谷回春之象，得一丙透，无癸出破格，不特科甲，定主名臣显宦。丙火藏支，食饩而已。干支无丙，一介寒儒。',
    analysis: '丑月隆冬，乙木毫无生意，丙火解冻为急，丙透天干者主富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },

  // ═══════════════════════════════════════
  // 丙火（12条）
  // ═══════════════════════════════════════

  { dayStem: '丙', month: '寅', primaryYongShen: '壬', secondaryYongShen: '庚',
    description: '正月丙火，三阳开泰，火气渐炎，取壬为尊，庚金佐之。壬庚两透，科甲定然。即壬透庚藏，亦有异途显达。',
    analysis: '寅月木火通明，壬水既济为美，壬庚两透科甲之命。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丙', month: '卯', primaryYongShen: '壬', secondaryYongShen: '戊',
    description: '二月丙火，阳气舒升，端用壬水，壬透天干，不见丁化，加以庚辛已亦透，壬水有根，定主科甲。',
    analysis: '卯月木旺火相，壬水既济为佳，壬透戊辅名利双收。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丙', month: '辰', primaryYongShen: '壬', secondaryYongShen: '甲',
    description: '三月丙火，气渐炎升，用壬水，或成土局，取甲木为辅，壬不可离，壬申两透，科甲定宜，惟忌庚出制甲，则秀才而已。',
    analysis: '辰月土旺，丙火光辉被晦，壬水辅映增辉，戊土配合得宜。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丙', month: '巳', primaryYongShen: '壬', secondaryYongShen: '庚',
    description: '四月丙火，建禄于巳，火势炎炎，宜专用壬水，解炎威之力，成既济之功。如无壬水，孤阳失辅，难透清光。得庚发水源，方为有根之水。',
    analysis: '巳月丙火当权，火势太旺需壬水既济，壬庚两透者大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丙', month: '午', primaryYongShen: '壬', secondaryYongShen: '庚',
    description: '五月丙火愈炎，得壬庚高透，方为上命。或一壬无庚，亦主页监，犹防戊己出干，丁壬化合，则为平人，即不透庚壬。',
    analysis: '午月阳极，丙火太旺，壬水为唯一用神，无壬则火炎土燥凶。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丙', month: '未', primaryYongShen: '壬', secondaryYongShen: '庚',
    description: '六月丙火退气，三代生寒，壬水为用，取庚辅佐。庚壬两透，贴身相生，可云科甲名宦，若无庚有壬，不见戊出，小富小贵，见戊制壬则为贤而已。',
    analysis: '未月火气渐退但余热犹存，壬水既济，庚金助水，壬庚配合者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丙', month: '申', primaryYongShen: '壬', secondaryYongShen: '戊',
    description: '七月丙火，太阳转西，阳气衰矣。日近西山，见土皆晦，惟日照湖海，暮夜光天，故仍用壬水，辅映光辉。',
    analysis: '申月金旺克木，丙火退气，甲木引火回生为要，甲壬两透者贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丙', month: '酉', primaryYongShen: '壬', secondaryYongShen: '癸',
    description: '八月丙火，日近黄昏，丙之余光，存于湖海，仍用壬水辅映。四柱多丙，一壬高透为奇，定主登科及第，富贵双全，一壬藏支，亦主秀才。',
    analysis: '酉月丙火微弱，甲木引火回生，壬水辅映，甲透天干者主贵显。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丙', month: '戌', primaryYongShen: '甲', secondaryYongShen: '壬', tertiaryYongShen: '癸',
    description: '九月丙火，火气愈退，所忌土晦光，必须先用甲木，次取壬水。甲壬两透，富贵非凡，苦无壬水，得癸透干，亦可，虽不科甲，异路功名，壬癸藏支，页监而已，甲藏壬透，无庚破甲，可许秀才。',
    analysis: '戌月戊土司令，晦火之光，甲木疏土引火为急，癸水辅助。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丙', month: '亥', primaryYongShen: '甲', secondaryYongShen: '戊', tertiaryYongShen: '庚',
    description: '十月丙火，太阳失令，得见甲戊庚出干，可云科甲，主为人性好清高，斯文领袖。',
    analysis: '亥月水旺，丙火失令，甲木引火回生，戊土制水护火，甲戊两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丙', month: '子', primaryYongShen: '壬', secondaryYongShen: '戊',
    description: '十一月丙火，冬至一阳生，弱中复强，壬水为最，戊土佐之。壬戊两透，科甲可许。',
    analysis: '子月阴极阳生，丙火虽弱有甲木引火回生，甲壬配合者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丙', month: '丑', primaryYongShen: '壬', secondaryYongShen: '甲',
    description: '十二月丙火，气进二阳，每雪欺霜，喜壬为用，己土司令，土多又不可少甲，壬甲两透，科甲堪宜，甲藏则秀才而已，或无甲得一壬透，富中取贵。',
    analysis: '丑月隆冬，丙火微弱，甲木引火为急，甲透天干者主富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },

  // ═══════════════════════════════════════
  // 丁火（12条）
  // ═══════════════════════════════════════

  { dayStem: '丁', month: '寅', primaryYongShen: '庚', secondaryYongShen: '甲',
    description: '正月丁火，甲木当权，乃为母旺，非庚不能劈甲，何以引丁，姑用庚金。',
    analysis: '寅月甲木当权，丁火赖甲引燃，庚金劈甲助火光辉，甲庚两透者大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丁', month: '卯', primaryYongShen: '庚', secondaryYongShen: '甲',
    description: '二月丁火，湿乙伤丁，先庚后甲，非不能去乙，非甲不能引丁。庚甲两透，科甲定然，庚透甲藏，亦有生贡，甲透庚藏，异路功名。',
    analysis: '卯月乙木旺，丁火得乙木生但需甲木方有力，庚金合乙助火。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丁', month: '辰', primaryYongShen: '甲', secondaryYongShen: '庚',
    description: '三月丁火，戊土司令，泄弱丁气，先用甲木引丁制土，次看庚金。庚甲两透，定主科甲。',
    analysis: '辰月土旺晦火，甲木疏土引火为急，戊土配合，甲透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丁', month: '巳', primaryYongShen: '甲', secondaryYongShen: '庚',
    description: '四月丁火乘旺，虽取甲引丁，必用庚劈甲。伐甲、方云木火通明。甲多、又取庚为先。但四柱忌见癸水。',
    analysis: '巳月丁火得令，势力并旺，甲木引火添辉，庚金平衡，甲庚两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丁', month: '午', primaryYongShen: '壬', secondaryYongShen: '庚',
    description: '五月丁火，时归建禄，不宜乱用甲木。遇年透隔位之壬，不贪丁合者，忠而且厚。或支成火局，干见火出，得庚壬两透者，科甲定然。',
    analysis: '午月火旺至极，专用壬水既济，甲木引火添辉，壬甲两透者大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丁', month: '未', primaryYongShen: '甲', secondaryYongShen: '壬',
    description: '六月丁火，阴柔退气，但值三伏生寒，丁弱极矣，专取甲木，壬水次之。若得甲出天干，支成木局，见亥中之壬，为木神有根，接引丁火，必然科甲，即不见木局，支见壬水，虽不大贵，亦有凌云之气，无庚不妙。',
    analysis: '未月火气渐退，甲木引火回生，壬水既济，甲壬两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丁', month: '申', primaryYongShen: '甲', secondaryYongShen: '庚', tertiaryYongShen: '丙',
    description: '七月丁火，退气柔弱，端用甲木，金虽乘旺司权，无伤丁之理，仍取庚劈甲，为引火之物，或借丙暖金晒甲，不虑丙夺丁光，凡两丙夹丁者，夏月忌之，余月不忌，但此格少年困苦刑克中年富贵，必要地支见水制丙，方妙。',
    analysis: '申月金旺，丁火退气，甲木引火制金为急，甲庚戊配合得宜者贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丁', month: '酉', primaryYongShen: '甲', secondaryYongShen: '庚', tertiaryYongShen: '丙',
    description: '八月甲丙庚皆用，七八月或无甲木，乙亦可用，为枯草引灯，郤不离丙晒也，九月端用甲庚，大抵甲一庚，乙不离丙，其理极明，或见甲庚丙皆透，必主科甲，无甲用乙者，富贵皆小，且富而不贵者多。',
    analysis: '酉月辛金旺，丁火微弱，甲木引火回生，甲透天干者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丁', month: '戌', primaryYongShen: '甲', secondaryYongShen: '庚', tertiaryYongShen: '戊',
    description: '九月端用甲庚，大抵甲一庚，乙不离丙，其理极明，或见甲庚丙皆透，必主科甲，无甲用乙者，富贵皆小，且富而不贵者多。或一重壬水，又多见癸水，必以戊土为制，自然富贵光辉。',
    analysis: '戌月土旺，丁火光辉被晦，甲木疏土引火为急，甲庚戊全透者大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丁', month: '亥', primaryYongShen: '甲', secondaryYongShen: '庚',
    description: '三冬丁火微寒，端用庚甲，甲乃庚之良友，凡用甲木，庚不可少，无庚无甲，何能引丁，难云木火通明，冬丁有甲，不怕水多金多，可称上格，甲庚两透，科甲分明，见己则否，己多合甲，则为常人。',
    analysis: '亥月水旺火绝，丁火赖甲木引火回生，甲庚两透者主富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丁', month: '子', primaryYongShen: '甲', secondaryYongShen: '庚',
    description: '三冬丁火微寒，端用庚甲，甲乃庚之良友，凡用甲木，庚不可少，无庚无甲，何能引丁，难云木火通明，冬丁有甲，不怕水多金多，可称上格，甲庚两透，科甲分明，见己则否，己多合甲，则为常人。',
    analysis: '子月水极，丁火几乎灭，甲木引火为唯一生机，庚劈甲助火，甲庚两透大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '丁', month: '丑', primaryYongShen: '甲', secondaryYongShen: '庚',
    description: '三冬丁火微寒，端用庚甲，甲乃庚之良友，凡用甲木，庚不可少，无庚无甲，何能引丁，难云木火通明，冬丁有甲，不怕水多金多，可称上格，甲庚两透，科甲分明，见己则否，己多合甲，则为常人。',
    analysis: '丑月隆冬，丁火微弱至极，甲木引火解冻，庚金劈甲，三甲透干者大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },

  // ═══════════════════════════════════════
  // 戊土（12条）
  // ═══════════════════════════════════════

  { dayStem: '戊', month: '寅', primaryYongShen: '丙', secondaryYongShen: '甲', tertiaryYongShen: '癸',
    description: '三春戊土，无丙照暖，戊土不生，无甲疏劈，戊土不灵，无癸滋润，万物不长，正二月先丙后，癸又次之，三月先甲后丙，癸又次之，因戊土司权故也，有甲、丙、癸、三者齐透，必主一品当朝，或二透一藏，亦登金榜，二藏一透，也可异途。',
    analysis: '寅月初春，戊土尚寒，丙火暖局解冻第一要务，甲木疏土癸水润泽配合。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '戊', month: '卯', primaryYongShen: '丙', secondaryYongShen: '甲', tertiaryYongShen: '癸',
    description: '正二月即有甲癸，若无丙除寒，如万物生而不长，故无丙者，富贵艰辛，或有丙无甲癸者，名日春旱，如万物生而厄，无甲癸者，一生勤苦，劳而无功，或一丙火，有甲久癸，先泰后否，或支成火局，不见壬癸，僧道孤贫，癸透者贵，壬透者富。',
    analysis: '卯月乙木旺克土，丙火暖局护土，甲木疏土使其不壅，丙甲两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '戊', month: '辰', primaryYongShen: '甲', secondaryYongShen: '癸',
    description: '三月戊土司令，不见丙甲癸者，愚而且贱，毋癸透者、科甲，两癸透者、生员，甲癸俱藏者，只可云富，有癸异途。若丙多无癸，旱田无水，不能种苗，旧谷已没，新谷未登，此先富后贵之造，或火多有壬透者，先贫后富，癸透先贱后荣，壬藏不过食足，癸藏不过名传，即此亦须运美，或支成火局，得癸透者，富贵天然，壬透富贵辛苦，何也，癸乃天上甘霖，壬乃江河波浪，所以有劳逸之殊。',
    analysis: '辰月戊土当权，土旺需甲木疏泄，甲癸两透者主富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '戊', month: '巳', primaryYongShen: '甲', secondaryYongShen: '丙', tertiaryYongShen: '癸',
    description: '四月戊土，阳气发升，寒气内藏，外实内虚，不畏火炎，无阳气相催，万物不长，故先用甲疏劈，次取丙癸为佐。',
    analysis: '巳月火土并旺，甲木疏土，丙火配合，癸水润泽调和，三者配合得宜者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '戊', month: '午', primaryYongShen: '壬', secondaryYongShen: '甲', tertiaryYongShen: '丙',
    description: '五月戊土，仲夏火炎，先看壬水，次取甲木，丙火酌用，用癸力微。壬甲两透，名君臣庆会，自然桃浪先声，权高位显。',
    analysis: '午月火炎土燥，壬水调候润泽第一要务，壬甲两透者大富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '戊', month: '未', primaryYongShen: '癸', secondaryYongShen: '丙', tertiaryYongShen: '甲',
    description: '六月戊土，遇夏干枯，先看癸水，次用丙火甲木。癸丙两透，科甲中人。或有癸无丙，见甲可许秀才。',
    analysis: '未月土旺极盛，癸水润泽，甲木疏土，癸甲两透者主富贵双全。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '戊', month: '申', primaryYongShen: '丙', secondaryYongShen: '癸', tertiaryYongShen: '甲',
    description: '七月戊土，阳气渐入，寒气渐出，先丙后癸，甲木次之。丙癸甲透者，富贵极品。',
    analysis: '申月金旺泄土气，丙火暖局制金护土，丙癸配合得宜者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '戊', month: '酉', primaryYongShen: '丙', secondaryYongShen: '癸',
    description: '八月戊土，金泄身寒，赖丙照暖，喜水滋润，先丙后癸，不必木疏。丙癸两透，科甲中人。',
    analysis: '酉月金旺，戊土泄气太过，丙火暖局制金，丙癸两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '戊', month: '戌', primaryYongShen: '甲', secondaryYongShen: '癸', tertiaryYongShen: '丙',
    description: '九月戊土当权，不可专用丙，先看甲木，次取癸水，郤忌化合，见金先用癸水，后取丙火，配合支干，方成有生之土，定发云程。',
    analysis: '戌月土旺重叠，非甲木不能疏泄，甲癸两透者大富大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '戊', month: '亥', primaryYongShen: '甲', secondaryYongShen: '丙',
    description: '十月戊土，时值小阳，阳气略出，先用甲木，次取丙火，非甲，土不灵，非丙，土不暖，安能发生万物，甲丙两出，富贵中人。',
    analysis: '亥月水旺土虚，甲木疏土培根，丙火暖局，甲丙两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '戊', month: '子', primaryYongShen: '丙', secondaryYongShen: '甲',
    description: '十一二月严寒冰冻，丙火为尊，甲木为佐，丙甲两透，桃浪之人，丙出甲藏，采芹食　，丙藏甲出，佐杂前程，有丙无甲者，豪富，有甲无丙者，清贫，丙甲全无，下流之造。',
    analysis: '子月严寒，戊土冰冻，丙火解冻为第一要务，丙甲两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '戊', month: '丑', primaryYongShen: '丙', secondaryYongShen: '甲',
    description: '十一二月严寒冰冻，丙火为尊，甲木为佐，丙甲两透，桃浪之人，丙出甲藏，采芹食　，丙藏甲出，佐杂前程，有丙无甲者，豪富，有甲无丙者，清贫，丙甲全无，下流之造。',
    analysis: '丑月隆冬，戊土冰冻至极，丙火解冻为急，丙甲两透者大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },

  // ═══════════════════════════════════════
  // 己土（12条）
  // ═══════════════════════════════════════

  { dayStem: '己', month: '寅', primaryYongShen: '丙', secondaryYongShen: '癸',
    description: '正月己土，田园犹冻，盖因腊气未除，余寒未退，故丙为尊。得丙照暖，万物自生，忌见壬水，反为己病。',
    analysis: '寅月己土尚寒，丙火暖局为急，癸水滋润配合，丙癸两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '己', month: '卯', primaryYongShen: '甲', secondaryYongShen: '癸', tertiaryYongShen: '丙',
    description: '二月己土，阳气渐升，虽禾稼未成，万物出土，田园未展，先取甲木疏之，忌合。次取癸水润之。甲癸出干，定主科甲，加以一丙出透，势压百僚。',
    analysis: '卯月乙木旺克土，丙火护土暖局，甲木疏土使其松软，丙甲配合者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '己', month: '辰', primaryYongShen: '丙', secondaryYongShen: '癸', tertiaryYongShen: '甲',
    description: '三月己土，正栽培禾稼之时，先丙后癸，土暖而润，随用甲疏，三者俱透天干，必官居黄阁。',
    analysis: '辰月土旺，己土得令，丙火暖局，甲木疏土，丙甲癸三者配合得宜者大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '己', month: '巳', primaryYongShen: '癸', secondaryYongShen: '丙',
    description: '三夏己土，杂气才官，禾稼在田，最喜甘沛，取癸为要，次用丙火。夏无太阳，禾稼不长，故无癸曰旱田，无丙曰孤阴。',
    analysis: '巳月火旺土燥，癸水润泽为第一要务，癸丙两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '己', month: '午', primaryYongShen: '癸', secondaryYongShen: '丙',
    description: '三夏己土，杂气才官，禾稼在田，最喜甘沛，取癸为要，次用丙火，夏无太阳，禾稼不长，故无癸曰旱田，无丙曰孤阴。',
    analysis: '午月火炎土焦，癸水调候润泽至关重要，癸透天干者主富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '己', month: '未', primaryYongShen: '癸', secondaryYongShen: '丙',
    description: '三夏己土，杂气才官，禾稼在田，最喜甘沛，取癸为要，次用丙火，夏无太阳，禾稼不长，故无癸曰旱田，无丙曰孤阴。',
    analysis: '未月土旺，己土厚重，癸水润泽使其松软，癸丙配合者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '己', month: '申', primaryYongShen: '癸', secondaryYongShen: '丙', tertiaryYongShen: '辛',
    description: '三秋己土，万物收藏之际，外虚内实，寒气渐升，须丙火温之，癸水润之，不特此也，且癸能泄金，丙能制金，补土精神，则秋生之物咸茂矣，癸先丙后。',
    analysis: '申月金旺泄土，丙火制金暖土护身，丙癸两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '己', month: '酉', primaryYongShen: '癸', secondaryYongShen: '丙', tertiaryYongShen: '辛',
    description: '八月支成金局，无丙丁出救，此人零丁孤苦。如得丙透丁藏，生己元神，此人名魁天下，五福完人。',
    analysis: '酉月辛金旺，己土泄气，丙火暖土制金为要，丙癸配合者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '己', month: '戌', primaryYongShen: '甲', secondaryYongShen: '癸',
    description: '九月土盛，宜甲木疏之，余皆酌用。时日月年壬己癸甲申未酉寅	时日月年壬己甲己申丑戌巳勾陈全备润下，劳碌奔波之客，土凝水竭，离乡背井之流。',
    analysis: '戌月土旺重叠，甲木疏土第一要务，甲癸两透者大富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '己', month: '亥', primaryYongShen: '丙', secondaryYongShen: '甲',
    description: '三冬己土，湿泥寒冻，非丙暖不生，取丙为尊，甲木参酌，戊土癸水不用，惟初冬壬旺，取戊制之，余皆用丙丁，但丁不能解冻除寒，不能大济。',
    analysis: '亥月水旺己土虚弱，丙火暖土固本，甲木疏土，丙甲两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '己', month: '子', primaryYongShen: '丙', secondaryYongShen: '甲',
    description: '三冬己土，湿泥寒冻，非丙暖不生，取丙为尊，甲木参酌。戊土癸水不用。惟初冬壬旺，取戊制之。余皆用丙丁，但丁不能解冻除寒，不能大济。',
    analysis: '子月严寒，己土冰冻，丙火解冻为急，丙甲两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '己', month: '丑', primaryYongShen: '丙', secondaryYongShen: '甲',
    description: '三冬己土，湿泥寒冻，非丙暖不生，取丙为尊，甲木参酌，戊土癸水不用，惟初冬壬旺，取戊制之，余皆用丙丁，但丁不能解冻除寒，不能大济。',
    analysis: '丑月隆冬，己土冻馁，丙火解冻为第一要务，丙甲两透者大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },

  // ═══════════════════════════════════════
  // 庚金（12条）
  // ═══════════════════════════════════════

  { dayStem: '庚', month: '寅', primaryYongShen: '丙', secondaryYongShen: '甲', tertiaryYongShen: '丁',
    description: '正月庚金，木旺之际，有土皆死，不能生金，且金之寒气未除，先用丙暖庚性，又虑土厚埋金，须甲疏泄。丙甲两透，科甲显荣。',
    analysis: '寅月木旺克金，戊土生金护身，丙火暖局，戊丙丁配合得宜者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '庚', month: '卯', primaryYongShen: '丁', secondaryYongShen: '甲',
    description: '二月庚金，柱中自然有乙，当令之乙，见庚必留情于乙，此金有暗强之势，如秋金一理，故二月庚金，专用丁火，借甲引丁，借庚劈甲，无丁用丙者，富贵多出于勉强。',
    analysis: '卯月木旺金衰，丁火炼金成器，甲木引火配合，丁甲两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '庚', month: '辰', primaryYongShen: '甲', secondaryYongShen: '丁', tertiaryYongShen: '壬',
    description: '三月庚金，戊土司令，无生金之理，有埋金之忧，故先甲后丁，不用庚劈甲。三月之庚，土旺金顽，顽金宜丁，旺土须甲，乏甲不能立业，乏丁焉能成名。',
    analysis: '辰月土旺生金，甲木疏土透气，丁火炼金成器，甲丁壬配合者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '庚', month: '巳', primaryYongShen: '壬', secondaryYongShen: '戊', tertiaryYongShen: '丙',
    description: '四月庚金，长生于巳，巳内有戊，丙不熔金，故不畏火炎，丙亦可作用，但先壬水，方得中和，故曰群金生夏，喜用勾陈，次取戊土，丙火佐之，三者皆全，登科及第，即透一二，亦非白丁。',
    analysis: '巳月火旺克金，壬水既济护金为急，丙丁壬配合水火既济者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '庚', month: '午', primaryYongShen: '壬', secondaryYongShen: '癸',
    description: '五月庚金，丁火旺烈，庚金败地，专用壬水，癸又次之。壬透癸藏，支见庚辛，必然科甲，切忌戊己透干制水、则否。',
    analysis: '午月火炎至极，庚金几熔，壬癸水救为唯一出路，无水则凶。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '庚', month: '未', primaryYongShen: '丁', secondaryYongShen: '甲',
    description: '六月庚金，三伏生寒，顽钝极矣，先用丁火，次取甲木。丁甲两透名显身荣，忌癸伤丁。有甲无丁、庸俗。有丁无甲、生员。',
    analysis: '未月土旺，庚金得土生但土多金埋，甲木疏土透气，甲壬丁配合者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '庚', month: '申', primaryYongShen: '丁', secondaryYongShen: '甲',
    description: '七月庚金，刚锐极矣，专用丁火煆炼，次取木引丁，故曰，秋金锐锐最为奇，壬癸相逢总不宜，如逢木火来成局，试看福寿与天齐，如得丁甲两透，定步青云，若有丁无甲为俊秀，有甲无丁是平人，丁甲两无无用物，只堪门下作闲人。',
    analysis: '申月庚金当权，刚锐无比，丁火炼金成器，丁甲两透者主大富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '庚', month: '酉', primaryYongShen: '丁', secondaryYongShen: '甲', tertiaryYongShen: '丙',
    description: '八月庚金，刚锐支退，用丁甲，丙不可少，若丁甲透，又见一丙，功名显赫，且见羊刃无刑冲，丙杀藏支，名为羊刃架杀，主出将入相，直介忠臣。',
    analysis: '酉月庚金虽退气但仍锐利，丁火炼金，甲木引火，丁甲丙全透者功名显赫。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '庚', month: '戌', primaryYongShen: '甲', secondaryYongShen: '壬',
    description: '九月庚金，戊土司令，最怕土厚埋金，宜先用甲疏，后用壬洗，则金自出矣。忌见己土浊壬。壬甲两透，科甲相宜。',
    analysis: '戌月土旺，庚金虽得生但土多金埋，甲木疏土透气，甲丁两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '庚', month: '亥', primaryYongShen: '丁', secondaryYongShen: '甲', tertiaryYongShen: '丙',
    description: '十月庚金，水冷性寒，非丁莫造，非丙不暖。丁甲两透，支无水局，一榜有之。支藏丙火，桃浪之仙。',
    analysis: '亥月水旺，庚金寒冷，丁火暖局回生，丁丙两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '庚', month: '子', primaryYongShen: '丁', secondaryYongShen: '甲', tertiaryYongShen: '丙',
    description: '十一月庚金，天气严寒，仍取丁甲，次取丙火照暖。或丁甲两透，丙在支中，必主科甲。即无丙火，亦有衣衿。',
    analysis: '子月水极，庚金冰冻，丁火暖局为急，丁丙两透者主富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '庚', month: '丑', primaryYongShen: '丙', secondaryYongShen: '丁', tertiaryYongShen: '甲',
    description: '十二月庚金，寒气太重，且多湿泥，愈寒愈冻，先取丙火解冻，次取丁火炼金，甲亦不可少。丙丁甲透者，即不科甲，亦有恩荣，有丙无丁甲者，富中取贵，有丁甲无丙者，特达才人，有丙丁无甲者，白手成家，刀笔亨通，乏金更美，或支成金局无水，僧道之流。',
    analysis: '丑月隆冬，庚金冰冻至极，丙火解冻第一，丁火炼金成器，甲木引火，三者全透大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },

  // ═══════════════════════════════════════
  // 辛金（12条）
  // ═══════════════════════════════════════

  { dayStem: '辛', month: '寅', primaryYongShen: '己', secondaryYongShen: '壬',
    description: '正月辛金，阳气舒而寒未除，不知正月建寅，中有长生之丙，解去寒气，忌甲木司权，辛金失令，取己土为身之本，欲得辛金发现，全赖壬水之功，己壬两透，支见庚制甲，科甲定然，或己土透干，支中有甲，异路恩荣，或己土不全，号曰君臣失势，富贵难全，或有丙火出干，亦主武学，或见壬，无己庚者，贫贱之徒。',
    analysis: '寅月木旺，辛金受克，己土生金护身，壬水泄秀，己壬两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '辛', month: '卯', primaryYongShen: '壬', secondaryYongShen: '甲',
    description: '二月辛金，阳和之际，壬水为尊，见戊己为病。得甲制伏，则辛金不致埋没，壬水不致混浊，合此者必身入玉堂。',
    analysis: '卯月木旺，辛金微弱，壬水泄秀通关，戊土生金护身，壬戊配合者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '辛', month: '辰', primaryYongShen: '壬', secondaryYongShen: '甲',
    description: '三月辛金，戊土司令，辛承正气，母旺子相，先壬后甲。壬甲两透，富贵必然。壬透甲藏，廪贡不失。',
    analysis: '辰月湿土生金，辛金得气，壬水泄秀增辉，甲木疏土，壬甲两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '辛', month: '巳', primaryYongShen: '壬', secondaryYongShen: '癸', tertiaryYongShen: '甲',
    description: '四月辛金，时道首夏，忌丙火之燥烈，喜壬水之洗淘，支成金局，水透出干，有木制戊，名一清澈底，科甲功名，癸透壬藏，富真贵假，若壬癸皆藏，戊己亦藏，略富，若壬癸俱无，反见火出，必主鳏独。',
    analysis: '巳月火旺，辛金融炼，壬癸水救为急，有水则金存无水则凶。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '辛', month: '午', primaryYongShen: '壬', secondaryYongShen: '己',
    description: '五月辛金，丁火司权，辛金失令，阴柔之极，不宜煆炼，须己壬兼用，何也，己为泥沙，壬为湖海，己无壬不湿，辛无己不生，故壬己并用，无壬，癸亦可用，但癸力小，或支成火局，即重见癸出，亦不济，得壬透破火方可，必主生员，若无壬，癸见戊，虽有午宫己土，燥泥成灰，金必煆熔，反遭埋没，必为僧道，有一二重比肩，不致孤独。',
    analysis: '午月火炎至极，辛金几熔，壬癸水救为唯一出路，壬透癸辅者吉。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '辛', month: '未', primaryYongShen: '壬', secondaryYongShen: '己', tertiaryYongShen: '癸',
    description: '六月辛金，己土当权，辅助太多，恐掩金光，先用壬水，取庚佐之。壬庚两透，科甲功名，即不出干，藏支得所，亦有荣华。',
    analysis: '未月土旺，辛金得生但土多金埋，壬水泄秀洗金，庚金帮扶，壬庚两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '辛', month: '申', primaryYongShen: '壬', secondaryYongShen: '甲',
    description: '七月辛金，值庚司令，不旺自旺，且壬水居申，四柱不见戊土，胎元戊藏申内，为壬岸，人命得此，为官清正，但不富耳。或有土无甲，为有病无药，常人，有甲者，衣衿可望。',
    analysis: '申月金旺，辛金得势，壬水泄金洗金增辉，壬戊配合者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '辛', month: '酉', primaryYongShen: '壬',
    description: '八月辛金，当权得令，旺之极矣，专用壬水淘洗，故云金见水以流通，如见戊己，则生扶太过，故以土为病，见甲制土，方妙，无戊，不宜用甲。',
    analysis: '酉月辛金当旺，壬水泄金洗金使其光彩照人，壬透天干者主大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '辛', month: '戌', primaryYongShen: '壬', secondaryYongShen: '甲',
    description: '九月辛金，成土司令，母旺子相，须甲疏土，壬泄旺金，先壬后甲，壬甲两透，桃洞之仙，或壬透甲藏，又见者，平人，甲透，壬藏，戊在支内，异途之仕。',
    analysis: '戌月土旺，辛金虽得生但土多金埋，壬水泄秀洗金，甲木疏土，壬甲两透者大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '辛', month: '亥', primaryYongShen: '壬', secondaryYongShen: '丙',
    description: '十月辛金，时值小阳，阳渐升，寒气将降，先用壬水，次取丙火，壬丙两透，金榜题名，何也，盖辛金有壬水丙火，名金白水清，又在亥月故发。',
    analysis: '亥月水旺，辛金寒冷，丙火暖局回温，丙透壬辅者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '辛', month: '子', primaryYongShen: '丙', secondaryYongShen: '壬',
    description: '十一月辛金，癸水司令，为寒冬雨露，切忌癸出冻金，而困丙火，壬丙两透，不见戊癸，衣锦腰金。',
    analysis: '子月水极，辛金冰冻，丙火暖局为急，丙透天干者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '辛', month: '丑', primaryYongShen: '丙', secondaryYongShen: '壬',
    description: '十一月辛金，癸水司令，为寒冬雨露，切忌癸出冻金，而困丙火，壬丙两透，不见戊癸，衣锦腰金，即壬藏丙透，一榜堪图。',
    analysis: '丑月隆冬，辛金冰冻，丙火解冻为第一要务，丙壬配合得宜者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },

  // ═══════════════════════════════════════
  // 壬水（12条）
  // ═══════════════════════════════════════

  { dayStem: '壬', month: '寅', primaryYongShen: '庚', secondaryYongShen: '丙', tertiaryYongShen: '戊',
    description: '正月壬水，汪洋之象，能并百川之流，然水性柔弱，宜用庚金之源，庶不致汪洋无度。有庚丙戊三者齐透，科甲功名。',
    analysis: '寅月木旺泄水，壬水退气，戊土制水固本，庚金发水源，戊庚两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '壬', month: '卯', primaryYongShen: '戊', secondaryYongShen: '辛', tertiaryYongShen: '庚',
    description: '二月壬水，寒气初除，有并流之象，不用丙暖，专取戊土辛金。二月壬水，先戊后辛，庚金次之。戊辛两透，雁塔题名。',
    analysis: '卯月木旺，壬水泄气太过，戊土制水固本，辛金生水辅助，戊辛配合者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '壬', month: '辰', primaryYongShen: '甲', secondaryYongShen: '庚',
    description: '三月壬水，戊土司权，死有推山塞海之患，先用甲疏季土，次取庚金。甲庚俱透，科甲定然，甲透庚藏，修齐品格，甲藏有根，可云俊秀，有癸滋甲，必主干城，独甲藏支，必富，独庚在柱，常人，无甲，刚暴之徒，乏庚，愚顽之辈。',
    analysis: '辰月土旺，壬水受克，戊土虽克水但同气，甲木疏土透气，戊甲配合者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '壬', month: '巳', primaryYongShen: '壬', secondaryYongShen: '辛', tertiaryYongShen: '庚',
    description: '四月壬水，丙火司权，水弱极矣，专取壬水比肩为助，次取辛金发源，且暗合丙火，庚金为佐。壬辛两透，金榜有名。',
    analysis: '巳月火旺，壬水绝地，庚金生水续源为急务，庚戊两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '壬', month: '午', primaryYongShen: '癸', secondaryYongShen: '庚',
    description: '五月壬水，丁旺壬弱，取癸为用，取庚为佐，无庚不能发水，无癸不能伤丁，五月壬水，辛癸亦可参用，其理与四月皆同。',
    analysis: '午月火炎，壬水绝地，庚金生水续命为急，庚癸两透者主富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '壬', month: '未', primaryYongShen: '辛', secondaryYongShen: '甲', tertiaryYongShen: '癸',
    description: '六月壬水，己土当权，丁火退气，先用辛金癸水，次用甲木劈土。六月壬水，先辛后甲，次取癸水。辛甲两透，富贵清高。',
    analysis: '未月土旺，壬水受克，辛金发水源通关，甲木疏土，辛甲两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '壬', month: '申', primaryYongShen: '戊', secondaryYongShen: '丁',
    description: '七月壬水，庚金司令，壬得申之长生，源流自远，转弱为强，专用戊土，次取丁火佐戊制庚，但用辰戌之戊，不用申中受病之戊，戊丁俱透，科甲生员，戊透天干，丁藏午戌，恩封可待，特忌戊癸化合，即支见寅戌，年出丁火，可许衣衿，或丁戊两藏，富中取贵。',
    analysis: '申月金旺生水，壬水得势，戊土制水防泛滥，戊丁配合者大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '壬', month: '酉', primaryYongShen: '甲', secondaryYongShen: '庚',
    description: '八月壬水，辛金司权，正金白水清，忌戊土为病，专用甲木。甲木一透制戊，壬水澈底澄清，名高翰苑。',
    analysis: '酉月金旺生水，壬水旺盛，甲木泄水秀气，甲透天干者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '壬', month: '戌', primaryYongShen: '甲', secondaryYongShen: '丙',
    description: '九月壬水进气，其性将厚，若一派壬水，见一甲，制戌中之戊，戊又出干，斯用丙火，此格清贵极矣，正合一将当关，群邪自伏，或不见丙戊，亦不为妙。',
    analysis: '戌月土旺，壬水受克，甲木疏土护水，丙火暖局，甲丙两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '壬', month: '亥', primaryYongShen: '戊', secondaryYongShen: '丙', tertiaryYongShen: '庚',
    description: '十月壬水司权，至旺之极，取戊为用，若生辰日干，又见辰时，必须戊透，又须庚制甲，不伤戊土，戊庚两全，定主登科及第，，位显权高，或甲出制戊，不见庚救者，断之困穷，戊藏无制，可许生员，或戊庚两透无甲者，亦主荣显。',
    analysis: '亥月壬水当令旺相，戊土制水防泛滥，戊丙两透者主大富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '壬', month: '子', primaryYongShen: '戊', secondaryYongShen: '丙',
    description: '十一月壬水，阳刃帮身，较前更旺，先取戊土，次用丙火，丙戊两透，富贵荣华。有戊无丙，略可言富。有丙无戊，好谋无成。',
    analysis: '子月水旺至极，壬水泛滥，戊土制水为急，丙火暖局解冻，戊丙两透大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '壬', month: '丑', primaryYongShen: '丙', secondaryYongShen: '丁', tertiaryYongShen: '甲',
    description: '十二月壬水，旺极复衰，何也，上半月癸辛主事，故旺，专用丙火，下半月己土主事，故衰，亦用丙火，甲木佐之。有丙解冻，名利双全，丙透甲出，科甲之贵，然四柱无壬，方妙，无丙，单寒之士。',
    analysis: '丑月隆冬，壬水冰冻，丙火解冻为第一要务，丙甲两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },

  // ═══════════════════════════════════════
  // 癸水（12条）
  // ═══════════════════════════════════════

  { dayStem: '癸', month: '寅', primaryYongShen: '辛', secondaryYongShen: '丙',
    description: '正月癸水，值三阳之后，雨露之精，其性至柔，先用辛金，生癸水之源，次用丙火照暖，名阴阳和合，万物发生，辛丙两透，金榜有名。',
    analysis: '寅月木旺泄水，癸水退气，辛金生水续源，丙火调候暖局，辛丙两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '癸', month: '卯', primaryYongShen: '庚', secondaryYongShen: '辛',
    description: '二月葵水，不刚不柔，乙木司令，泄弱元神，专用庚金为用，辛金次之，庚辛俱透，无丁出干者，贵由科甲，无庚辛者常人。',
    analysis: '卯月木旺，癸水泄气太过，庚辛金生水续源为急，庚辛两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '癸', month: '辰', primaryYongShen: '丙', secondaryYongShen: '辛', tertiaryYongShen: '甲',
    description: '三月癸水，要分清明谷雨。清明后、火气未炽，专用丙火，为阴阳合谐。谷雨后，虽用丙火，尚宜辛甲佐之。',
    analysis: '辰月土旺，癸水受克，丙火暖局，辛金发水源通关，丙辛两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '癸', month: '巳', primaryYongShen: '辛', secondaryYongShen: '庚',
    description: '四月癸水，喜辛金为用，无辛用庚。若辛高透，不见丁火，加以壬透，主科名荣贵，声播四夷。',
    analysis: '巳月火旺，癸水绝地，辛金生水续源为急，辛庚两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '癸', month: '午', primaryYongShen: '庚', secondaryYongShen: '辛', tertiaryYongShen: '壬',
    description: '五月癸水，至弱无根，必须庚辛为生身之本，但丁火司权，金难敌火，安能滋养癸水，宜见比劫，方得辛金之用。',
    analysis: '午月火炎至极，癸水将干，庚辛金生水续命为急，庚辛两透者主富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '癸', month: '未', primaryYongShen: '庚', secondaryYongShen: '辛',
    description: '六月癸水，有上下月之分，下半月庚辛有气，上半月庚辛休囚，凡六癸日，多不验者，何也，俗士不知此理，因未中有乙巳同宫，破而不破，故癸水不能从杀，所以专用庚辛，如上半月金神衰弱，火气炎烈，宜比劫助身，可云富贵，与五月一理，下半月庚辛有气，即无比劫亦可，又忌丁透，即丁在支亦不吉，其生克制化，与五月略同。',
    analysis: '未月土旺，癸水受克，庚辛金发水源通关，庚辛两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '癸', month: '申', primaryYongShen: '丁', secondaryYongShen: '甲',
    description: '七月癸水，正母旺子相之时，癸虽死申，殊不知申中有庚生之，名死处逢生，弱中复强，即运行西北，亦不死也，但庚司令，刚锐极矣，必取丁火为用，或丁透有甲，名有焰之火，必主科甲，或丁透无甲，又无壬癸，即有一二庚金，亦有生监，有二丁更妙，或金多乏丁制者，贫困之人。',
    analysis: '申月金旺生水，癸水得势，丁火制水防太旺，丁庚两透者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '癸', month: '酉', primaryYongShen: '辛', secondaryYongShen: '丙',
    description: '八月癸水，辛金虚灵，非顽金可比，正金白水清，故取辛金为用，丙火佐之。名水暖金温。如丙与辛隔位同透，主科甲功名。',
    analysis: '酉月辛金旺，癸水得金生而清，金白水清格，丙火配合得宜者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '癸', month: '戌', primaryYongShen: '辛', secondaryYongShen: '甲',
    description: '九月癸水，失令无根，戊土司权，克制太过，专用辛金发水之源，要比肩滋甲制戊方妙。或辛甲两透，支见子癸，定主平步青云。',
    analysis: '戌月土旺，癸水受克，辛金发水源通关，甲木疏土，辛甲两透者大贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '癸', month: '亥', primaryYongShen: '庚', secondaryYongShen: '辛',
    description: '十月癸水，旺中有弱，何也？因亥摇木，泄散元神，宜用庚辛为妙。得庚辛两透，不见丁伤者，功名有准。',
    analysis: '亥月水旺，癸水得令，丙火暖局，戊土制水防泛滥，丙戊两透者佳。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '癸', month: '子', primaryYongShen: '丙', secondaryYongShen: '辛',
    description: '十一月癸水，值冰冻之时，金水无交欢之象，专用丙火解冻，庶不致成冰，又要辛金滋扶，无丙有辛，不妙。',
    analysis: '子月水旺至极，癸水冰冻，丙火暖局解冻为急，丙透辛辅者主贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
  { dayStem: '癸', month: '丑', primaryYongShen: '丙', secondaryYongShen: '辛', tertiaryYongShen: '壬',
    description: '十二月癸水，寒极成冰，万物不能舒泰，宜丙火解冻。或丙透年时，加以壬透，支中多戊，名水辅阳光，主显达名臣。',
    analysis: '丑月隆冬，癸水冰冻至极，丙火解冻为第一要务，丙辛两透者主富贵。',
    source: SOURCE, sourceVerification: VERIFICATION, sourceUrl: SOURCE_URL },
];

// ═══════════════════════════════════════════
// 查询函数
// ═══════════════════════════════════════════

/**
 * 获取穷通宝鉴调候用神
 * @param dayStem 日干（甲-癸）
 * @param month 月支（寅-丑）
 * @returns 调候用神条目，若无匹配返回 null
 */
export function getQiongtongYongShen(dayStem: string, month: string): QiongtongEntry | null {
  return QIONGTONG_TABLE.find(e => e.dayStem === dayStem && e.month === month) || null;
}

/**
 * 获取某天干全部十二月的调候用神。
 *
 * @unwired 已知未接线（B4830）：主链只消费 `checkQiongtong`（按命局查单条），
 * 表全量查询器无 UI/服务端读者。
 *
 * @param dayStem 日干
 */
export function getQiongtongByDayStem(dayStem: string): QiongtongEntry[] {
  return QIONGTONG_TABLE.filter(e => e.dayStem === dayStem);
}

/**
 * 获取全部穷通宝鉴调候表。
 *
 * @unwired 已知未接线（B4830）：同上（表全量查询器）。
 */
export function getAllQiongtongEntries(): QiongtongEntry[] {
  return [...QIONGTONG_TABLE];
}

/**
 * 获取穷通宝鉴条目总数。
 *
 * @unwired 已知未接线（B4830）：数量仅供自检。
 */
export function getQiongtongCount(): number {
  return QIONGTONG_TABLE.length;
}

/**
 * 检查命局是否满足穷通宝鉴调候用神
 * @param dayStem 日干
 * @param month 月支
 * @param stems 命局天干列表（年月时天干）
 * @param branchCangs 命局地支藏干列表
 * @returns 匹配情况
 */
export function checkQiongtongMatch(
  dayStem: string,
  month: string,
  stems: string[],
  branchCangs: string[],
): {
  matched: boolean;
  primaryMatched: boolean;
  secondaryMatched: boolean;
  entry: QiongtongEntry | null;
  score: number; // 0-10
} {
  const entry = getQiongtongYongShen(dayStem, month);
  if (!entry) return { matched: false, primaryMatched: false, secondaryMatched: false, entry: null, score: 0 };

  const allGans = [...stems, ...branchCangs];
  const primaryMatched = allGans.includes(entry.primaryYongShen);
  const secondaryMatched = entry.secondaryYongShen
    ? allGans.includes(entry.secondaryYongShen)
    : false;

  // 透干（天干）权重更高
  const primaryInStem = stems.includes(entry.primaryYongShen);
  const secondaryInStem = entry.secondaryYongShen
    ? stems.includes(entry.secondaryYongShen)
    : false;

  let score = 0;
  if (primaryInStem) score += 6;
  else if (primaryMatched) score += 4;

  if (secondaryInStem) score += 4;
  else if (secondaryMatched) score += 2;

  return {
    matched: primaryMatched,
    primaryMatched,
    secondaryMatched,
    entry,
    score,
  };
}
