#!/usr/bin/env node
/**
 * B3483 — SEO/GEO 落地页生成器（幂等）
 *
 * 为什么需要：本应用是单 URL SPA（面板是组件状态、只有 #/admin 一个 hash 路由），
 * 全站对搜索引擎来说只有 1 个可索引页面 → 零长尾词、零体系级落地页。
 * 本脚本为每个命理/风水体系生成一个**静态 HTML 落地页**（真实内容，非软文堆词），
 * 同时生成 sitemap.xml。产物落在 public/seo/，dev 与 prod 都能直接访问（vite 复制 public/）。
 *
 * 设计原则（避免被判定作弊）：
 *  - 落地页内容与站内实际功能一致：每个体系都真实存在对应面板与引擎；
 *  - 不写无据承诺（不写「准确率 99%」这类不可核验数字），只写体系定义、算法依据、适用场景；
 *  - 每个页面都有清晰 CTA 指向主应用 `/`，用户看到的内容与爬虫看到的一致（非 cloaking）。
 *
 * 用法：node scripts/gen_seo_pages.mjs            # 生成
 *      node scripts/gen_seo_pages.mjs --check     # 只校验产物是否与数据一致（CI/锁用）
 */

import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = resolve(ROOT, 'public/seo');
const ORIGIN = 'https://xm365.top';
const BRAND = '星命易学平台';
const TODAY = new Date().toISOString().slice(0, 10);

/** @typedef {{slug:string,title:string,desc:string,h1:string,intro:string,points:string[],scenes:string[],faq:{q:string,a:string}[],related:string[]}} Page */

