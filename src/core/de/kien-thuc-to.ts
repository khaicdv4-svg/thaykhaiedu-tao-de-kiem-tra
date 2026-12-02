/**
 * Kiến thức chuyên môn của tổ khối 4 (TH Trần Văn Ơn) chuyển từ hai skill soạn đề của Claude
 * (de-kiem-tra-dinh-ki-k4 cập nhật 29/11/2026, de-tieng-viet-k4) vào lời nhắc AI của app (01/12/2026).
 *
 * Mục đích: AI của app soạn từng câu như khi Claude dùng skill: đúng vai trò của câu trong khung đề của tổ,
 * hướng dẫn chấm đúng kiểu tổ dùng, và tự biết lúc nào cần hình, hình gì, đặt ở đâu.
 *
 * Chỉ áp cho khối 4. Khung đề theo số câu là "khung hiện hành của tổ": YCCĐ, mức, điểm trong đặc tả vẫn là gốc;
 * khung khác đặc tả thì theo đặc tả. Tổ đổi khung thì sửa ở file này (hoặc ghi quy định riêng ở Bộ não).
 */

type Ky = 'GIUA_HK1' | 'CUOI_HK1' | 'GIUA_HK2' | 'CUOI_NAM' | string | null | undefined;

export interface CauKhung {
  maMon?: string | null;
  ky?: Ky;
  /** Số câu trong đề ("7", "12"). */
  cau?: string | null;
  muc: number;
  hinhThuc: string;
  dang?: string | null;
  diem: number;
  yNho?: string[] | null;
  khoi?: number;
  /** Tiếng Việt: câu thuộc phần nào (đọc hiểu, viết, đọc thành tiếng). */
  phanTV?: 'docHieu' | 'viet' | 'thanhTieng' | null;
}

const fmt = (x: number) => String(x).replace('.', ',');
const soCau = (c: CauKhung) => (c.cau && /^\d+$/.test(c.cau) ? Number(c.cau) : null);
const laKhoi4 = (c: CauKhung) => (c.khoi ?? 4) === 4;
const laMonBaTo = (m?: string | null) => m === 'KHOA_HOC' || m === 'LS_DL' || m === 'CONG_NGHE';

// ---------------------------------------------------------------------------------------------------------------
// 1. Vai trò của câu trong khung đề của tổ
// ---------------------------------------------------------------------------------------------------------------

