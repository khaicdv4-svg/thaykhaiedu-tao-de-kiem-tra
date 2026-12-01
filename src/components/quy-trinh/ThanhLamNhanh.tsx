'use client';

import React from 'react';
import { Loader2, Square, Zap } from 'lucide-react';
import { TEN_BUOC_LAM_NHANH, type BuocLamNhanh } from '@/core/ho-so-de/lam-nhanh';

const THU_TU: BuocLamNhanh[] = ['MA_TRAN', 'DAC_TA', 'TAO_DE'];

/** Thanh báo đang "Tạo đề nhanh": đang ở bước nào, việc gì, và nút Dừng để làm tay. */
export function ThanhLamNhanh({ buoc, viec, onDung }: { buoc: BuocLamNhanh; viec: string; onDung: () => void }) {
  const i = THU_TU.indexOf(buoc);
  return (
    <div role="status" className="rounded-xl border-2 border-violet-500 bg-violet-50 p-4 flex flex-wrap items-center gap-3">
      <Zap className="w-5 h-5 text-violet-700 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-violet-900">Đang tạo đề nhanh · {i + 1}/3 · {TEN_BUOC_LAM_NHANH[buoc]}</div>
        <div className="text-sm text-violet-800 flex items-center gap-1.5"><Loader2 className="w-4 h-4 animate-spin shrink-0" /> {viec}</div>
      </div>
      <button type="button" onClick={onDung} className="inline-flex items-center gap-1 rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-sm text-violet-800 hover:bg-violet-100">
        <Square className="w-4 h-4" /> Dừng, tôi làm tay
      </button>
    </div>
  );
}
