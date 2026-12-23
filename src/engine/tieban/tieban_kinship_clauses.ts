/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 铁板神数六亲属相专项条文 (Tieban Kinship-Zodiac Clauses)
 *
 * 共计204条，覆盖十二生肖×五大六亲组合：
 *   - 父亲属相 24条 (ID 50001-50024)
 *   - 母亲属相 24条 (ID 50025-50048)
 *   - 配偶属相 36条 (ID 50049-50084)
 *   - 子女属相 36条 (ID 50085-50120)
 *   - 兄弟属相 24条 (ID 50121-50144)
 *   - 六亲数量 36条 (ID 50145-50180)
 *   - 六亲事件 24条 (ID 50181-50204)
 *
 * 风格：传统铁板神数古文
 * sourceVerification: 'traditional'
 */

import type { TiebanClause, TiebanDomain } from './tieban_clause_index.ts';

// ── 六亲属相条文原始数据 ──────────────────────────────────────

interface KinshipRaw {
  id: number;
  text: string;
  domain: TiebanDomain;
  keywords: string[];
}

// ═══ 父亲属相 (24条，12生肖×2) ═══

const FATHER_ZODIAC: KinshipRaw[] = [
  { id: 50001, text: '父命屬鼠性溫和，持家有道福澤存。', domain: 'father', keywords: ['父', '鼠'] },
  { id: 50002, text: '父屬鼠機敏過人，經商有道家業興。', domain: 'father', keywords: ['父', '鼠'] },
  { id: 50003, text: '父命屬牛勤勞一生，任怨任勞家基固。', domain: 'father', keywords: ['父', '牛'] },
  { id: 50004, text: '父屬牛篤實忠厚，積善之家必有餘慶。', domain: 'father', keywords: ['父', '牛'] },
  { id: 50005, text: '父命屬虎威震四方，志在千里功名顯。', domain: 'father', keywords: ['父', '虎'] },
  { id: 50006, text: '父屬虎剛毅果決，白手興家立業成。', domain: 'father', keywords: ['父', '虎'] },
  { id: 50007, text: '父命屬兔文雅謙和，詩書傳家德望隆。', domain: 'father', keywords: ['父', '兔'] },
  { id: 50008, text: '父屬兔性情溫潤，仁厚長者福壽全。', domain: 'father', keywords: ['父', '兔'] },
  { id: 50009, text: '父命屬龍氣宇非凡，胸懷大志蔭子孫。', domain: 'father', keywords: ['父', '龍'] },
  { id: 50010, text: '父屬龍才略出眾，家聲丕振耀門楣。', domain: 'father', keywords: ['父', '龍'] },
  { id: 50011, text: '父命屬蛇深謀遠慮，洞察秋毫智計全。', domain: 'father', keywords: ['父', '蛇'] },
  { id: 50012, text: '父屬蛇沉穩內斂，積學儲才待時發。', domain: 'father', keywords: ['父', '蛇'] },
  { id: 50013, text: '父命屬馬奔馳不息，壯志凌雲事業寬。', domain: 'father', keywords: ['父', '馬'] },
  { id: 50014, text: '父屬馬豪邁爽朗，交遊廣闊義聲聞。', domain: 'father', keywords: ['父', '馬'] },
  { id: 50015, text: '父命屬羊慈良恭儉，和順齊家福自來。', domain: 'father', keywords: ['父', '羊'] },
  { id: 50016, text: '父屬羊柔和忍讓，積德累仁後嗣昌。', domain: 'father', keywords: ['父', '羊'] },
  { id: 50017, text: '父命屬猴靈活善變，隨機應變財路通。', domain: 'father', keywords: ['父', '猴'] },
  { id: 50018, text: '父屬猴聰慧多謀，巧思妙算振家綱。', domain: 'father', keywords: ['父', '猴'] },
  { id: 50019, text: '父命屬雞勤奮守紀，晨興夜寐業根基。', domain: 'father', keywords: ['父', '雞'] },
  { id: 50020, text: '父屬雞精明幹練，一絲不苟家道昌。', domain: 'father', keywords: ['父', '雞'] },
  { id: 50021, text: '父命屬狗忠義無雙，信義為先護家園。', domain: 'father', keywords: ['父', '狗'] },
  { id: 50022, text: '父屬狗正直不阿，嫉惡如仇德望高。', domain: 'father', keywords: ['父', '狗'] },
  { id: 50023, text: '父命屬豬福厚祿全，寬宏大量享遐齡。', domain: 'father', keywords: ['父', '豬'] },
  { id: 50024, text: '父屬豬憨厚樸實，安分守己福壽綿。', domain: 'father', keywords: ['父', '豬'] },
];

