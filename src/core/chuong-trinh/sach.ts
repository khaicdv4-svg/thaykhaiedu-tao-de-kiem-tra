/**
 * Kho sách giáo khoa (SGK) và sách giáo viên (SGV): tra đúng trang theo đặc tả, dựng lời nhắc cho AI soạn câu và đối chiếu.
 * Hàm thuần, không đọc ghi cơ sở dữ liệu. AI chỉ được dùng chữ của những trang tra được; không có thì nói thẳng là thiếu căn cứ.
 */
import { docHinhDeXuat, kienThucToChoCau, type HinhDeXuat } from '@/core/de/kien-thuc-to';
import { boNhanPhuongAn, chuanHoaPhanSo, DAN_AI_PHAN_SO } from '@/core/de/phan-so';
import { quyTacTheoMon } from '@/core/de/quy-tac-soan-de';
import { huongDanTheoDang } from '@/core/de/dang-bai';

const chuanHoaTen = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();

export interface TrangSach { trang: number; noiDung: string }
export interface MucLucTra { tap: number; baiSo: number; tuan: number | null; trang: number }
export interface KhoangTrang { tap: number | null; tu: number; den: number; nguon: 'DAC_TA' | 'MUC_LUC' }

export const TOI_DA_TRANG_MOT_CAU = 6;
export const TOI_DA_KY_TU_TRANG = 2600;

/** "tr. 45", "tr. 45–46", "trang 45 - 47", "45" → [tu, den]. Không đọc được thì null. */
export function phanTichTrangSgk(s: string | null | undefined): [number, number] | null {
  const m = /(\d{1,3})(?:\s*(?:–|-|—|đến|->)\s*(\d{1,3}))?/i.exec((s ?? '').replace(/tập\s*(?:[12]|I{1,2})\b/giu, '').replace(/\./g, ' '));
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  if (a < 1 || b < a || b - a > 12) return null;
  return [a, b];
}

const soBai = (s: string | null | undefined) => /(?:^|[^\p{L}\d])bài\s*(\d+)\b/iu.exec(s ?? '')?.[1];

/**
 * Trang SGK của một câu trong đặc tả: ưu tiên ô "Trang SGK" thầy đã điền; không có thì suy từ mục lục theo số bài
 * (trang đầu của bài đến trước trang đầu của bài kế tiếp). Không suy ra được thì null.
 */
export function khoangTrangCuaCau(p: { baiHoc: string; trangSgk: string; tuan: number | null }, mucLuc: MucLucTra[]): KhoangTrang | null {
  const ghi = phanTichTrangSgk(p.trangSgk);
  const n = soBai(p.baiHoc);
  const dongBai = n ? mucLuc.filter((m) => String(m.baiSo) === n) : [];
  let tap: number | null = null;
  if (dongBai.length) {
    const theoTap = new Map<number, MucLucTra[]>();
    for (const d of dongBai) theoTap.set(d.tap, [...(theoTap.get(d.tap) ?? []), d]);
    const khop = [...theoTap.entries()].find(([, ds]) => p.tuan !== null && ds.some((d) => d.tuan === p.tuan));
    tap = (khop ?? [...theoTap.entries()][0])[0];
  }
  const ghiTap = /tập\s*(1|2|II|I)\b/iu.exec(p.trangSgk)?.[1]?.toUpperCase();
  if (ghiTap) tap = ghiTap === '2' || ghiTap === 'II' ? 2 : 1;
  if (ghi) return { tap, tu: ghi[0], den: Math.min(ghi[1], ghi[0] + TOI_DA_TRANG_MOT_CAU - 1), nguon: 'DAC_TA' };
  if (!dongBai.length || tap === null) return null;
  const cua = dongBai.filter((d) => d.tap === tap);
  if (!cua.length) return null;
  const tu = Math.min(...cua.map((d) => d.trang));
  const sau = mucLuc.filter((m) => m.tap === tap && m.baiSo > Number(n)).map((m) => m.trang).filter((t) => t > tu);
  const den = sau.length ? Math.min(...sau) - 1 : tu + 3;
  return { tap, tu, den: Math.max(tu, Math.min(den, tu + TOI_DA_TRANG_MOT_CAU - 1)), nguon: 'MUC_LUC' };
}

/** Trang sách → trang trong file PDF, khi trang số 1 của sách nằm ở trang `trangDauPdf` của file. */
export const trangPdfTuTrangSach = (trangSach: number, trangDauPdf: number) => trangSach + trangDauPdf - 1;
export const trangSachTuTrangPdf = (trangPdf: number, trangDauPdf: number) => trangPdf - trangDauPdf + 1;

