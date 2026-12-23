/**
 * 《青囊序》— 曾文辿（唐，筠松弟子）
 *
 * 玄空理气家"权舆"之作（四库提要：地学理气家之权舆），与《青囊奥语》
 * 同源异卷。雌雄/金龙/血脉/两片三义/四十八局/山上水里龙神/进退神/公位
 * 等理气总纲皆出此篇。
 * 原文来源：殆知阁中华古籍库（docs/gj/txt/qingnang_xu.txt，钦定四库全书本）
 * sourceVerification: 'verified_original'（脚本逐字切分，锚序分片，零臆改）
 * B1430：沿用 B1420/B1423 python 管线体例，20 片拼接恒等于全文。
 */
import { FengshuiPassage } from './types';

const source = '青囊序';
const sourceUrl = 'https://daizhige.org/易藏/术数/青囊序.html';

export const qingnangXuPassages: FengshuiPassage[] = [
  {
    id: 'QNX_001',
    // 雌雄金龙血脉来龙（锚：杨公养老看雌雄）
    text: '杨公养老看雌雄天下诸书对不同先看金龙动不动次察血脉认来龙龙分两片隂阳取水对三义细认踪江南龙来江北望江西龙去望江东是以圣人卜河洛瀍涧二水交华嵩相其隂阳流水位卜年卜宅世都宫晋世景纯传此术演经立义出元空朱雀发源生旺气一一讲説开愚',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['杨公养老看雌雄', '天下诸书对不同'],
    school: 'xuankong',
  },
  {
    id: 'QNX_002',
    // 元关山管山水管水（锚：一生二兮二生三）
    text: '一生二兮二生三三生万物是元闗山管山兮水管水此是隂阳不待言',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['一生二兮二生三', '三生万物是元闗'],
    school: 'xuankong',
    // B1450：零规则 source 治理——山管山兮水管水（玄空阴阳总纲）
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1.0, aspect: '山水分管总纲', recommendation: '山管人丁水管财，阴阳各有所主不可混淆（青囊序元关总纲）' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'QNX_003',
    // 衰旺生死死气无取（锚：识得隂阳元妙理）
    text: '识得隂阳元妙理知其衰旺生与死不问坐山与来水但逢死气皆无取',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['识得隂阳元妙理', '知其衰旺生与死'],
    school: 'xuankong',
  },
  {
    id: 'QNX_004',
    // 先天罗经八干四维（锚：先天罗经十二支）
    text: '先天罗经十二支后天再用干与维八干四维辅正位子母公孙同此推',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['先天罗经十二支', '后天再用干与维'],
    school: 'xuankong',
  },
  {
    id: 'QNX_005',
    // 二十四山四十八局（锚：二十四山分顺逆）
    text: '二十四山分顺逆共成四十有八局五行即在此中分祖宗却从隂阳出',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['二十四山分顺逆', '共成四十有八局'],
    school: 'xuankong',
  },
  {
    id: 'QNX_006',
    // 阳左转阴右转阴阳相逢（锚：阳从左边团团转）
    text: '阳从左边团团转隂从右路转相通有人识得隂阳者何从大地不相逢阳山阳向水流阳执定此説甚荒唐隂山隂向水流隂笑杀拘泥都一般若能勘破个中理妙用本来向一体隂阳相见两为难一山一水何足言二十四山双双起少有时师通此义五行分布二十四时师此诀何曽记',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阳从左边团团转', '隂从右路转相通'],
    school: 'xuankong',
  },
  {
    id: 'QNX_007',
    // 山上龙神水里龙神（锚：山上龙神不下水）
    text: '山上龙神不下水水里龙神不上山用此量山与歩水百里江山一饷间',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['山上龙神不下水', '水里龙神不上山'],
    school: 'xuankong',
  },
  {
    id: 'QNX_008',
    // 净阴净阳八尺斜正（锚：更有净隂净阳法）
    text: '更有净隂净阳法前后八尺不宜杂斜正受来隂阳取气乗生旺方无煞来处起顶须要知三节四节不须拘只要龙神得生旺隂阳却与穴中殊',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['更有净隂净阳法', '前后八尺不宜杂'],
    school: 'xuankong',
  },
  {
    id: 'QNX_009',
    // 水交三八城门相过（锚：天上星辰似织罗）
    text: '天上星辰似织罗水交三八要相过水发城门须要防却如湖里雁交鹅',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天上星辰似织罗', '水交三八要相过'],
    school: 'xuankong',
  },
  {
    id: 'QNX_010',
    // 明堂朝水文库生旺（锚：穴上明堂并朝水）
    text: '穴上明堂并朝水文库大小俱得位截定生旺莫教流直射直流家业退射破生方定少亾冲破旺位财狼文若来时男女乱库方来到定为殃生出克出名为退生入克入名为进退水宜流千百歩进水须教庭户迎进退得位出公卿家资巨富旺人丁旺方帯煞来不宜库中蔵煞去亦非更看诸位髙峰起尖秀方圆须得位生方髙耸旺人丁官旺起峰官禄生水中消息少知音却向元空里面寻坐向须明生克化进退水路总非轻',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['穴上明堂并朝水', '文库大小俱得位'],
    school: 'xuankong',
    // B1458 覆盖深化：直射直流家业退——直冲水 token（water_extended 实产）为水法凶象之验（负向）
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_incoming'] }, effect: { scoreDelta: -3, confidence: 0.7, aspect: '直射直流', recommendation: '直射直流家业退，射破生方定少亡；直冲水则气不能聚（青囊序）' }, applicableTo: ['yin'] },
  },
  {
    id: 'QNX_011',
    // 四金四木元空五行（锚：四金四木竝八水）
    text: '四金四木竝八水四火四土少五行大小尽在元空里',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['四金四木竝八水', '四火四土少五行'],
    school: 'xuankong',
  },
  {
    id: 'QNX_012',
    // 进神退神家资官刑（锚：二十四山有水神）
    text: '二十四山有水神十个退神灵如鬼十四进神如鬼灵生入克入为进神生出克出为退神进神宜进家资旺若还退时家不兴退神宜退亦同旺若还进时主官刑',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['二十四山有水神', '十个退神灵如鬼'],
    school: 'xuankong',
  },
  {
    id: 'QNX_013',
    // 沟壑明堂小中大神御街（锚：沟壑明堂定方隅）
    text: '沟壑明堂定方隅便从品折自萦纡四尺八寸为一歩折取须交向所宜小神须要入中神中神流入大神位三折更上御街去一举登科名冠世竒贵贪狼并禄马三合聨珠贵无价凶神流短吉神长富贵声名满天下',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['沟壑明堂定方隅', '便从品折自萦纡'],
    school: 'xuankong',
  },
  {
    id: 'QNX_014',
    // 子午卯酉衙防神坛（锚：子午卯酉号衙防）
    text: '子午卯酉号衙防神坛寺观亦能兴内有旗鎗红门水雷公馆位使人惊',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['子午卯酉号衙防', '神坛寺观亦能兴'],
    school: 'xuankong',
  },
  {
    id: 'QNX_015',
    // 水神祸福公位（锚：水神祸福原非细）
    text: '水神祸福原非细更须一一查公位乾坤艮防长男兴寅申巳亥长伶仃甲庚丙壬中男发子午卯酉中男杀乙辛丁癸小男强辰戌丑未小男殃',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['水神祸福原非细', '更须一一查公位'],
    school: 'xuankong',
  },
  {
    id: 'QNX_016',
    // 富贵贫贱水神血脉（锚：富贵贫贱在水神）
    text: '富贵贫贱在水神水是山家血脉精山静水动昼夜定水主财禄山人丁',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['富贵贫贱在水神', '水是山家血脉精'],
    school: 'xuankong',
  },
  {
    id: 'QNX_017',
    // 乾坤艮巽御街尊神（锚：乾坤艮防号御街）
    text: '乾坤艮防号御街四大尊神在内排',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['乾坤艮防号御街', '四大尊神在内排'],
    school: 'xuankong',
  },
  {
    id: 'QNX_018',
    // 生克五行天机元妙（锚：生克须慿五行布）
    text: '生克须慿五行布要识天机元妙处乾坤艮防水长流吉神先入家豪富',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['生克须慿五行布', '要识天机元妙处'],
    school: 'xuankong',
  },
  {
    id: 'QNX_019',
    // 十坟九贫一坟发福（锚：请騐一家旧日坟）
    text: '请騐一家旧日坟十坟埋下九坟贫惟有一坟能发福去水来山尽合情',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['请騐一家旧日坟', '十坟埋下九坟贫'],
    school: 'xuankong',
  },
  {
    id: 'QNX_020',
    // 宗庙五行颠倒讹传（锚：宗庙本是隂阳元）
    text: '宗庙本是隂阳元得四失六难为全三才六建虽为妙得三失五尽为偏葢因一行扰外国遂把五行颠倒徧以讹传讹竟不明所以祸福为错乱',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['宗庙本是隂阳元', '得四失六难为全'],
    school: 'xuankong',
  },
]

/** 逐字防伪：每片必须逐字出现在殆知阁底本正文（见 tests/engine/b1430_qingnang_xu_passages.test.ts） */
export const QINGNANG_XU_BODY_ANCHORS: string[] = ['杨公养老看雌雄', '一生二兮二生三', '识得隂阳元妙理', '先天罗经十二支', '二十四山分顺逆', '阳从左边团团转', '山上龙神不下水', '更有净隂净阳法', '天上星辰似织罗', '穴上明堂并朝水', '四金四木竝八水', '二十四山有水神', '沟壑明堂定方隅', '子午卯酉号衙防', '水神祸福原非细', '富贵贫贱在水神', '乾坤艮防号御街', '生克须慿五行布', '请騐一家旧日坟', '宗庙本是隂阳元'];