// ═══ 母亲属相 (24条，12生肖×2) ═══

const MOTHER_ZODIAC: KinshipRaw[] = [
  { id: 50025, text: '母命屬鼠靈巧慧黠，理家有方福澤深。', domain: 'mother', keywords: ['母', '鼠'] },
  { id: 50026, text: '母屬鼠機敏過人，相夫教子德聲聞。', domain: 'mother', keywords: ['母', '鼠'] },
  { id: 50027, text: '母命屬牛勤儉持家，含辛茹苦育群兒。', domain: 'mother', keywords: ['母', '牛'] },
  { id: 50028, text: '母屬牛溫良恭順，一生辛勞福報長。', domain: 'mother', keywords: ['母', '牛'] },
  { id: 50029, text: '母命屬虎性格剛強，巾幗不讓鬚眉志。', domain: 'mother', keywords: ['母', '虎'] },
  { id: 50030, text: '母屬虎威儀端莊，教子嚴明後嗣貴。', domain: 'mother', keywords: ['母', '虎'] },
  { id: 50031, text: '母命屬兔婉約溫婉，賢良淑德閫範存。', domain: 'mother', keywords: ['母', '兔'] },
  { id: 50032, text: '母屬兔柔順謙和，宜家宜室福满堂。', domain: 'mother', keywords: ['母', '兔'] },
  { id: 50033, text: '母命屬龍貴氣天成，慈愛寬仁蔭後昆。', domain: 'mother', keywords: ['母', '龍'] },
  { id: 50034, text: '母屬龍識見高遠，訓子有方門第興。', domain: 'mother', keywords: ['母', '龍'] },
  { id: 50035, text: '母命屬蛇聰慧敏銳，洞悉人情理家精。', domain: 'mother', keywords: ['母', '蛇'] },
  { id: 50036, text: '母屬蛇外柔內剛，深謀遠慮福澤存。', domain: 'mother', keywords: ['母', '蛇'] },
  { id: 50037, text: '母命屬馬熱情爽利，任怨任勞育兒成。', domain: 'mother', keywords: ['母', '馬'] },
  { id: 50038, text: '母屬馬活潑開朗，善待鄰里義聲傳。', domain: 'mother', keywords: ['母', '馬'] },
  { id: 50039, text: '母命屬羊溫柔體貼，慈心善行福報綿。', domain: 'mother', keywords: ['母', '羊'] },
  { id: 50040, text: '母屬羊恭儉賢良，閫範長存後嗣安。', domain: 'mother', keywords: ['母', '羊'] },
  { id: 50041, text: '母命屬猴聰穎靈活，應變有方家道裕。', domain: 'mother', keywords: ['母', '猴'] },
  { id: 50042, text: '母屬猴口齒伶俐，處事圓融福祿全。', domain: 'mother', keywords: ['母', '猴'] },
  { id: 50043, text: '母命屬雞精明持家，勤儉節約積福深。', domain: 'mother', keywords: ['母', '雞'] },
  { id: 50044, text: '母屬雞一絲不苟，教子有方門戶清。', domain: 'mother', keywords: ['母', '雞'] },
  { id: 50045, text: '母命屬狗忠厚賢良，守家護子德望崇。', domain: 'mother', keywords: ['母', '狗'] },
  { id: 50046, text: '母屬狗正直仁厚，一生行善後嗣榮。', domain: 'mother', keywords: ['母', '狗'] },
  { id: 50047, text: '母命屬豬福澤深厚，慈愛滿懷享遐齡。', domain: 'mother', keywords: ['母', '豬'] },
  { id: 50048, text: '母屬豬寬厚仁慈，溫良恭儉福壽全。', domain: 'mother', keywords: ['母', '豬'] },
];

// ═══ 配偶属相 (36条，12生肖×3，含五行配合) ═══

