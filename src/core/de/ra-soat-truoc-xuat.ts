/**
 * ThayKhaiEdu - Tổng hợp rà soát trước khi xuất đề (hàm thuần, không gọi AI).
 *
 * Gom ba nguồn kiểm tra cho từng câu:
 * 1. Lệch ma trận / đặc tả (kiểm định cứng, lechTungCau).
 * 2. Cảnh báo chất lượng toàn đề (lộ đáp án, mâu thuẫn giả thiết... chat-luong-de).
 * 3. Đối chiếu SGK, SGV bằng AI (kết quả chỉ là gợi ý, thầy quyết định).
 *
 * Không chặn việc xuất: chỉ trả về danh sách để thầy xem và xác nhận.
 */

/** Bốn tiêu chí đối chiếu SGK: 'co' | 'khong' | 'khong_du_can_cu' (đúng như AI trả về). */
export interface DoiChieuRaSoat {
  trongPhamVi: string;
  khopSach: string;
  dapAnDung: string;
  chepNguyenSach: string;
}

export type MucRaSoat = 'DAT' | 'CAN_XEM' | 'CAN_SUA' | 'CHUA_DOI_CHIEU' | 'CHUA_DU_CAN_CU';

export interface DauVaoRaSoatCau {
  khoa: string;
  /** Nhãn câu hiển thị, ví dụ "Câu 3". */
  cau: string;
  /** Kết quả đối chiếu SGK của câu (nếu thầy đã đối chiếu). */
  doi?: DoiChieuRaSoat;
  /** Các dòng lệch ma trận / đặc tả của câu. */
  loiMatrix?: string[];
  /** Các cảnh báo chất lượng gắn với câu. */
  chatLuong?: string[];
}

export interface VanDeRaSoat {
  khoa: string;
  cau: string;
  mucDo: Exclude<MucRaSoat, 'DAT'>;
  lyDo: string[];
}

export interface TongHopRaSoat {
  tong: number;
  dat: number;
  canSua: number;
  canXem: number;
  chuaDoiChieu: number;
  chuaDuCanCu: number;
  /** Thầy cần đọc lại trước khi xuất (còn câu chưa đối chiếu hoặc có vấn đề). */
  coCanXacNhan: boolean;
  danhSach: VanDeRaSoat[];
}

/** Kết luận từng tiêu chí đối chiếu SGK → mức rà soát của câu. */
export function danhGiaDoiChieu(d: DoiChieuRaSoat): { mucDo: MucRaSoat; lyDo: string[] } {
  const canSua: string[] = [];
  const canXem: string[] = [];
  const chuaCanCu: string[] = [];

  const xet = (v: string, dat: string, khong: string) => {
    if (v === 'khong') canSua.push(khong);
    else if (v === 'khong_du_can_cu') chuaCanCu.push(dat);
  };
  xet(d.trongPhamVi, 'Trong phạm vi bài, trang đã học', 'Có thể nằm ngoài phạm vi bài, trang đã học');
  xet(d.khopSach, 'Khớp nội dung sách', 'Chưa khớp nội dung sách');
  xet(d.dapAnDung, 'Đáp án đúng theo sách', 'Đáp án chưa đúng theo sách');

  if (d.chepNguyenSach === 'co') canXem.push('Câu gần như chép nguyên bài tập trong sách');

  if (canSua.length) return { mucDo: 'CAN_SUA', lyDo: [...canSua, ...canXem] };
  if (canXem.length) return { mucDo: 'CAN_XEM', lyDo: canXem };
  if (chuaCanCu.length) return { mucDo: 'CHUA_DU_CAN_CU', lyDo: chuaCanCu.map((x) => `Chưa đủ căn cứ để kết luận: ${x.toLowerCase()}`) };
  return { mucDo: 'DAT', lyDo: [] };
}

/** Gom mọi nguồn kiểm tra theo từng câu, đếm số lượng và liệt kê những câu cần xem. */
export function tongHopRaSoat(dauVao: DauVaoRaSoatCau[]): TongHopRaSoat {
  const danhSach: VanDeRaSoat[] = [];
  const dem = { dat: 0, canSua: 0, canXem: 0, chuaDoiChieu: 0, chuaDuCanCu: 0 };

  for (const c of dauVao) {
    const lyDo: string[] = [];
    let mucDo: MucRaSoat;

    if (!c.doi) {
      mucDo = 'CHUA_DOI_CHIEU';
      lyDo.push('Chưa đối chiếu SGK');
    } else {
      const kq = danhGiaDoiChieu(c.doi);
      mucDo = kq.mucDo;
      lyDo.push(...kq.lyDo);
    }

    // Lệch ma trận / đặc tả là lỗi cứng: luôn coi là cần sửa
    if (c.loiMatrix?.length) {
      mucDo = 'CAN_SUA';
      lyDo.unshift(...c.loiMatrix);
    }
    // Cảnh báo chất lượng (lộ đáp án, mâu thuẫn...) nâng câu đang "đạt" lên "cần xem"
    if (c.chatLuong?.length) {
      if (mucDo === 'DAT') mucDo = 'CAN_XEM';
      lyDo.push(...c.chatLuong);
    }

    if (mucDo === 'DAT') dem.dat++;
    else if (mucDo === 'CAN_SUA') dem.canSua++;
    else if (mucDo === 'CAN_XEM') dem.canXem++;
    else if (mucDo === 'CHUA_DOI_CHIEU') dem.chuaDoiChieu++;
    else dem.chuaDuCanCu++;

    if (mucDo !== 'DAT') danhSach.push({ khoa: c.khoa, cau: c.cau, mucDo, lyDo: [...new Set(lyDo)] });
  }

  const coCanXacNhan = danhSach.length > 0;
  return { tong: dauVao.length, ...dem, coCanXacNhan, danhSach };
}

/** Dòng tóm tắt một câu để hiển thị ngắn gọn. */
export function tomTatRaSoat(tong: TongHopRaSoat): string {
  if (tong.tong === 0) return 'Chưa có câu nào để rà soát.';
  if (!tong.coCanXacNhan) return `Cả ${tong.tong} câu đều đã đối chiếu và không có vấn đề cần sửa.`;
  const phan: string[] = [];
  if (tong.canSua) phan.push(`${tong.canSua} câu cần sửa`);
  if (tong.canXem) phan.push(`${tong.canXem} câu cần xem lại`);
  if (tong.chuaDuCanCu) phan.push(`${tong.chuaDuCanCu} câu chưa đủ căn cứ trong sách`);
  if (tong.chuaDoiChieu) phan.push(`${tong.chuaDoiChieu} câu chưa đối chiếu SGK`);
  return `${phan.join(', ')}. Thầy xem lại trước khi xuất hoặc gửi duyệt.`;
}
