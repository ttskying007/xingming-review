/**
 * CuiMethodsPanel — 趋吉避凶催动方法大全三栏面板（阶段 C 交付）
 *
 * 三栏布局：左=十类催动目的分类（催文昌/催婚/催官/催财/催贵/催子/催丁/祛病/化解官司/催旺桃花）
 *           中=该类方法列表（含当年当运星飞临方位 + 坐山偏移提示）
 *           右=详情 + 各派催动法 + 吉凶评估（grade 1-9）+ 八字联动提示
 * 数据源：
 * - remedy_cui_methods：10 类 × 每类 10 法，手段覆盖 摆件/安床/安桌/寻吉/寻贵人/天德/禄马/文昌/十二建除/天喜红鸾/五鬼运财
 * - cui_position_resolver：坐山盘（24 山偏移）与流年盘（当运星飞临宫位）吉位解析
 * - cui_bazi_bridge：八字推算结果联动（未推算 → not_purchased 提示另购，功能不受阻）
 */
import { useState, useMemo } from 'react';
import {
  CUI_PURPOSES, listCuiMethods, evaluateCuiMethod, currentYunStar, type CuiPurposeId,
} from '../../engine/fengshui/yang/remedy_cui_methods';
import { resolveBaziStatus } from '../../engine/fengshui/yang/cui_bazi_bridge';
import { resolveAnnualCuiPosition, resolveZuoShanShift } from '../../engine/fengshui/yang/cui_position_resolver';
import { useLicenseStore } from '../../stores/licenseStore';
import { useAnalysisStore } from '../../stores/analysisStore';

/** 手段 → 图标映射（未知手段回退 ✨） */
const MEANS_ICON: Record<string, string> = { 摆件: '🧿', 安床: '🛏', 安桌: '🪑' };

interface Props {
  /** 流年（流年盘/当运星解析基准） */
  year: number;
  /** 坐山（24 山之一，如 '子'/'午'；坐山盘联动，缺省仅流年盘） */
  zuoshan?: string;
  /** 是否已接入八字推算结果（未推算 → 提示另购） */
  hasBazi?: boolean;
  /** 八字用神（五行，八字联动桥用于方位校正文案；仅由宿主显式传入本命盘对应值） */
  yongshen?: string;
  /** 日主强弱二值化（用神联动的身强身弱文案；仅由宿主显式传入本命盘对应值） */
  bodyStrength?: '强' | '弱';
}