/** SGV đánh số trang riêng: tìm các trang nhắc tên bài (nhiều lần nhất trước), lấy liền kề trang đầu tiên khớp. */
export function chonTrangSgv(trangs: TrangSach[], baiHoc: string, toiDa = 4): TrangSach[] {
  const ten = chuanHoaTen(baiHoc.replace(/^\s*bài\s*\d+\s*[.:\-–]?\s*/i, ''));
  if (ten.length < 4) return [];
  const diem = trangs.map((t) => ({ t, d: (chuanHoaTen(t.noiDung).split(ten).length - 1) })).filter((x) => x.d > 0);
  if (!diem.length) return [];
  const tot = [...diem].sort((a, b) => b.d - a.d || a.t.trang - b.t.trang)[0];
  return trangs.filter((t) => t.trang >= tot.t.trang && t.trang < tot.t.trang + toiDa);
}

/** Gộp chữ các trang thành một khối có ghi số trang, mỗi trang cắt ngắn để vừa lời nhắc. */
export function gopTrang(nhan: string, trangs: TrangSach[], gioiHan = TOI_DA_KY_TU_TRANG): string {
  return trangs
    .filter((t) => t.noiDung.trim())
    .map((t) => `[${nhan} trang ${t.trang}]\n${t.noiDung.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, gioiHan)}`)
    .join('\n\n');
}

export interface BaiSgkChu { soBai: string; ten: string; trangTu: number; trangDen: number; noiDung: string }
export const TOI_DA_BAI_SGK = 3;
export const GHI_CHU_OCR = 'Chữ SGK ở đây do máy quét đọc từ ảnh, chưa được kiểm; phân số, công thức, bảng và hình có thể bị thiếu hoặc sai. Không suy đoán phần thiếu.';

export function baiTrongKhoang(bais: BaiSgkChu[], tu: number, den: number) {
  return bais.filter(b => b.noiDung.trim() && b.trangTu > 0 && b.trangTu <= den && b.trangDen >= tu)
    .sort((a, b) => a.trangTu - b.trangTu).slice(0, TOI_DA_BAI_SGK);
}

/** Chữ SGK theo từng bài (kho SGK chung), chọn các bài giao với khoảng trang [tu, den], tối đa 3 bài. */
export function gopBaiSgk(bais: BaiSgkChu[], tu: number, den: number, gioiHan = TOI_DA_KY_TU_TRANG): string {
  return baiTrongKhoang(bais, tu, den)
    .map((b) => `[SGK ${b.soBai ? `Bài ${b.soBai} ` : ''}${b.ten}, tr. ${b.trangTu}–${b.trangDen}]\n${b.noiDung.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, gioiHan)}`)
    .join('\n\n');
}

/**
 * Tìm các bài trong kho SGK chung khớp theo số bài hoặc tên bài khi đặc tả chưa có số trang.
 * Ưu tiên khớp đúng số bài; nếu không có số bài thì khớp theo tên bài đã chuẩn hóa.
 */
export function locBaiSgkTheoTen(bais: BaiSgkChu[], baiHoc: string): BaiSgkChu[] {
  const coChu = bais.filter((b) => b.noiDung.trim() && b.trangTu > 0 && b.trangDen >= b.trangTu);
  const n = soBai(baiHoc);
  if (n) {
    const khopSo = coChu.filter((b) => b.soBai === n);
    const tenCan = chuanHoaTen(baiHoc.replace(/^\s*bài\s*\d+\s*[.:\-–]?\s*/i, ''));
    if (khopSo.length && tenCan.length < 3) return khopSo.slice(0, TOI_DA_BAI_SGK);
    if (khopSo.length) {
      const ds = khopSo.filter(b => {
        const t = chuanHoaTen(b.ten.replace(/^\s*bài\s*\d+\s*[.:\-–]?\s*/i, ''));
        return t.length >= 3 && (t.includes(tenCan) || tenCan.includes(t));
      });
      return ds.slice(0, TOI_DA_BAI_SGK);
    }
  }
  const ten = chuanHoaTen(baiHoc.replace(/^\s*bài\s*\d+\s*[.:\-–]?\s*/i, ''));
  if (ten.length < 3) return [];
  const khopChinhXac = coChu.filter((b) => chuanHoaTen(b.ten) === ten);
  if (khopChinhXac.length) return khopChinhXac.slice(0, TOI_DA_BAI_SGK);
  return coChu
    .filter((b) => {
      const t = chuanHoaTen(b.ten);
      return t.length >= 3 && (t.includes(ten) || ten.includes(t));
    })
    .slice(0, TOI_DA_BAI_SGK);
}

export interface NguCanhSach {
  sgk: string;
  sgv: string;
  khoang: KhoangTrang | null;
  trangSgkCoChu: number[];
  trangSgv?: number[];
  sgkOcr?: boolean;
  sgvOcr?: boolean;
  baiChung?: string[];
  thieu: string[];
}

// --- Lời nhắc AI -----------------------------------------------------------------------------------------------