const SPOUSE_ZODIAC: KinshipRaw[] = [
  { id: 50049, text: '妻配鼠命屬水方合，聰慧靈巧助夫興。', domain: 'spouse', keywords: ['妻', '配', '鼠', '水'] },
  { id: 50050, text: '夫配鼠命機敏過人，勤儉持家福祿增。', domain: 'spouse', keywords: ['夫', '配', '鼠'] },
  { id: 50051, text: '妻命屬鼠水性柔，相夫教子宜家室。', domain: 'spouse', keywords: ['妻', '鼠', '水'] },
  { id: 50052, text: '妻配牛命屬土方合，勤懇忠厚旺夫家。', domain: 'spouse', keywords: ['妻', '配', '牛', '土'] },
  { id: 50053, text: '夫配牛命篤實守信，任怨任勞白頭偕。', domain: 'spouse', keywords: ['夫', '配', '牛'] },
  { id: 50054, text: '妻命屬牛土性厚，持家有道教子嚴。', domain: 'spouse', keywords: ['妻', '牛', '土'] },
  { id: 50055, text: '妻配虎命屬木方合，剛柔並濟百年好。', domain: 'spouse', keywords: ['妻', '配', '虎', '木'] },
  { id: 50056, text: '夫配虎命志氣高昂，夫唱婦隨家道昌。', domain: 'spouse', keywords: ['夫', '配', '虎'] },
  { id: 50057, text: '妻命屬虎木性剛，巾幗英風助業興。', domain: 'spouse', keywords: ['妻', '虎', '木'] },
  { id: 50058, text: '妻配兔命屬木方合，溫婉賢良琴瑟和。', domain: 'spouse', keywords: ['妻', '配', '兔', '木'] },
  { id: 50059, text: '夫配兔命性情溫潤，舉案齊眉到老同。', domain: 'spouse', keywords: ['夫', '配', '兔'] },
  { id: 50060, text: '妻命屬兔和順謙恭，宜室宜家福自隆。', domain: 'spouse', keywords: ['妻', '兔'] },
  { id: 50061, text: '妻配龍命屬土方合，貴氣天成蔭夫君。', domain: 'spouse', keywords: ['妻', '配', '龍', '土'] },
  { id: 50062, text: '夫配龍命氣度非凡，鸞鳳和鳴富貴隨。', domain: 'spouse', keywords: ['夫', '配', '龍'] },
  { id: 50063, text: '妻命屬龍才德兼備，旺夫益子門庭輝。', domain: 'spouse', keywords: ['妻', '龍'] },
  { id: 50064, text: '妻配蛇命屬火方合，深謀遠慮助家興。', domain: 'spouse', keywords: ['妻', '配', '蛇', '火'] },
  { id: 50065, text: '夫配蛇命沉穩睿智，同心協力業基固。', domain: 'spouse', keywords: ['夫', '配', '蛇'] },
  { id: 50066, text: '妻命屬蛇火性靈，洞察人情理家精。', domain: 'spouse', keywords: ['妻', '蛇', '火'] },
  { id: 50067, text: '妻配馬命屬火方合，熱情爽利旺門庭。', domain: 'spouse', keywords: ['妻', '配', '馬', '火'] },
  { id: 50068, text: '夫配馬命豪邁奔馳，並駕齊驅事業成。', domain: 'spouse', keywords: ['夫', '配', '馬'] },
  { id: 50069, text: '妻命屬馬性情烈，敢作敢為助夫威。', domain: 'spouse', keywords: ['妻', '馬'] },
  { id: 50070, text: '妻配羊命屬土方合，柔順賢良福澤長。', domain: 'spouse', keywords: ['妻', '配', '羊', '土'] },
  { id: 50071, text: '夫配羊命溫文爾雅，相敬如賓白頭約。', domain: 'spouse', keywords: ['夫', '配', '羊'] },
  { id: 50072, text: '妻命屬羊恭儉讓，和順之家福自彰。', domain: 'spouse', keywords: ['妻', '羊'] },
  { id: 50073, text: '妻配猴命屬金方合，聰穎靈巧旺家財。', domain: 'spouse', keywords: ['妻', '配', '猴', '金'] },
  { id: 50074, text: '夫配猴命機智善變，夫義婦順業基鴻。', domain: 'spouse', keywords: ['夫', '配', '猴'] },
  { id: 50075, text: '妻命屬猴金性銳，應變有方家道裕。', domain: 'spouse', keywords: ['妻', '猴', '金'] },
  { id: 50076, text: '妻配雞命屬金方合，勤儉持家福祿齊。', domain: 'spouse', keywords: ['妻', '配', '雞', '金'] },
  { id: 50077, text: '夫配雞命精明幹練，同心同德百年期。', domain: 'spouse', keywords: ['夫', '配', '雞'] },
  { id: 50078, text: '妻命屬雞守紀律，一絲不苟理家宜。', domain: 'spouse', keywords: ['妻', '雞'] },
  { id: 50079, text: '妻配狗命屬土方合，忠義相扶持家固。', domain: 'spouse', keywords: ['妻', '配', '狗', '土'] },
  { id: 50080, text: '夫配狗命正直無私，患難與共到老依。', domain: 'spouse', keywords: ['夫', '配', '狗'] },
  { id: 50081, text: '妻命屬狗信義深，守家護業福澤臨。', domain: 'spouse', keywords: ['妻', '狗'] },
  { id: 50082, text: '妻配豬命屬水方合，福厚祿全旺夫家。', domain: 'spouse', keywords: ['妻', '配', '豬', '水'] },
  { id: 50083, text: '夫配豬命寬宏大度，琴瑟靜好享遐齡。', domain: 'spouse', keywords: ['夫', '配', '豬'] },
  { id: 50084, text: '妻命屬豬水性柔，安樂和順福壽優。', domain: 'spouse', keywords: ['妻', '豬', '水'] },
];