function khungToan(c: CauKhung): string[] {
  const n = soCau(c);
  const ds: string[] = [];
  if (n !== null && n >= 1 && n <= 6) ds.push('Câu trắc nghiệm 0,5 điểm của Phần I: một câu hỏi, đủ 4 phương án, phương án nhiễu là lỗi học sinh hay mắc (đọc sai hàng, nhầm lớp, quên nhớ, nhầm đơn vị).');
  if (n === 7) ds.push('Câu 7 (khung của tổ): dạng ĐỔI ĐƠN VỊ ĐO (điền vào chỗ chấm), KHÔNG phải bài toán có lời văn. Các ý ngắn cùng dạng viết mỗi ý một dòng "… = ……… đơn vị"; chỗ chấm đủ dài để học sinh viết đáp số ngay tại chỗ, không thêm dòng kẻ trả lời.');
  if (n === 8) ds.push('Câu 8 (khung của tổ): ĐẶT TÍNH RỒI TÍNH, đủ các ý a), b), c), d) như ma trận, mỗi ý 0,5 điểm. Câu gắn nhiều YCCĐ thì chia ý theo các YCCĐ (ví dụ a, b cộng trừ; c, d nhân chia). Tự đếm số lượt nhớ từng phép tính cho đúng giới hạn của kì.');
  if (n === 9) ds.push(c.ky === 'GIUA_HK1'
    ? 'Câu 9 (khung của tổ, giữa HKI): số chẵn, số lẻ.'
    : 'Câu 9 (khung của tổ): tính nhẩm hoặc tính thuận tiện (dùng tính chất giao hoán, kết hợp), số liệu chọn để nhóm được tròn chục, tròn trăm.');
  if (n === 10) ds.push('Câu 10 (khung của tổ): biểu thức (tính giá trị biểu thức, biểu thức chứa chữ). Viết dấu × và :, ngoặc không có khoảng trắng bên trong.');
  if (n === 11) ds.push(`Câu 11 (khung của tổ): BÀI TOÁN CÓ LỜI VĂN Mức 3, ${fmt(c.diem)} điểm, giải bằng ba phép tính, mỗi phép tính đúng 0,5 điểm. Tình huống thực tế mới, số liệu đúng tầm của kì (không dùng số một, hai chữ số). Đáp án trình bày từng dòng: câu lời giải, rồi phép tính, cuối cùng "Đáp số: …".`);
  if (n === 12) ds.push([
    'Câu 12 (khung của tổ): THỰC HÀNH, TRẢI NGHIỆM, Mức 3, trả lời ngắn (một kết quả).',
    'Tình huống gần gũi, có thật trong lớp, trong trường (ví dụ bảng "Lớp học hạnh phúc" lớp nào cũng có, dài khoảng 2 m; bồn hoa, sân trường, kệ sách); số đo hợp với vật thật.',
    'Vừa sức: khoảng 2 bước suy luận (ví dụ tính diện tích hình chữ nhật rồi đổi m² ra dm²); không dồn 3–4 bước vào câu 0,5 điểm; tránh dạng lát gạch, dán kín phải đổi đơn vị rồi chia.',
    c.ky === 'CUOI_HK1' ? 'Cuối HKI: gắn với hình học và đo lường, không lặp tiền tệ (giữa HKI đã kiểm tra tiền tệ).' : '',
    'Đề bài kết thúc bằng dòng "Trả lời: …………".',
  ].filter(Boolean).join(' '));
  return ds;
}

function khungBaMon(c: CauKhung): string[] {
  const ds = [
    'Môn Khoa học, Lịch sử và Địa lí, Công nghệ: câu hỏi gắn với tình huống, đồ vật, hiện tượng học sinh gặp hằng ngày; tên bài, thuật ngữ theo SGK Kết nối tri thức bản 2026–2027; không lấy nội dung bài Ôn tập làm căn cứ.',
  ];
  if (c.hinhThuc === 'TN') {
    ds.push(c.dang
      ? `Giữ đúng dạng ${c.dang} mà ma trận ghi.`
      : 'Trắc nghiệm của ba môn này nên phong phú (nhiều lựa chọn A–D, Đúng/Sai, nối, điền từ có từ cho sẵn kèm từ nhiễu); câu này ma trận chưa ghi dạng thì soạn dạng nhiều lựa chọn A–D, đủ 4 phương án.');
  } else {
    ds.push('Tự luận ngắn: câu "nêu hai …" thì mỗi ý 0,5 điểm; câu Mức 3 là tình huống thực tế mới (lời khuyên, cách xử lí, việc làm, nhận xét), học sinh trả lời bằng 1–2 câu.');
  }
  if (c.maMon === 'LS_DL') ds.push('Lịch sử và Địa lí: số liệu, địa danh, sự kiện phải đúng SGK bản 2026–2027 (môn có chỉnh lí, bổ sung); không tự đưa số liệu ngoài sách.');
  return ds;
}

