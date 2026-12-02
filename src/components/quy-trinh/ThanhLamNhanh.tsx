'use client';

import React from 'react';
import { Check, Loader2, Square, Zap } from 'lucide-react';
import { GIAI_DOAN_LAM_NHANH, giaiDoanTuBuoc, type BuocLamNhanh, type GiaiDoanLamNhanh } from '@/core/ho-so-de/lam-nhanh';

interface Props {
  buoc: BuocLamNhanh;
  /** Giai đoạn chi tiết (chỉ bước Tạo đề dùng: SOAN, DOI_CHIEU). Bỏ trống thì suy từ bước. */
  giaiDoan?: GiaiDoanLamNhanh;
  /** Việc app đang làm ngay lúc này, viết cho người dùng đọc. */
  viec: string;
  /** Tiến độ trong giai đoạn hiện tại (ví dụ 4/12 câu). */
  tienDo?: { xong: number; tong: number } | null;
  onDung: () => void;
}

/**
 * Bảng tiến trình "Tạo đề nhanh": 5 giai đoạn từ ma trận đến xem đề, giai đoạn nào xong, đang làm gì, còn bao nhiêu.
 * Màn hẹp xếp dọc, màn rộng xếp ngang.
 */
export function ThanhLamNhanh({ buoc, giaiDoan, viec, tienDo, onDung }: Props) {
  const hienTai = giaiDoan ?? giaiDoanTuBuoc(buoc);
  const iHT = GIAI_DOAN_LAM_NHANH.findIndex((g) => g.ma === hienTai);
  const gd = GIAI_DOAN_LAM_NHANH[iHT];
  const phanTram = tienDo && tienDo.tong ? Math.round((tienDo.xong / tienDo.tong) * 100) : null;

  return (
    <section role="status" aria-live="polite" aria-label="Tiến trình tạo đề nhanh" className="rounded-2xl border border-violet-200 bg-white shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-violet-100 bg-violet-50/70 px-4 py-3">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-violet-600 text-white shrink-0" aria-hidden>
          <Zap className="w-5 h-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-violet-950 leading-tight">App đang tạo đề nhanh cho thầy cô</h2>
          <p className="text-sm text-violet-800">Giai đoạn {iHT + 1}/{GIAI_DOAN_LAM_NHANH.length}: {gd.ten}. Thầy cô có thể dừng bất cứ lúc nào để tự làm tiếp.</p>
        </div>
        <button type="button" onClick={onDung} className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600">
          <Square className="w-4 h-4" /> Dừng, tôi làm tay
        </button>
      </div>

      <ol className="grid gap-0 sm:grid-cols-5 px-2 py-3 sm:py-4">
        {GIAI_DOAN_LAM_NHANH.map((g, i) => {
          const xong = i < iHT;
          const dang = i === iHT;
          return (
            <li key={g.ma} aria-current={dang ? 'step' : undefined} className="relative flex sm:flex-col items-start sm:items-center gap-3 sm:gap-2 px-2 py-2 sm:text-center">
              {i < GIAI_DOAN_LAM_NHANH.length - 1 && (
                <span aria-hidden className={`hidden sm:block absolute top-[1.65rem] left-[calc(50%+1.25rem)] right-[calc(-50%+1.25rem)] h-0.5 ${xong ? 'bg-violet-500' : 'bg-slate-200'}`} />
              )}
              <span className={`relative z-10 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold ${
                xong ? 'border-violet-600 bg-violet-600 text-white' : dang ? 'border-violet-600 bg-white text-violet-700' : 'border-slate-300 bg-white text-slate-400'
              }`}>
                {xong ? <Check className="w-4 h-4" /> : dang ? <Loader2 className="w-4 h-4 animate-spin" /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className={`block text-sm font-medium ${dang ? 'text-violet-950' : xong ? 'text-slate-700' : 'text-slate-400'}`}>{g.ten}</span>
                <span className={`block text-xs ${dang ? 'text-violet-700' : 'text-slate-400'}`}>{xong ? 'Đã xong' : dang ? 'Đang làm' : 'Chờ'}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="border-t border-violet-100 px-4 py-3 space-y-2">
        <p className="text-sm text-slate-700"><span className="font-medium text-slate-900">Đang làm:</span> {viec}</p>
        <p className="text-xs text-slate-500">{gd.moTa}</p>
        {phanTram !== null && (
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 rounded-full bg-violet-100 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={tienDo!.tong} aria-valuenow={tienDo!.xong} aria-label={`${gd.ten}: ${tienDo!.xong}/${tienDo!.tong}`}>
              <div className="h-full bg-violet-600 transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${phanTram}%` }} />
            </div>
            <span className="text-xs font-medium text-violet-800 tabular-nums whitespace-nowrap">{tienDo!.xong}/{tienDo!.tong} câu</span>
          </div>
        )}
      </div>
    </section>
  );
}