// ═══ 子女属相 (36条，12生肖×3) ═══

const CHILDREN_ZODIAC: KinshipRaw[] = [
  { id: 50085, text: '子屬鼠聰慧過人，早歲登科顯門庭。', domain: 'children', keywords: ['子', '鼠'] },
  { id: 50086, text: '子命屬鼠機敏靈活，經商有道財祿豐。', domain: 'children', keywords: ['子', '鼠'] },
  { id: 50087, text: '女屬鼠伶俐乖巧，知書達禮嫁名門。', domain: 'children', keywords: ['女', '鼠'] },
  { id: 50088, text: '子屬牛勤懇老實，積累成家後嗣昌。', domain: 'children', keywords: ['子', '牛'] },
  { id: 50089, text: '子命屬牛任勞任怨，腳踏實地業基宏。', domain: 'children', keywords: ['子', '牛'] },
  { id: 50090, text: '女屬牛溫良賢淑，相夫教子福綿長。', domain: 'children', keywords: ['女', '牛'] },
  { id: 50091, text: '子屬虎威猛有略，志在四方功名成。', domain: 'children', keywords: ['子', '虎'] },
  { id: 50092, text: '子命屬虎剛毅勇決，白手興家振門風。', domain: 'children', keywords: ['子', '虎'] },
  { id: 50093, text: '女屬虎性格剛強，巾幗英才不讓男。', domain: 'children', keywords: ['女', '虎'] },
  { id: 50094, text: '子屬兔文質彬彬，詩書飽學儒雅風。', domain: 'children', keywords: ['子', '兔'] },
  { id: 50095, text: '子命屬兔溫和謙遜，人緣廣結福祿同。', domain: 'children', keywords: ['子', '兔'] },
  { id: 50096, text: '女屬兔婉約多才，知書達禮閫範隆。', domain: 'children', keywords: ['女', '兔'] },
  { id: 50097, text: '子屬龍氣度恢弘，飛黃騰達光宗耀。', domain: 'children', keywords: ['子', '龍'] },
  { id: 50098, text: '子命屬龍才略兼備，位極人臣蔭後昆。', domain: 'children', keywords: ['子', '龍'] },
  { id: 50099, text: '女屬龍秀外慧中，貴氣天成旺夫榮。', domain: 'children', keywords: ['女', '龍'] },
  { id: 50100, text: '子屬蛇智慧深沉，謀略過人事業成。', domain: 'children', keywords: ['子', '蛇'] },
  { id: 50101, text: '子命屬蛇外靜內明，積學儲才待時興。', domain: 'children', keywords: ['子', '蛇'] },
  { id: 50102, text: '女屬蛇靈秀聰穎，洞察秋毫福慧全。', domain: 'children', keywords: ['女', '蛇'] },
  { id: 50103, text: '子屬馬志在千里，奔馳不息建功勳。', domain: 'children', keywords: ['子', '馬'] },
  { id: 50104, text: '子命屬馬豪邁不羈，闖蕩四方業基鴻。', domain: 'children', keywords: ['子', '馬'] },
  { id: 50105, text: '女屬馬爽朗大方，才情出眾嫁良人。', domain: 'children', keywords: ['女', '馬'] },
  { id: 50106, text: '子屬羊溫文爾雅，仁德寬厚福澤存。', domain: 'children', keywords: ['子', '羊'] },
  { id: 50107, text: '子命屬羊和順恭謙，積善之家慶有餘。', domain: 'children', keywords: ['子', '羊'] },
  { id: 50108, text: '女屬羊端莊賢惠，柔順宜家福壽綿。', domain: 'children', keywords: ['女', '羊'] },
  { id: 50109, text: '子屬猴靈巧多智，隨機應變財路寬。', domain: 'children', keywords: ['子', '猴'] },
  { id: 50110, text: '子命屬猴活潑伶俐，巧思妙算振家聲。', domain: 'children', keywords: ['子', '猴'] },
  { id: 50111, text: '女屬猴聰慧善言，應變自如福祿全。', domain: 'children', keywords: ['女', '猴'] },
  { id: 50112, text: '子屬雞勤奮有為，晨昏不懈業基立。', domain: 'children', keywords: ['子', '雞'] },
  { id: 50113, text: '子命屬雞精明幹練，一絲不苟功名遂。', domain: 'children', keywords: ['子', '雞'] },
  { id: 50114, text: '女屬雞勤儉持家，理家有道後嗣興。', domain: 'children', keywords: ['女', '雞'] },
  { id: 50115, text: '子屬狗忠義守正，信義為先護家邦。', domain: 'children', keywords: ['子', '狗'] },
  { id: 50116, text: '子命屬狗正直不阿，守分安常福祿長。', domain: 'children', keywords: ['子', '狗'] },
  { id: 50117, text: '女屬狗忠貞賢良，持家護子德望高。', domain: 'children', keywords: ['女', '狗'] },
  { id: 50118, text: '子屬豬福厚命好，安樂無憂享太平。', domain: 'children', keywords: ['子', '豬'] },
  { id: 50119, text: '子命屬豬寬宏大度，衣食豐足壽延長。', domain: 'children', keywords: ['子', '豬'] },
  { id: 50120, text: '女屬豬福澤深厚，溫良恭儉嫁高門。', domain: 'children', keywords: ['女', '豬'] },
];

