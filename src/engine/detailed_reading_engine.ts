import { AstroChart, TimingPeriod, EvidenceNode, AnnualEvidence, BacktestRunResult, BacktestMatchNode, AspectRelation69, PalacePosition, SCORABLE_VERIFICATIONS } from "./types.ts";
import { RuleContext } from "./rule_executor.ts";
import { calculatePalaceShensha, getTwelveChangsheng, getTenGod } from "./bazi/bazi_engine.ts";
import { calculateTenGanHuaYao } from "./processor.ts";
import { ReportGates } from "./report_gate_engine.ts";

export interface DetailedReadingSection {
  domain:
    | "命格总论"
    | "家庭父母"
    | "兄弟朋友"
    | "爱情婚姻"
    | "子女孕育"
    | "事业职业"
    | "财富田宅"
    | "官运名誉"
    | "健康疾厄"
    | "迁移外地";
  strictEvidence: EvidenceNode[];
  auxiliaryEvidence: EvidenceNode[];
  realityEvidence: EvidenceNode[];
  natalJudgement: string;
  limitJudgement: string;
  annualJudgement: string;
  monthlyJudgement: string;
  backtestJudgement: string;
  conclusionLevel: "可断" | "弱断" | "不可断";
  missingEvidence: string[];
}

export function compileDetailedReading(
  chart: AstroChart,
  timeline: TimingPeriod[],
  natalEvidence: EvidenceNode[],
  annualEvidence: AnnualEvidence[],
  backtest: BacktestRunResult,
  gates: ReportGates,
  /** B929：命主性别（传给宫层勾神/绞杀/元辰等性别感知神煞；缺省由宫层默认口径） */
  gender?: 'male' | 'female',
): DetailedReadingSection[] {
  const sections: DetailedReadingSection[] = [];

  const domains: DetailedReadingSection["domain"][] = [
    "命格总论", "家庭父母", "兄弟朋友", "爱情婚姻", "子女孕育", "事业职业", "财富田宅", "官运名誉", "健康疾厄", "迁移外地"
  ];

  for (const dom of domains) {
    const strict: EvidenceNode[] = [];
    const aux: EvidenceNode[] = [];
    const realityEvs: EvidenceNode[] = [];
    const missing: string[] = [];

    let natalJudgement = "本命证据不足，暂不作细断。";
    let limitJudgement = "限年证据不足，暂不作应期判断。";
    let annualJudgement = "流年证据不足，暂不输出流年断语。";
    let monthlyJudgement = "流月证据不足，暂不输出高峰月。";
    let backtestJudgement = "缺少此领域已知历史回测印证。";

    // 1. 过滤并归类本命证据
    const domAspectMap: Record<string, string> = {
      "命格总论": "综合",
      "家庭父母": "父母|家庭",
      "兄弟朋友": "兄弟",
      "爱情婚姻": "夫妻|婚姻",
      "子女孕育": "子女",
      "事业职业": "事业",
      "财富田宅": "财运|田宅|财富",
      "官运名誉": "官运|事业",
      "健康疾厄": "健康",
      "迁移外地": "迁移"
    };

    const aspectKeywords = domAspectMap[dom] || "综合";
    const domStrictEvs = natalEvidence.filter(ev => {
      const isOriginal = ev.sourceVerification && SCORABLE_VERIFICATIONS.has(ev.sourceVerification) && ev.canScore === true;
      if (!isOriginal) return false;
      const evDomain = ev.domain || "综合";
      const keywords = aspectKeywords.split("|");
      return keywords.includes(evDomain);
    });

    // 2. 根据事项宫位细断
    const mappingPalace: Record<string, string> = {
      "命格总论": "命宫",
      "家庭父母": "父母",
      "兄弟朋友": "兄弟",
      "爱情婚姻": "夫妻",
      "子女孕育": "男女",
      "事业职业": "官禄",
      "财富田宅": "财帛",
      "官运名誉": "官禄",
      "健康疾厄": "疾厄",
      "迁移外地": "迁移"
    };

    const palName = mappingPalace[dom];
    const pal = chart.palaces[palName];
    const ruler = pal?.rulerStar;

    if (pal && ruler) {
      const sObj = chart.stars[ruler];
      const eycn = chart.ennYongChouNan;
      const seasonalStr = chart.seasonalStrength?.[ruler] || "平";
      
      let eycnRole = "平星";
      if (eycn) {
        if (eycn.tiStar === ruler) eycnRole = "度主(体星)";
        else if (eycn.enStars.includes(ruler)) eycnRole = "恩星(吉)";
        else if (eycn.yongStars.includes(ruler)) eycnRole = "用星(吉)";
        else if (eycn.chouStars.includes(ruler)) eycnRole = "仇星(泄克)";
        else if (eycn.nanStars.includes(ruler)) eycnRole = "难星(克我大凶)";
      }

      let palaceDeity = "无";
      let palaceChangsheng = "平";
      if (chart.bazi?.day?.gan) {
        palaceDeity = getTenGod(chart.bazi.day.gan, pal.branchPalace || "子");
        palaceChangsheng = getTwelveChangsheng(chart.bazi.day.gan, pal.branchPalace || "子");
      }

      let palaceShenshaList: string[] = [];
      if (chart.bazi) {
        const yGan = chart.bazi.year.gan;
        const yZhi = chart.bazi.year.zhi;
        const mZhi = chart.bazi.month.zhi;
        const dGan = chart.bazi.day.gan;
        const dZhi = chart.bazi.day.zhi;
        const hZhi = chart.bazi.hour.zhi || "子";
        palaceShenshaList = calculatePalaceShensha(pal.branchPalace || "子", yZhi, dZhi, dGan, yGan, mZhi, hZhi, gender);
      }

      const relatedAspects = chart.aspects69?.filter((asp: AspectRelation69) => asp.starA === ruler || asp.starB === ruler) || [];
      const aspectDetails = relatedAspects.map((asp: AspectRelation69) => {
        const otherStar = asp.starA === ruler ? asp.starB : asp.starA;
        return `${otherStar}${asp.relationType}(${asp.angle.toFixed(0)}°)`;
      }).slice(0, 3).join("、");

      const yunuStatus = chart.yunuRelations?.filter((y: string) => y.includes(ruler)) || [];

      // 1. 守护星曜与亮度明暗
      const brightness = sObj?.brightness || "半";
      let brightnessCritique = "";
      if (brightness === "明") {
        brightnessCritique = `此星入庙旺得地，光华灿烂，能量纯正。预示在[${dom}]这一领域，本命气场根基坚实，抗风险与承载力极强。即使行运偶遇凶煞或岁运不济，亦能凭本命之深厚福力，逢凶化吉，求谋易成，行运上限极高。`;
      } else if (brightness === "暗") {
        brightnessCritique = `此星陷落低迷，能量淤滞。预示在[${dom}]领域运势多显浮沉，常感外部环境掣肘，或易生隐忧波折。需付出倍于常人的辛劳与毅力，方能有所斩获。行运宜守静沉潜，不可急躁冒进。`;
      } else {
        brightnessCritique = `此星亮度平顺中和，气场平稳。预示在[${dom}]领域波澜不惊，多显守成守静，行运循序渐进，利于在现有基础上稳步向前。`;
      }

      // 2. 恩难角色
      let eycnCritique = "";
      if (eycnRole === "度主(体星)") {
        eycnCritique = "此曜身为本命度主（体星），乃一身气运之总纲与骨干，行运一举一动皆关乎生命成败与事业之根基，责任重大，运势影响深远。";
      } else if (eycnRole === "恩星(吉)") {
        eycnCritique = "此曜为本命【恩星】，主贵人提携、生扶有力、福泽连绵。行此运或在此宫多显温润和顺，凡事易得外力或长辈暗中化解，能化险为夷，开拓大吉。";
      } else if (eycnRole === "用星(吉)") {
        eycnCritique = "此曜为本命【用星】，主常规才能发挥与顺遂成长。虽无突发之狂澜，但胜在细水长流、步步为营，利于踏实进取、积沙成塔。";
      } else if (eycnRole === "仇星(泄克)") {
        eycnCritique = "此曜为本命【仇星】，主气场驳杂与暗中牵绊。在这一宫预示易生人际隔阂，或求谋中多有小人从中作梗，需防亲友反目，行事宜留有余地。";
      } else if (eycnRole === "难星(克我大凶)") {
        eycnCritique = "此曜为本命【难星】，主如影随形之强烈克伐与压力。作为此宫守护星，是命局中极为凶险之隐患，行限至此防突发伤灾、破财或健康骤变，宜时刻谨慎避险。";
      } else {
        eycnCritique = "此曜为命局平星，气场普通，吉凶多随大运与流年星曜之交感而随之转化。";
      }

      // 3. 季节乘气
      let seasonalCritique = "";
      if (["旺", "相"].includes(seasonalStr)) {
        seasonalCritique = `时值四时【${seasonalStr}】气之令，星曜乘时得势，气场旺盛，生克制化力量巨大，能极大地放大宫内吉曜之威福，压制凶星之猖獗。`;
      } else if (["休", "囚"].includes(seasonalStr)) {
        seasonalCritique = `时值四时【${seasonalStr}】气之令，星曜气场处于退气与衰竭状态，虽有吉心却力有未逮，难以完全施展才华，宜待时而动，戒急用忍。`;
      } else if (["废", "死"].includes(seasonalStr)) {
        seasonalCritique = `时值四时【${seasonalStr}】气之令，星曜毫无生气，气场涣散低迷，凡事阻碍重重，必须伏藏折守，不可强出头。`;
      } else {
        seasonalCritique = `时值四时【${seasonalStr}】之气，星曜能量平和，发挥稳定。`;
      }

      // 4. 八字十神与长生
      let deityCritique = "";
      if (palaceDeity !== "无") {
        const dMap: Record<string, string> = {
          "正官": "正官临宫，主社会名望、仕途权柄、社会规则与正面责任感。预示在此领域行事循规蹈矩，易得官方或主流社会的认可，多有原则与责任约束。",
          "七杀": "七杀临宫，主危机、权力、决断力、变动与强烈斗志。预示在此领域求谋伴随着高强度的压力与变数，有“险中求胜”或“乱中掌权”之象，需防小人意图、争执阻滞与身体劳损。",
          "正印": "正印临宫，主庇护、思想滋养、名誉、合同及长辈缘分。预示此领域安稳静态，多得贵人庇佑或学术房产之喜，精神世界富足，有逢凶化吉之福。",
          "偏印": "偏印临宫，主领悟力、玄学缘分、偏门才华及孤僻自守。预示在此领域多显隐秘、独特的洞察力，但亦防思想走入极端或长辈关系疏离。",
          "比肩": "比肩临宫，主同辈相助、竞争并起、自我意识强烈。预示在此领域人际互动频繁，多得同僚手足助力，但也伴随着利益的分配与争夺，需防财物流失。",
          "劫财": "劫财临宫，主财物出纳频繁、强烈竞争、同侪牵绊与利益纷夺。预示在此领域需特别防范财物被夺、投资失利或因亲友牵连而破耗，宜账目分明。",
          "食神": "食神临宫，主口福艺能、才华流露、子女孕育与闲适享受。预示在此领域心态宽松自由，多有灵感巧思，利于文艺或休闲，但也易流于放任自流。",
          "伤官": "伤官临宫，主才华宣泄、傲骨反叛、情绪波动、名誉变动。预示在此领域思维极度活跃、不喜条框束缚，常有出奇制胜之举，但也容易招惹是非口舌或官司纠纷。",
          "正财": "正财临宫，主工薪资财、现实掌控、稳定进项及男命之妻缘。预示在此领域务实求真，多能通过勤劳获取稳定的物质回报，占有欲与掌控欲较强。",
          "偏财": "偏财临宫，主横财运、流动资财、投机欲望、交际应酬及父缘。预示在此领域多有大进大出之财气，投机或商业直觉敏锐，但也伴随起伏动荡。"
        };
        deityCritique = dMap[palaceDeity] || `宫垣本气十神逢[${palaceDeity}]引动，主该领域事务契合该十神之意象流转。`;
      }

      let changshengCritique = "";
      if (palaceChangsheng !== "平") {
        if (["长生", "沐浴", "冠带", "临官", "帝旺"].includes(palaceChangsheng)) {
          changshengCritique = `生命状态处于十二长生之[${palaceChangsheng}]盛位，大运承载力与生命能量充盈蓬勃，代表此宫域正处于上升或繁荣周期，能量向上爆发力极强。`;
        } else if (["死", "墓", "绝"].includes(palaceChangsheng)) {
          changshengCritique = `生命状态临十二长生之[${palaceChangsheng}]弱位，气运处于收敛与蛰伏期，能量趋于静守与下沉，此领域不宜盲目进取，当蓄力守成。`;
        } else {
          changshengCritique = `生命状态处于十二长生之[${palaceChangsheng}]柔顺过渡阶段，气场温和，运势循序渐进，宜顺其自然，默默耕耘。`;
        }
      }

      // 5. 吉凶神煞
      let shenshaCritique = "";
      if (palaceShenshaList.length > 0) {
        const shMap: Record<string, string> = {
          "天乙贵人": "天乙贵人乃逢凶化吉之第一吉神，临宫主多得社会高阶人士垂青，能在关键时刻绝处逢生，转危为安。",
          "国印贵人": "国印贵人主掌印之权、文书之喜，预示求谋公正、有社会名誉与掌管实权的潜在资质。",
          "太极贵人": "太极贵人主聪明好学、喜研究玄学或神秘事物，精神格局高雅，多有智慧之喜。",
          "文昌贵人": "文昌贵人主才思敏捷、利于考试、契约及文化艺术，能凭才华立足社会。",
          "羊刃": "羊刃乃刚烈暴躁之凶煞，临宫主脾气刚硬、易遭意外血光之灾、手术或与人激烈冲突，宜克制心性。",
          "飞刃": "飞刃主口舌是非、暗中克伐，需防突发的无妄之灾或暗箭伤人。",
          "驿马": "驿马主奔波变动，临此宫主多有远行、职业升迁变动、乔迁或出外谋生，越动越能激发能量。",
          "桃花": "桃花主异性缘佳、人际交往活跃，但若煞曜重重则防因色生灾或感情驳杂、婚姻生变。",
          "咸池": "咸池主情感欲望、声色犬马，需防因一时冲动而陷入桃花劫或名誉受损。",
          "亡神": "亡神主内心纠葛、失魂落魄，运势低迷时易因决策失误导致破财或口舌官非。",
          "劫煞": "劫煞主突发掠夺、财物流损或遭外力强力干涉，行事宜防盗防骗。"
        };
        const shList = palaceShenshaList.map(s => shMap[s] || `【${s}】神煞在宫中交感。`);
        shenshaCritique = `\n【神煞制化】：本命地盘宫内汇聚吉凶神煞交感。其中：${shList.slice(0, 3).join("；")}`;
      }

      // 6. 余奴犯主与星曜相位
      let yunuCritique = "";
      if (yunuStatus.length > 0) {
        yunuCritique = `\n【犯主护主】：探测到余奴犯主气场交互：${yunuStatus.join("；")}。余奴犯主主气场驳杂不纯，行运中需防“鸠占鹊巢”、小人窃权或决策被旁人误导。`;
      }
      let aspectCritique = "";
      if (aspectDetails) {
        aspectCritique = `\n【星曜相位】：此宫守护星与其他主星形成相位交感：得 ${aspectDetails} 照拂。角度交配映射出生命能量的传导渠道，代表在[${dom}]领域易得相关星曜能量的助力或制约。`;
      }

      // 组装 natalJudgement
      natalJudgement = `【本命总论】：本命地盘 [${palName}] 宫落于地支 [${pal.branchPalace || "子"}] 垣局，由主曜 [${ruler}] 守护。\n`;
      natalJudgement += `【主星庙陷】：${brightnessCritique}\n`;
      natalJudgement += `【星曜恩难】：${eycnCritique} 同时，${seasonalCritique}\n`;
      natalJudgement += `【八字印记】：${deityCritique} ${changshengCritique}`;
      if (shenshaCritique) natalJudgement += shenshaCritique;
      if (yunuCritique) natalJudgement += yunuCritique;
      if (aspectCritique) natalJudgement += aspectCritique;

      const facts = domStrictEvs.flatMap(e => e.computedFacts).join("；");
      if (facts) {
        natalJudgement += `\n【古籍格调】：根据《星命易学》等文献格局条文，此宫局触发古籍原文印证：${facts}。其生克制化与格局理路清晰，奠定了本命在此领域的底色与成败走向。`;
      } else {
        natalJudgement += `\n【常规判定】：本领域未触发本命特殊古籍格局，主要以地盘星曜生克与八字宫垣制化气场进行研判。`;
      }
    }

    // 3. 大限分析
    const currentYear = new Date().getFullYear();
    const age = currentYear - new Date(chart.birthTime).getFullYear();
    const activeLimit = timeline.find(t => age >= t.startAge && age < t.endAge + 1) || timeline[0];
    if (activeLimit && gates?.canShowMajorLimit && activeLimit.usableForHighConfidencePrediction) {
      const limitPalZhi = activeLimit.palaceName;
      let limitRuler = "未知";
      for (const p of Object.values(chart.palaces) as PalacePosition[]) {
        if (p.branchPalace === limitPalZhi || p.name === limitPalZhi) {
          limitRuler = p.rulerStar;
        }
      }

      let limitRole = "平星";
      const eycn = chart.ennYongChouNan;
      if (eycn && limitRuler !== "未知") {
        if (eycn.enStars.includes(limitRuler)) limitRole = "恩星(吉运)";
        else if (eycn.yongStars.includes(limitRuler)) limitRole = "用星(顺运)";
        else if (eycn.nanStars.includes(limitRuler)) limitRole = "难星(波折阻滞运)";
      }

      limitJudgement = `【行限综述】：当前大限行入本命 [${limitPalZhi}] 宫限（行限年龄为 ${activeLimit.startAge} 至 ${activeLimit.endAge} 岁）。大限守护星为 [${limitRuler}]，在命局体用中扮演【${limitRole}】角色。\n`;
      
      if (activeLimit.periodSummary) {
        const ps = activeLimit.periodSummary;
        limitJudgement += `【行限体用】：${ps.palaceLordsStatus} ${ps.clashHarmRelation}\n`;
        limitJudgement += `【限运吉凶】：\n${ps.overallDirection}\n`;
      } else {
        limitJudgement += `【体用对照】：限路以落宫为体，主星为用。当前扮演的角色主 [${limitRole === "难星(波折阻滞运)" ? "克我之阻，大限行限能量受制，宜守静避险，行事多有波折" : "生我之吉，大限行限多得生扶，凡事可稳步推进"}]。\n`;
      }

      limitJudgement += `【运限批解】：根据岁运星轨流转，大限在该事项领域的具体断语为：${activeLimit.description}`;
    } else {
      limitJudgement = "当前大限为模拟参考，不参与正式限年判断。";
      missing.push("真实大限起限校验未激活");
    }

    // 4. 流年流月分析
    const curYearEv = annualEvidence.find(ae => ae.year === currentYear);
    if (gates?.canShowAnnualEvents) {
      if (curYearEv && curYearEv.finalDirection !== "不可断") {
        let annualDeityDesc = "";
        if (curYearEv.annualTenDeity) {
          const adMap: Record<string, string> = {
            "正官": "正官临流年，主事业晋升、社会责任、名誉提升或与官方、规则相关的考核。凡事宜守信重义，利于名声开拓。",
            "七杀": "七杀临流年，主压力激增、事业变动、意外风险或强烈斗志。需防小人作梗、意外劳损伤灾，凡事宜戒骄戒躁。",
            "正印": "正印临流年，主学术考试、长辈庇佑、房产变动或文书契约之喜。心态较为安祥守静，利于积蓄力量。",
            "偏印": "偏印临流年，主思想波折、领悟玄学、偏门才能发挥，但亦防因多疑导致机会流失，宜保持冷静务实。",
            "比肩": "比肩临流年，主手足同辈交往频繁、合作开拓或面临财物竞争。需防因轻信同僚导致钱财流失，宜分清权责。",
            "劫财": "劫财临流年，主利益纷夺、强烈竞争、财物开销巨大。需特别提防投资被骗或因亲友牵连而破耗，宜紧缩开支。",
            "食神": "食神临流年，主福禄双全、思想闲适、子女孕育或才华自然流露。心态较为愉悦，利于求财与创意发挥。",
            "伤官": "伤官临流年，主才华横溢、不喜约束、反叛变动，但亦容易招惹口舌是非、官非诉讼或长辈反感，宜谨言慎行。",
            "正财": "正财临流年，主求财得财、工薪稳定、现实掌控力增强。男命易得佳偶缘分，行事务实，利于积累物质基础。",
            "偏财": "偏财临流年，主横财进门、流动资金大进大出、交际应酬频繁。宜把握商机，但需防开销过度或投机失败。"
          };
          annualDeityDesc = adMap[curYearEv.annualTenDeity] || `流年十神逢[${curYearEv.annualTenDeity}]主事。`;
        }

        let annualChangshengDesc = "";
        if (curYearEv.annualTwelveChangsheng) {
          const ac = curYearEv.annualTwelveChangsheng;
          if (["长生", "临官", "帝旺"].includes(ac)) {
            annualChangshengDesc = `流年长生运临[${ac}]盛地，代表本年气场高亢，自身抗压与行动力充实，有利于积极开拓，攻坚克难。`;
          } else if (["死", "墓", "绝"].includes(ac)) {
            annualChangshengDesc = `流年长生运临[${ac}]弱地，代表本年气势处于低潮蛰伏期，精力多有消耗，不宜强出头，宜蓄力静养，以防过度透支。`;
          } else {
            annualChangshengDesc = `流年长生运临[${ac}]平顺过渡地带，气运平稳，循序渐进，顺其自然即可。`;
          }
        }

        let annualShenshaDesc = "";
        if (curYearEv.annualShensha && curYearEv.annualShensha.length > 0) {
          const ashMap: Record<string, string> = {
            "天乙贵人": "岁君逢天乙贵人，代表今年能得尊贵之人暗中扶持，凡事遇险呈祥，谋事多助。",
            "国印贵人": "岁君逢国印贵人，利于职位晋升，考评优异，有掌权之机遇。",
            "太极贵人": "岁君逢太极贵人，思想觉悟提升，利于研究深奥学术或玄学技能。",
            "文昌贵人": "岁君逢文昌贵人，文思泉涌，利于考试、学习、签订重大合同契约。",
            "驿马": "岁君逢驿马，主变动、出远门、乔迁或工作岗位调动。越动越有机遇。",
            "桃花": "岁君逢桃花，异性缘极佳，单身者易遇良缘，已婚者需防烂桃花纠葛影响声誉。",
            "红鸾": "岁君临红鸾，姻缘气运旺盛，感情多开花结果，喜气盈门。",
            "天喜": "岁君临天喜，主喜事连连，人际交往欢悦，多遇顺心如意之事。",
            "咸池": "岁君逢咸池，情感欲望起伏大，防因一时冲动招致桃色纠葛或名誉受损。",
            "羊刃": "岁君临羊刃，气场刚烈交战，需防突发血光之灾、意外磕碰或因冲动招祸。",
            "飞刃": "岁君逢飞刃，需防口舌是非，小人暗算，行事宜低调包容。",
            "亡神": "岁君逢亡神，防神思恍惚导致决策失算，或因疏忽造成口舌官非。",
            "劫煞": "岁君逢劫煞，防突发破财，防骗防盗，投资宜持保守态度。",
            "官符": "岁君临官符，需防合约文书纠纷或招惹无妄之官司口舌。",
            "吊客": "岁君临吊客，防探病送丧、亲友健康之忧，自身亦防精力受损。",
            "丧门": "岁君临丧门，需注意长辈身体安康，忌探视病患，多行善积德以化解。"
          };
          const ashList = curYearEv.annualShensha.map(s => ashMap[s] || `【${s}】神煞岁运交感`);
          annualShenshaDesc = `\n【岁君神煞】：流年神煞引动交感：${ashList.slice(0, 3).join("；")}。`;
        }

        let fourLimitsDesc = "";
        if (curYearEv.fourLimits && curYearEv.fourLimits.length > 0) {
          fourLimitsDesc = `\n【四限步位】：年度四限推演：${curYearEv.fourLimits.slice(0, 2).join("；")}。四限轮转代表一年之中春夏秋冬能量的交叠制化。`;
        }

        let annualEvDesc = "";
        if (curYearEv.annualEvidence.length > 0) {
          annualEvDesc = `\n【岁运特征】：触发流年古籍格调条文：${curYearEv.annualEvidence.map(n => n.computedFacts.join(",")).join("; ")}。说明在流年星曜轨道的运动中，这些特殊的星体夹角与干支组合被激活，具体指引了本年的运势起伏。`;
        }

        annualJudgement = `【流年大势】：公元 ${currentYear} 年流年太岁行至太岁垣。\n`;
        annualJudgement += `【岁运八字】：流年十神运临【${curYearEv.annualTenDeity || "比肩"}】。${annualDeityDesc}\n`;
        annualJudgement += `【气运状态】：${annualChangshengDesc}\n`;
        annualJudgement += `【综合定调】：岁君综合定调方向为 [${curYearEv.finalDirection}]。`;
        if (annualShenshaDesc) annualJudgement += annualShenshaDesc;
        if (fourLimitsDesc) annualJudgement += fourLimitsDesc;
        if (annualEvDesc) annualJudgement += annualEvDesc;
      } else {
        annualJudgement = "当前流年未形成可断证据，指标归于平静状态。";
      }
      
      // 流月分析归纳
      if (curYearEv) {
        const activeMonths: number[] = [];
        for (const me of curYearEv.monthlyEvidence) {
          const evDomain = me.domain || "综合";
          const keywords = aspectKeywords.split("|");
          if (keywords.includes(evDomain) && me.computedFacts) {
            for (const fact of me.computedFacts) {
              const m = fact.match(/(\d+)月/);
              if (m) activeMonths.push(parseInt(m[1]));
            }
          }
        }
        if (activeMonths.length > 0) {
          const sortedMonths = Array.from(new Set(activeMonths)).sort((a, b) => a - b);
          monthlyJudgement = `流月引动高峰集中于：${sortedMonths.join(", ")} 月。`;
        }
      }
    } else {
      annualJudgement = "未来流年推算未满足严格证据链，暂不输出断语。";
      missing.push("高置信流年引动证据链不足");
    }

    // 5. 历史回测修正
    const bMatches = backtest?.backtestResults?.filter((b: BacktestMatchNode) => {
      if (dom === "爱情婚姻" && b.eventType.includes("MARRIAGE")) return true;
      if (dom === "子女孕育" && (b.eventType.includes("PREGNANCY") || b.eventType.includes("BIRTH") || b.eventType.includes("CHILD"))) return true;
      if (dom === "事业职业" && b.eventType.includes("CAREER")) return true;
      if (dom === "财富田宅" && b.eventType.includes("WEALTH")) return true;
      return false;
    });

    if (bMatches && bMatches.length > 0) {
      const explained = bMatches.filter((b: BacktestMatchNode) => b.isExplained);
      backtestJudgement = `此宫域参与历史回测的大事共 ${bMatches.length} 项，其中 ${explained.length} 项得到命理闭环解释。`;
      if (explained.length > 0) {
        backtestJudgement += ` 校准所得偏离系数为 ${backtest.calibrationFactor || 1.0}，拟合度较佳。`;
      }
    } else {
      backtestJudgement = "未接收到此领域的已知历史回测样本，不进行偏离修正。";
      missing.push("缺少历史大事进行三层回测定位");
    }

    // 6. 确定结论等级
    let conclusionLevel: DetailedReadingSection["conclusionLevel"] = "不可断";
    const totalEvidenceCount = domStrictEvs.length + (curYearEv?.annualEvidence?.length || 0);

    if (totalEvidenceCount >= 3 && !missing.includes("缺少历史大事进行三层回测定位")) {
      conclusionLevel = "可断";
    } else if (totalEvidenceCount >= 1) {
      conclusionLevel = "弱断";
    } else {
      conclusionLevel = "不可断";
    }

    sections.push({
      domain: dom,
      strictEvidence: domStrictEvs,
      auxiliaryEvidence: aux,
      realityEvidence: realityEvs,
      natalJudgement,
      limitJudgement,
      annualJudgement,
      monthlyJudgement,
      backtestJudgement,
      conclusionLevel,
      missingEvidence: missing
    });
  }

  return sections;
}