/** Vai trò từng câu Đọc hiểu (đề mẫu của tổ, skill de-tieng-viet-k4 mục 3). */
function khungDocHieu(c: CauKhung): string[] {
  const n = soCau(c);
  const theoCau: Record<number, string> = {
    1: 'Câu 1–4 (Mức 1): hỏi chi tiết, nội dung có sẵn trong bài đọc; 4 phương án, phương án đúng diễn đạt lại ý trong bài, phương án nhiễu là chi tiết có thật trong bài nhưng không trả lời đúng câu hỏi.',
    5: 'Câu 5 (Mức 2, tự luận ngắn): điều tác giả muốn nhắn nhủ hoặc ý chính của bài, ví dụ "Qua câu chuyện …, em hiểu tác giả muốn nhắn nhủ điều gì?". Chấm 0,5 + 0,5 theo ý.',
    6: 'Câu 6 (Mức 2, tự luận ngắn): nhân vật, trình tự, nguyên nhân – kết quả, ví dụ "Vì sao …?", "… là người như thế nào? Chi tiết nào giúp em nhận ra?". Với văn bản thông tin: đặc điểm, bố cục. Chấm 0,5 + 0,5.',
    7: 'Câu 7 (Mức 3): liên hệ, ứng xử, ví dụ "Nếu em ở trong tình huống như nhân vật, em sẽ làm gì? Vì sao?". Chấm: nêu cách ứng xử phù hợp 0,5 điểm, giải thích lí do 0,5 điểm.',
    8: 'Câu 8 (Mức 1, trắc nghiệm): vốn từ theo chủ điểm (nghĩa của từ trong bài, từ chỉ đức tính, từ gần nghĩa, yếu tố Hán Việt).',
    9: 'Câu 9 (Mức 1, trắc nghiệm): nghĩa của thành ngữ, tục ngữ gần với chủ điểm hoặc nội dung bài.',
    10: 'Câu 10 (Mức 2): ngữ pháp của kì, MỘT yêu cầu (ví dụ chỉ tìm tính từ trong câu cho sẵn, hoặc chỉ đặt câu), không gộp hai yêu cầu, không chia a), b) nếu ma trận không ghi.',
    11: 'Câu 11 (Mức 3): hoạt động giao tiếp của kì: viết 2–3 câu theo tình huống, hoặc viết câu có biện pháp đã học (nhân hoá). Chấm: viết đủ 2–3 câu đúng yêu cầu 1 điểm, một câu 0,5 điểm.',
  };
  const kienThuc: Record<string, string> = {
    GIUA_HK1: 'Kiến thức Tiếng Việt giữa HKI: danh từ (chung, riêng), động từ; câu chủ đề của đoạn văn; vốn từ, thành ngữ, từ Hán Việt; từ điển.',
    CUOI_HK1: 'Kiến thức Tiếng Việt cuối HKI: tính từ; dấu gạch ngang; biện pháp nhân hoá; vốn từ, thành ngữ, từ Hán Việt.',
    GIUA_HK2: 'Kiến thức Tiếng Việt giữa HKII: câu, hai thành phần chính; trạng ngữ (thời gian, nơi chốn, nguyên nhân, mục đích); vốn từ, thành ngữ, từ Hán Việt.',
    CUOI_NAM: 'Kiến thức Tiếng Việt cuối năm: dấu ngoặc kép, dấu ngoặc đơn; trạng ngữ (thêm phương tiện); lựa chọn từ ngữ; được hỏi cả kiến thức học kì I (danh từ, động từ, tính từ, nhân hoá, dấu gạch ngang).',
  };
  const ds: string[] = [];
  if (n !== null) {
    const k = n >= 1 && n <= 4 ? 1 : n;
    if (theoCau[k]) ds.push(theoCau[k]);
  }
  if (n !== null && n >= 8 && c.ky && kienThuc[c.ky]) ds.push(kienThuc[c.ky]);
  ds.push('Câu hỏi dựa vào bài đọc của đề; từ ngữ, câu văn trích để hỏi phải có thật trong bài đọc.');
  return ds;
}

