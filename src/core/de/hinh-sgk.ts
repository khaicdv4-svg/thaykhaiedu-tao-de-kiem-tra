/**
 * ThayKhaiEdu - Quy định của tổ về hình minh họa trong đề (hàm thuần).
 *
 * 1. Ưu tiên hình lấy từ sách giáo khoa; không có mới để AI vẽ.
 * 2. Bản đồ, lược đồ (lãnh thổ Việt Nam, các vùng, tỉnh) AI TUYỆT ĐỐI không vẽ: bản đồ quốc gia là vấn đề
 *    nhạy cảm, vẽ sai hình dáng hoặc thiếu quần đảo Hoàng Sa, Trường Sa là sai nghiêm trọng.
 *    Chỉ dùng lược đồ, bản đồ in trong SGK (thầy cắt từ trang sách) hoặc bản đồ chính thức thầy tự chèn.
 */

const BAN_DO = /bản\s*đồ|lược\s*đồ|ban\s*do|luoc\s*do/i;

/** Câu hoặc mô tả hình cần bản đồ, lược đồ (kiểu LUOC_DO hoặc nhắc tới bản đồ, lược đồ). */
export function laHinhBanDo(p: { kieu?: string | null; moTa?: string | null; deBai?: string | null }): boolean {
  if (p.kieu === 'LUOC_DO') return true;
  return BAN_DO.test(`${p.moTa ?? ''} ${(p.deBai ?? '').replace(/\[Hình\s*\d+\]/gi, '')}`);
}

export const LY_DO_KHONG_VE_BAN_DO =
  'Bản đồ, lược đồ không để AI vẽ (dễ sai hình dáng lãnh thổ, thiếu Hoàng Sa, Trường Sa). Thầy cô bấm "Lấy hình từ SGK" để cắt lược đồ trong sách';

/** Hình do AI vẽ (svgSangHinh đặt tên "AI vẽ"). */
export function laHinhAIVe(h: { ten?: string; chuThich?: string }): boolean {
  return h.ten === 'AI vẽ';
}

/** Số trang SGK đầu tiên ghi trong ô "Trang SGK" của đặc tả: "tr. 45–47", "Trang 45, 46", "45" → 45. */
export function trangSgkDauTien(trangSgk: string | null | undefined): number | null {
  const m = (trangSgk ?? '').match(/\d+/);
  if (!m) return null;
  const n = Number(m[0]);
  return n > 0 && n < 1000 ? n : null;
}

/** Tập sách theo tuần (tuần 1–18 tập 1, sau đó tập 2), khi đặc tả không ghi tập. */
export function tapTheoTuan(tuan: number | null | undefined): 1 | 2 {
  return (tuan ?? 0) > 18 ? 2 : 1;
}

/** Trang PDF tương ứng trang sách: trang 1 của sách nằm ở trang PDF số trangDauPdf. */
export function trangPdfCuaTrangSach(trangSach: number, trangDauPdf: number | null | undefined): number {
  return trangSach + Math.max(1, trangDauPdf ?? 1) - 1;
}
