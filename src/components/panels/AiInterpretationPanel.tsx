/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { motion } from "motion/react";
import { Sparkles, BookOpen } from "lucide-react";
import { Button } from "../ui/button.tsx";

interface AiInterpretationPanelProps {
  showAibook: boolean;
  setShowAibook: (v: boolean) => void;
  aiLoading: boolean;
  aiInterpretation: string;
  getGeminiInterpretation: () => void;
}

export default function AiInterpretationPanel({
  showAibook, setShowAibook,
  aiLoading, aiInterpretation,
  getGeminiInterpretation,
}: AiInterpretationPanelProps) {
  return (
    <div className="bg-gradient-to-br from-indigo-950/20 to-slate-950/90 border border-indigo-900/40 rounded-xl p-6 shadow-2xl flex flex-col gap-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="bg-amber-500/10 p-2 rounded-lg border border-amber-500/20 shrink-0">
            <Sparkles className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-200">
              《星命易学》吉凶机制 · AI 深度命格合盘解密
            </h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              结合本盘十一曜、宿躔、身命体用关系，启用大语言模型进行高质文本归因融合解盘
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setShowAibook(true);
            getGeminiInterpretation();
          }}
          className="bg-indigo-600 hover:bg-indigo-500 hover:text-white text-white font-semibold text-xs py-2 px-5 h-auto rounded-lg transition-all duration-300 shadow-md flex items-center gap-1.5 shrink-0 self-start md:self-auto border-transparent"
          id="ai_interpret_btn"
        >
          <BookOpen className="w-3.5 h-3.5" />
          生成《星命易学》AI 深度阐释
        </Button>
      </div>

      {showAibook && (
        <div className="border-t border-slate-900 pt-4" id="ai_interpretation_view">
          {aiLoading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-indigo-500 border-t-transparent" />
              <p className="text-xs text-slate-500 font-mono tracking-widest animate-pulse">
                系统正在调取《星命易学》经典天星与数理模型，结合度主躔度进行学术解算，请稍候...
              </p>
            </div>
          ) : aiInterpretation ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-cosmic-card/85 backdrop-blur-md border border-indigo-950/40 rounded-lg p-5 font-sans leading-relaxed text-slate-300 font-normal shadow-inner max-h-[500px] overflow-y-auto"
            >
              <div className="prose prose-invert prose-xs max-w-none text-xs flex flex-col gap-3 font-sans whitespace-pre-wrap">
                {aiInterpretation}
              </div>
            </motion.div>
          ) : null}
        </div>
      )}
    </div>
  );
}