export const HE_THONG_SOAN_CAU_TU_SACH = `Bạn là giáo viên tiểu học Việt Nam soạn MỘT câu cho đề kiểm tra định kì lớp 4, bám sát sách giáo khoa.
Quy tắc bắt buộc:
- Tuân thủ "QUY TẮC CỦA TỔ KHỐI 4" ghi cuối yêu cầu: mức độ, số liệu đúng tầm lớp 4, giới hạn kĩ thuật của kì. Đây là quy định bắt buộc của tổ chuyên môn.
- Chỉ dùng kiến thức, số liệu, ngữ liệu có trong các trang sách được cung cấp ("SGK") hoặc kiến thức cơ bản của đúng bài đó. TUYỆT ĐỐI không bịa nội dung sách. Nếu các trang không đủ để soạn đúng yêu cầu, trả JSON có "khongDuCanCu": true và giải thích ngắn ở "ghiChu".
- KHÔNG chép nguyên bài tập, câu hỏi, đoạn văn có trong sách. Đổi số liệu, tình huống, tên gọi nhưng giữ đúng yêu cầu cần đạt, mức độ và dạng bài.
- Đúng yêu cầu cần đạt, mức độ, dạng câu và điểm trong yêu cầu. Câu ngắn, từ ngữ quen thuộc với học sinh miền Nam, không đánh đố.
- Trắc nghiệm nhiều lựa chọn: đúng 4 phương án, chỉ MỘT đáp án đúng, các phương án gây nhiễu hợp lí, độ dài tương đương. Đúng sai: mỗi ý một nhận định, đáp án là chuỗi Đ/S theo thứ tự ý.
- Sách giáo viên ("SGV") nếu có chỉ để tham khảo cách hiểu bài và gợi ý đáp án; không chép lời giải của sách.
- Toán: tính lại đáp án thật cẩn thận; "dapAn" ghi kết quả từng ý (ví dụ: a) 29 475; b) 434 382). Không dùng định dạng Markdown.
- Câu có nhiều ý a), b), c)…: soạn đủ số ý được yêu cầu, không bớt ý.
- "huongDanCham" (câu tự luận) viết ngắn gọn theo cách tính điểm: điểm từng ý (mỗi điểm thành phần nhỏ nhất là 0,5 điểm; không chia 0,25 hay 0,3 hay 0,4 điểm); CỘNG CÁC ĐIỂM THÀNH PHẦN PHẢI BẰNG ĐÚNG SỐ ĐIỂM CỦA CÂU (câu 1 điểm: hai ý mỗi ý 0,5 điểm, hoặc một ý trọn 1 điểm; câu 2 điểm: bốn ý 0,5 điểm hoặc hai ý 1 điểm), ghi rõ số điểm sau mỗi ý, phần nào được bao nhiêu điểm, trường hợp đúng một phần. KHÔNG diễn giải từng bước tính (không viết kiểu "6 cộng 9 bằng 15, viết 5 nhớ 1"). ${DAN_AI_PHAN_SO}
- Phương án viết thẳng nội dung, KHÔNG ghi sẵn chữ cái "A.", "B." ở đầu.
- Theo đúng "VAI TRÒ CỦA CÂU TRONG KHUNG ĐỀ CỦA TỔ", "CÁCH VIẾT HƯỚNG DẪN CHẤM" và "HÌNH MINH HOẠ" nếu yêu cầu có ghi; đó là kinh nghiệm soạn đề đã được tổ trưởng duyệt.
- Trước khi trả lời, tự giải lại câu vừa soạn: đáp án đúng, chỉ một phương án đúng, số liệu trong đề, hình và đáp án khớp nhau.
- Chỉ trả về MỘT khối JSON, không lời dẫn: {"deBai": string, "luaChon": string[], "dapAn": string, "huongDanCham": string, "khongDuCanCu": boolean, "ghiChu": string, "hinh": {"can": "BAT_BUOC"|"HO_TRO"|"KHONG", "kieu": string, "moTa": string}}.
  luaChon: 4 phương án (NLC) hoặc các ý (Đúng sai) hoặc [] cho dạng khác. huongDanCham: cách cho điểm từng ý (không diễn giải từng bước tính) cho câu tự luận, "" cho trắc nghiệm. hinh: chỉ ghi khi yêu cầu có mục HÌNH MINH HOẠ; không cần hình thì {"can": "KHONG"}.`;