// ═══ 兄弟属相 (24条，12生肖×2) ═══

const SIBLING_ZODIAC: KinshipRaw[] = [
  { id: 50121, text: '兄弟屬鼠多機智，各有所長互相扶。', domain: 'sibling', keywords: ['兄弟', '鼠'] },
  { id: 50122, text: '手足屬鼠情義深，患難相扶助家基。', domain: 'sibling', keywords: ['兄弟', '手足', '鼠'] },
  { id: 50123, text: '兄弟屬牛勤懇實，同心協力創家業。', domain: 'sibling', keywords: ['兄弟', '牛'] },
  { id: 50124, text: '手足屬牛忠厚傳，兄友弟恭福澤綿。', domain: 'sibling', keywords: ['兄弟', '手足', '牛'] },
  { id: 50125, text: '兄弟屬虎各威猛，志在四方各建功。', domain: 'sibling', keywords: ['兄弟', '虎'] },
  { id: 50126, text: '手足屬虎性剛強，互相砥礪振門風。', domain: 'sibling', keywords: ['兄弟', '手足', '虎'] },
  { id: 50127, text: '兄弟屬兔皆溫雅，詩書傳家手足情。', domain: 'sibling', keywords: ['兄弟', '兔'] },
  { id: 50128, text: '手足屬兔謙和恭，兄友弟恭樂融融。', domain: 'sibling', keywords: ['兄弟', '手足', '兔'] },
  { id: 50129, text: '兄弟屬龍氣概雄，飛騰各遂凌雲志。', domain: 'sibling', keywords: ['兄弟', '龍'] },
  { id: 50130, text: '手足屬龍才略廣，光宗耀祖各揚名。', domain: 'sibling', keywords: ['兄弟', '手足', '龍'] },
  { id: 50131, text: '兄弟屬蛇智計深，各懷所長共興家。', domain: 'sibling', keywords: ['兄弟', '蛇'] },
  { id: 50132, text: '手足屬蛇多謀略，運籌帷幄各成才。', domain: 'sibling', keywords: ['兄弟', '手足', '蛇'] },
  { id: 50133, text: '兄弟屬馬志遠大，闖蕩江湖各奔忙。', domain: 'sibling', keywords: ['兄弟', '馬'] },
  { id: 50134, text: '手足屬馬豪邁性，雖隔千里情義連。', domain: 'sibling', keywords: ['兄弟', '手足', '馬'] },
  { id: 50135, text: '兄弟屬羊性和順，謙恭仁厚互扶持。', domain: 'sibling', keywords: ['兄弟', '羊'] },
  { id: 50136, text: '手足屬羊重情義，同氣連枝福澤同。', domain: 'sibling', keywords: ['兄弟', '手足', '羊'] },
  { id: 50137, text: '兄弟屬猴皆伶俐，巧智各擅興家業。', domain: 'sibling', keywords: ['兄弟', '猴'] },
  { id: 50138, text: '手足屬猴活潑性，各顯神通振門庭。', domain: 'sibling', keywords: ['兄弟', '手足', '猴'] },
  { id: 50139, text: '兄弟屬雞勤守業，各司其職家道興。', domain: 'sibling', keywords: ['兄弟', '雞'] },
  { id: 50140, text: '手足屬雞精明幹，互相勉勵共前程。', domain: 'sibling', keywords: ['兄弟', '手足', '雞'] },
  { id: 50141, text: '兄弟屬狗重義氣，守望相助護家門。', domain: 'sibling', keywords: ['兄弟', '狗'] },
  { id: 50142, text: '手足屬狗忠義全，患難與共手足情。', domain: 'sibling', keywords: ['兄弟', '手足', '狗'] },
  { id: 50143, text: '兄弟屬豬福澤厚，寬和處世各安樂。', domain: 'sibling', keywords: ['兄弟', '豬'] },
  { id: 50144, text: '手足屬豬性情淳，安居樂業福祿均。', domain: 'sibling', keywords: ['兄弟', '手足', '豬'] },
];

