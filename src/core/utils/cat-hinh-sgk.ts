/**
 * Cắt hình từ ảnh trang SGK (chạy ở trình duyệt): vùng cắt, vùng che trắng, nhãn A, B, C…
 * Dùng chung cho AI tự lấy hình và công cụ thầy cắt tay.
 */
import type { HinhCau } from '@/core/de/de';
import { canvasCatSangHinh } from '@/core/utils/anh-de';

export type KhungPx = { x: number; y: number; w: number; h: number };
export type NhanPx = { x: number; y: number; chu: string };

/** Vẽ vùng che (nền trắng) và nhãn chữ (chữ đen đậm trong vòng tròn trắng) lên trang. */
export function veLopCheVaNhan(ctx: CanvasRenderingContext2D, che: KhungPx[], nhan: NhanPx[], coChu?: number) {
  ctx.save();
  ctx.fillStyle = '#fff';
  for (const k of che) ctx.fillRect(k.x, k.y, k.w, k.h);
  const co = coChu ?? Math.max(28, Math.round(ctx.canvas.width / 45));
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

/** Cắt vùng `cat` từ ảnh trang, áp che và nhãn, đổi thành hình đen trắng của câu. */
export function catTuAnhTrang(img: CanvasImageSource & { width: number; height: number }, cat: KhungPx, che: KhungPx[], nhan: NhanPx[], trang: number, moTa: string, coChu?: number): HinhCau {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(cat.w));
  cv.height = Math.max(1, Math.round(cat.h));
  const ctx = cv.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không xử lí được ảnh.');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.translate(-cat.x, -cat.y);
  ctx.drawImage(img, 0, 0);
  veLopCheVaNhan(ctx, che, nhan, coChu ?? Math.max(28, Math.round(img.width / 45)));
  return canvasCatSangHinh(cv, `SGK tr. ${trang}`, moTa);
}

/** Toạ độ thang 0–1000 → điểm ảnh; nới vùng cắt thêm 1,5% mỗi phía cho khỏi cắt sát. */
export function khungTuThang(k: [number, number, number, number], rong: number, cao: number, noi = 0): KhungPx {
  const x0 = Math.max(0, (k[0] / 1000 - noi) * rong), y0 = Math.max(0, (k[1] / 1000 - noi) * cao);
  const x1 = Math.min(rong, (k[2] / 1000 + noi) * rong), y1 = Math.min(cao, (k[3] / 1000 + noi) * cao);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Kết quả AI tìm hình (ảnh trang base64 + toạ độ) → hình của câu. */
export async function hinhTuKetQuaTim(kq: { anh: string; trang: number; khung: [number, number, number, number]; che: [number, number, number, number][]; nhan: { x: number; y: number; chu: string }[]; lyDo?: string }): Promise<HinhCau> {
  const img = new Image();
  await new Promise<void>((ok, loi) => { img.onload = () => ok(); img.onerror = () => loi(new Error('Không mở được ảnh trang sách.')); img.src = `data:image/jpeg;base64,${kq.anh}`; });
  const { width: rong, height: cao } = img;
  return catTuAnhTrang(
    img,
    khungTuThang(kq.khung, rong, cao, 0.015),
    kq.che.map((c) => khungTuThang(c, rong, cao)),
    kq.nhan.map((n) => ({ x: (n.x / 1000) * rong, y: (n.y / 1000) * cao, chu: n.chu })),
    kq.trang,
    `AI chọn từ SGK trang ${kq.trang}${kq.lyDo ? `: ${kq.lyDo}` : ''}`,
  );
}
