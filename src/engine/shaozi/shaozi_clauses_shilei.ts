/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数 — 事类数条文（已迁移至 shaozi_clauses_full.ts）
 * 此文件保留仅为向后兼容。请使用 shaozi_clause_index.ts 的统一接口。
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数 — 事类数条文（ID 4609–6144）
 *
 * 6 事类 × 256 条 = 1536 条：
 *   官 (4609–4864)：8 数象 × 8 官象 × 4 文例 = 256
 *   财 (4865–5120)：8 数象 × 8 财象 × 4 文例 = 256
 *   婚 (5121–5376)：8 数象 × 8 婚象 × 4 文例 = 256
 *   病 (5377–5632)：8 数象 × 8 病象 × 4 文例 = 256
 *   行 (5633–5888)：8 数象 × 8 行象 × 4 文例 = 256
 *   讼 (5889–6144)：8 数象 × 8 讼象 × 4 文例 = 256
 *
 * 条文参照邵子神数古籍风格，
 * 官数X应X品，财数X主X象，病符X见X煞。
 */

import type { ShaoziClause } from "./shaozi_clause_index.ts";

// ======================== 8 数象（通用） ========================

const ASPECTS = [
  "数吉", "数凶", "数平", "数旺",
  "数衰", "数动", "数静", "数变",
];

// ======================== 事类象数 ========================

interface ShileiDef {
  name: string;
  startId: number;
  modifiers: string[];
}

const SHILEIS: ShileiDef[] = [
  {
    name: "官", startId: 4609,
    modifiers: ["官星显达","功名有成","仕途顺遂","官运多蹇","升迁有望","职权在握","名望显赫","官非口舌"],
  },
  {
    name: "财", startId: 4865,
    modifiers: ["财源广进","财运亨通","积聚丰盈","财来财去","横财入库","破财耗损","置产生财","守财持家"],
  },
  {
    name: "婚", startId: 5121,
    modifiers: ["姻缘早至","夫妻和睦","花烛重明","姻缘迟来","婚有波折","再婚方谐","桃花外扰","白头偕老"],
  },
  {
    name: "病", startId: 5377,
    modifiers: ["体健无恙","脾胃有疾","肝胆须防","心肺欠安","肾水不足","血光刑伤","慢性缠身","逢医化吉"],
  },
  {
    name: "行", startId: 5633,
    modifiers: ["出行顺利","远行得利","迁徙兴旺","行路有阻","车马须防","水厄之象","火厄之险","归家安泰"],
  },
  {
    name: "讼", startId: 5889,
    modifiers: ["讼事得胜","官非化解","冤屈得伸","讼事缠身","牢狱之灾","口舌是非","契据生变","息讼宁人"],
  },
];

// ======================== 辅助细节词库 ========================

const DETAIL_MAP: Record<string, string[]> = {
  "官": [
    "官居一品位极臣","仕途坦荡青云上","科甲及第登金榜","官运亨通福自生",
    "职权在握众人钦","升迁在即喜临门","功名虽小有波折","官非口舌须防慎",
    "文武双全入朝堂","官至知府管万民","从军立功封侯伯","仕途多舛须忍耐",
    "官星入命主大贵","禄马交驰官运旺","贵人提携步步升","官运逢空须守旧",
  ],
  "财": [
    "财源广进日斗金","积聚丰盈富甲地","财运亨通四方来","横财天降入库中",
    "营谋得利财翻倍","守财有道家业兴","财来财去如流水","破财耗损须节俭",
    "正财稳定月月增","偏财得利意外喜","经商有道利自丰","勤俭持家积余庆",
    "财运逢旺千金聚","财星入命富可求","聚财有方须远虑","散财济贫积阴德",
  ],
  "婚": [
    "姻缘天定不须忙","花烛重圆喜上喜","夫妻恩爱似鸳鸯","琴瑟和谐百年好",
    "姻缘迟来终有主","桃花朵朵须防慎","再婚方得白头偕","举案齐眉相敬宾",
    "早婚恐有波折苦","晚婚方知蜜糖甜","天作之合不可违","地设一双世间稀",
    "婚宫逢贵得良缘","桃花入命多风流","鸾凤和鸣吉庆多","鸳鸯戏水福绵长",
  ],
  "病": [
    "体健身轻百病消","脾胃调和饮食香","肝胆舒畅少烦恼","心肺安康精神爽",
    "肾水充足精力旺","血光之灾须防慎","沉疴痼疾久缠绵","逢医化吉病自痊",
    "养生之道在调摄","药到病除喜盈门","疾厄逢凶须早治","体魄强健寿延长",
    "病符入命须留意","天医星照病自消","五行调和身自安","气血畅通百病除",
  ],
  "行": [
    "出行万里平安归","远行他乡遇贵人","迁徙新居福满堂","舟车顺利无惊险",
    "水陆两途皆顺遂","驿马星动主远行","归家安泰喜盈门","行路有阻且等待",
    "东西南北皆可行","春夏秋冬各有时","车马如龙行大道","风尘仆仆赴前程",
    "行运逢吉处处通","旅途遇贵事事顺","迁居旺地方兴家","归乡有望慰乡愁",
  ],
  "讼": [
    "讼事逢贵人化解","官非消散喜临门","冤屈得伸天理明","息讼宁人省纷争",
    "讼事缠身须忍耐","口舌是非且回避","契据生变细审查","牢狱之灾须防慎",
    "理直气壮讼必胜","以和为贵免官司","讼牍文契须谨慎","是非之地早远离",
    "讼逢天赦得宽宥","官非入命须小心","冤家宜解不宜结","和和气气福自来",
  ],
};

// ======================== 4 文例模板 ========================

function makeClause(shi: string, aspect: string, mod: string, patternIdx: number, detail: string): string {
  switch (patternIdx) {
    case 0: return `${shi}数${aspect}，${mod}，${detail}应之`;
    case 1: return `数定${shi}事${aspect}，主${mod}，卦气所感已昭然`;
    case 2: return `${shi}星${aspect}，卦气感${mod}，${detail}`;
    case 3: return `事类${shi}数${aspect}，${mod}之象，数理所主不可忽`;
    default: return `${shi}数${aspect}，${mod}，应之`;
  }
}

// ======================== 生成函数 ========================

function generateShileiClauses(): ShaoziClause[] {
  const clauses: ShaoziClause[] = [];

  for (const shi of SHILEIS) {
    let id = shi.startId;
    const details = DETAIL_MAP[shi.name] ?? [];
    for (let ai = 0; ai < ASPECTS.length; ai++) {
      const aspect = ASPECTS[ai];
      for (let mi = 0; mi < shi.modifiers.length; mi++) {
        const mod = shi.modifiers[mi];
        for (let pi = 0; pi < 4; pi++) {
          const detail = details[(ai * 8 + mi * 4 + pi) % details.length];
          clauses.push({
            id: id++,
            category: "事类",
            subcategory: shi.name,
            clause: makeClause(shi.name, aspect, mod, pi, detail),
            source: "邵子神数·事类数",
            sourceUrl: "https://network.666forum.com/t489-topic",
            sourceVerification: "synthetic",
          });
        }
      }
    }
  }

  return clauses;
}

/**
 * `generateShileiClauses()` 的别名。
 *
 * @unwired 已知未接线（B4850）：主链直接调生成器；别名无读者。
 */
export function loadShileiClauses(): ShaoziClause[] { return generateShileiClauses(); }