/** Khung vai trò của câu theo môn và số câu. Rỗng khi không phải khối 4. */
export function khungCauCuaTo(c: CauKhung): string {
  if (!laKhoi4(c)) return '';
  let ds: string[] = [];
  if (c.maMon === 'TOAN') ds = khungToan(c);
  else if (laMonBaTo(c.maMon)) ds = khungBaMon(c);
  else if (c.maMon === 'TIENG_VIET' && c.phanTV === 'docHieu') ds = khungDocHieu(c);
  if (!ds.length) return '';
  return `VAI TRÒ CỦA CÂU TRONG KHUNG ĐỀ CỦA TỔ (YCCĐ, mức, điểm trong đặc tả vẫn là gốc; khung khác đặc tả thì theo đặc tả):\n- ${ds.join('\n- ')}`;
}

// ---------------------------------------------------------------------------------------------------------------
// 2. Hướng dẫn chấm theo cách của tổ
// ---------------------------------------------------------------------------------------------------------------

export function quyTacHuongDanCham(c: CauKhung): string {
  if (c.hinhThuc !== 'TL' && c.dang !== 'DS' && c.dang !== 'NOI') return '';
  const ds = [
    `Tổng điểm các ý bằng đúng ${fmt(c.diem)} điểm; điểm nhỏ nhất 0,5 (không chia 0,25).`,
    'Viết mỗi ý chấm MỘT DÒNG, bắt đầu bằng "- " và kết thúc bằng số điểm, ví dụ "- Nêu được …: 0,5 điểm." Không viết cả hướng dẫn chấm thành một đoạn liền; không ghi các trường hợp chấm phụ rườm rà.',
  ];
  if (c.maMon === 'TOAN') {
    ds.push('Toán: chia điểm theo từng phép tính hoặc bước giải, MỖI BƯỚC MỘT DÒNG có điểm riêng, ví dụ "- Lời giải và phép tính tìm số lớn đúng: 0,5 điểm." rồi "- Lời giải và phép tính tìm số bé đúng: 0,5 điểm." Không gộp thành "Mỗi … được 0,5 điểm" (người chấm và app không biết có mấy bước). Ghi cách cho điểm, KHÔNG diễn giải từng bước cộng, nhớ. Bài giải có lời văn: thêm dòng "- Thiếu đáp số hoặc sai đơn vị: trừ chung 0,5 điểm."');
  } else if (c.dang === 'DS' || c.dang === 'NOI') {
    ds.push('Câu Đúng/Sai hoặc nối 4 ý, 1 điểm: đúng 4 ý 1 điểm; đúng 2–3 ý 0,5 điểm; đúng 0–1 ý 0 điểm.');
  } else {
    ds.push('Sau các dòng điểm, viết "Gợi ý: …" gồm 1–2 câu trả lời hoàn chỉnh, tự nhiên như học sinh lớp 4 viết, có đủ từ, cụm từ cần có để cho điểm (không liệt kê từ khoá trống).');
    ds.push(c.muc >= 3
      ? 'Câu này là câu mở Mức 3: được thêm một dòng "Hoặc: …" nêu một cách trả lời khác cũng đúng.'
      : 'Không thêm "Hoặc:" (chỉ câu Mức 3 thật sự mở mới thêm), không viết Cách 1, Cách 2.');
  }
  return `CÁCH VIẾT HƯỚNG DẪN CHẤM (quy định của tổ):\n- ${ds.join('\n- ')}`;
}

// ---------------------------------------------------------------------------------------------------------------
// 3. Khi nào chèn hình, hình gì
// ---------------------------------------------------------------------------------------------------------------

export type MucCanHinh = 'BAT_BUOC' | 'HO_TRO' | 'KHONG';