// ═══ 六亲数量 (36条) ═══

const KIN_COUNT: KinshipRaw[] = [
  // 兄弟数量 (12条)
  { id: 50145, text: '兄弟三人，各有所長，同心協力。', domain: 'sibling', keywords: ['兄弟', '三人'] },
  { id: 50146, text: '兄弟二人，手足情深，互相扶持。', domain: 'sibling', keywords: ['兄弟', '二人'] },
  { id: 50147, text: '獨子無兄弟，孤身自立門戶。', domain: 'sibling', keywords: ['獨子', '無兄弟'] },
  { id: 50148, text: '兄弟四人，枝繁葉茂，各守一方。', domain: 'sibling', keywords: ['兄弟', '四人'] },
  { id: 50149, text: '姊妹三人，各有歸宿，情義長存。', domain: 'sibling', keywords: ['姊妹', '三人'] },
  { id: 50150, text: '姊妹二人，情同手足，互相照應。', domain: 'sibling', keywords: ['姊妹', '二人'] },
  { id: 50151, text: '兄弟五人，枝葉繁盛，各有所成。', domain: 'sibling', keywords: ['兄弟', '五人'] },
  { id: 50152, text: '兄弟六人，人多力廣，家業興旺。', domain: 'sibling', keywords: ['兄弟', '六人'] },
  { id: 50153, text: '兄弟姊妹共四人，和睦相處福澤同。', domain: 'sibling', keywords: ['兄弟', '姊妹', '四人'] },
  { id: 50154, text: '兄弟姊妹共三人，同氣連枝各成才。', domain: 'sibling', keywords: ['兄弟', '姊妹', '三人'] },
  { id: 50155, text: '一兄一弟，手足情深，患難與共。', domain: 'sibling', keywords: ['兄弟', '一兄一弟'] },
  { id: 50156, text: '無兄有弟，弟代兄職，互相依靠。', domain: 'sibling', keywords: ['無兄', '有弟'] },
  // 子女数量 (24条)
  { id: 50157, text: '生二子一女，長子先成，幼女後福。', domain: 'children', keywords: ['二子', '一女', '長子'] },
  { id: 50158, text: '生一子二女，子承父業，女嫁名門。', domain: 'children', keywords: ['一子', '二女'] },
  { id: 50159, text: '生三子，長子成才，次子經商，三子讀書。', domain: 'children', keywords: ['三子', '長子'] },
  { id: 50160, text: '生一子，獨子承業，送終有人。', domain: 'children', keywords: ['一子', '獨子', '送終'] },
  { id: 50161, text: '生二子，兄弟和睦，各有所成。', domain: 'children', keywords: ['二子'] },
  { id: 50162, text: '生一女，掌上明珠，嫁得良人。', domain: 'children', keywords: ['一女'] },
  { id: 50163, text: '生四子，枝繁葉茂，家業興盛。', domain: 'children', keywords: ['四子'] },
  { id: 50164, text: '生三女，各有才華，皆嫁高門。', domain: 'children', keywords: ['三女'] },
  { id: 50165, text: '生二子二女，兒女雙全福祿齊。', domain: 'children', keywords: ['二子', '二女', '兒女雙全'] },
  { id: 50166, text: '生一子一女，龍鳳呈祥，各得其福。', domain: 'children', keywords: ['一子', '一女'] },
  { id: 50167, text: '長子先成，早年即有建樹，光耀門楣。', domain: 'children', keywords: ['長子', '先成'] },
  { id: 50168, text: '幼子後發，大器晚成，終有大器。', domain: 'children', keywords: ['幼子', '後發', '大器晚成'] },
  { id: 50169, text: '長女先嫁，次女後歸，各有良緣。', domain: 'children', keywords: ['長女', '先嫁'] },
  { id: 50170, text: '生五子，五子登科，門庭光耀。', domain: 'children', keywords: ['五子', '登科'] },
  { id: 50171, text: '正室生一子，側室亦有兒。', domain: 'children', keywords: ['正室', '側室', '一子'] },
  { id: 50172, text: '正室生二子，偏房生一女。', domain: 'children', keywords: ['正室', '二子', '偏房', '一女'] },
  { id: 50173, text: '子女三人皆成才，書香門第慶有餘。', domain: 'children', keywords: ['子女', '三人', '成才'] },
  { id: 50174, text: '長子承父業，次子另立門戶。', domain: 'children', keywords: ['長子', '次子', '承業'] },
  { id: 50175, text: '一子送老，膝下承歡，晚景安泰。', domain: 'children', keywords: ['一子', '送老', '晚景'] },
  { id: 50176, text: '二子一女，長子守業，次子遠行。', domain: 'children', keywords: ['二子', '一女', '長子', '次子'] },
  { id: 50177, text: '子女雖多，各散他方，聚少離多。', domain: 'children', keywords: ['子女', '多', '散'] },
  { id: 50178, text: '頭胎生女，次胎得子，先花後果。', domain: 'children', keywords: ['頭胎', '女', '子', '先花後果'] },
  { id: 50179, text: '生雙子，龍鳳雙全，福澤並臨。', domain: 'children', keywords: ['雙子', '龍鳳'] },
  { id: 50180, text: '子女緣薄，僅得一子，宜善教養。', domain: 'children', keywords: ['子女', '緣薄', '一子'] },
];

