/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * 星野生克制化与相位推算模块
 */

import { StarPosition } from "../engine/types.ts";

export const STAR_ELEMENTS: Record<string, "木" | "火" | "土" | "金" | "水"> = {
  "木星": "木", "紫气": "木",
  "火星": "火", "太阳": "火", "罗睺": "火",
  "土星": "土", "计都": "土",
  "金星": "金",
  "水星": "水", "太阴": "水", "月孛": "水"
};

export const ELEMENT_OVERCOMES: Record<string, string> = {
  "木": "土",
  "土": "水",
  "水": "火",
  "火": "金",
  "金": "木"
};

export const ELEMENT_GENERATES: Record<string, string> = {
  "木": "火",
  "火": "土",
  "土": "金",
  "金": "水",
  "水": "木"
};

export interface StarRelation {
  starA: string;
  starB: string;
  angle: number;
  aspectType: "合" | "冲" | "刑" | "无" | "六合";
  elementRel: "克" | "生" | "同" | "泄" | "平";
  relationType: "刑" | "冲" | "克" | "合" | "生合" | "克战" | "普通" | "刑克";
  name: string;
  strength: number;
  orb: number;
  description: string;
  impact: string;
  color: string;
}

/**
 * 依据当前命盘星体位置和容许度(Orb Limit)推算全部星体生克相位关系
 */