export const HE_THONG_DOI_CHIEU_SACH = `Bạn là giáo viên tiểu học Việt Nam kiểm tra MỘT câu của đề kiểm tra lớp 4 so với sách giáo khoa và chương trình.
Quy tắc bắt buộc:
- Căn cứ: các trang sách được cung cấp ("SGK", "SGV"), yêu cầu cần đạt và PHẠM VI CHƯƠNG TRÌNH đã học đến tuần kiểm tra (nếu có). Không đoán; thiếu căn cứ thật sự mới ghi "khong_du_can_cu".
- (1) trongPhamVi: câu có đúng yêu cầu cần đạt và thuộc nội dung học sinh đã học đến tuần kiểm tra không. KHÔNG đòi câu phải in y trong trang sách: đổi số liệu, tình huống, tên người, cách hỏi là bình thường và vẫn tính là "co". Chỉ ghi "khong" khi câu dùng kiến thức chưa học hoặc vượt yêu cầu cần đạt (ví dụ kiến thức lớp 5, bài sau tuần kiểm tra).
- (2) khopSach: kiến thức, số liệu thật, tên riêng, định nghĩa, sự kiện trong câu có đúng với sách không. Số liệu giáo viên tự đặt cho bài toán không phải là sai sách.
- (3) dapAnDung: đáp án và hướng dẫn chấm của giáo viên có đúng không. Toán: tự tính lại từng bước. Trắc nghiệm: chỉ một phương án đúng.
- (4) chepNguyenSach: câu có chép nguyên bài tập, câu hỏi hoặc đoạn văn trong sách không (giống gần hết chữ và số liệu).
- Mỗi nhận xét nêu rõ căn cứ (trang sách, tuần, yêu cầu cần đạt). Ngắn gọn, không văn máy, không dùng Markdown.
- KHÔNG sửa đề, KHÔNG đổi đáp án. Chỉ nhận xét và gợi ý để giáo viên quyết định.
- Chỉ trả về MỘT khối JSON, không lời dẫn: {"trongPhamVi": "co"|"khong"|"khong_du_can_cu", "khopSach": "co"|"khong"|"khong_du_can_cu", "dapAnDung": "co"|"khong"|"khong_du_can_cu", "chepNguyenSach": "co"|"khong"|"khong_du_can_cu", "nhanXet": string[], "goiY": string}.`;

/** Câu đọc hiểu Tiếng Việt: căn cứ là bài đọc của đề (bài đọc theo quy định không lấy trong SGK). */
export const HE_THONG_DOI_CHIEU_DOC_HIEU = `Bạn là giáo viên tiểu học Việt Nam kiểm tra MỘT câu đọc hiểu của đề Tiếng Việt lớp 4.
Bài đọc của đề KHÔNG lấy trong SGK (đúng quy định của tổ), nên không đối chiếu với trang sách. Căn cứ là bài đọc được cung cấp và yêu cầu cần đạt.
- (1) trongPhamVi: câu hỏi có dựa vào bài đọc và đúng yêu cầu cần đạt không.
- (2) khopSach: chi tiết, tên nhân vật, sự việc nêu trong câu và các phương án có đúng với bài đọc không.
- (3) dapAnDung: đáp án và hướng dẫn chấm có đúng theo bài đọc không; trắc nghiệm chỉ một phương án đúng. Câu mức 3 (liên hệ, nêu ý kiến) chấp nhận nhiều cách trả lời hợp lí.
- (4) chepNguyenSach: luôn ghi "khong".
- Mỗi nhận xét trích ngắn câu hoặc đoạn trong bài đọc làm căn cứ. Ngắn gọn, không dùng Markdown. KHÔNG sửa đề.
- Chỉ trả về MỘT khối JSON, không lời dẫn: {"trongPhamVi": "co"|"khong"|"khong_du_can_cu", "khopSach": "co"|"khong"|"khong_du_can_cu", "dapAnDung": "co"|"khong"|"khong_du_can_cu", "chepNguyenSach": "khong", "nhanXet": string[], "goiY": string}.`;

export interface CauChoAI {
  tenMon: string; dang: string | null; hinhThuc: string; muc: number; diem: number; yccd: string; baiHoc: string; trangSgk: string;
  deBai?: string; luaChon?: string[]; dapAn?: string; huongDanCham?: string; yeuCauHinh?: string; ghiChuThay?: string;
  /** Dạng bài cụ thể giáo viên chọn ở đặc tả (thu hẹp YCCĐ). Bắt buộc theo. */
  dangBai?: string;
  /** Các ý nhỏ của câu theo ma trận, ví dụ ['a', 'b', 'c', 'd']. */
  yNho?: string[] | null;
  /** Mã môn, kì, tuần: để đưa quy tắc số liệu, giới hạn kĩ thuật đúng giai đoạn. */
  maMon?: string | null;
  ky?: string | null;
  tuan?: number | null;
  /** Khối lớp của đề; thiếu thì coi là khối 4 */
  khoi?: number;
  /** Số câu trong đề ("7", "12"): để biết vai trò của câu trong khung đề của tổ */
  cau?: string | null;
  /** Tiếng Việt: câu thuộc phần đọc hiểu, viết hay đọc thành tiếng */
  phanTV?: 'docHieu' | 'viet' | 'thanhTieng' | null;
}

