/**
 * 阳宅地图浮层集合（阶段2 W4 瘦身； R6 插槽化）
 * 中心罗盘+神煞叠加 / 阳宅分析叠加（地图锚定，pointer-events 穿透）；
 * 右下操作组（分析叠加开关+收起全部总开关）与底部提示条走 OverlaySlot。
 * 流年神煞大图已上移 FengshuiYangPanel 右上插槽（与结果面板同槽堆叠防遮挡）。
 */

import type { FengshuiReport } from '../../../engine/fengshui/types';
import YangMapCenterOverlay from '../../visualizations/YangMapCenterOverlay';
import LuopanSizeControl from '../../visualizations/LuopanSizeControl';
import { useLuopanSize } from '../../../hooks/useLuopanSize';
import { OverlaySlot, OverlayMasterToggle } from '../shared/OverlayLayout';
import type { YangDerived } from './useYangDerived';
// G62b 阳宅罗盘盘色：色块选择（与阴宅同源 LUOPAN_THEMES，localStorage 持久化）
import { LUOPAN_THEMES, getLuopanTheme } from '../../visualizations/luopan_canvas_core';

interface YangMapOverlaysProps {
  report: FengshuiReport | null;
  derived: YangDerived;
  selectedPoint: [number, number] | null;
  degree: number;
  sitting: string;
  facing: string;
  moveInYear: number;
  showCenterOverlay: boolean;
  yangLayers: Record<string, boolean>;
  loading: boolean;
  /** 板块3-3：地图叠加罗盘手工旋转回调（拖拽期间 setDegree，结束 applyDegreeToSitting） */
  setDegree?: (deg: number) => void;
  applyDegreeToSitting?: (deg: number) => void;
  /** G62b：阳宅罗盘盘色 id（2D 中央大盘同源，localStorage 持久化） */
  luopanColor: string;
  setLuopanColor: (id: string) => void;
}

export default function YangMapOverlays({
  report, derived, selectedPoint, degree, sitting, facing, moveInYear,
  showCenterOverlay, yangLayers, loading,
  setDegree, applyDegreeToSitting,
  luopanColor, setLuopanColor,
}: YangMapOverlaysProps) {
  const { liunianData, flyingStarChart, luopanAuspicious, luopanInauspicious } = derived;
  // 发布前体检：罗盘自由缩放（中央大盘尺寸可调 + 持久化）
  const { size: luopanSize, setSize: setLuopanSize, min: luopanMin, max: luopanMax, reset: resetLuopanSize } =
    useLuopanSize('yang_center', 420);

  return (
    <>
      {showCenterOverlay && selectedPoint && (
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 850, pointerEvents: 'none' }}>
          <YangMapCenterOverlay
            facingDegree={(degree + 180) % 360}
            sitting={sitting}
            facing={facing}
            shensha={liunianData.shensha}
            bussha={liunianData.bussha}
            feixing={liunianData.feixing}
            flyingStarChart={flyingStarChart ?? null}
            year={moveInYear}
            doorDegree={degree}
            doorMountain={facing}
            luopanSize={luopanSize}
            layers={yangLayers}
            auspicious={luopanAuspicious}
            inauspicious={luopanInauspicious}
            onSectorClick={(_sector, deg) => { setDegree?.(deg); applyDegreeToSitting?.(deg); }}
            onDegreeChange={setDegree}
            onRotateEnd={applyDegreeToSitting}
            theme={getLuopanTheme(luopanColor)}
          />
        </div>
      )}

      {/* 罗盘尺寸/盘色控制：独立浮层置于地图右下角（zIndex 900 高于中央盘内 zIndex 30 的模式条/盘面名称，
          避免被『综合盘』等标识名字遮挡导致无法拖动滑块；pointer-events 仅本浮层可交互，不拦截地图） */}
      {showCenterOverlay && selectedPoint && (
        <div
          className="px-2 py-1 rounded-lg flex items-center gap-2"
          style={{
            position: 'absolute',
            right: 12,
            bottom: 12,
            zIndex: 900,
            background: 'rgba(10,10,26,0.85)',
            border: '1px solid rgba(42,42,78,0.55)',
            boxShadow: '0 2px 12px rgba(0,0,0,0.4)',
            pointerEvents: 'auto',
          }}
        >
          <LuopanSizeControl
            size={luopanSize}
            setSize={setLuopanSize}
            min={luopanMin}
            max={luopanMax}
            onReset={resetLuopanSize}
            compact
          />
          {/* G62b 盘色色块选择（6 档预置，选中高亮；与阴宅同源主题表） */}
          <div className="flex items-center gap-1 border-l border-slate-600/50 pl-2" title="罗盘盘色">
            {LUOPAN_THEMES.map(t => (
              <button
                key={t.id}
                onClick={() => setLuopanColor(t.id)}
                title={t.label}
                className={`w-3.5 h-3.5 rounded-full transition-transform ${luopanColor === t.id ? 'ring-2 ring-amber-300 scale-125' : 'hover:scale-110'}`}
                style={{ background: t.bg, boxShadow: `inset 0 0 0 1.5px ${t.ring}` }}
              />
            ))}
          </div>
        </div>
      )}

      {/* 右下操作组：收起全部总开关 */}
      <OverlaySlot slot="bottom-right">
        <OverlayMasterToggle />
      </OverlaySlot>

      {!selectedPoint && !loading && !report && (
        <OverlaySlot slot="bottom-center">
          <div
            className="px-4 py-2 rounded-xl text-xs text-slate-300"
            style={{ background: 'rgba(10,10,26,0.85)', backdropFilter: 'blur(6px)', border: '1px solid rgba(42,42,78,0.5)' }}
          >
            点击地图选择阳宅位置，然后在左侧设置参数后分析
          </div>
        </OverlaySlot>
      )}
    </>
  );
}
