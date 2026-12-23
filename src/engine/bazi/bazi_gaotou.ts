/**
 * 神峰通考·盖头说（Gaotou / "Covering the Head"）—— B1592 实装
 *
 * 典据（docs/gj/txt/shenfeng_tongkao.txt L39-42，张楠独创论说之一）：
 *   「八字中上四个字是头也，下地支四字是肚腹四肢也……凡有所害之物，
 *    露出头面，便是动物，就能作害。」
 *   行运盖头判据（原文三例）：
 *   ①「早年行壬申癸酉运，便不是好运。盖因壬癸水盖在申酉头上」
 *     ——运干克药神（丙丁伤官药）→ 盖头凶；
 *   ②「后行甲戌乙亥运，便好了，是甲乙木盖了头也」
 *     ——运干比劫帮身（乙日干）→ 盖头吉；
 *   ③「虽下面地支有亥子丑水，其水被丙丁盖了头，亦不能为害」
 *     ——运干盖头压制运支藏干：运干为药则支中病神失效；
 *     反之运干为病则支中药神「出头不得，亦不能作福」。
 *   「看八字以此盖头望见了，就识得人一生好歹，此是真传秘诀也。」
 *
 * 限域（诚实化）：
 *   - 仅判定「运干—运支主气」二元盖头效应（原文全部例证均为运干对运支的
 *     覆盖关系），不外推到原局干支互盖（原局盖头原文未给运程判例）；
 *   - 病/药元素复用 bazi_bingyao 的 analyzeBingYao 单源结果；
 *   - verdict 三值（吉/凶/平），reason 逐条落原文引文锚。
 */
import type { BaziChart } from './bazi_engine.ts';
import { ZHI_CANG_GAN } from './bazi_engine.ts';
import { analyzeBingYao } from './bazi_bingyao.ts';

export const GAOTOU_RULE_BASIS =
  '神峰通考·盖头说：「凡有所害之物，露出头面，便是动物，就能作害」；' +
  '行运「壬癸水盖在申酉头上，便不好也」「甲乙木盖了头也，便好了」' +
  '「其水被丙丁盖了头，亦不能为害」';

const GAN_ELEMENT: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

const OVERCOMES: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

export interface GaotouStep {
  /** 大运干支 */
  ganzhi: string;
  /** 运干五行 */
  stemElement: string;
  /** 运支主气五行（藏干首位） */
  branchMainElement: string;
  /** 盖头裁断 */
  verdict: '吉' | '凶' | '平';
  /** 逐条理由（含原文锚） */
  reason: string;
}

export interface GaotouResult {
  /** 病五行（复用 bazi_bingyao） */
  bingElement: string;
  /** 药五行 */
  yaoElement: string;
  hasYao: boolean;
  steps: GaotouStep[];
  ruleBasis: string;
}

/** 盖头说主入口：对大运列表逐条判定运干对运支的盖头效应 */
export function assessGaotou(
  chart: BaziChart,
  dayunList: ReadonlyArray<{ ganzhi?: string }>,
): GaotouResult {
  const by = analyzeBingYao(chart);
  const bingElement = by.bing?.element ?? '';
  const yaoElement = by.yao?.element ?? '';
  const hasYao = by.hasYao === true;

  const steps: GaotouStep[] = dayunList.map((d) => {
    const gz = d.ganzhi ?? '';
    const stem = gz.slice(0, 1);
    const branch = gz.slice(1, 2);
    const stemElement = GAN_ELEMENT[stem] ?? '';
    const branchMain = (ZHI_CANG_GAN[branch] ?? [])[0] ?? '';
    const branchMainElement = GAN_ELEMENT[branchMain] ?? '';

    let verdict: '吉' | '凶' | '平' = '平';
    let reason = '运干与运支无盖头关系（平）';

    if (stemElement && hasYao && stemElement === yaoElement) {
      if (branchMainElement === bingElement) {
        verdict = '吉';
        reason = `运干${stem}（${stemElement}，药）盖头，运支${branch}主气${branchMain}（${branchMainElement}，病）被盖不能为害——「其水被丙丁盖了头，亦不能为害」`;
      } else {
        verdict = '吉';
        reason = `运干${stem}（${stemElement}，药）盖头——「甲乙木盖了头也，便好了」`;
      }
    } else if (stemElement && hasYao && yaoElement && OVERCOMES[stemElement] === yaoElement) {
      // ② 运干克药神 → 盖头凶；若支主气为药，支药被盖失效（原文例①）
      if (branchMainElement === yaoElement) {
        verdict = '凶';
        reason = `运干${stem}（${stemElement}）克药神${yaoElement}盖头，运支${branch}主气${branchMain}（${yaoElement}，药）被盖出头不得，不能作福——「壬癸水盖在申酉头上，便不好也」`;
      } else {
        verdict = '凶';
        reason = `运干${stem}（${stemElement}）克药神${yaoElement}盖头，便不好`;
      }
    } else if (stemElement && stemElement === bingElement) {
      // ③ 运干=病神透头 → 「露出头面，便能作害」
      verdict = '凶';
      reason = `运干${stem}（${stemElement}，病）透出盖头——「凡有所害之物，露出头面，便是动物，就能作害」`;
    }

    return { ganzhi: gz, stemElement, branchMainElement, verdict, reason };
  });

  return { bingElement, yaoElement, hasYao, steps, ruleBasis: GAOTOU_RULE_BASIS };
}