/** Câu có từ hai ý trở lên: nhắc AI soạn đủ ý, chia điểm, ý ứng với YCCĐ nào. */
function moTaYNho(c: CauChoAI): string {
  const y = c.yNho ?? [];
  if (y.length === 1) {
    return `\nĐây là ý ${y[0]}) của câu (các ý khác của câu được soạn riêng theo mạch kiến thức khác). Chỉ soạn đúng một ý, mở đầu bằng "${y[0]})", không thêm ý khác.`;
  }
  if (y.length < 2) {
    if (c.dang === 'DS' || c.dang === 'VIET') return '';
    return '\nCâu này là MỘT câu hỏi duy nhất với MỘT yêu cầu. KHÔNG chia thành các ý a), b), c)…, không gộp hai yêu cầu vào một câu.';
  }
  const nhan = y.map((x) => `${x})`).join(', ');
  const moiY = Math.round((c.diem / y.length) * 100) / 100;
  const nhieuYccd = c.yccd.includes(';');
  return `\nCâu gồm ĐÚNG ${y.length} ý: ${nhan}. BẮT BUỘC soạn đủ ${y.length} ý, mỗi ý một dòng, mở đầu bằng ${nhan.replace(/, /g, ' / ')}.`
    + `${c.dang === 'DS' ? ' Mỗi ý là một nhận định trong "luaChon".' : ''} Điểm mỗi ý khoảng ${String(moiY).replace('.', ',')} điểm (tổng ${String(c.diem).replace('.', ',')} điểm).`
    + `${nhieuYccd ? ' Câu có nhiều YCCĐ (ngăn bởi dấu ;): chia các ý cho đủ các YCCĐ đó, theo thứ tự.' : ''}`;
}

/** Đếm số ý a), b)… trong đề bài (hoặc số nhận định với câu Đúng sai). */
export function soYTrongCau(deBai: string, luaChon: string[], dang: string | null): number {
  if (dang === 'DS') return luaChon.filter((x) => x.trim()).length;
  return new Set([...deBai.matchAll(/(?:^|[\s\n(])([a-h])\)/g)].map((m) => m[1])).size;
}

/** Dạng bài giáo viên chọn: yêu cầu bắt buộc, kèm cách trình bày của các dạng hay gặp. */
function moTaDangBai(c: CauChoAI): string {
  const d = c.dangBai?.trim();
  if (!d) return '';
  const them = huongDanTheoDang(d);
  return `\nDẠNG BÀI BẮT BUỘC (giáo viên chọn ở đặc tả): ${d}. Chỉ soạn đúng dạng này trong YCCĐ, không đổi sang dạng khác dù YCCĐ rộng hơn.${them ? `\n${them}` : ''}`;
}

function mota(c: CauChoAI): string {
  const lc = c.luaChon?.some((x) => x.trim()) ? `\nPhương án/ý: ${c.luaChon.map((x, i) => `${'ABCD'[i] ?? i + 1}. ${x}`).join(' | ')}` : '';
  const khoi = c.khoi ?? 4;
  return `Môn ${c.tenMon} lớp ${khoi}. Câu ${c.hinhThuc === 'TL' ? 'tự luận' : 'trắc nghiệm'}${c.dang ? ` (dạng ${c.dang})` : ''}, mức ${c.muc}, ${String(c.diem).replace('.', ',')} điểm.
Yêu cầu cần đạt: ${c.yccd || '(chưa ghi)'}
Bài: ${c.baiHoc || '(chưa ghi)'}${c.trangSgk ? `, ${c.trangSgk}` : ''}${moTaDangBai(c)}${moTaYNho(c)}${c.yeuCauHinh ? `\nCÂU NÀY BẮT BUỘC CÓ HÌNH (giáo viên yêu cầu ở đặc tả): ${c.yeuCauHinh}. Soạn đề bài gắn với hình: học sinh phải nhìn hình mới trả lời được (ví dụ "Trong hình dưới đây, …", "Quan sát hình vẽ, …"); đặt dòng "[Hình 1]" riêng ở chỗ hình nằm trong đề bài. Trả thêm trường "moTaHinh": mô tả thật cụ thể để vẽ hình (tên các điểm, đoạn, góc, số đo, vị trí, nhãn), khớp đúng đề bài và đáp án; hình không được để lộ đáp án.` : ''}${c.ghiChuThay ? `\nYÊU CẦU RIÊNG CỦA GIÁO VIÊN CHO CÂU NÀY (bắt buộc theo đúng dạng bài này; YCCĐ rộng hơn thì chỉ soạn phần khớp yêu cầu, không đổi sang dạng khác): ${c.ghiChuThay}` : ''}${c.deBai ? `\nĐề bài: ${c.deBai}` : ''}${lc}${c.dapAn ? `\nĐáp án của giáo viên: ${c.dapAn}` : ''}${c.huongDanCham ? `\nHướng dẫn chấm: ${c.huongDanCham}` : ''}

QUY TẮC CỦA TỔ KHỐI ${khoi} (bắt buộc tuân theo):
${quyTacTheoMon({ maMon: c.maMon, tenMon: c.tenMon, ky: c.ky, muc: c.muc, tuan: c.tuan, khoi })}${(() => { const k = kienThucToChoCau({ maMon: c.maMon, ky: c.ky, cau: c.cau, muc: c.muc, hinhThuc: c.hinhThuc, dang: c.dang, diem: c.diem, yNho: c.yNho, khoi, phanTV: c.phanTV }, !!c.yeuCauHinh); return k ? `\n\n${k}` : ''; })()}`;
}