/** Hướng dẫn AI tự quyết định hình cho câu (khi đặc tả chưa yêu cầu hình). */
export function quyTacHinh(c: CauKhung): string {
  if (c.maMon === 'TIENG_VIET') return 'HÌNH: môn Tiếng Việt không chèn hình. Trả "hinh": {"can": "KHONG"}.';
  const n = soCau(c);
  const chung = [
    'Phép thử: bỏ hình đi, học sinh có còn làm đúng việc mà YCCĐ cần đánh giá không? Không còn làm được thì hình BAT_BUOC; hình giúp hiểu tình huống nhanh hơn, bớt chữ thì HO_TRO; câu chữ đã đủ thì KHONG.',
    'Hình phải phục vụ câu hỏi, KHÔNG để trang trí (không nhân vật hoạt hình, tranh nền, khung màu). Hình không được lộ đáp án: không ghi tên đáp án lên hình, dùng nhãn trung tính A, B, C, D hoặc 1, 2, 3; câu hỏi trình tự thì không đánh số bước trên hình.',
    'Hình nét đen trên nền trắng (đề in trắng đen), đơn giản, một hình mỗi câu. Số đo, số liệu ghi trên hình phải khớp đề bài và đáp án.',
    'Hình minh họa ưu tiên lấy từ SGK: nếu SGK có hình phù hợp (tranh, ảnh, sơ đồ, lược đồ) thì "moTa" ghi "Lấy từ SGK: <tên hình, bài, trang>" để giáo viên cắt hình trong sách; không có mới mô tả để AI vẽ.',
    'Câu không kèm hình thì KHÔNG nhắc tới hình, lược đồ, bản đồ, bảng (không viết "Em hãy nhớ lại lược đồ…", "Khi xác định trên lược đồ…"); hỏi thẳng bằng lời.',
  ];
  let mon: string[] = [];
  if (c.maMon === 'TOAN') {
    mon = [
      'Toán: dùng hình khi câu có dữ kiện hình học (hình có kích thước, góc cần nhận dạng hoặc đo, hai đường thẳng vuông góc, song song, hình bình hành, hình thoi), bảng giá, bảng số liệu, sơ đồ đoạn thẳng của bài toán. Ghi số đo ngay trên hình.',
      'Không dùng hình cho câu đổi đơn vị, đặt tính, tính nhẩm, biểu thức, đọc viết số, bài toán có lời văn đã đủ dữ kiện bằng chữ.',
      n === 12 ? 'Câu 12 (thực hành): ƯU TIÊN có hình HO_TRO (vật thật có ghi số đo, ví dụ bảng hình chữ nhật ghi chiều dài, chiều rộng).' : '',
      'Gọi góc theo đỉnh và cạnh ("góc đỉnh A, cạnh AB, AC"), không gọi "góc BAC".',
    ].filter(Boolean);
  } else if (laMonBaTo(c.maMon)) {
    mon = [
      'Khoa học, Lịch sử và Địa lí, Công nghệ: tổ ƯU TIÊN có hình khi có thể. Nên dùng hình cho: nhận dạng đồ vật, dụng cụ, chi tiết (bộ lắp ghép, dụng cụ trồng cây, đồ chơi), sơ đồ (chuỗi thức ăn, vòng tuần hoàn của nước, quy trình các bước), thí nghiệm đơn giản (cốc nước, ngọn nến, đèn), tháp dinh dưỡng, công trình, đồ vật văn hoá; bảng số liệu, biểu đồ cột khi câu hỏi yêu cầu đọc, so sánh số liệu.',
      c.maMon === 'LS_DL' ? 'Lịch sử và Địa lí: câu xác định vị trí (vùng, tỉnh, dãy núi, sông, di sản, hướng) ĐƯỢC dùng lược đồ, bản đồ, kieu "LUOC_DO", nhưng lược đồ PHẢI LẤY TỪ SÁCH GIÁO KHOA, AI không vẽ (bản đồ quốc gia không được sai). "moTa" ghi rõ lấy hình nào trong SGK (tên lược đồ, bài, trang) và cần đánh dấu A, B, C ở đâu. Câu hỏi chỉ hỏi vị trí tương đối, tên đối tượng; nếu hỏi "vùng A là vùng nào" thì nhắc giáo viên che tên vùng trên lược đồ. Bảng số liệu (nhiệt độ, lượng mưa, dân số, sản lượng) kieu "BANG"; biểu đồ cột kieu "BIEU_DO". Tên, số liệu phải đúng SGK 2026–2027.' : '',
      'Câu tự luận tình huống ngắn đã rõ bằng chữ thì không cần hình.',
    ].filter(Boolean);
  }
  return [
    'HÌNH MINH HOẠ (app sẽ vẽ theo mô tả của bạn, đặt ngay sau câu hỏi; đề Khoa học, LS&ĐL, Công nghệ giới hạn 2 trang, Toán 3 trang nên hình HO_TRO có thể bị bỏ khi thiếu chỗ):',
    ...chung.map((x) => `- ${x}`),
    ...mon.map((x) => `- ${x}`),
    '- Trả thêm trường "hinh": {"can": "BAT_BUOC" | "HO_TRO" | "KHONG", "kieu": "MINH_HOA" | "SO_DO" | "BANG" | "BIEU_DO" | "TIA_SO" | "LUOC_DO", "moTa": "mô tả thật cụ thể để vẽ: vật gì, bao nhiêu, xếp thế nào, nhãn, số đo"}. Khi "can" khác "KHONG": đề bài có một dòng riêng "[Hình 1]" ở chỗ đặt hình (thường ngay sau câu hỏi, trước các phương án). BAT_BUOC: đề bài nhắc tới hình ("Quan sát hình dưới đây…"). HO_TRO: hình có thể bị bỏ khi thiếu chỗ, nên KHÔNG viết "quan sát hình" và lời đề vẫn đủ dữ kiện bằng chữ (ghi số đo, số liệu trong lời đề).',
  ].join('\n');
}