// ═══ 六亲事件 (24条) ═══

const KIN_EVENTS: KinshipRaw[] = [
  // 父母事件 (12条)
  { id: 50181, text: '父先母亡，數定椿萱有先後。', domain: 'father', keywords: ['父', '母', '先亡'] },
  { id: 50182, text: '母先父逝，萱堂早赴瑤池會。', domain: 'mother', keywords: ['母', '父', '先逝'] },
  { id: 50183, text: '母早逝，幼年失恃，賴父撫養。', domain: 'mother', keywords: ['母', '早逝', '失恃'] },
  { id: 50184, text: '父早亡，少年喪父，自立成人。', domain: 'father', keywords: ['父', '早亡', '喪父'] },
  { id: 50185, text: '父母雙全，椿萱並茂福澤長。', domain: 'father', keywords: ['父母', '雙全', '椿萱'] },
  { id: 50186, text: '少年喪父，十五以前失怙，艰辛自立。', domain: 'father', keywords: ['少年', '喪父', '失怙'] },
  { id: 50187, text: '中年喪母，四十前後萱堂凋零。', domain: 'mother', keywords: ['中年', '喪母'] },
  { id: 50188, text: '父壽過七旬，椿庭晚歲康泰。', domain: 'father', keywords: ['父', '壽', '七旬'] },
  { id: 50189, text: '母壽過八旬，萱堂高齡福壽全。', domain: 'mother', keywords: ['母', '壽', '八旬'] },
  { id: 50190, text: '父有再娶之命，續弦方得白頭。', domain: 'father', keywords: ['父', '再娶', '續弦'] },
  { id: 50191, text: '母有再嫁之象，改適方安餘生。', domain: 'mother', keywords: ['母', '再嫁', '改適'] },
  { id: 50192, text: '父母離異，椿萱各散，幼年隨母。', domain: 'father', keywords: ['父母', '離異', '散'] },
  // 子女/配偶事件 (12条)
  { id: 50193, text: '三十得子，中年方有嗣，喜出望外。', domain: 'children', keywords: ['三十', '得子', '中年'] },
  { id: 50194, text: '四十得子，晚來之福，倍加珍惜。', domain: 'children', keywords: ['四十', '得子', '晚'] },
  { id: 50195, text: '晚年得女，花甲之年喜添千金。', domain: 'children', keywords: ['晚年', '得女', '花甲'] },
  { id: 50196, text: '早年得子，二十前後即有兒，少年父親。', domain: 'children', keywords: ['早年', '得子'] },
  { id: 50197, text: '中年得子，三十五歲方有嗣，不晚不遲。', domain: 'children', keywords: ['中年', '得子'] },
  { id: 50198, text: '晚年得子，五十以後添丁，老來之福。', domain: 'children', keywords: ['晚年', '得子', '五十'] },
  { id: 50199, text: '妻早逝，中年喪偶，弦斷難續。', domain: 'spouse', keywords: ['妻', '早逝', '喪偶'] },
  { id: 50200, text: '夫早亡，青年守寡，撫子成人。', domain: 'spouse', keywords: ['夫', '早亡', '守寡'] },
  { id: 50201, text: '再娶方得白頭，前妻緣薄後妻緣深。', domain: 'spouse', keywords: ['再娶', '前妻', '後妻'] },
  { id: 50202, text: '再嫁方得安穩，前夫緣盡後夫緣長。', domain: 'spouse', keywords: ['再嫁', '前夫', '後夫'] },
  { id: 50203, text: '兄弟早散，手足緣薄，各自謀生。', domain: 'sibling', keywords: ['兄弟', '早散', '緣薄'] },
  { id: 50204, text: '兄弟和睦到老，手足情長，同氣連枝。', domain: 'sibling', keywords: ['兄弟', '和睦', '到老'] },
];

