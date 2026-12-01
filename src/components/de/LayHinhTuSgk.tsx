'use client';

/**
 * Lấy hình từ sách giáo khoa cho một câu: mở file PDF SGK trên máy, đến đúng trang trong đặc tả,
 * kéo chọn vùng cần cắt, che chữ (khi tên trên lược đồ là đáp án), ghi nhãn A, B, C…, rồi chèn vào câu.
 * File PDF chỉ đọc trên trình duyệt, không tải lên máy chủ. Mở một lần, các câu sau dùng lại.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crop, Eraser, Loader2, Tag, Undo2, X } from 'lucide-react';
import { moPdfLamAnh, type PdfAnh } from '@/core/utils/pdf-anh';
import { canvasCatSangHinh } from '@/core/utils/anh-de';
import { tapTheoTuan, trangPdfCuaTrangSach, trangSgkDauTien } from '@/core/de/hinh-sgk';
import type { HinhCau } from '@/core/de/de';

type Khung = { x: number; y: number; w: number; h: number };
type Nhan = { x: number; y: number; chu: string };
type CongCu = 'cat' | 'che' | 'nhan';

// Giữ file PDF đã mở trong phiên làm việc, theo môn và tập
const PDF_DA_MO = new Map<string, { ten: string; pdf: PdfAnh }>();

const chuanKhung = (a: { x: number; y: number }, b: { x: number; y: number }): Khung => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });

export function LayHinhTuSgk({ mon, trangSgk, tuan, onXong, onDong }: {
  mon: string;
  trangSgk?: string;
  tuan?: number | null;
  onXong: (h: HinhCau) => void;
  onDong: () => void;
}) {
  const [tap, setTap] = useState<1 | 2>(tapTheoTuan(tuan));
  const [trang, setTrang] = useState<number>(trangSgkDauTien(trangSgk) ?? 1);
  const [trangDau, setTrangDau] = useState<number>(1);
  const [tep, setTep] = useState<{ ten: string; pdf: PdfAnh } | null>(PDF_DA_MO.get(`${mon}-${tapTheoTuan(tuan)}`) ?? null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [congCu, setCongCu] = useState<CongCu>('cat');
  const [cat, setCat] = useState<Khung | null>(null);
  const [che, setChe] = useState<Khung[]>([]);
  const [nhan, setNhan] = useState<Nhan[]>([]);
  const [keo, setKeo] = useState<{ a: { x: number; y: number }; b: { x: number; y: number } } | null>(null);
  const anhRef = useRef<HTMLImageElement | null>(null);
  const [anhTrang, setAnhTrang] = useState<string | null>(null);
  const [anhSan, setAnhSan] = useState(0);
  const [lichSu, setLichSu] = useState<('che' | 'nhan')[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Trang 1 của sách ở trang PDF số mấy: lấy từ Kho sách nếu thầy đã tải sách lên
  useEffect(() => {
    let huy = false;
    void fetch('/api/chuong-trinh/sach').then((r) => r.json()).then((j: { sach?: { mon: string; loai: string; tap: number; trangDauPdf: number }[] }) => {
      if (huy) return;
      const s = (j.sach ?? []).find((x) => x.mon === mon && x.loai === 'SGK' && x.tap === tap);
      if (s?.trangDauPdf) setTrangDau(s.trangDauPdf);
    }).catch(() => { /* không có Kho sách: thầy tự chỉnh */ });
    return () => { huy = true; };
  }, [mon, tap]);

  useEffect(() => { setTep(PDF_DA_MO.get(`${mon}-${tap}`) ?? null); }, [mon, tap]);

  const veTrang = useCallback(async () => {
    if (!tep) return;
    setDang(true); setLoi(null);
    try {
      const trangPdf = trangPdfCuaTrangSach(trang, trangDau);
      if (trangPdf < 1 || trangPdf > tep.pdf.soTrang) throw new Error(`File chỉ có ${tep.pdf.soTrang} trang PDF.`);
      setAnhTrang(`data:image/jpeg;base64,${await tep.pdf.ve(trangPdf, 1800)}`);
      setCat(null); setChe([]); setNhan([]); setLichSu([]);
    } catch (e) {
      setLoi(e instanceof Error ? e.message : String(e));
    }
    setDang(false);
  }, [tep, trang, trangDau]);

  useEffect(() => { void veTrang(); }, [veTrang]);

  // Nạp ảnh trang một lần mỗi khi đổi trang
  useEffect(() => {
    if (!anhTrang) return;
    const img = new Image();
    img.onload = () => { anhRef.current = img; setAnhSan((x) => x + 1); };
    img.src = anhTrang;
  }, [anhTrang]);

  // Vẽ trang + vùng cắt + vùng che + nhãn lên canvas xem trước
  useEffect(() => {
    const cv = canvasRef.current;
    const img = anhRef.current;
    if (!cv || !img || !anhSan) return;
    if (cv.width !== img.width || cv.height !== img.height) { cv.width = img.width; cv.height = img.height; }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    veLop(ctx, che, nhan);
    const k = keo ? chuanKhung(keo.a, keo.b) : null;
    const vung = congCu === 'cat' && k ? k : cat;
    if (vung) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.rect(0, 0, cv.width, cv.height); ctx.rect(vung.x, vung.y, vung.w, vung.h); ctx.fill('evenodd');
      ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 3; ctx.strokeRect(vung.x, vung.y, vung.w, vung.h);
      ctx.restore();
    }
    if (congCu === 'che' && k) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(k.x, k.y, k.w, k.h); ctx.strokeStyle = '#b45309'; ctx.strokeRect(k.x, k.y, k.w, k.h); }
  }, [anhSan, cat, che, nhan, keo, congCu]);

  const diem = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  };

  const moFile = async (f?: File) => {
    if (!f) return;
    setDang(true); setLoi(null);
    try {
      const pdf = await moPdfLamAnh(await f.arrayBuffer());
      const t = { ten: f.name, pdf };
      PDF_DA_MO.set(`${mon}-${tap}`, t);
      setTep(t);
    } catch (e) {
      setLoi(`Không mở được file PDF: ${e instanceof Error ? e.message : String(e)}`);
    }
    setDang(false);
  };

  const chen = () => {
    const img = anhRef.current;
    if (!img || !cat || cat.w < 20 || cat.h < 20) { setLoi('Kéo chuột chọn vùng hình cần cắt trước.'); return; }
    const cv = document.createElement('canvas');
    cv.width = Math.round(cat.w); cv.height = Math.round(cat.h);
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.translate(-cat.x, -cat.y);
    ctx.drawImage(img, 0, 0);
    veLop(ctx, che, nhan);
    try {
      onXong(canvasCatSangHinh(cv, `SGK tr. ${trang}`, `Cắt từ SGK${tep ? ` (${tep.ten})` : ''}, tập ${tap}, trang ${trang}`));
    } catch (e) {
      setLoi(e instanceof Error ? e.message : String(e));
    }
  };

  const nhanTiep = String.fromCharCode(65 + nhan.length);
  const nut = (on: boolean) => `inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm ${on ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`;
  const o = 'rounded-md border border-slate-300 px-2 py-1 text-sm w-20';

  return (
    <div className="rounded-xl border border-sky-300 bg-sky-50/50 p-3 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-semibold text-sky-900 text-sm">Lấy hình từ sách giáo khoa</div>
          <div className="text-xs text-slate-600">File PDF chỉ mở trên máy thầy cô, không tải lên mạng. Hình chèn vào đề được chuyển đen trắng.</div>
        </div>
        <button type="button" aria-label="Đóng" className="p-1 rounded hover:bg-sky-100" onClick={onDong}><X className="w-4 h-4" /></button>
      </div>

      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="space-y-0.5"><span className="block text-xs text-slate-600">Tập</span>
          <select aria-label="Tập sách" className={o} value={tap} onChange={(e) => setTap(Number(e.target.value) as 1 | 2)}><option value={1}>Tập 1</option><option value={2}>Tập 2</option></select>
        </label>
        <label className="space-y-0.5"><span className="block text-xs text-slate-600">Trang sách</span>
          <input aria-label="Trang sách" type="number" min={1} className={o} value={trang} onChange={(e) => setTrang(Math.max(1, Number(e.target.value) || 1))} />
        </label>
        <label className="space-y-0.5" title="Trang 1 của sách nằm ở trang PDF số mấy (bìa, mục lục làm lệch trang)"><span className="block text-xs text-slate-600">Trang 1 ở trang PDF</span>
          <input aria-label="Trang 1 của sách ở trang PDF số" type="number" min={1} className={o} value={trangDau} onChange={(e) => setTrangDau(Math.max(1, Number(e.target.value) || 1))} />
        </label>
        <label className={`${nut(false)} cursor-pointer`}>
          {tep ? `Đổi file (${tep.ten.slice(0, 28)})` : `Mở file PDF SGK tập ${tap}`}
          <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => { void moFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {dang && <Loader2 className="w-4 h-4 animate-spin text-sky-700" />}
      </div>

      {loi && <div className="text-sm text-red-700">{loi}</div>}

      {tep && anhTrang && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={nut(congCu === 'cat')} onClick={() => setCongCu('cat')}><Crop className="w-4 h-4" /> Chọn vùng cắt</button>
            <button type="button" className={nut(congCu === 'che')} onClick={() => setCongCu('che')} title="Che tên trên lược đồ khi tên đó là đáp án"><Eraser className="w-4 h-4" /> Che chữ</button>
            <button type="button" className={nut(congCu === 'nhan')} onClick={() => setCongCu('nhan')}><Tag className="w-4 h-4" /> Ghi nhãn {nhanTiep}</button>
            <button type="button" className={nut(false)} disabled={!lichSu.length} onClick={() => { const cuoi = lichSu[lichSu.length - 1]; if (cuoi === 'che') setChe(che.slice(0, -1)); else setNhan(nhan.slice(0, -1)); setLichSu(lichSu.slice(0, -1)); }}><Undo2 className="w-4 h-4" /> Bỏ thao tác cuối</button>
          </div>
          <p className="text-xs text-slate-600">
            {congCu === 'cat' ? 'Kéo chuột quanh hình cần lấy.' : congCu === 'che' ? 'Kéo chuột lên chữ cần che (ví dụ tên vùng là đáp án).' : `Bấm vào chỗ cần đặt nhãn ${nhanTiep}.`}
          </p>
          <div className="max-h-[70vh] overflow-auto rounded-lg border border-slate-300 bg-white">
            <canvas
              ref={canvasRef}
              className="w-full touch-none cursor-crosshair"
              onPointerDown={(e) => {
                const p = diem(e);
                if (congCu === 'nhan') { setNhan([...nhan, { ...p, chu: nhanTiep }]); setLichSu([...lichSu, 'nhan']); return; }
                e.currentTarget.setPointerCapture(e.pointerId);
                setKeo({ a: p, b: p });
              }}
              onPointerMove={(e) => { if (keo) setKeo({ ...keo, b: diem(e) }); }}
              onPointerUp={() => {
                if (!keo) return;
                const k = chuanKhung(keo.a, keo.b);
                if (k.w > 8 && k.h > 8) { if (congCu === 'cat') setCat(k); else { setChe([...che, k]); setLichSu([...lichSu, 'che']); } }
                setKeo(null);
              }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="nut-tke text-sm" disabled={!cat} onClick={chen}>Chèn hình vào câu</button>
            <button type="button" className={nut(false)} onClick={onDong}>Hủy</button>
          </div>
        </>
      )}
    </div>
  );
}

/** Vẽ vùng che (nền trắng) và nhãn chữ (chữ đen đậm trên nền trắng) lên trang. */
function veLop(ctx: CanvasRenderingContext2D, che: Khung[], nhan: Nhan[]) {
  ctx.save();
  ctx.fillStyle = '#fff';
  for (const k of che) ctx.fillRect(k.x, k.y, k.w, k.h);
  const co = Math.max(28, Math.round(ctx.canvas.width / 45));
  ctx.font = `bold ${co}px "Times New Roman", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const n of nhan) {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(n.x, n.y, co * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#000';
    ctx.fillText(n.chu, n.x, n.y + 1);
  }
  ctx.restore();
}
