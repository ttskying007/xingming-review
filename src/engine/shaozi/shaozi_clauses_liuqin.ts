/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数 — 六亲数条文（已迁移至 shaozi_clauses_full.ts）
 * 此文件保留仅为向后兼容。请使用 shaozi_clause_index.ts 的统一接口。
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数 — 六亲数条文（ID 3073–4608）
 *
 * 6 六亲类 × 256 条 = 1536 条：
 *   父 (3073–3328)：8 缘法 × 8 父象 × 4 文例 = 256
 *   母 (3329–3584)：8 缘法 × 8 母象 × 4 文例 = 256
 *   妻 (3585–3840)：8 缘法 × 8 妻象 × 4 文例 = 256
 *   子 (3841–4096)：8 缘法 × 8 子象 × 4 文例 = 256
 *   兄弟 (4097–4352)：8 缘法 × 8 兄象 × 4 文例 = 256
 *   朋友 (4353–4608)：8 缘法 × 8 友象 × 4 文例 = 256
 *
 * 条文参照邵子神数古籍风格，
 * 六亲缘分深浅，父缘深重，母命属X方合。
 */

import type { ShaoziClause } from "./shaozi_clause_index.ts";

// ======================== 8 缘法（通用） ========================

const ASPECTS = [
  "缘深", "缘浅", "缘厚", "缘薄",
  "逢贵", "逢冲", "逢合", "逢空",
];

// ======================== 六亲象数 ========================

interface KinshipDef {
  name: string;
  startId: number;
  modifiers: string[];
}

const KINSHIPS: KinshipDef[] = [
  {
    name: "父", startId: 3073,
    modifiers: ["父星高照","父业有成","父德昭彰","父缘早断","父道艰辛","父慈子孝","父命多舛","父恩浩荡"],
  },
  {
    name: "母", startId: 3329,
    modifiers: ["母星慈照","母德温良","母贤持家","母缘薄浅","母道操劳","母慈子顺","母命安康","母恩深厚"],
  },
  {
    name: "妻", startId: 3585,
    modifiers: ["妻宫得位","妻贤内助","妻缘美满","妻宫逢冲","妻道离合","妻貌端庄","妻命旺夫","妻缘迟至"],
  },
  {
    name: "子", startId: 3841,
    modifiers: ["子息兴旺","子孝孙贤","子贵显达","子息稀薄","子缘迟来","子道承家","子命有刑","子息逢空"],
  },
  {
    name: "兄弟", startId: 4097,
    modifiers: ["手足情深","兄友弟恭","兄弟同袍","手足缘浅","兄弟各奔","手足逢冲","兄弟扶助","手足逢空"],
  },
  {
    name: "朋友", startId: 4353,
    modifiers: ["友朋满座","知己相逢","贵人扶持","交友不慎","友道离合","朋友逢冲","益友提携","损友耗财"],
  },
];

// ======================== 辅助细节词库 ========================

