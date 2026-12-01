/**
 * ThayKhaiEdu - Quyết định khi nào câu hỏi cần hình minh họa theo ngữ cảnh giáo dục.
 *
 * Phép thử cốt lõi: "Nếu bỏ hình, học sinh có còn thực hiện đúng thao tác mà YCCĐ muốn đánh giá không?"
 * Không đặt chỉ tiêu số lượng hoặc tỉ lệ câu phải có hình.
 */

import type { KieuHinhKem, VaiTroHinh } from '@/core/dac-ta/dac-ta';
import type { DangCau, MucDo } from '@/types/matrix-template';

export interface NguCanhQuyetDinhHinh {
  lop: number;
  maMon: string;
  yccd: string;
  muc: MucDo;
  deBai?: string;
  dang?: DangCau | null;
  hinhKem?: KieuHinhKem;
}

export interface QuyetDinhHinh {
  vaiTro: VaiTroHinh;
  kieuHinh: KieuHinhKem;
  lyDo: string;
  goiYThietKe: string;
  canhBaoLoDapAn?: string;
}

const chuan = (s: string) => s.normalize('NFC').toLowerCase().trim();

/** Quyết định một trong ba trường hợp: hình bắt buộc, hình hỗ trợ, hay chỉ dùng văn bản. */
export function quyetDinhHinhTheoNguCanh(ctx: NguCanhQuyetDinhHinh): QuyetDinhHinh {
  const text = chuan(`${ctx.yccd} ${ctx.deBai ?? ''}`);
  const lop = ctx.lop >= 1 && ctx.lop <= 5 ? ctx.lop : 4;
  const goiYTheoTuoi =
    lop <= 3
      ? 'Lớp 1–3: dùng vật quen thuộc, đường nét rõ, ít chi tiết cạnh tranh, nhãn ngắn A, B, C.'
      : 'Lớp 4–5: có thể dùng hình so sánh, sơ đồ, bảng, biểu đồ hoặc lược đồ nếu học sinh đã học cách đọc.';

  // Nếu giáo viên đã chọn kiểu hình cụ thể ở đặc tả
  if (ctx.hinhKem && ctx.hinhKem !== 'KHONG') {
    const batBuoc =
      ctx.hinhKem === 'PHUONG_AN' ||
      ctx.hinhKem === 'BIEU_DO' ||
      ctx.hinhKem === 'BANG' ||
      ctx.hinhKem === 'TIA_SO' ||
      /quan sát|nhận dạng|nhận biết|so sánh.*hình|đọc.*(sơ đồ|biểu đồ|bản đồ|lược đồ|bảng)|dụng cụ a|hình [a-d1-4]/i.test(text);
    const canhBaoLo =
      (ctx.dang === 'SAP_XEP' || /trình tự|thứ tự|các bước/i.test(text)) && /sơ đồ|quy trình/i.test(text)
        ? 'Tránh vẽ sẵn số thứ tự 1, 2, 3… trong tranh nếu mục tiêu là kiểm tra học sinh nhớ trình tự.'
        : undefined;
    return {
      vaiTro: batBuoc ? 'BAT_BUOC' : 'HO_TRO',
      kieuHinh: ctx.hinhKem,
      lyDo: batBuoc
        ? 'Nếu bỏ hình, học sinh không có dữ kiện để quan sát, nhận dạng hoặc đọc số liệu theo YCCĐ.'
        : 'Hình hỗ trợ học sinh hiểu tình huống hoặc giảm lượng chữ, không thay đổi yêu cầu đánh giá.',
      goiYThietKe: `${goiYTheoTuoi} Dùng nhãn trung tính A, B, C…; không dùng màu làm dấu hiệu duy nhất khi in đen trắng.`,
      ...(canhBaoLo ? { canhBaoLoDapAn: canhBaoLo } : {}),
    };
  }

  // Tự động suy luận từ YCCĐ + đề bài
  if (/biểu đồ/i.test(text)) {
    return {
      vaiTro: 'BAT_BUOC',
      kieuHinh: 'BIEU_DO',
      lyDo: 'YCCĐ yêu cầu đọc hoặc khai thác biểu đồ; bỏ hình sẽ không thực hiện được thao tác.',
      goiYThietKe: `${goiYTheoTuoi} Số liệu và nhãn trục phải dựng chính xác từ dữ liệu nguồn.`,
    };
  }
  if (/tia số/i.test(text)) {
    return {
      vaiTro: 'BAT_BUOC',
      kieuHinh: 'TIA_SO',
      lyDo: 'Câu hỏi gắn với vị trí/vạch chia trên tia số.',
      goiYThietKe: goiYTheoTuoi,
    };
  }
  if (/lược đồ|bản đồ|sơ đồ/i.test(text) && /đọc|xác định|chỉ ra|quan sát/i.test(text)) {
    return {
      vaiTro: 'BAT_BUOC',
      kieuHinh: 'SO_DO',
      lyDo: 'Học sinh phải quan sát sơ đồ/lược đồ để trả lời.',
      goiYThietKe: `${goiYTheoTuoi} Lược đồ vẽ đơn giản, đúng vị trí tương đối; câu hỏi không dựa vào đường biên giới chi tiết.`,
    };
  }
  if (/quan sát|nhận dạng|hình bên|hình dưới đây|hai dụng cụ|dụng cụ a và b/i.test(text)) {
    return {
      vaiTro: 'BAT_BUOC',
      kieuHinh: 'MINH_HOA',
      lyDo: 'Nếu bỏ hình, học sinh không thực hiện được thao tác quan sát/nhận dạng mà YCCĐ yêu cầu.',
      goiYThietKe: `${goiYTheoTuoi} Dùng nhãn trung tính A, B, C…; cùng tỉ lệ nếu so sánh kích thước.`,
    };
  }
  if (/tình huống|kể một câu chuyện/i.test(text) && lop <= 3) {
    return {
      vaiTro: 'HO_TRO',
      kieuHinh: 'MINH_HOA',
      lyDo: 'Hình hỗ trợ học sinh lớp 1–3 nắm tình huống nhanh hơn, giảm lượng chữ.',
      goiYThietKe: goiYTheoTuoi,
    };
  }

  return {
    vaiTro: 'KHONG',
    kieuHinh: 'KHONG',
    lyDo: 'Câu chữ đã đủ rõ để học sinh thực hiện đúng thao tác của YCCĐ.',
    goiYThietKe: 'Không cần chèn hình.',
  };
}