export function loiNhacSoanCau(c: CauChoAI, ngu: Pick<NguCanhSach, 'sgk' | 'sgv'>): string {
  return `${mota(c)}\n\nCác trang sách tra được theo bài, trang trong đặc tả:\n${ngu.sgk || '(không có trang SGK)'}\n${ngu.sgv ? `\n${ngu.sgv}` : ''}\n\nSoạn câu theo đúng yêu cầu trên.`;
}

export function loiNhacDoiChieu(c: CauChoAI, ngu: Pick<NguCanhSach, 'sgk' | 'sgv'>, them: { chuongTrinh?: string; baiDoc?: { tieuDe?: string; tacGia?: string; noiDung?: string } | null } = {}): string {
  const pv = them.chuongTrinh?.trim() ? `\n\nPHẠM VI CHƯƠNG TRÌNH ĐÃ HỌC ĐẾN TUẦN KIỂM TRA:\n${them.chuongTrinh.trim()}` : '';
  if (them.baiDoc?.noiDung?.trim()) {
    const b = them.baiDoc;
    return `${mota(c)}\n\nBÀI ĐỌC HIỂU CỦA ĐỀ:\nTên bài: ${b.tieuDe ?? ''}${b.tacGia ? ` (${b.tacGia})` : ''}\n${b.noiDung!.slice(0, 6000)}\n\nĐối chiếu câu trên với bài đọc.`;
  }
  return `${mota(c)}\n\nCác trang sách tra được theo bài, trang trong đặc tả (chỉ là căn cứ kiến thức, câu không cần in y trong trang này):\n${ngu.sgk || '(không có trang SGK)'}\n${ngu.sgv ? `\n${ngu.sgv}` : ''}${pv}\n\nĐối chiếu câu trên với sách và chương trình.`;
}