export function CuiMethodsPanel({ year, zuoshan, hasBazi, yongshen, bodyStrength }: Props) {
  const [purpose, setPurpose] = useState<CuiPurposeId>('催财');
  const [methodId, setMethodId] = useState<string>('');
  const methods = useMemo(() => listCuiMethods(purpose), [purpose]);
  const active = methods.find(m => m.id === methodId) ?? methods[0];
  // 八字联动：hasBazi 回退模块授权状态（模块开通判定与命盘无关，避免已开通误报未开通）；
  // 用神/身强弱仅由宿主显式传入——不得回退全局 analysisStore.result：该 result 为多面板共享
  // 大杂烩（风水/择日/姓名/合盘互覆），且无出生信息一致性校验，回退会引入"命盘 A 用神套用
  // 到命盘 B"错配催动建议（W10）。用神缺省时 resolveBaziStatus 提示"待用神解析补全"，通用方法不受阻
  const { hasModule } = useLicenseStore();
  const effectiveHasBazi = hasBazi ?? hasModule('bazi');
  // P0-D10：八字推算结果自动生效——宿主未显式传用神时，从全局分析结果回退当前命盘的用神
  // （仅当 analysisStore 存在 comprehensiveBaziReport 时；W10 约束：宿主显式传参优先，
  // 此回退是“做完八字推算后自动生效”的兑现路径，无推算结果时保持原“待用神解析补全”提示）
  const analysisResult = useAnalysisStore((s) => s.result);
  const effectiveYongshen = yongshen
    ?? (analysisResult?.comprehensiveBaziReport?.yongshenAnalysis?.yongshen as string | undefined);
  const bazi = resolveBaziStatus({ hasBazi: effectiveHasBazi, yongshen: effectiveYongshen, bodyStrength });
  // 流年盘：当年当运星（三元九运）飞临方位，如 2026 年下元九紫当运
  const yun = useMemo(() => currentYunStar(year), [year]);
  const annual = useMemo(() => {
    try {
      return resolveAnnualCuiPosition(year, yun.name);
    } catch {
      return null;
    }
  }, [year, yun]);
  // 坐山盘：24 山偏移（非法坐山防御性回退 null，不影响流年盘）
  const zuoshanShift = useMemo(() => {
    if (!zuoshan) return null;
    try {
      return resolveZuoShanShift(zuoshan);
    } catch {
      return null;
    }
  }, [zuoshan]);
  const ev = active ? evaluateCuiMethod(active.id, { year, zuoshan, hasBazi: effectiveHasBazi }) : null;

  return (
    <div className="grid grid-cols-[110px_1fr_1.4fr] gap-2 text-[11px] min-h-0 max-h-full">
      {/* 左：目的分类 */}
      <div className="rounded-lg border border-slate-700/60 p-1 overflow-y-auto">
        {CUI_PURPOSES.map(p => (
          <button key={p.id} onClick={() => { setPurpose(p.id); setMethodId(''); }}
            className={`w-full text-left px-1.5 py-1 rounded cursor-pointer ${purpose === p.id ? 'bg-cyan-600/30 text-cyan-300' : 'text-slate-400 hover:bg-slate-800'}`}>
            <p className="font-bold">{p.label}</p>
            <p className="text-[11px] text-slate-500">{p.desc}</p>
          </button>
        ))}
      </div>
      {/* 中：方法列表 */}
      <div className="rounded-lg border border-slate-700/60 p-1 overflow-y-auto">
        <p className="text-[11px] text-slate-400 mb-1">
          {annual ? `流年${annual.starName}位：${annual.direction}（${annual.palace}宫，${annual.centralStar}入中）` : `流年盘：${year} 年`}
          {zuoshanShift ? ` · 坐山 ${zuoshan} 偏移 ${zuoshanShift.shift}°` : ''}
        </p>
        {methods.map(m => (
          <button key={m.id} onClick={() => setMethodId(m.id)}
            className={`w-full text-left px-1.5 py-1 rounded cursor-pointer ${active?.id === m.id ? 'bg-blue-600/30 text-blue-300' : 'text-slate-300 hover:bg-slate-800'}`}>
            <span className="mr-1">{MEANS_ICON[m.means] ?? '✨'}</span>
            {m.name}
            <span className="text-[11px] text-amber-400/90 ml-1">吉{m.assessment.grade}</span>
          </button>
        ))}
      </div>
      {/* 右：详情 + 吉凶评估 + 八字联动 */}
      <div className="rounded-lg border border-slate-700/60 p-2 overflow-y-auto whitespace-pre-line leading-relaxed">
        {active && ev && (
          <>
            <p className="font-bold text-slate-100 mb-1">{active.name}（{active.assessment.level}）</p>
            <p className="text-slate-300 mb-1">{active.summary}</p>
            <p className="text-slate-400 mb-1"><b className="text-cyan-300">各派催动法：</b>{active.detail}</p>
            <p className="text-slate-400 mb-1"><b className="text-amber-300">吉凶评估：</b>{ev.analysis}</p>
            <p className={`mb-1 ${bazi.status === 'available' ? 'text-emerald-400' : 'text-orange-400'}`}>{bazi.hint}</p>
            <p className="text-slate-500"><b>禁忌：</b>{active.taboos.join('；')}</p>
            <p className="text-slate-600 text-[11px] mt-1">出处：{active.citations.join(' / ')}</p>
          </>
        )}
      </div>
    </div>
  );
}