/** @type {Page[]} */
export const PAGES = [
  {
    slug: 'bazi',
    title: '八字排盘在线分析（子平法）｜四柱、大运流年、喜用神',
    desc: '在线八字排盘：按真太阳时排出四柱八字，输出大运、流年、喜用忌神、十神六亲、格局与神煞，依据《渊海子平》《三命通会》《滴天髓》等古籍规则库。',
    h1: '八字排盘在线分析（子平法）',
    intro:
      '八字（子平法）以出生年月日时的干支四柱为骨架，通过五行生克、十神关系、格局成败与岁运引动，推演性情、六亲、事业、财官与流年应期。本平台按节气交接与真太阳时定四柱，大运起运按出生时间精确到分钟推算。',
    points: [
      '四柱排盘：年柱以立春换年、月柱以十二节换月，日柱按儒略日推算，时柱结合真太阳时与经度时差校正。',
      '大运流年：顺逆排法与起运岁数按出生时刻推算，流年逐层叠加大运、流年干支与原局的生克冲合。',
      '用神体系：以扶抑、调候、通关、病药四法交叉取用，输出喜用忌四维结论而非单一标签。',
      '神煞与格局：收录 301 条神煞条目与正格/变格判据，含飞天禄马、归禄、弃命从杀等成格条件与破格条件。',
      '六亲与女命：六亲宫位、兄弟刑克、女命专论（夫星、子女、性情）分列呈现，标注出处条文。',
    ],
    scenes: [
      '想核对自身四柱与起运时间是否算对',
      '看某一年（流年）为何起伏、何时是应期',
      '比较两个人合婚时的五行互补与冲克',
    ],
    faq: [
      {
        q: '八字排盘为什么需要出生地经度？',
        a: '四柱的时柱取决于真太阳时。北京时间是东经 120° 的区时，出生地经度每偏离 1° 约有 4 分钟时差，接近时辰交界时会导致时柱不同，因此本平台用出生地经度做真太阳时校正。',
      },
      {
        q: '年柱是以元旦还是立春换？',
        a: '子平法以立春换年、以十二节（立春、惊蛰、清明…）换月，不以农历正月初一或公历元旦换。本平台按节气交接的实际时刻判定。',
      },
      {
        q: '喜用神是固定一个五行吗？',
        a: '不是。扶抑、调候、通关、病药四种取用法在不同命局下权重不同，同一个八字在不同大运下用神也可能变化，因此本平台输出「喜用忌」四维结论并标注判据。',
      },
      {
        q: '八字能算到具体某一天发生什么吗？',
        a: '传统子平法给的是趋势与应期区间（大运—流年—流月三级引动），不是确定性事件预告。本平台输出流年/流月引动信号与古籍条文依据，供参考而非断言。',
      },
    ],
    related: ['ziwei', 'qizheng', 'hepan'],
  },
  {
    slug: 'ziwei',
    title: '紫微斗数在线排盘｜十二宫、四化飞星、大限流年',
    desc: '在线紫微斗数排盘：安十四主星与辅星杂曜、起十二宫、排四化飞星与大限流年，依据《紫微斗数全书》《紫微斗数全集》等古籍条文判读格局。',
    h1: '紫微斗数在线排盘与格局判读',
    intro:
      '紫微斗数以农历生日与时辰安十二宫、布十四主星与辅佐煞曜，通过星曜庙旺、四化飞星与宫位三方四正关系判读人生各领域。本平台按《紫微斗数全书》安星法起盘，并提供大限、流年四层化曜叠加。',
    points: [
      '安星：紫微星系与天府星系分列，主星、辅星（左辅右弼文昌文曲天魁天钺）、煞星（擎羊陀罗火铃）、杂曜按定盘规则落宫。',
      '四化：生年四化、大限四化、流年四化分层叠加，标注自化（宫干自化）与飞星落点。',
      '格局：常见吉格凶格（君臣庆会、府相朝垣、火贪铃贪、刑忌夹印、日月反背等）按古诀原文条件判定。',
      '大限流年：大限起运与流年宫位、流年岁前诸星（岁建、丧门、白虎、大耗等）引动注记。',
      '十二宫逐宫：命宫、兄弟、夫妻、子女、财帛、疾厄、迁移、交友、官禄、田宅、福德、父母，各宫主星庙旺与三方四正会照。',
    ],
    scenes: ['想看命宫主星与三方四正的组合含义', '查某一流年哪一宫被引动', '对比大限与流年的吉凶叠加'],
    faq: [
      {
        q: '紫微斗数用农历还是公历生日？',
        a: '起盘以农历（阴历）生日与出生时辰为基准。本平台输入公历生日后自动换算农历（含闰月处理），无需手工换算。',
      },
      {
        q: '四化飞星和大限四化冲突时看哪个？',
        a: '分层看。生年四化为先天底色，大限四化主十年主题，流年四化主当年引动。本平台把三层分别列出并标注叠加关系，避免混为一谈。',
      },
      {
        q: '紫微斗数没有出生时辰能排盘吗？',
        a: '能排但会失真：时辰决定命宫位置与多颗星曜落宫。缺时辰时本平台会明确标注为「时辰未知/推定」，并提示结论可靠性下降。',
      },
    ],
    related: ['bazi', 'qizheng', 'shaozi'],
  },
  {
    slug: 'qizheng',
    title: '七政四余（果老星宗）在线星盘｜十一曜、二十八宿、限度',
    desc: '七政四余在线排盘：按真太阳时计算日月五星与四余（罗计炁孛）黄经，安十二宫与二十八宿，依《果老星宗》判读星曜庙旺、格局与限度流年。',
    h1: '七政四余（果老星宗）在线星盘',
    intro:
      '七政四余是中国传统星命学中唯一以真实天文位置为输入的分支：七政指日月与五星，四余指罗睺、计都、紫炁、月孛。本平台按天文历算解算行星黄经（误差小于 0.1°），再依《果老星宗》体系安宫、定命度、排限度。',
    points: [
      '天文解算：太阳、太阴与五星黄经按高精度星历计算，四余按传统算法定位，星曜落二十八宿与十二宫。',
      '命度与身度：以出生时刻上升点定命度，身度按太阴位置推定，命度决定十二宫起讫。',
      '观星要诀：依《果老星宗》观星要诀逐条判定（利生旺、逢死绝、×六甲空、考伏逆、鬼见鬼、三灭关、煞迭煞等），标注装/缺口状态。',
      '格局与庙旺：十一曜定格、庙旺喜乐、日月反背等按原文条件判定并附出处。',
      '限度流年：限运逐年滚动，标注当值神煞与太岁冲合（限运神煞按年计算，非限段首年近似）。',
    ],
    scenes: ['想用真实天文位置而非符号化排盘来看命', '查命度落在哪个宿、被哪些星守照', '看某一年限运遇到什么神煞'],
    faq: [
      {
        q: '七政四余和西洋占星有什么区别？',
        a: '同为真实天文位置起盘，但宫位体系、星曜含义与判读文献不同：七政四余用二十八宿与十二宫、四余虚星，判读依据是《果老星宗》等中国星命古籍；西洋占星用黄道十二星座与相位体系。',
      },
      {
        q: '四余（罗计炁孛）是真实天体吗？',
        a: '罗睺、计都是黄白交点（升/降交点），紫炁与月孛是传统设定的虚星（月孛常对应月球轨道远地点）。本平台按传统算法定位，并在面板注明其为虚星。',
      },
      {
        q: '为什么七政四余必须用真太阳时？',
        a: '命度由出生时刻的上升点决定，4 分钟的时间误差就可能让命度跨宫或跨宿，因此必须用出生地真太阳时，不能用未校正的区时。',
      },
    ],
    related: ['bazi', 'ziwei'],
  },
  {
    slug: 'tieban',
    title: '铁板神数在线推演｜先天命数、五音本命数与条文查询',
    desc: '铁板神数在线推演：由四柱与五必要（父母、兄弟、配偶、子女等）推先天命数，配五音本命数，输出条文与流年天四声条文，表 14 全表落表实现。',
    h1: '铁板神数在线推演与条文对照',
    intro:
      '铁板神数以四柱为输入，经「五必要」考刻定数，得出先天命数与五音本命数，再查条文表输出人生各领域断语。其难点在于考刻与条文表的完整性——本平台把表 14-1 至 14-14 全表落表实现。',
    points: [
      '五必要考刻：以父母生年、兄弟排行、配偶属相等信息反推刻数，缩小时辰误差。',
      '先天命数：由四柱与考刻结果推算先天命数，作为条文检索主键。',
      '五音本命数：按纳音五行定五音（宫商角徵羽）与本命数，进入对应条文段。',
      '条文输出：本命条文与流年天四声（四声·字母）条文分列，标注条文编号便于核对。',
      '全表落表：表 14-1 至 14-14 完整实现，避免常见实现只覆盖部分表格导致断语缺失。',
    ],
    scenes: ['核对某条断语出自哪一表哪一号条款', '用已知信息反推刻数以验证排盘', '查某一年的天四声条文'],
    faq: [
      {
        q: '铁板神数为什么强调「考刻」？',
        a: '同一时辰包含 8 刻，刻数不同则先天命数不同。传统做法是用父母生年、兄弟数、配偶属相等已知事实反推刻数，使条文与实际吻合。本平台提供五必要输入来缩小刻数范围。',
      },
      {
        q: '条文能保证每条都应验吗？',
        a: '不能。条文是古籍体系的检索结果，条文表本身存在版本差异与传抄问题，实际应验程度因人而异。本平台标注条文编号与出处表号，便于自行核对，而不是把条文当作断言。',
      },
    ],
    related: ['shaozi', 'huangji', 'bazi'],
  },
  {
    slug: 'shaozi',
    title: '邵子神数在线推演｜河洛理数起卦、后天命卦与混天四推',
    desc: '邵子神数在线推演：以河洛理数起先天/后天命卦，输出性情、祖业、六亲条文，并提供混天四推（财运、职业、寿元、灾祸）扫描结果。',
    h1: '邵子神数在线推演与混天四推',
    intro:
      '邵子神数取法于邵雍《皇极经世》的象数体系，以河洛理数起卦得先天命卦与后天命卦，再按卦爻与条文表推演人生。它与八字体系的根本差别是**没有八字式大运**——时间框架是元会运世与流年。',
    points: [
      '河洛理数起卦：按出生年月日时的数理关系起先天命卦，再由先天卦推后天命卦。',
      '性情与祖业：以卦象与爻位判性情、祖业根基，附条文出处。',
      '混天四推：财运、职业、寿元、灾祸四个维度分别扫描，寿元含流年死位扫描（36 位口径）。',
      '流年批算：个人走流年推演，而非套用八字大运，避免体系概念混用。',
    ],
    scenes: ['想看先天命卦与后天命卦的组合含义', '查寿元与灾祸的流年节点（诚实标注为扫描结果）', '对比邵子与八字结论的异同'],
    faq: [
      {
        q: '邵子神数有大运吗？',
        a: '没有八字式大运。邵子神数的时间框架是元会运世与流年，把八字大运直接套到邵子上属于体系混用，本平台不做这种混用。',
      },
      {
        q: '混天四推的「寿元扫描」是什么意思？',
        a: '它是按传统死位口径对 36 个流年位置做扫描、列出需要留意的年份，属于风险提示而非寿数断言。本平台在面板中明确标注其口径与局限。',
      },
    ],
    related: ['huangji', 'tieban', 'bazi'],
  },
  {
    slug: 'huangji',
    title: '皇极经世在线推演｜元会运世、值年卦与十三千钥匙条文',
    desc: '皇极经世在线推演：由四宫卦推元会运世，计算皇极数取天书序号，值年卦按方圆图（FANGYUAN_60）查表，并提供个性化条文匹配。',
    h1: '皇极经世在线推演与值年卦',
    intro:
      '皇极经世是邵雍以象数推演天地气运的体系，其个人批算以元会运世为时间骨架。本平台借大定数四宫卦作为元会运世输入源，值年卦以方圆图查表为唯一主源。',
    points: [
      '元会运世：以大定数四宫卦对应元会运世四个层级，构成时间坐标。',
      '皇极数取序号：皇极数对 126 取余得天书序号，定位对应条文段。',
      '值年卦：按 FANGYUAN_60 方圆图查表（如 2024 年丰卦、2025 年革卦），不采用自拟推法。',
      '十三千钥匙：个性化条文匹配，收录 6143 条（ID 14001–20143），按命局条件筛取。',
    ],
    scenes: ['查某一年的值年卦与气运主题', '看元会运世落在哪一层、对应什么条文', '核对皇极数与天书序号的换算'],
    faq: [
      {
        q: '值年卦是怎么定的？',
        a: '按方圆图（六十卦）查表确定，这是传统做法中可核验的主源。本平台以查表结果为准，不做自由推演，并在面板标注年份对应卦。',
      },
      {
        q: '元会运世和个人命运是什么关系？',
        a: '元会运世是大时间尺度（以会、运为单位）的气运框架，个人批算是在这个框架下取当前时段与个人命局（四宫卦）的组合，不可等同于八字流年。',
      },
    ],
    related: ['shaozi', 'tieban', 'dading'],
  },
  {
    slug: 'dading',
    title: '大定神数在线推演｜四柱大定数、四宫卦与三盘运限',
    desc: '大定神数在线推演：由四柱推大定数（男 720 错数 / 女 360 综数），得四宫卦（元会运世），输出三盘运限、流年数与九域分布。',
    h1: '大定神数在线推演',
    intro:
      '大定神数以四柱大定数为入口：先得先天元数（男用 720 错数、女用 360 综数），再定四宫卦对应元会运世，进而展开三盘运限与流年数。',
    points: [
      '四柱大定数：逐柱定数后合成先天元数，男女口径不同（错数/综数）。',
      '四宫卦：先天元数映射四宫卦，作为元会运世输入源，供皇极体系复用。',
      '三盘运限：按盘分层展开运限，逐年标注数位变化。',
      '流年数与九域：输出流年数与九域分布，供交叉体系比对。',
    ],
    scenes: ['核对四柱大定数与先天元数的换算', '看三盘运限的年份分层', '与皇极经世联看元会运世'],
    faq: [
      {
        q: '大定数的男女差异为什么是 720/360？',
        a: '传统大定数以男性用错数 720、女性用综数 360 为先天元数基准，二者是不同取数口径而非简单减半。本平台按此实现并在面板注明。',
      },
    ],
    related: ['huangji', 'tieban'],
  },
  {
    slug: 'qimen',
    title: '奇门遁甲在线排盘｜时家奇门、九宫格局与用神取法',
    desc: '奇门遁甲在线排盘：时家奇门起局，布九星八门八神，判格局吉凶并按事类取用神（求财、婚姻、出行、官司等）。',
    h1: '奇门遁甲在线排盘（时家奇门）',
    intro:
      '奇门遁甲以时间起局，把天盘地盘、九星、八门、八神布于九宫，通过格局组合与用神落宫判断事态。本平台实现时家奇门起局与格局判读，并按事类给出用神取法。',
    points: [
      '起局：按节气与时辰定局数与阴阳遁，布三奇六仪。',
      '九宫格局：九星八门八神的组合格局（如青龙返首、飞鸟跌穴、三奇得使等）按原文条件判定。',
      '用神：按所问事类取用神（日干/时干/值符/值使及具体星门神），判断落宫生克。',
      '场景对照：求财、婚姻、疾病、出行、官讼等常见问事的用神与判读要点。',
    ],
    scenes: ['临时起局问一件事的成败与时间窗口', '核对奇门局数是否正确', '看用神落宫与旬空、入墓等限制'],
    faq: [
      {
        q: '奇门遁甲分几种？本平台用哪种？',
        a: '常见有时家、日家、月家、年家奇门。本平台实现的是时家奇门（以时辰起局），这也是问事最常用的体系。',
      },
      {
        q: '奇门的结果是确定的吗？',
        a: '奇门给的是当下局势的强弱与可行方向，同一件事在不同时间起局结果不同，因此不构成确定性预言。本平台输出格局与用神判读依据，便于自行判断。',
      },
    ],
    related: ['bazi', 'liuyao'],
  },
  {
    slug: 'liuyao',
    title: '六爻在线起卦｜纳甲排盘、六亲六神与用神断法',
    desc: '六爻在线起卦与纳甲排盘：装卦定世应、配六亲六神，按用神旺衰、动静生克、旬空月破判断吉凶应期。',
    h1: '六爻在线起卦与纳甲排盘',
    intro:
      '六爻以起卦得本卦与变卦，纳甲装卦后配六亲、六神、世应，通过用神旺衰与动爻生克判断吉凶与应期。本平台提供起卦、纳甲排盘与用神断法要点。',
    points: [
      '起卦：支持时间起卦与手动起卦，得本卦、变卦与动爻。',
      '纳甲装卦：八宫卦序定世应，纳甲配地支五行，六亲按宫五行生克关系安放。',
      '六神与神煞：按日干起六神，配旬空、月破、日辰冲合。',
      '用神断法：按所问事类取用神，看旺衰、动静、生克与应期。',
    ],
    scenes: ['临时问一件事的吉凶与应期', '核对纳甲与世应是否正确', '看动爻对用神的作用'],
    faq: [
      {
        q: '六爻和八字可以互相替代吗？',
        a: '不能。八字看的是人一生的结构（命），六爻问的是具体一件事（占），两者的输入与判读逻辑不同。本平台把两者分列，不做混用。',
      },
    ],
    related: ['qimen', 'bazi'],
  },
  {
    slug: 'yangzhai',
    title: '阳宅风水在线分析｜八宅、玄空、户型与气场布局',
    desc: '阳宅风水在线分析：按坐向定宅卦，输出八宅九星吉凶方位、玄空飞星、户型气场与布局建议，并可上传户型图识别。',
    h1: '阳宅风水在线分析',
    intro:
      '阳宅风水以住宅坐向为纲，配合形局（门窗、动线、户型）与理气（八宅、玄空飞星）判断吉凶方位。本平台支持户型图上传识别、五视图查看与逐方位吉凶打分。',
    points: [
      '定宅卦：按坐向（含空亡度数处理）定宅卦，八宅九星（伏位、生气、延年、天医、五鬼、六煞、祸害、绝命）逐方位标注吉凶分。',
      '玄空飞星：按元运与坐向排飞星盘，标出当运旺星与退气方位。',
      '户型识别：上传户型图后按房间划分功能（卧室、客厅、厨房、卫生间）与门位，输出气场与动线建议。',
      '五视图与布局：平面、气场、动线等多视图对照，给出可执行的摆放与调整建议。',
    ],
    scenes: ['买房/装修前看户型吉凶方位', '核对八宅九星的方位分数', '门店与住宅布局对比'],
    faq: [
      {
        q: '阳宅用八宅还是玄空？',
        a: '两者口径不同：八宅以宅卦与命卦定八方位吉凶，玄空以元运与坐向排飞星。本平台同时给出两套结果并分别标注依据，避免混算。',
      },
      {
        q: '坐向度数有偏差会怎样？',
        a: '坐向跨卦（尤其落在空亡度数）会导致宅卦判断改变。本平台对空亡度数单独提示，并给出度数敏感度说明。',
      },
    ],
    related: ['yinzhai', 'bazi'],
  },
  {
    slug: 'yinzhai',
    title: '阴宅风水在线分析｜寻龙点穴、龙脉走势与砂水判读',
    desc: '阴宅风水在线分析：基于 DEM 高程与卫星影像做寻龙点穴，分析来龙、过峡、开帐、砂水朝案与明堂，输出候选穴点得分与 KML 导出。',
    h1: '阴宅风水在线分析（寻龙点穴）',
    intro:
      '阴宅堪舆以「龙、穴、砂、水、向」为纲。本平台用真实 DEM 高程与卫星影像做地形分析：追踪来龙走势、识别过峡与开帐、评估砂水朝案与明堂开阔度，给出候选穴点与评分。',
    points: [
      '龙脉追踪：基于高程网格追踪脊线，输出龙脉路径、长度与起伏（支持低分辨率 DEM 兜底并诚实标注置信度）。',
      '过峡与开帐：按地形特征检测过峡（束气）与开帐（展肩），作为结穴条件之一。',
      '平洋龙法：平原无山时按「藕断丝连、过处如丝、水绕缠护」判据评估，路径过短或样本不足时明确不判凶。',
      '砂水朝案：计算周边山体围合度、水道走向与明堂开阔度，分维度打分。',
      '3D 与导出：三维地形视图叠加龙脉与穴点，支持 KML 导出用于实地踏勘。',
    ],
    scenes: ['为某地块做初步寻龙与穴点筛选', '核对龙脉路径与过峡位置', '导出 KML 到手机做实地对照'],
    faq: [
      {
        q: '线上寻龙能替代实地踏勘吗？',
        a: '不能。DEM 与影像受分辨率、植被与建筑遮挡限制，线上分析只能给出候选点与地形判据，最终必须实地看龙、验砂水。本平台对低分辨率数据会标注置信度与 caveat。',
      },
      {
        q: '平原地区没有山也能寻龙吗？',
        a: '可以按平洋龙法判读：以水势与微地形（藕断丝连、过处如丝）为依据，与传统山地寻龙判据不同。本平台在平原场景会切换判据并标注「平洋龙法」。',
      },
    ],
    related: ['yangzhai'],
  },
  {
    slug: 'hepan',
    title: '双人合盘在线分析｜八字合婚、紫微合盘与冲合互补',
    desc: '双人合盘在线分析：把两人的八字与紫微命盘并列比对，输出五行互补、干支冲合、夫妻宫与缘分深浅的交叉结论。',
    h1: '双人合盘（八字合婚 / 紫微合盘）',
    intro:
      '合盘是把两个人的命盘放在一起看相互作用：八字看五行互补与干支冲合、日支（夫妻宫）关系；紫微看夫妻宫与对方命宫的星曜会照。',
    points: [
      '五行互补：比对两人四柱五行的强弱与缺失，看是否互补还是叠加偏枯。',
      '干支冲合：日柱、年柱的冲合刑害关系，日支（夫妻宫）尤其关键。',
      '紫微合盘：以一方夫妻宫星曜对照另一方命宫星曜，看会照与四化引动。',
      '结论分层：把「结构互补」「冲突点」「相处建议」分开列，不合成单一分数。',
    ],
    scenes: ['婚前的命理层面对照参考', '看两人冲在哪里、互补在哪里', '比较不同候选人的合盘差异'],
    faq: [
      {
        q: '合盘分数低就不能在一起吗？',
        a: '不是。合盘反映的是结构上的互补与冲突点，现实中还受教育、性格、家庭等因素影响。本平台把互补点与冲突点分开列出，避免用单一分数决定现实选择。',
      },
    ],
    related: ['bazi', 'ziwei'],
  },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function renderPage(p) {
  const url = `${ORIGIN}/seo/${p.slug}.html`;
  const related = p.related
    .map((r) => PAGES.find((x) => x.slug === r))
    .filter(Boolean)
    .map((r) => `<li><a href="/seo/${r.slug}.html">${esc(r.h1)}</a></li>`) // eslint-disable-line
    .join('\n            ');
  const all = PAGES.map((x) => `<a href="/seo/${x.slug}.html">${esc(x.h1.replace(/（.*?）/g, ''))}</a>`).join(' · ');
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: p.title,
        description: p.desc,
        inLanguage: 'zh-CN',
        mainEntityOfPage: url,
        author: { '@type': 'Organization', name: BRAND, url: `${ORIGIN}/` },
        publisher: { '@type': 'Organization', name: BRAND, url: `${ORIGIN}/` },
        dateModified: TODAY,
      },
      {
        '@type': 'FAQPage',
        mainEntity: p.faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: BRAND, item: `${ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: '体系详解', item: `${ORIGIN}/seo/` },
          { '@type': 'ListItem', position: 3, name: p.h1, item: url },
        ],
      },
    ],
  };
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}" />
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1" />
<link rel="canonical" href="${url}" />
<link rel="alternate" hreflang="zh-CN" href="${url}" />
<link rel="alternate" hreflang="x-default" href="${url}" />
<meta property="og:type" content="article" />
<meta property="og:title" content="${esc(p.title)}" />
<meta property="og:description" content="${esc(p.desc)}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${ORIGIN}/og-image.png" />
<meta property="og:site_name" content="${BRAND}" />
<meta property="og:locale" content="zh_CN" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(p.title)}" />
<meta name="twitter:description" content="${esc(p.desc)}" />
<meta name="twitter:image" content="${ORIGIN}/og-image.png" />
<link rel="icon" href="/favicon.ico" sizes="any" />
<script type="application/ld+json">
${JSON.stringify(ld, null, 2)}
</script>
<style>
  :root{color-scheme:dark}
  body{margin:0;background:#02040a;color:#e2e8f0;font-family:system-ui,-apple-system,'Segoe UI','Microsoft YaHei',sans-serif;line-height:1.85}
  .wrap{max-width:820px;margin:0 auto;padding:40px 20px 72px}
  a{color:#a5b4fc;text-decoration:none}a:hover{text-decoration:underline}
  nav.crumb{font-size:13px;color:#94a3b8;margin-bottom:24px}
  h1{color:#d97706;font-size:28px;line-height:1.4;margin:0 0 16px;letter-spacing:1px}
  h2{color:#a5b4fc;font-size:19px;margin:32px 0 10px}
  p,li{font-size:15.5px;color:#cbd5e1}
  ul{padding-left:20px}li{margin:8px 0}
  .cta{display:inline-block;margin:28px 0 8px;padding:12px 22px;border:1px solid #d97706;border-radius:10px;color:#fbbf24;font-weight:600}
  .cta:hover{background:rgba(217,119,6,.12);text-decoration:none}
  .faq-q{color:#fbbf24;font-weight:600;margin:18px 0 4px}
  footer{margin-top:56px;padding-top:18px;border-top:1px solid #1e293b;font-size:13px;color:#94a3b8}
</style>
</head>
<body>
<div class="wrap">
  <nav class="crumb"><a href="/">${BRAND}</a> › <a href="/seo/">体系详解</a> › <span>${esc(p.h1)}</span></nav>
  <h1>${esc(p.h1)}</h1>
  <p>${esc(p.intro)}</p>

  <h2>这个体系怎么算</h2>
  <ul>
${p.points.map((x) => `    <li>${esc(x)}</li>`).join('\n')}
  </ul>

  <h2>适合什么场景</h2>
  <ul>
${p.scenes.map((x) => `    <li>${esc(x)}</li>`).join('\n')}
  </ul>

  <h2>常见问题</h2>
${p.faq.map((f) => `  <div class="faq-q">${esc(f.q)}</div>\n  <p>${esc(f.a)}</p>`).join('\n')}

  <a class="cta" href="/">进入${BRAND}，直接在线排盘 →</a>
  <p style="font-size:13px;color:#94a3b8">说明：本页内容与站内功能一致；体系结论均标注古籍出处与判据，不承诺确定性预测。</p>

  <h2>相关体系</h2>
  <ul>
            ${related}
  </ul>

  <footer>
    <div>${all}</div>
    <div style="margin-top:10px">© ${BRAND} · <a href="/">https://xm365.top/</a></div>
  </footer>
</div>
</body>
</html>
`;
}

function renderHub() {
  const url = `${ORIGIN}/seo/`;
  const cards = PAGES.map(
    (p) => `    <li><a href="/seo/${p.slug}.html"><strong>${esc(p.h1)}</strong></a><br /><span style="font-size:14px;color:#94a3b8">${esc(p.desc)}</span></li>`,
  ).join('\n');
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>命理与风水体系详解目录｜${BRAND}</title>
<meta name="description" content="星命易学平台收录的十三大体系详解：八字子平、紫微斗数、七政四余、铁板/邵子/皇极/大定神数、奇门遁甲、六爻、阳宅、阴宅、双人合盘。" />
<meta name="robots" content="index,follow,max-image-preview:large" />
<link rel="canonical" href="${url}" />
<link rel="alternate" hreflang="zh-CN" href="${url}" />
<link rel="icon" href="/favicon.ico" sizes="any" />
<script type="application/ld+json">
${JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: `命理与风水体系详解目录｜${BRAND}`,
          url,
          inLanguage: 'zh-CN',
          description:
            '星命易学平台收录的十三大体系详解：八字子平、紫微斗数、七政四余、铁板/邵子/皇极/大定神数、奇门遁甲、六爻、阳宅、阴宅、双人合盘。',
          hasPart: PAGES.map((x) => ({ '@type': 'Article', name: x.h1, url: `${ORIGIN}/seo/${x.slug}.html` })),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: BRAND, item: `${ORIGIN}/` },
            { '@type': 'ListItem', position: 2, name: '体系详解', item: url },
          ],
        },
      ],
    },
    null,
    2,
  )}
