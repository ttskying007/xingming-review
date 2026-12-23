/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { EventType } from "../engine/types.ts";

export interface ClassifiedEvent {
  eventType: EventType;
  attributes: Record<string, string | boolean>;
}

export interface ParsedKnownEvent {
  year: number;
  eventType: EventType;
  description: string;
  importance: number;
  attributes: Record<string, string | boolean>;
}

export function classifyKnownEvent(desc: string): ClassifiedEvent {
  const attributes: Record<string, string | boolean> = {};
  if (desc.includes("二婚")) attributes.spouseStatus = "二婚";
  if (desc.includes("带子") || desc.includes("有一子") || desc.includes("有孩子")) attributes.spouseHasChild = true;

  let eventType: EventType = "OTHER_EVENT";
  if (desc.includes("生化")) eventType = "BIOCHEMICAL_PREGNANCY";
  else if (desc.includes("胎停") || desc.includes("流产")) eventType = "PREGNANCY_LOSS";
  else if (desc.includes("怀孕") || desc.includes("有孕")) eventType = "PREGNANCY_SIGNAL";
  else if (desc.includes("生子") || desc.includes("生女") || desc.includes("添丁")) eventType = "BIRTH_SIGNAL";
  else if (desc.includes("结婚") || desc.includes("领证") || desc.includes("成婚") || desc.includes("娶") || desc.includes("嫁")) eventType = "MARRIAGE_FORMATION";
  else if (desc.includes("离婚") || desc.includes("分居") || desc.includes("分手")) eventType = "MARRIAGE_CONFLICT";
  else if (desc.includes("破财") || desc.includes("亏损") || desc.includes("负债")) eventType = "WEALTH_LOSS";
  else if (desc.includes("发财") || desc.includes("赚钱") || desc.includes("进财")) eventType = "WEALTH_GAIN";
  else if (desc.includes("买房") || desc.includes("置业") || desc.includes("搬家")) eventType = "PROPERTY_EVENT";
  else if (desc.includes("病") || desc.includes("手术") || desc.includes("住院")) eventType = "HEALTH_EVENT";
  else if (desc.includes("升职") || desc.includes("创业") || desc.includes("工作")) eventType = "CAREER_RISE";

  return { eventType, attributes };
}

export function parseKnownEvents(text: string): ParsedKnownEvent[] {
  const list: ParsedKnownEvent[] = [];
  const lines = text.split("\n");
  for (const line of lines) {
    if (!line.trim()) continue;
    const parts = line.split(":");
    if (parts.length >= 2) {
      const year = parseInt(parts[0].trim());
      const desc = parts.slice(1).join(":").trim();
      if (!isNaN(year) && desc) {
        const { eventType, attributes } = classifyKnownEvent(desc);
        list.push({
          year,
          eventType,
          description: desc,
          importance: 0.9,
          attributes
        });
      }
    }
  }
  return list;
}