/** Đọc đề xuất hình AI trả về. */
export interface HinhDeXuat { can: MucCanHinh; kieu: 'MINH_HOA' | 'SO_DO' | 'BANG' | 'BIEU_DO' | 'TIA_SO' | 'LUOC_DO'; moTa: string }
export function docHinhDeXuat(x: unknown): HinhDeXuat | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const can = o.can === 'BAT_BUOC' || o.can === 'HO_TRO' ? o.can : 'KHONG';
  if (can === 'KHONG') return null;
  const kieu = (['MINH_HOA', 'SO_DO', 'BANG', 'BIEU_DO', 'TIA_SO', 'LUOC_DO'] as const).find((k) => k === o.kieu) ?? 'MINH_HOA';
  const moTa = typeof o.moTa === 'string' ? o.moTa.replace(/\*\*/g, '').trim().slice(0, 800) : '';
  if (!moTa) return null;
  return { can, kieu, moTa };
}

/** Số hình HO_TRO tối đa một đề để giữ số trang (hình BAT_BUOC không tính). */
export function soHinhHoTroToiDa(maMon?: string | null): number {
  if (maMon === 'TOAN') return 2;
  if (laMonBaTo(maMon)) return 3;
  return 0;
}

// ---------------------------------------------------------------------------------------------------------------
// 4. Gộp lại cho lời nhắc
// ---------------------------------------------------------------------------------------------------------------

/** Toàn bộ kiến thức của tổ cho một câu: vai trò trong khung đề, cách chấm, quyết định hình. */
export function kienThucToChoCau(c: CauKhung, coYeuCauHinhTuDacTa: boolean): string {
  if (!laKhoi4(c)) return '';
  const phan = [khungCauCuaTo(c), quyTacHuongDanCham(c)];
  // Đặc tả đã yêu cầu hình thì theo đặc tả (lời nhắc riêng); còn lại AI tự quyết theo quy tắc của tổ
  if (!coYeuCauHinhTuDacTa && c.phanTV !== 'viet' && c.dang !== 'VIET') phan.push(quyTacHinh(c));
  return phan.filter(Boolean).join('\n\n');
}