function layJson(t: string): Record<string, unknown> | null {
  const s = t.replace(/```[a-z]*\n?/gi, '');
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { const j = JSON.parse(s.slice(a, b + 1)); return j && typeof j === 'object' ? (j as Record<string, unknown>) : null; } catch { return null; }
}
const chu = (x: unknown) => (typeof x === 'string' ? chuanHoaPhanSo(x.replace(/\*\*/g, '')).trim() : '');
const phuongAn = (x: unknown) => boNhanPhuongAn(chu(x));

export interface CauAISoan { deBai: string; luaChon: string[]; dapAn: string; huongDanCham: string; khongDuCanCu: boolean; ghiChu: string; cacDe?: { deBai: string; huongDanCham: string }[]; moTaHinh?: string; hinhDeXuat?: HinhDeXuat }
export function docCauAISoan(traLoi: string): CauAISoan | null {
  const j = layJson(traLoi);
  if (!j) return null;
  const khong = j.khongDuCanCu === true;
  const deBai = chu(j.deBai);
  if (!khong && !deBai) return null;
  const cacDe = Array.isArray(j.cacDe)
    ? (j.cacDe as unknown[]).map((x) => (x && typeof x === 'object' ? x as Record<string, unknown> : {})).map((x) => ({ deBai: chu(x.deBai), huongDanCham: chu(x.huongDanCham) })).filter((x) => x.deBai).slice(0, 2)
    : [];
  return { deBai, luaChon: Array.isArray(j.luaChon) ? j.luaChon.map(phuongAn) : [], dapAn: chu(j.dapAn), huongDanCham: chu(j.huongDanCham), khongDuCanCu: khong, ghiChu: chu(j.ghiChu), ...(cacDe.length ? { cacDe } : {}), ...(chu(j.moTaHinh) ? { moTaHinh: chu(j.moTaHinh) } : {}), ...(docHinhDeXuat(j.hinh) ? { hinhDeXuat: docHinhDeXuat(j.hinh)! } : {}) };
}

export type KetLuan = 'co' | 'khong' | 'khong_du_can_cu';
export interface PhanBienAI {
  tungY: string; roNghia: KetLuan; dapAnTuGiai: string; minhChung: string; mucThucTe: number; lyDoMuc: string;
  ngonNguDat: KetLuan; hinhDat: KetLuan;
}
export interface KetQuaDoiChieu { phanBien?: PhanBienAI; trongPhamVi: KetLuan; khopSach: KetLuan; dapAnDung: KetLuan; chepNguyenSach: KetLuan; nhanXet: string[]; goiY: string }
const kl = (x: unknown): KetLuan => (x === 'co' || x === 'khong' ? x : 'khong_du_can_cu');
export function docKetQuaDoiChieu(traLoi: string): KetQuaDoiChieu | null {
  const j = layJson(traLoi);
  if (!j) return null;
  return {
    phanBien: {
      tungY: chu(j.tungY).toUpperCase(), roNghia: kl(j.roNghia),
      dapAnTuGiai: chu(j.dapAnTuGiai).toUpperCase(),
      minhChung: chu(j.minhChung).slice(0, 600),
      mucThucTe: typeof j.mucThucTe === 'number' && [1, 2, 3].includes(j.mucThucTe) ? j.mucThucTe : 0,
      lyDoMuc: chu(j.lyDoMuc).slice(0, 350), ngonNguDat: kl(j.ngonNguDat), hinhDat: kl(j.hinhDat),
    },
    trongPhamVi: kl(j.trongPhamVi), khopSach: kl(j.khopSach), dapAnDung: kl(j.dapAnDung), chepNguyenSach: kl(j.chepNguyenSach),
    nhanXet: Array.isArray(j.nhanXet) ? j.nhanXet.map(chu).filter(Boolean).slice(0, 8) : [], goiY: chu(j.goiY),
  };
}

/** Soạn NHIỀU câu cùng yêu cầu cần đạt để bổ sung ngân hàng câu hỏi. */
export const HE_THONG_SOAN_NHIEU_CAU = `Bạn là giáo viên tiểu học Việt Nam soạn NHIỀU câu cho ngân hàng câu hỏi lớp 4, bám sát sách giáo khoa.
Quy tắc bắt buộc:
- Tuân thủ "QUY TẮC CỦA TỔ KHỐI 4" ghi cuối yêu cầu: mức độ, số liệu đúng tầm lớp 4, giới hạn kĩ thuật của kì. Đây là quy định bắt buộc của tổ chuyên môn.
- Chỉ dùng kiến thức, số liệu, ngữ liệu có trong các trang sách được cung cấp ("SGK") hoặc kiến thức cơ bản của đúng bài đó. TUYỆT ĐỐI không bịa nội dung sách. Nếu các trang không đủ để soạn, trả {"khongDuCanCu": true, "ghiChu": "..."}.
- KHÔNG chép nguyên bài tập, câu hỏi, đoạn văn trong sách. Các câu phải KHÁC NHAU rõ rệt về tình huống, số liệu hoặc cách hỏi, không lặp ý nhau.
- Đúng yêu cầu cần đạt, mức độ, dạng câu. Câu ngắn, từ ngữ quen thuộc với học sinh miền Nam, không đánh đố.
- Trắc nghiệm nhiều lựa chọn: đúng 4 phương án, chỉ MỘT đáp án đúng, phương án gây nhiễu hợp lí, độ dài tương đương. Đúng sai: mỗi ý một nhận định, đáp án là chuỗi Đ/S theo thứ tự ý.
- Toán: tính lại đáp án thật cẩn thận. Không dùng định dạng Markdown. ${DAN_AI_PHAN_SO}
- "huongDanCham" viết ngắn gọn theo cách tính điểm từng ý, KHÔNG diễn giải từng bước tính.
- Phương án viết thẳng nội dung, KHÔNG ghi sẵn chữ cái "A.", "B." ở đầu.
- Chỉ trả về MỘT khối JSON, không lời dẫn: {"cau": [{"deBai": string, "luaChon": string[], "dapAn": string, "huongDanCham": string}], "khongDuCanCu": boolean, "ghiChu": string}.
  luaChon: 4 phương án (NLC) hoặc các ý (Đúng sai) hoặc [] cho dạng khác. huongDanCham: cách cho điểm từng ý (không diễn giải từng bước tính) cho câu tự luận, "" cho trắc nghiệm.`;

export function loiNhacSoanNhieuCau(c: CauChoAI, soCau: number, ngu: Pick<NguCanhSach, 'sgk' | 'sgv'>): string {
  return `${mota(c)}\n\nCác trang sách tra được:\n${ngu.sgk || '(không có trang SGK)'}\n${ngu.sgv ? `\n${ngu.sgv}` : ''}\n\nSoạn đúng ${soCau} câu khác nhau theo yêu cầu trên.`;
}

export interface KetQuaSoanNhieu { cau: CauAISoan[]; khongDuCanCu: boolean; ghiChu: string }
export function docNhieuCauAISoan(traLoi: string): KetQuaSoanNhieu | null {
  const j = layJson(traLoi);
  if (!j) return null;
  const khong = j.khongDuCanCu === true;
  const ds = Array.isArray(j.cau) ? j.cau : [];
  const cau = ds
    .map((x): CauAISoan | null => (x && typeof x === 'object'
      ? { deBai: chu((x as any).deBai), luaChon: Array.isArray((x as any).luaChon) ? (x as any).luaChon.map(phuongAn) : [], dapAn: chu((x as any).dapAn), huongDanCham: chu((x as any).huongDanCham), khongDuCanCu: false, ghiChu: '' }
      : null))
    .filter((x): x is CauAISoan => !!x && !!x.deBai);
  if (!khong && !cau.length) return null;
  return { cau, khongDuCanCu: khong, ghiChu: chu(j.ghiChu) };
}

/** Viết lại MỘT câu theo ý giáo viên (dễ hiểu hơn, đáp án ngắn hơn, đổi số liệu…). */
export const HE_THONG_VIET_LAI_CAU = `Bạn là giáo viên tiểu học Việt Nam chỉnh sửa MỘT câu của đề kiểm tra lớp 4 theo đúng yêu cầu của giáo viên.
Quy tắc bắt buộc:
- Chỉ sửa theo yêu cầu của giáo viên. Giữ nguyên yêu cầu cần đạt, mức độ, dạng câu và số phương án, trừ khi giáo viên yêu cầu đổi.
- Không bịa kiến thức. Nếu yêu cầu làm câu sai kiến thức hoặc không còn đúng yêu cầu cần đạt, vẫn viết lại nhưng ghi cảnh báo ngắn ở "ghiChu".
- Đổi đề bài hay số liệu thì TÍNH LẠI đáp án và hướng dẫn chấm cho khớp (Toán: ghi phép tính). Trắc nghiệm: đúng 4 phương án, chỉ MỘT đáp án đúng.
- Giữ nguyên số điểm của câu; tổng điểm trong hướng dẫn chấm phải bằng đúng số điểm của câu. Hướng dẫn chấm viết theo cách cho điểm (điểm từng phép tính, từng ý), không diễn giải từng bước tính.
- Tuân thủ "QUY TẮC CỦA TỔ KHỐI 4" trong yêu cầu, nhất là số liệu đúng tầm lớp 4 và giới hạn kĩ thuật của kì.
- Câu ngắn, từ ngữ quen thuộc với học sinh miền Nam. Không dùng định dạng Markdown. Giữ nguyên các dòng "[Hình n]" nếu có. ${DAN_AI_PHAN_SO} Phương án viết thẳng nội dung, không ghi sẵn chữ cái "A.", "B." ở đầu.
- Chỉ trả về MỘT khối JSON, không lời dẫn: {"deBai": string, "luaChon": string[], "dapAn": string, "huongDanCham": string, "khongDuCanCu": false, "ghiChu": string}.`;

export function loiNhacVietLai(c: CauChoAI, yeuCau: string): string {
  return `${mota(c)}\n\nYÊU CẦU CỦA GIÁO VIÊN: ${yeuCau}\n\nViết lại câu theo yêu cầu trên.`;
}

/** PPCT có thể xác nhận phạm vi nhưng không chứng minh câu trùng hay khớp sách. */
export function gioiHanTheoNguon(kq: KetQuaDoiChieu, ngu: Pick<NguCanhSach, 'sgk' | 'sgv'>, theoBaiDoc: boolean): KetQuaDoiChieu {
  if (theoBaiDoc) return { ...kq, chepNguyenSach: 'khong' };
  if (ngu.sgk.trim()) return kq;
  return {
    ...kq,
    khopSach: ngu.sgv.trim() ? kq.khopSach : 'khong_du_can_cu',
    chepNguyenSach: 'khong_du_can_cu',
    nhanXet: ['Thiếu nội dung SGK để kiểm tra trùng lặp. Hãy bổ sung trang sách hoặc kiểm tra thủ công.', ...kq.nhanXet],
  };
}

/** Chỉ nêu nguồn được đưa vào yêu cầu. Đoạn chữ của một bài không xác minh từng trang. */
export function canCuSach(s: NguCanhSach): string[] {
  const ds: string[] = [];
  if (s.sgk.trim()) {
    if (s.baiChung?.length) ds.push('SGK chung, theo bài (chưa xác minh từng trang) • ' + s.baiChung.join(' / '));
    else if (s.trangSgkCoChu.length) ds.push('SGK có chữ ở trang ' + s.trangSgkCoChu.join(', '));
    if (s.sgkOcr) ds.push('SGK đọc từ ảnh, cần kiểm tra bản gốc');
  }
  if (s.sgv.trim() && s.trangSgv?.length) ds.push('SGV trang ' + s.trangSgv.join(', ') + (s.sgvOcr ? ' (OCR, cần kiểm tra bản gốc)' : ''));
  return ds;
}

export function trangCanDoc(tu: number, den: number, tong: number, daCo: number[]) {
  if (![tu,den,tong].every(Number.isInteger) || tu < 1 || den < tu || den > tong)
    throw new Error('Nhập đúng trang đầu và cuối trong phạm vi tệp PDF.');
  if (den - tu >= 40) throw new Error('Mỗi lần đọc tối đa 40 trang.');
  const co = new Set(daCo);
  return Array.from({ length: den - tu + 1 }, (_,i) => i + tu).filter(p => !co.has(p));
}