export function getStarRelations(stars: StarPosition[], orbLimit: number): StarRelation[] {
  const relations: StarRelation[] = [];

  for (let f = 0; f < stars.length; f++) {
    for (let s = f + 1; s < stars.length; s++) {
      const starA = stars[f];
      const starB = stars[s];
      const diff = Math.abs(starA.longitude - starB.longitude);
      const normDiff = Math.abs((diff + 180) % 360 - 180);

      let aspectType: "合" | "冲" | "刑" | "无" | "六合" = "无";
      let exactAngle = 0;
      let tolerance = 6.0;

      // 判定相位 (Conjunction 0, Sextile 60, Square 90, Trine 120, Opposition 180)
      if (normDiff < 8.0) {
        aspectType = "合";
        exactAngle = 0;
        tolerance = 8.0;
      } else if (Math.abs(normDiff - 60) < 6.0) {
        aspectType = "六合";
        exactAngle = 60;
        tolerance = 6.0;
      } else if (Math.abs(normDiff - 90) < 6.0) {
        aspectType = "刑";
        exactAngle = 90;
        tolerance = 6.0;
      } else if (Math.abs(normDiff - 120) < 6.0) {
        aspectType = "合"; // 三合
        exactAngle = 120;
        tolerance = 6.0;
      } else if (Math.abs(normDiff - 180) < 8.0) {
        aspectType = "冲";
        exactAngle = 180;
        tolerance = 8.0;
      }

      if (aspectType === "无") continue;

      const orb = Math.abs(normDiff - exactAngle);
      // 如果超过用户允许的容差限制，跳过
      if (orb > orbLimit) continue;

      // 计算关联强度 (0到1)
      const strength = Math.max(0.1, Number((1 - orb / tolerance).toFixed(4)));

      const elA = STAR_ELEMENTS[starA.name] || "木";
      const elB = STAR_ELEMENTS[starB.name] || "木";

      let elementRel: "克" | "生" | "同" | "泄" | "平" = "平";
      if (ELEMENT_OVERCOMES[elA] === elB) {
        elementRel = "克";
      } else if (ELEMENT_GENERATES[elA] === elB) {
        elementRel = "生";
      } else if (elA === elB) {
        elementRel = "同";
      } else if (ELEMENT_GENERATES[elB] === elA) {
        elementRel = "泄";
      }

      let relationType: "刑" | "冲" | "克" | "合" | "生合" | "克战" | "普通" | "刑克" = "普通";
      let name = "";
      let description = "";
      let impact = "";
      let color = "";

      if (aspectType === "冲") {
        if (elementRel === "克" || ELEMENT_OVERCOMES[elB] === elA) {
          relationType = "克战";
          name = "克战相冲";
          description = `两曜互作 180° 对角对冲，且星性五行激烈战克（${elA}克${elB} / ${elB}克${elA}），针锋相对。`;
          impact = "【凶】命局动荡起伏最核心之处。由于对冲伴随激烈的五行克制，容易导致做事两败俱伤、意志频繁受制。行运或流年激发时，易有显著转型、破旧立新、环境变迁等冲击；平日亦需防急躁意气，切忌盲目涉险。";
          color = "#ef4444"; // red
        } else {
          relationType = "冲";
          name = "对冲相望";
          description = `两曜成 180° 对冲，位居日月对照之局，气场隔空牵引、拉扯震荡。`;
          impact = "【平偏凶】代表运势或人际关系起伏浮沉。内心难藏妥协，往往做事多劳碌奔波，左右摇摆。然而，“冲”亦代表变动活跃，极利于开拓外地事业、出差、移民、远行突破，忌死守呆立。";
          color = "#ec4899"; // pink
        }
      } else if (aspectType === "刑") {
        if (elementRel === "克") {
          relationType = "刑克";
          name = "相刑相克";
          description = `两曜互呈 90° 执拗克角，且五行属性相克（${elA}克${elB}）。刑害焦烈，内耗憋闷。`;
          impact = "【凶】代表深度的内耗、压力和隐晦纠结。易因理念不合、长幼代沟或合伙猜忌而暗中发难、互不妥协，导致项目停滞、人际关系僵持。健康上主局部劳损窒碍、精神倦怠积劳，宜平和宽宥以化戾气。";
          color = "#fe3e08"; // orange-red
        } else {
          relationType = "刑";
          name = "相刑角力";
          description = `两曜成 90° 相刑，磁场交叉干涉，做事多阻碍磨合。`;
          impact = "【次凶】代表计划容易节外生枝，无法一蹴而就，需要经历多次修撰、让步和反响。日常沟通宜沉稳，避免口快伤害亲友利益；做事要有持久战的心理准备，能主动谋求多方利益调和者可转危为安。";
          color = "#fb923c"; // orange
        }
      } else if (aspectType === "合" || aspectType === "六合") {
        const aspectVal = exactAngle === 0 ? "合相 (0°)" : exactAngle === 120 ? "三合 (120°)" : "六合 (60°)";
        if (elementRel === "生" || ELEMENT_GENERATES[elB] === elA) {
          relationType = "生合";
          name = "相生相合";
          description = `两曜呈现 ${aspectVal} 拱合吉角，且行运五行相生扶（${elA}生${elB}）。锦上添花，贵人互戴。`;
          impact = "//大吉// 命盘至为通透祥和之兆。象征无往而不利，处处能得长辈、同伴或机缘巧妙眷顾。能把困难、冲突大事化小，逢凶化吉。行限或岁运至此，福德增生，家庭感情美满，事业有望多得助力。";
          color = "#10b981"; // emerald
        } else if (elementRel === "克") {
          relationType = "克"; // 合中带克
          name = "合中带克";
          description = `两曜虽呈 ${aspectVal} 拱合，但五行属性相克（${elA}克${elB}）。带刺玫瑰，甜蜜妥协。`;
          impact = "〈吉带微忧〉 虽有外部合作之壳或名义利好，底子里却难免妥协拉扯，牺牲不少精力。属于“痛并快乐着”的格局。宜求细求实、戒骄戒躁，切勿盲目膨胀导致隐秘利益受损。";
          color = "#8b5cf6"; // purple
        } else {
          relationType = "合";
          name = "三合谐调";
          description = `两曜互呈 ${aspectVal} 拱合，阴阳调和，气场融通。`;
          impact = "【吉】运势四平八稳。代表能与团队或伴侣和睦相处，取得各方信任。极利于置业、联姻、架构重整或稳固防守。虽然爆发力不明显，但胜在根基庞大扎实，百毒不侵。";
          color = "#34d399"; // light emerald
        }
      }

      relations.push({
        starA: starA.name,
        starB: starB.name,
        angle: normDiff,
        aspectType,
        elementRel,
        relationType,
        name,
        strength,
        orb,
        description,
        impact,
        color
      });
    }
  }

  // 排序：按强度由高到低排序，更直观展现最紧密的关系
  return relations.sort((a, b) => b.strength - a.strength);
}