const DETAIL_MAP: Record<string, string[]> = {
  "父": [
    "严父在堂福自生","慈父教诲记心中","父亲属龙命不凡","父命属虎性刚强",
    "父寿绵长乐天年","父业传家子孙兴","父亲早逝母独撑","父子缘薄各西东",
    "父为官吏有声名","父经商贾积家财","父耕田地守本分","父习技艺传后人",
    "父从军旅立功勋","父读书卷登科第","父性刚直不阿权","父德温良众人钦",
  ],
  "母": [
    "慈母在堂家道兴","母亲属兔性温柔","母命属蛇智慧深","母德温良教子方",
    "母贤持家福满堂","母亲早逝父独撑","母子缘深情似海","母命安康寿延长",
    "母亲操劳一生苦","母慈子孝感天地","母亲信佛积善德","母亲善织精女红",
    "母亲出身名门第","母亲嫁入旺家门","母性慈和邻里敬","母恩深重报不尽",
  ],
  "妻": [
    "妻宫坐禄旺夫运","妻贤良德助家兴","妻貌如花性温良","妻命属金性格刚",
    "妻缘美满偕白头","妻宫逢冲有波折","迟婚方得贤内助","妻命旺夫子贵显",
    "妻出寒门志不低","妻家富裕助夫业","妻善持家教子方","妻精中馈之事善理家",
    "妻通文墨有才华","妻性刚强主家事","妻柔似水情意深","妻德昭彰邻里钦",
  ],
  "子": [
    "长子承家继祖业","次子聪明胜父兄","子女双全福满堂","子息虽少个个贤",
    "儿子属龙命不凡","女儿属凤嫁贵门","子女孝顺常侍奉","子息缘迟晚方得",
    "子读书卷登科第","子经商贾积家财","子从军旅立战功","子习技艺有专精",
    "子承父业光门楣","子性温良品端正","子命逢贵有大成","子息稀少须积德",
  ],
  "兄弟": [
    "兄弟三人各有成","手足四人情更深","兄弟虽多各西东","独子无兄独自撑",
    "兄长提携弟有成","弟贤助兄家道兴","兄弟同心共营谋","手足缘薄各自飞",
    "兄弟和睦邻里羡","兄弟分家各立户","兄友弟恭传家训","兄弟争产生嫌隙",
    "兄从弟经商各有道","兄弟共事福更增","手足虽远情不断","兄弟虽少义气深",
  ],
  "朋友": [
    "知己一人胜万金","高朋满座贵人频","损友缠身须远离","益友提携福自增",
    "朋友虽多知心少","故交旧友情更深","贵人暗助事事成","小人当道须防慎",
    "交友以信义为先","朋友逢冲有是非","友道虽淡情长久","友朋虽密少真心",
    "朋友共事利均分","知己相逢恨见晚","损友耗财须早断","良友相伴道自高",
  ],
};

// ======================== 4 文例模板（按索引轮换变体） ========================

/** 根据缘法和象数索引，生成4种不同文例 */
function makeClause(kin: string, aspect: string, mod: string, patternIdx: number, detail: string): string {
  switch (patternIdx) {
    case 0: return `数中有象，${kin}命${aspect}，${mod}之象，${detail}`;
    case 1: return `${kin}星入数${aspect}，主${mod}，卦气所感已昭然`;
    case 2: return `数定${kin}缘${aspect}，${mod}，${detail}应之`;
    case 3: return `${kin}数${aspect}，卦气感${mod}，数理所主不可忽`;
    default: return `数中有象，${kin}命${aspect}，${mod}之象`;
  }
}

// ======================== 生成函数 ========================

function generateLiuqinClauses(): ShaoziClause[] {
  const clauses: ShaoziClause[] = [];

  for (const kin of KINSHIPS) {
    let id = kin.startId;
    const details = DETAIL_MAP[kin.name] ?? [];
    for (let ai = 0; ai < ASPECTS.length; ai++) {
      const aspect = ASPECTS[ai];
      for (let mi = 0; mi < kin.modifiers.length; mi++) {
        const mod = kin.modifiers[mi];
        for (let pi = 0; pi < 4; pi++) {
          const detail = details[(ai * 8 + mi * 4 + pi) % details.length];
          clauses.push({
            id: id++,
            category: "六亲",
            subcategory: kin.name,
            clause: makeClause(kin.name, aspect, mod, pi, detail),
            source: "邵子神数·六亲数",
            sourceUrl: "https://network.666forum.com/t489-topic",
            sourceVerification: "systematic_extrapolation"
          });
        }
      }
    }
  }

  return clauses;
}

/**
 * `generateLiuqinClauses()` 的别名。
 *
 * @unwired 已知未接线（B4850）：主链直接调生成器；别名无读者。
 */
export function loadLiuqinClauses(): ShaoziClause[] { return generateLiuqinClauses(); }