</script>
<style>
  :root{color-scheme:dark}
  body{margin:0;background:#02040a;color:#e2e8f0;font-family:system-ui,-apple-system,'Segoe UI','Microsoft YaHei',sans-serif;line-height:1.85}
  .wrap{max-width:820px;margin:0 auto;padding:40px 20px 72px}
  a{color:#a5b4fc;text-decoration:none}a:hover{text-decoration:underline}
  h1{color:#d97706;font-size:28px;margin:0 0 16px}
  ul{padding-left:20px}li{margin:18px 0}
  footer{margin-top:56px;padding-top:18px;border-top:1px solid #1e293b;font-size:13px;color:#94a3b8}
</style>
</head>
<body>
<div class="wrap">
  <nav style="font-size:13px;color:#94a3b8;margin-bottom:24px"><a href="/">${BRAND}</a> › <span>体系详解</span></nav>
  <h1>命理与风水体系详解</h1>
  <p>以下每个页面说明该体系的输入、算法依据、适用场景与常见问题。所有结论均标注古籍出处与判据，不承诺确定性预测。</p>
  <ul>
${cards}
  </ul>
  <p><a href="/">→ 进入${BRAND}在线排盘</a></p>
  <footer>© ${BRAND} · <a href="/">https://xm365.top/</a></footer>
</div>
</body>
</html>
`;
}

function renderSitemap() {
  const urls = [
    { loc: `${ORIGIN}/`, priority: '1.0', changefreq: 'weekly' },
    { loc: `${ORIGIN}/seo/`, priority: '0.9', changefreq: 'weekly' },
    ...PAGES.map((p) => ({ loc: `${ORIGIN}/seo/${p.slug}.html`, priority: '0.8', changefreq: 'monthly' })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;
}

// --check 时把「日期」归一化：lastmod/dateModified 天然随生成日变化，
// 否则隔天复跑就误报漂移（内容其实没变）。
const normalizeDates = (t) => String(t).replace(/<lastmod>[^<]*<\/lastmod>/g, '<lastmod>DATE</lastmod>').replace(/"dateModified": "[^"]*"/g, '"dateModified": "DATE"');

const check = process.argv.includes('--check');
const outputs = [
  ...PAGES.map((p) => ({ path: resolve(OUT_DIR, `${p.slug}.html`), content: renderPage(p) })),
  { path: resolve(OUT_DIR, 'index.html'), content: renderHub() },
  { path: resolve(ROOT, 'public/sitemap.xml'), content: renderSitemap() },
];

if (check) {
  const drift = outputs.filter(
    (o) => !existsSync(o.path) || normalizeDates(readFileSync(o.path, 'utf8')) !== normalizeDates(o.content),
  );
  if (drift.length) {
    console.error(`❌ SEO 产物与数据不一致（${drift.length} 个）：`);
    for (const d of drift) console.error('  - ' + d.path.replace(ROOT, '.'));
    console.error('修复：node scripts/gen_seo_pages.mjs');
    process.exit(1);
  }
  console.log(`✅ SEO 产物一致：${outputs.length} 个文件（${PAGES.length} 落地页 + 目录 + sitemap）`);
} else {
  mkdirSync(OUT_DIR, { recursive: true });
  for (const o of outputs) writeFileSync(o.path, o.content, 'utf8');
  console.log(`✅ 已生成 ${outputs.length} 个文件（${PAGES.length} 落地页 + 目录 + sitemap）`);
}