// ── 合并所有六亲属相条文 ─────────────────────────────────────

const ALL_KINSHIP_RAW: KinshipRaw[] = [
  ...FATHER_ZODIAC,
  ...MOTHER_ZODIAC,
  ...SPOUSE_ZODIAC,
  ...CHILDREN_ZODIAC,
  ...SIBLING_ZODIAC,
  ...KIN_COUNT,
  ...KIN_EVENTS,
];

// ── 转换与导出 ────────────────────────────────────────────────

/** 将六亲属相原始数据转为标准 TiebanClause 格式 */
function buildKinshipClauses(): TiebanClause[] {
  return ALL_KINSHIP_RAW.map(raw => ({
    id: raw.id,
    hexagram: '',
    clause: raw.text,
    domain: raw.domain,
    source: '铁版神数',
    sourceUrl: '六亲属相专项条文',
    sourceVerification: 'traditional' as const,
    keywords: raw.keywords,
  }));
}

let _kinshipCached: TiebanClause[] | null = null;

/** 加载六亲属相专项条文（惰性缓存） */
export function loadKinshipZodiacClauses(): TiebanClause[] {
  if (!_kinshipCached) _kinshipCached = buildKinshipClauses();
  return _kinshipCached;
}

/** 获取六亲属相条文总数 */
/**
 * 六亲属相条文总数。
 *
 * @unwired 已知未接线（B4831）：仅供自检，无 UI/服务端读者。
 */
export function getKinshipZodiacClauseCount(): number {
  return loadKinshipZodiacClauses().length;
}

/** 按属相关键词搜索六亲条文 */
/**
 * 按属相检索六亲条文。
 *
 * @unwired 已知未接线（B4831）：铁板六亲条文由主链按本命数取，未提供属相检索入口。
 */
export function searchKinshipByZodiac(zodiac: string, domain?: string): TiebanClause[] {
  return loadKinshipZodiacClauses().filter(c => {
    const kwMatch = (c as TiebanClause & { keywords?: string[] }).keywords?.some(k => k === zodiac);
    const domainMatch = !domain || c.domain === domain;
    return kwMatch && domainMatch;
  });
}

/** 按ID获取六亲属相条文 */
/**
 * 按 id 取六亲条文。
 *
 * @unwired 已知未接线（B4831）：同上（主链按 id 区间取，不需要外层再包一层）。
 */
export function getKinshipZodiacClauseById(id: number): TiebanClause | undefined {
  return loadKinshipZodiacClauses().find(c => c.id === id);
}
