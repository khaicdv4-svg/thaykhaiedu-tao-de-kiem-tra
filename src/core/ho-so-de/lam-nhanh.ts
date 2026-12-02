/**
 * Tạo đề nhanh (cải tiến 01/12/2026): bấm một nút ở bước 1, app tự đi bước 2 → 3 → 4.
 *  - Bước 2: gợi ý YCCĐ cho câu còn trống, tự kiểm tra, không lỗi thì lưu và sang bước 3.
 *  - Bước 3: tự tạo đặc tả, tự điền bài, tuần, trang theo PPCT; không lỗi thì lưu và sang bước 4.
 *  - Bước 4: dựng khung đề, AI soạn các câu còn trống rồi mở bản Xem đề.
 * Gặp lỗi ở bước nào thì dừng ngay ở bước đó, báo chỗ cần thầy cô quyết; bấm lại nút ở bước 1 để chạy tiếp.
 * Cờ lưu theo phiên trình duyệt (sessionStorage), riêng từng môn × kì, tự hết hạn sau 30 phút.
 */

export type BuocLamNhanh = 'MA_TRAN' | 'DAC_TA' | 'TAO_DE';

interface CoLamNhanh { buoc: BuocLamNhanh; batDau: number }

const HET_HAN_MS = 30 * 60 * 1000;
const khoa = (mon: string, ky: string) => `thaykhaiedu.lamNhanh.${mon}.${ky}`;
/** Sự kiện báo cờ đổi, để thanh tiến độ cập nhật */
export const SU_KIEN_LAM_NHANH = 'tke-lam-nhanh';

export const TEN_BUOC_LAM_NHANH: Record<BuocLamNhanh, string> = {
  MA_TRAN: 'Bước 2. Ma trận riêng',
  DAC_TA: 'Bước 3. Bản đặc tả',
  TAO_DE: 'Bước 4. AI soạn đề',
};

/** Đọc cờ từ chuỗi lưu (hàm thuần, dùng cho kiểm thử). */
export function docCoTuChuoi(s: string | null, bayGio = Date.now()): CoLamNhanh | null {
  if (!s) return null;
  try {
    const c = JSON.parse(s) as Partial<CoLamNhanh>;
    if (!c || (c.buoc !== 'MA_TRAN' && c.buoc !== 'DAC_TA' && c.buoc !== 'TAO_DE') || typeof c.batDau !== 'number') return null;
    if (bayGio - c.batDau > HET_HAN_MS) return null;
    return { buoc: c.buoc, batDau: c.batDau };
  } catch {
    return null;
  }
}

function phat() {
  try { window.dispatchEvent(new Event(SU_KIEN_LAM_NHANH)); } catch { /* không có window */ }
}

/** Đang chạy tạo đề nhanh và đã tới đúng bước này chưa. */
export function dangLamNhanh(mon: string, ky: string, buoc: BuocLamNhanh): boolean {
  if (typeof window === 'undefined') return false;
  try { return docCoTuChuoi(window.sessionStorage.getItem(khoa(mon, ky)))?.buoc === buoc; } catch { return false; }
}

export function buocLamNhanh(mon: string, ky: string): BuocLamNhanh | null {
  if (typeof window === 'undefined') return null;
  try { return docCoTuChuoi(window.sessionStorage.getItem(khoa(mon, ky)))?.buoc ?? null; } catch { return null; }
}

export function datLamNhanh(mon: string, ky: string, buoc: BuocLamNhanh): void {
  if (typeof window === 'undefined') return;
  try {
    const cu = docCoTuChuoi(window.sessionStorage.getItem(khoa(mon, ky)));
    window.sessionStorage.setItem(khoa(mon, ky), JSON.stringify({ buoc, batDau: cu?.batDau ?? Date.now() }));
  } catch { /* trình duyệt chặn lưu: chạy tay như cũ */ }
  phat();
}

export function dungLamNhanh(mon: string, ky: string): void {
  if (typeof window === 'undefined') return;
  try { window.sessionStorage.removeItem(khoa(mon, ky)); } catch { /* bỏ qua */ }
  phat();
}

/**
 * Các giai đoạn người dùng thấy khi tạo đề nhanh (cải tiến 02/12/2026).
 * Cờ lưu vẫn chỉ có 3 bước (MA_TRAN, DAC_TA, TAO_DE); bước 4 được chia nhỏ để hiển thị: AI soạn câu → đối chiếu SGK → mở Xem đề.
 */
export type GiaiDoanLamNhanh = 'MA_TRAN' | 'DAC_TA' | 'SOAN' | 'DOI_CHIEU' | 'XEM';

export const GIAI_DOAN_LAM_NHANH: { ma: GiaiDoanLamNhanh; ten: string; moTa: string }[] = [
  { ma: 'MA_TRAN', ten: 'Ma trận riêng', moTa: 'Lấy ma trận chung của tổ, gợi ý YCCĐ cho câu còn trống, kiểm tra số câu, số điểm rồi lưu.' },
  { ma: 'DAC_TA', ten: 'Bản đặc tả', moTa: 'Ghép từng câu với bài học, tuần, trang SGK theo phân phối chương trình rồi lưu.' },
  { ma: 'SOAN', ten: 'AI soạn câu', moTa: 'Soạn đề bài, phương án, đáp án và hướng dẫn chấm cho từng câu theo đặc tả.' },
  { ma: 'DOI_CHIEU', ten: 'Đối chiếu SGK', moTa: 'So từng câu với SGK, YCCĐ và phạm vi đã học. Câu lệch được đánh dấu, app không tự sửa.' },
  { ma: 'XEM', ten: 'Xem đề', moTa: 'Mở bản xem trước để thầy cô đọc lại, sửa câu được đánh dấu rồi xuất Word.' },
];

/** Bước lưu trong cờ → giai đoạn hiển thị mặc định. */
export function giaiDoanTuBuoc(buoc: BuocLamNhanh): GiaiDoanLamNhanh {
  return buoc === 'TAO_DE' ? 'SOAN' : buoc;
}
