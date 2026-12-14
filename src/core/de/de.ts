/**
 * ThayKhaiEdu - Đề kiểm tra (bước 4 của quy trình tạo đề).
 *
 * Đề kế thừa bản đặc tả ĐÃ XÁC NHẬN: mỗi dòng đặc tả có đúng một câu trong đề, gồm đề bài, các lựa chọn,
 * đáp án và hướng dẫn chấm. Mức, hình thức, dạng câu, điểm lấy từ đặc tả, không sửa ở đây.
 *
 * Mọi hàm ở đây là hàm thuần, không đọc ghi cơ sở dữ liệu. Ứng dụng không tự bịa đề bài hay đáp án:
 * câu nào chưa có nội dung thì để trống và báo thiếu khi kiểm định.
 */

import type { DangCau, HinhThucCau, KyKiemTra, MucDo } from '@/types/matrix-template';
import { xepDongTheoCau, type DacTa, type KieuHinhKem, type VaiTroHinh } from '@/core/dac-ta/dac-ta';
import { kiemDinhTiengViet, taoNoiDungTiengVietRong, type NoiDungTiengViet } from '@/core/de/tieng-viet';
import type { KyKiemTraBaiDoc } from '@/core/reading-passages/quy-dinh';
import { kiemTraDangBai } from '@/core/de/dang-bai';
import { kiemTraChatLuongToanDe } from '@/core/de/chat-luong-de';
import { laHinhAIVe, laHinhBanDo } from '@/core/de/hinh-sgk';

export type TrangThaiDe =
  | 'BAN_NHAP' | 'CAN_KIEM_TRA' | 'CO_LOI' | 'CAN_KIEM_TRA_LAI' // đang soạn
  | 'SAN_SANG_DUYET' // đã gửi, chờ thẩm định
  | 'DANG_THAM_DINH' | 'DA_DUYET_CHEO' | 'TRA_LAI' | 'DA_XAC_NHAN_TO' | 'CHO_BGH_DUYET' | 'DA_DUYET' | 'DA_PHAT_HANH' | 'DA_LUU_TRU';

/** Trạng thái chỉ đặt qua thao tác duyệt, không cho trình duyệt tự gửi lên khi lưu. */
export const TRANG_THAI_CHI_DO_DUYET: TrangThaiDe[] = ['DA_DUYET', 'TRA_LAI'];

/** Trạng thái "đang soạn": người tạo đề được sửa tự do. */
export const TRANG_THAI_NHAP: TrangThaiDe[] = ['BAN_NHAP', 'CAN_KIEM_TRA', 'CO_LOI', 'CAN_KIEM_TRA_LAI'];

/** Trạng thái đề đã rời tay người soạn (đang xét duyệt hoặc đã duyệt): nội dung bị khóa. */
export const TRANG_THAI_KHOA: TrangThaiDe[] = ['SAN_SANG_DUYET', 'DANG_THAM_DINH', 'DA_DUYET_CHEO', 'DA_XAC_NHAN_TO', 'CHO_BGH_DUYET', 'DA_DUYET', 'DA_PHAT_HANH', 'DA_LUU_TRU'];

export const NHAN_LUA_CHON = ['A', 'B', 'C', 'D'] as const;

export function soPhuongAnNlcTheoLop(lop?: number | null): 3 | 4 {
  return lop !== undefined && lop !== null && lop >= 1 && lop <= 3 ? 3 : 4;
}

export function nhanLuaChonTheoLop(lop?: number | null): readonly string[] {
  return soPhuongAnNlcTheoLop(lop) === 3 ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];
}

export const LOI_DAN_NHOM_TN: Record<string, string> = {
  NLC: 'Khoanh vào chữ cái trước đáp án đúng.',
  DS: 'Ghi Đ hoặc S vào ô trước mỗi nhận định.',
  NOI: 'Nối mỗi nội dung ở cột A với nội dung phù hợp ở cột B.',
  SAP_XEP: 'Ghi số thứ tự vào ô để sắp xếp các bước cho đúng.',
  DIEN: 'Điền từ hoặc số thích hợp vào chỗ chấm.',
  TLN: 'Trả lời ngắn gọn các câu hỏi sau.',
};

/** Đảo thứ tự phương án NLC và tự động cập nhật chữ cái đáp án đúng theo vị trí mới. */
export function daoPhuongAnCau(c: CauDe, thuTuMoi: number[]): CauDe {
  const cu = c.dapAn.trim().toUpperCase();
  const idxCu = (NHAN_LUA_CHON as readonly string[]).indexOf(cu);
  const luaChonMoi = thuTuMoi.map((i) => c.luaChon[i] ?? '');
  const idxMoi = idxCu >= 0 ? thuTuMoi.indexOf(idxCu) : -1;
  return {
    ...c,
    luaChon: luaChonMoi,
    dapAn: idxMoi >= 0 ? NHAN_LUA_CHON[idxMoi] : c.dapAn,
  };
}

export interface NhomTracNghiem {
  dang: DangCau | 'KHAC';
  loiDan: string;
  cau: CauDe[];
}

/** Gom các câu trắc nghiệm cùng dạng đứng liền nhau, chỉ hiện nhóm có câu. */
export function gomNhomTracNghiem(cauTN: CauDe[]): NhomTracNghiem[] {
  const thuTuDang: (DangCau | 'KHAC')[] = [];
  const nhom = new Map<DangCau | 'KHAC', CauDe[]>();
  for (const c of cauTN) {
    const d: DangCau | 'KHAC' = c.dang ?? 'NLC';
    if (!nhom.has(d)) {
      thuTuDang.push(d);
      nhom.set(d, []);
    }
    nhom.get(d)!.push(c);
  }
  return thuTuDang.map((d) => ({
    dang: d,
    loiDan: LOI_DAN_NHOM_TN[d] ?? 'Trả lời các câu hỏi sau.',
    cau: nhom.get(d)!,
  }));
}

/** Kiểm tra việc gom nhóm theo dạng có làm đổi thứ tự câu đã khóa trong ma trận không. */
export function kiemTraXungDotGomNhom(cauTN: CauDe[]): string | null {
  const goc = cauTN.map((c) => c.khoa);
  const sauGom = gomNhomTracNghiem(cauTN).flatMap((g) => g.cau.map((c) => c.khoa));
  const doi = goc.some((k, i) => sauGom[i] !== k);
  if (!doi) return null;
  const thuTuMoi = gomNhomTracNghiem(cauTN).flatMap((g) => g.cau.map((c) => nhanCau(c))).join(', ');
  return `Gom nhóm theo dạng trắc nghiệm sẽ đổi thứ tự hiển thị câu thành: ${thuTuMoi}. Giáo viên xác nhận giữ thứ tự gom nhóm hay giữ nguyên vị trí ma trận.`;
}

/** Hình đi kèm câu hỏi: ảnh đã thu nhỏ, chuyển đen trắng, lưu ngay trong đề dưới dạng data URL. `anh` rỗng là khung hình chờ ảnh. */
export interface HinhCau {
  ten: string;
  /** Chú thích in dưới hình (ví dụ "Hình A"). Có thể để trống. */
  chuThich: string;
  anh: string;
  rong: number;
  cao: number;
  /** Mô tả thầy viết để AI vẽ hình (giữ lại để vẽ lại). */
  moTa?: string;
  /** 'PHAI': hình đặt bên phải đề bài, chữ ở bên trái (bài toán ngắn có hình kèm số liệu). Bỏ trống: hình nằm riêng theo [Hình n]. */
  canh?: 'PHAI';
}

export const TOI_DA_HINH_MOT_CAU = 6;
export const TOI_DA_KY_TU_MOT_HINH = 320_000;
export const TOI_DA_KY_TU_HINH_CA_DE = 2_800_000;
const DAU_ANH = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/;

/** Phần giáo viên (hoặc AI) điền cho một câu. Giữ nguyên khi dựng lại đề. */
export interface NoiDungCau {
  deBai: string;
  /** Trắc nghiệm nhiều lựa chọn: đúng 4 phương án A–D. Đúng sai: mỗi ý một dòng. Dạng khác để trống. */
  luaChon: string[];
  /** NLC: "A".."D". Đúng sai: chuỗi Đ/S theo thứ tự ý, ví dụ "ĐSĐS". Dạng khác: đáp án viết ra. */
  dapAn: string;
  huongDanCham: string;
  /** Mô tả hình, bảng, bài đọc đi kèm (để dàn trang). */
  ghiChuHinh: string;
  /** Hình thật đi kèm câu. Đề cũ chưa có trường này. */
  hinh?: HinhCau[];
  /** Bài Viết Tiếng Việt: các đề AI soạn để giáo viên chọn. Chỉ đề đang dùng (deBai) được in và xuất Word. */
  deLuaChon?: DeVietLuaChon[];
}

export interface DeVietLuaChon { deBai: string; huongDanCham: string }

/** Yêu cầu hình lấy từ đặc tả (không sửa ở bước tạo đề). */
export interface YeuCauHinh { kieu: Exclude<KieuHinhKem, 'KHONG'>; moTa: string; vaiTro?: VaiTroHinh }

export interface CauDe extends NoiDungCau {
  khoa: string;
  cau: string;
  yNho: string[] | null;
  /** Hình kèm theo mà đặc tả yêu cầu. */
  yeuCauHinh?: YeuCauHinh;
  muc: MucDo;
  hinhThuc: HinhThucCau;
  dang: DangCau | null;
  diem: number;
  yccd: string;
}

export interface DeKiemTra {
  loai: 'DE';
  ma_mon: string;
  ky_kiem_tra: KyKiemTra;
  /** Phiên bản đặc tả đã xác nhận mà đề này kế thừa. */
  phien_ban_dac_ta: number;
  cau: CauDe[];
  /** Chỉ có ở đề Tiếng Việt: bài đọc hiểu và bốn bài đọc thành tiếng. */
  tiengViet?: NoiDungTiengViet;
}

export interface KetQuaKiemDinhDe {
  hopLe: boolean;
  loi: string[];
  canhBao: string[];
}

const lamTron = (x: number) => Math.round(x * 100) / 100;
const chuanHoa = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

export const NOI_DUNG_RONG: NoiDungCau = { deBai: '', luaChon: [], dapAn: '', huongDanCham: '', ghiChuHinh: '' };

// ---------------------------------------------------------------------------
// Khung hình trong đề bài: một dòng riêng "[Hình 1]" là vị trí chèn hình số 1
// ---------------------------------------------------------------------------

const KHUNG_CA_DONG = /^\s*\[Hình\s*(\d+)\]\s*$/i;

export const nhanKhung = (so: number) => `[Hình ${so}]`;

export function soKhungTrongDeBai(deBai: string): number[] {
  return deBai.split(/\n/).map((d) => KHUNG_CA_DONG.exec(d)?.[1]).filter((x): x is string => !!x).map(Number);
}

/** Tách đề bài thành các đoạn chữ và vị trí khung hình (khung: số thứ tự 1, 2, 3…). */
export function tachDeBaiTheoKhung(deBai: string): { chu?: string; khung?: number }[] {
  return deBai.split(/\n/).map((d) => d.trim()).filter(Boolean).map((d) => {
    const m = KHUNG_CA_DONG.exec(d);
    return m ? { khung: Number(m[1]) } : { chu: d };
  });
}

/** Hình chưa có chỗ trong đề bài (không có [Hình n] tương ứng): in thành một hàng sau đề bài. */
export function chiSoHinhChuaGan(c: Pick<CauDe, 'deBai' | 'hinh'>): number[] {
  const da = new Set(soKhungTrongDeBai(c.deBai));
  return (c.hinh ?? []).map((_, i) => i).filter((i) => !da.has(i + 1));
}

/** Chèn dòng "[Hình n]" vào đề bài tại vị trí con trỏ (cuối đề nếu không rõ), luôn nằm trên dòng riêng. */
export function chenKhungVaoDeBai(deBai: string, so: number, viTri?: number): string {
  const p = viTri === undefined || viTri < 0 || viTri > deBai.length ? deBai.length : viTri;
  const truoc = deBai.slice(0, p).replace(/[ \t]+$/, '');
  const sau = deBai.slice(p).replace(/^[ \t]+/, '');
  const dauXuong = truoc && !truoc.endsWith('\n') ? '\n' : '';
  const cuoiXuong = sau && !sau.startsWith('\n') ? '\n' : '';
  return `${truoc}${dauXuong}${nhanKhung(so)}${cuoiXuong}${sau}`;
}

/** Bỏ khung số `so` khỏi đề bài và đánh số lại các khung sau nó. */
export function xoaKhungKhoiDeBai(deBai: string, so: number): string {
  return deBai.split('\n').filter((d) => KHUNG_CA_DONG.exec(d)?.[1] !== String(so)).map((d) => {
    const m = KHUNG_CA_DONG.exec(d);
    return m && Number(m[1]) > so ? nhanKhung(Number(m[1]) - 1) : d;
  }).join('\n');
}

/** Đổi chỗ khung a và b (số thứ tự từ 1) trong đề bài. */
export function doiKhungTrongDeBai(deBai: string, a: number, b: number): string {
  return deBai.split('\n').map((d) => {
    const m = KHUNG_CA_DONG.exec(d);
    if (!m) return d;
    const n = Number(m[1]);
    return n === a ? nhanKhung(b) : n === b ? nhanKhung(a) : d;
  }).join('\n');
}

export function nhanCau(c: Pick<CauDe, 'cau'> & Partial<Pick<CauDe, 'khoa' | 'yNho'>>): string {
  if (!/^\d+$/.test(c.cau)) return c.cau;
  // Phần của câu chia ý ở nhiều dòng ma trận (khóa 8a, 8bcd): ghi rõ ý
  return laPhanCauTach(c) ? `Câu ${c.cau} (${c.yNho!.join(', ')})` : `Câu ${c.cau}`;
}

/** Đếm số câu theo số thứ tự câu duy nhất (các ý cùng số câu chỉ tính là 1 câu). */
export function demSoCauDe(cau: Pick<CauDe, 'cau'>[]): number {
  return new Set(cau.map((c) => c.cau)).size;
}

/** Câu là một phần của câu chia ý (khóa cuối khác số câu, ví dụ ".../8bcd" với câu "8"). */
export function laPhanCauTach(c: Pick<CauDe, 'cau'> & Partial<Pick<CauDe, 'khoa' | 'yNho'>>): boolean {
  const cuoi = c.khoa?.split('/').pop();
  return !!c.yNho?.length && !!cuoi && cuoi !== c.cau && cuoi === `${c.cau}${c.yNho.join('')}`;
}

// ---------------------------------------------------------------------------
// Dựng đề
// ---------------------------------------------------------------------------

function luaChonMau(dang: DangCau | null, yNho: string[] | null, lop?: number | null): string[] {
  if (dang === 'NLC') return Array.from({ length: soPhuongAnNlcTheoLop(lop) }, () => '');
  if (dang === 'DS') return (yNho ?? ['a', 'b', 'c', 'd']).map(() => '');
  if (dang === 'NOI') return ['::', '::'];
  if (dang === 'SAP_XEP') return ['', '', ''];
  return [];
}

/** Mỗi dòng đặc tả thành một câu trống của đề. Phần nội dung để trống, không tự đoán. */
export function taoDeTuDacTa(dacTa: DacTa, phienBanDacTa: number, noiDungCu: Record<string, NoiDungCau> = {}, tiengVietCu?: NoiDungTiengViet, lop?: number | null): DeKiemTra {
  return {
    ...(dacTa.ma_mon === 'TIENG_VIET' ? { tiengViet: tiengVietCu ?? taoNoiDungTiengVietRong() } : {}),
    loai: 'DE',
    ma_mon: dacTa.ma_mon,
    ky_kiem_tra: dacTa.ky_kiem_tra,
    phien_ban_dac_ta: phienBanDacTa,
    cau: xepDongTheoCau(dacTa.dong).map((r) => ({
      khoa: r.khoa,
      cau: r.cau,
      yNho: r.yNho,
      muc: r.muc,
      hinhThuc: r.hinhThuc,
      dang: r.dang,
      diem: r.diem,
      yccd: r.yccd,
      ...(r.hinhKem && r.hinhKem !== 'KHONG' ? { yeuCauHinh: { kieu: r.hinhKem, moTa: r.moTaHinh ?? '', ...(r.vaiTroHinh ? { vaiTro: r.vaiTroHinh } : {}) } } : {}),
      ...(noiDungCu[r.khoa] ?? { ...NOI_DUNG_RONG, luaChon: luaChonMau(r.dang, r.yNho, lop) }),
    })),
  };
}

/**
 * Số dòng chấm chừa cho câu tự luận (cả đề in và bản xem trước dùng chung).
 * Bài viết: 18 dòng. Toán cần nhiều chỗ hơn (đặt tính, lời giải, đáp số); đề bài có "đặt tính" thì chừa ít nhất 6 dòng.
 */
/** Chỗ chấm trong đề bài ("... cm²", "…") để học sinh điền thẳng vào. */
const CHO_CHAM = /\.{3,}|…+/g;

/** Câu tự luận điền thẳng vào chỗ chấm (đổi đơn vị đo, điền số…): không cần dòng kẻ trả lời bên dưới. */
export function laDienChoCham(c: Pick<CauDe, 'dang' | 'deBai'> & Partial<Pick<CauDe, 'hinhThuc'>>): boolean {
  if (c.dang === 'VIET' || c.dang === 'DS' || c.hinhThuc === 'TN') return false;
  return /\.{3,}|…/.test(c.deBai);
}

/** Kéo dài chỗ chấm đủ rộng để học sinh viết số, đơn vị (khoảng 3–4 cm). */
export function moRongChoCham(deBai: string): string {
  return deBai.replace(CHO_CHAM, '……………………');
}

/** Toán: bài toán có lời văn cần chỗ cho lời giải, phép tính, đáp số */
export const SO_DONG_BAI_TOAN_LOI_VAN = 8;

/** Bài toán có lời văn (Toán tự luận): in sẵn chữ "Bài giải" và chừa đủ dòng cho lời giải, phép tính, đáp số. */
export function laBaiToanLoiVan(c: Pick<CauDe, 'dang' | 'deBai'> & Partial<Pick<CauDe, 'hinhThuc'>>, maMon: string): boolean {
  if (maMon !== 'TOAN' || c.hinhThuc !== 'TL' || c.dang === 'DS' || c.dang === 'VIET') return false;
  if (laDienChoCham(c) || tachYTrongDeBai(c.deBai)) return false;
  const s = c.deBai.toLowerCase();
  if (/^\s*bài giải\b/m.test(s)) return false;
  if (/đặt tính|tính bằng cách thuận tiện|tính giá trị|tính nhẩm|dùng thước|vẽ đường thẳng|vẽ góc/.test(s)) return false;
  return /hỏi\b|tìm hai số|tính (diện tích|chu vi|tổng|hiệu|trung bình)/.test(s);
}

export function soDongTraLoi(c: Pick<CauDe, 'dang' | 'diem' | 'deBai'> & Partial<Pick<CauDe, 'hinhThuc'>>, maMon: string): number {
  if (c.dang === 'VIET') return 18;
  if (laDienChoCham(c)) return 0;
  // Bài toán có lời văn: 3 dòng lời giải, 3 dòng phép tính, 2 dòng đáp số
  if (laBaiToanLoiVan(c, maMon)) return SO_DONG_BAI_TOAN_LOI_VAN;
  const toan = maMon === 'TOAN';
  if (!toan) {
    const s = c.deBai.toLowerCase();
    if (/đặt tính|giải bài toán|bài giải|lời giải/i.test(s)) return 6;
    const nhieuYHoacQuyTrinh = /quy trình|các bước|trình bày|so sánh|phân tích|\b(ba|3|bốn|4)\s+(ý|biện pháp|lợi ích|cách|việc|lý do|nguyên nhân|dụng cụ|bước)\b/i.test(s);
    const motYNgan = (/\b(một|1)\s+(biện pháp|lợi ích|cách|việc|lý do|nguyên nhân|tác dụng|ví dụ|ý|đặc điểm|vai trò|nhận xét)\b/i.test(s)
      || /^(?:em\s+)?(?:hãy\s+)?(?:nêu|kể|ghi|chọn|viết)\s+(?:tên\s+)?(?:một|1)\b/i.test(s.trim()))
      && !nhieuYHoacQuyTrinh && !/giải thích|vì sao|tại sao/i.test(s);
    if (motYNgan) return c.diem >= 1.5 ? 3 : 2;
    if (nhieuYHoacQuyTrinh) return Math.max(4, Math.min(6, Math.ceil(c.diem * 3) + 1));
    if (/giải thích|vì sao|tại sao|\b(hai|2)\s+(ý|biện pháp|lợi ích|cách|việc|lý do|nguyên nhân|dụng cụ)\b/i.test(s)) {
      return Math.max(3, Math.min(5, Math.ceil(c.diem * 3) + 1));
    }
    return Math.max(2, Math.min(5, Math.ceil(c.diem * 3) + 1));
  }
  // Toán: 0,5 điểm 3 dòng, 1 điểm 4 dòng, 1,5 điểm 6 dòng (tổ giới hạn đề Toán 3 trang)
  const goc = Math.ceil(c.diem * 3) + 1;
  let n = Math.max(3, Math.min(7, goc));
  if (/đặt tính|giải bài toán|bài giải|lời giải/i.test(c.deBai)) n = Math.max(n, 5);
  // Câu vẽ trực tiếp lên hình hoặc chỉ cần ghi một tên, một số: 2 dòng là đủ
  if (/(^|[\s,.])vẽ(?=[\s,.:]|$)|viết tên|ghi tên/i.test(c.deBai) && !/giải|tính/i.test(c.deBai)) n = 2;
  return n;
}

/** Số dòng kẻ tối thiểu khi phải nén đề cho vừa số trang tổ quy định */
export function soDongToiThieu(c: Pick<CauDe, 'dang' | 'diem' | 'deBai'> & Partial<Pick<CauDe, 'hinhThuc'>>, maMon: string): number {
  const n = soDongTraLoi(c, maMon);
  if (n === 0) return 0;
  // Bài toán có lời văn không bao giờ bị bớt dòng khi nén trang
  if (laBaiToanLoiVan(c, maMon)) return n;
  if (/giải bài toán|bài giải|lời giải/i.test(c.deBai) || (maMon === 'TOAN' && c.diem >= 1.5)) return Math.min(n, 4);
  if (/quy trình|các bước/i.test(c.deBai)) return Math.min(n, 3);
  return Math.min(n, 2);
}

export interface DeBaiNhieuY { dau: string; y: { nhan: string; nd: string }[]; datTinh: boolean }

/**
 * Tách đề bài có các ý a), b), c)… trên cùng một dòng (ví dụ "Đặt tính rồi tính: a) 45 678 + 23 456; b) …")
 * để dàn thành lưới hai cột, mỗi ý một ô. Không có ít nhất hai ý liên tiếp a), b) thì trả về null.
 */
export function tachYTrongDeBai(deBai: string): DeBaiNhieuY | null {
  const t = deBai.replace(/\s+/g, ' ').trim();
  const vt: { nhan: string; bd: number; sau: number }[] = [];
  let tuViTri = 0;
  // Ý đầu có thể không phải a) (phần sau của câu chia ý: b), c), d))
  const dauTien = /(^|[^\p{L}\d])([a-f])\)/u.exec(t)?.[2] ?? 'a';
  for (const nhan of 'abcdef'.slice('abcdef'.indexOf(dauTien))) {
    const re = new RegExp(`(^|[^\\p{L}\\d])${nhan}\\)\\s*`, 'u');
    const m = re.exec(t.slice(tuViTri));
    if (!m) break;
    const bd = tuViTri + m.index + m[1].length;
    vt.push({ nhan, bd, sau: tuViTri + m.index + m[0].length });
    tuViTri = vt[vt.length - 1].sau;
  }
  if (vt.length < 2) return null;
  const lam = (x: string) => x.replace(/[\s;,.]+$/, '').trim();
  const y = vt.map((v, i) => ({ nhan: v.nhan, nd: lam(t.slice(v.sau, i + 1 < vt.length ? vt[i + 1].bd : t.length)) }));
  if (y.some((k) => !k.nd)) return null;
  const dau = t.slice(0, vt[0].bd).trim();
  return { dau, y, datTinh: /đặt tính/i.test(dau) };
}

/**
 * Đáp án câu Đúng/Sai về chuỗi "ĐSĐS". Nhận cả kiểu AI hay ghi: "a) Đ; b) S; c) Đ; d) S", "Đúng, Sai, Đúng, Sai".
 * (Chạy thử 01/12/2026: đề LS&ĐL câu 5 bị báo lỗi vì đáp án ghi "a) Đ; b) S…".)
 */
export function chuanHoaDapAnDS(dapAn: string): string {
  const t = (dapAn ?? '').normalize('NFC').toUpperCase();
  if (/^[ĐS\s,;]*$/.test(t)) return t.replace(/[\s,;]/g, '');
  const ds = [...t.matchAll(/(?:^|[\s;,:)(.])(ĐÚNG|SAI|Đ|S)(?=$|[\s;,.)])/g)].map((m) => (m[1] === 'SAI' || m[1] === 'S' ? 'S' : 'Đ'));
  return ds.join('');
}

const THU_TU_PA: Record<string, number> = { 'nhất': 0, 'một': 0, 'hai': 1, 'ba': 2, 'tư': 3, 'bốn': 3 };

/**
 * Chữ cái đáp án của câu trắc nghiệm chọn phương án (NLC, hoặc TN chưa ghi dạng mà có phương án).
 * Nhận cả kiểu AI hay ghi: "C", "C. 800 000", nội dung phương án, "… (phương án thứ hai)".
 * Không xác định được thì trả null. (Thêm 01/12/2026 sau khi chạy thử đề thật.)
 */
export function chuCaiDapAnTN(c: Pick<CauDe, 'dapAn' | 'luaChon' | 'dang' | 'hinhThuc'>): string | null {
  if (c.dang === 'DS' || !(c.dang === 'NLC' || (c.hinhThuc === 'TN' && !c.dang))) return null;
  const pa = c.luaChon;
  if (!pa.some((x) => x.trim())) return null;
  const goc = (c.dapAn ?? '').normalize('NFC').trim();
  if (!goc) return null;
  const chu = (i: number) => (i >= 0 && i < pa.length && i < NHAN_LUA_CHON.length ? NHAN_LUA_CHON[i] : null);
  const m1 = goc.match(/^([A-D])(?:$|[.):\s])/i);
  if (m1) return chu(NHAN_LUA_CHON.indexOf(m1[1].toUpperCase() as (typeof NHAN_LUA_CHON)[number]));
  const m2 = goc.toLowerCase().match(/phương án (?:thứ )?(nhất|một|hai|ba|tư|bốn)\b/);
  if (m2) return chu(THU_TU_PA[m2[1]]);
  const gon = (x: string) => x.normalize('NFC').toLowerCase().replace(/\([^)]*phương án[^)]*\)/g, '').replace(/\s+/g, ' ').replace(/[.。]$/, '').trim();
  const g = gon(goc);
  let i = pa.findIndex((x) => x.trim() && gon(x) === g);
  if (i < 0) {
    const gan = pa.map((x, k) => ({ k, x: gon(x) })).filter((o) => o.x.length > 3 && (g.includes(o.x) || o.x.includes(g)));
    if (gan.length === 1) i = gan[0].k;
  }
  return chu(i);
}

/** Đáp án viết ra để in: NLC kèm nội dung phương án, Đúng/Sai theo từng ý. */
export function dapAnHienThi(c: CauDe): string {
  const coPA = c.luaChon.some((x) => x.trim());
  if (c.dang === 'NLC' || (c.hinhThuc === 'TN' && c.dang !== 'DS' && coPA)) {
    // Đáp án trắc nghiệm luôn ghi "chữ cái. nội dung", kể cả khi đáp án lưu là nội dung phương án
    const goc = c.dapAn.trim();
    const chuCai = chuCaiDapAnTN(c);
    const i = chuCai ? (NHAN_LUA_CHON as readonly string[]).indexOf(chuCai) : -1;
    if (i < 0) return goc;
    return c.luaChon[i]?.trim() ? `${NHAN_LUA_CHON[i]}. ${c.luaChon[i]}` : NHAN_LUA_CHON[i];
  }
  if (c.dang === 'DS') return Array.from(chuanHoaDapAnDS(c.dapAn)).map((k, i) => `${(c.yNho ?? [])[i] ?? String.fromCharCode(97 + i)}) ${k === 'Đ' ? 'Đúng' : 'Sai'}`).join('; ');
  return c.dapAn;
}

export function layNoiDung(d: DeKiemTra): Record<string, NoiDungCau> {
  const kq: Record<string, NoiDungCau> = {};
  for (const c of d.cau) kq[c.khoa] = { deBai: c.deBai, luaChon: c.luaChon, dapAn: c.dapAn, huongDanCham: c.huongDanCham, ghiChuHinh: c.ghiChuHinh, hinh: c.hinh ?? [], ...(c.deLuaChon?.length ? { deLuaChon: c.deLuaChon } : {}) };
  return kq;
}

/**
 * Làm đề mới cho kì khác từ một đề đã duyệt: chép đề bài, phương án, đáp án, hướng dẫn chấm, hình của những câu
 * trùng mã câu VÀ cùng hình thức, dạng, số ý với đặc tả mới. Câu còn lại để trống. Bài đọc Tiếng Việt không chép
 * (mỗi kì dùng bài đọc khác). Thầy phải rà lại từng câu theo YCCĐ, tuần, bài của kì mới.
 */
export function saoChepDeSangKyMoi(dacTaDich: DacTa, phienBanDich: number, nguon: DeKiemTra, lop?: number | null): { de: DeKiemTra; daChep: string[]; trong: string[] } {
  const nguonTheoKhoa = new Map(nguon.cau.map((c) => [c.khoa, c]));
  const noiDungCu: Record<string, NoiDungCau> = {};
  const daChep: string[] = [];
  const trong: string[] = [];
  for (const r of dacTaDich.dong) {
    const c = nguonTheoKhoa.get(r.khoa);
    const khop = !!c && (lop == null || r.dang !== 'NLC' || c.luaChon.length === soPhuongAnNlcTheoLop(lop))
      && c.hinhThuc === r.hinhThuc && c.dang === r.dang && (c.yNho?.length ?? 0) === (r.yNho?.length ?? 0);
    if (c && khop) {
      noiDungCu[r.khoa] = { deBai: c.deBai, luaChon: c.luaChon, dapAn: c.dapAn, huongDanCham: c.huongDanCham, ghiChuHinh: c.ghiChuHinh, hinh: c.hinh ?? [] };
      daChep.push(r.khoa);
    } else trong.push(r.khoa);
  }
  return { de: taoDeTuDacTa(dacTaDich, phienBanDich, noiDungCu, undefined, lop), daChep, trong };
}

/** Dựng lại đề khi đặc tả đổi: giữ nội dung câu còn nguyên yêu cầu; báo câu mới, câu bị bỏ, câu đổi yêu cầu cần soạn lại. */
export function dungLaiDe(dacTaMoi: DacTa, phienBanMoi: number, cu: DeKiemTra, lop?: number | null): { de: DeKiemTra; moi: string[]; bo: string[]; doi: string[]; doiHinh: string[] } {
  // Chỉ giữ nội dung câu khi yêu cầu của câu còn y nguyên (YCCĐ, mức, hình thức, dạng, ý nhỏ).
  // Câu đổi yêu cầu thì soạn lại: câu cũ không còn đo đúng YCCĐ mới.
  const gon = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
  const dongMoi = new Map(dacTaMoi.dong.map((r) => [r.khoa, r]));
  const tatCa = layNoiDung(cu);
  const noiDungCu: Record<string, NoiDungCau> = {};
  const doi: string[] = [];
  // Câu giữ nguyên yêu cầu nhưng đặc tả đổi hình kèm (kiểu, mô tả, vai trò): giữ chữ, bỏ hình cũ để làm lại hình (02/12/2026)
  const doiHinh: string[] = [];
  const hinhCua = (kieu: string | undefined, moTa: string | undefined, vaiTro: string | undefined) =>
    !kieu || kieu === 'KHONG' ? '' : `${kieu}|${gon(moTa ?? '')}|${vaiTro ?? ''}`;
  for (const c of cu.cau) {
    const r = dongMoi.get(c.khoa);
    if (!r) continue;
    const giong = gon(r.yccd) === gon(c.yccd) && r.muc === c.muc && r.hinhThuc === c.hinhThuc && r.dang === c.dang
      && JSON.stringify(r.yNho ?? null) === JSON.stringify(c.yNho ?? null);
    if (giong) {
      const hinhMoi = hinhCua(r.hinhKem, r.moTaHinh ?? '', r.vaiTroHinh);
      const hinhCu = hinhCua(c.yeuCauHinh?.kieu, c.yeuCauHinh?.moTa, c.yeuCauHinh?.vaiTro);
      if (hinhMoi !== hinhCu && c.deBai.trim()) {
        noiDungCu[c.khoa] = { ...tatCa[c.khoa], hinh: [] };
        doiHinh.push(c.khoa);
      } else noiDungCu[c.khoa] = tatCa[c.khoa];
    } else if (c.deBai.trim()) doi.push(c.khoa);
  }
  const de = taoDeTuDacTa(dacTaMoi, phienBanMoi, noiDungCu, cu.tiengViet, lop);
  const khoaMoi = new Set(dacTaMoi.dong.map((r) => r.khoa));
  const khoaCu = new Set(cu.cau.map((c) => c.khoa));
  const moi = dacTaMoi.dong.filter((r) => !khoaCu.has(r.khoa)).map((r) => r.khoa);
  const bo = cu.cau.filter((c) => !khoaMoi.has(c.khoa)).map((c) => c.khoa);
  return { de, moi, bo, doi, doiHinh };
}

// ---------------------------------------------------------------------------
// Tiến độ và kiểm định
// ---------------------------------------------------------------------------

/** Một câu coi là xong khi có đề bài, đáp án (hoặc hướng dẫn chấm với bài viết) và lựa chọn đủ. */
export function cauDaXong(c: CauDe, lop?: number | null): boolean {
  return kiemDinhMotCau(c, lop).length === 0;
}

/**
 * Nhóm các ô của đề theo câu. Các ý cùng số câu trong cùng một phần (ví dụ "Câu 8 (a)" và
 * "Câu 8 (b, c, d)", khóa chinh/p1/8a và chinh/p1/8bcd) là một câu.
 */
export function nhomOTheoCau<T extends Pick<CauDe, 'cau' | 'khoa'>>(cau: T[]): T[][] {
  const nhom = new Map<string, T[]>();
  for (const c of cau) {
    const phan = c.khoa.includes('/') ? c.khoa.slice(0, c.khoa.lastIndexOf('/')) : '';
    const k = `${phan}|${c.cau}`;
    const ds = nhom.get(k);
    if (ds) ds.push(c);
    else nhom.set(k, [c]);
  }
  return [...nhom.values()];
}

/** Tiến độ tính theo câu: một câu chỉ tính là xong khi mọi ý (mọi ô) của câu đó đã đủ. */
export function tienDoDe(d: DeKiemTra, lop?: number | null): { xong: number; tong: number } {
  const nhom = nhomOTheoCau(d.cau);
  return { xong: nhom.filter((ds) => ds.every((c) => cauDaXong(c, lop))).length, tong: nhom.length };
}

/** Số câu còn ô trống (chưa có đề bài). Câu chia ý chỉ tính một lần. */
export function demCauConTrong<T extends Pick<CauDe, 'cau' | 'khoa' | 'deBai'>>(cau: T[]): number {
  return nhomOTheoCau(cau).filter((ds) => ds.some((c) => !c.deBai.trim())).length;
}

function kiemDinhMotCau(c: CauDe, lop?: number | null): string[] {
  const loi: string[] = [];
  const t = nhanCau(c);
  if (!c.deBai.trim()) loi.push(`${t}: chưa có đề bài.`);
  const hinh = c.hinh ?? [];
  if (hinh.length > TOI_DA_HINH_MOT_CAU) loi.push(`${t}: tối đa ${TOI_DA_HINH_MOT_CAU} hình mỗi câu.`);
  hinh.forEach((h, i) => { if (!h.anh) loi.push(`${t}: khung hình ${i + 1} chưa có ảnh.`); });
  if (c.yeuCauHinh && c.yeuCauHinh.vaiTro !== 'HO_TRO' && !hinh.some((h) => h.anh)) {
    loi.push(`${t}: hình là dữ kiện bắt buộc nhưng chưa có ảnh. Mở Xem đề, bấm "Làm lại hình" ở câu này.`);
  }
  if (hinh.some((h) => h.anh && (!DAU_ANH.test(h.anh) || h.anh.length > TOI_DA_KY_TU_MOT_HINH))) loi.push(`${t}: có hình không đúng định dạng hoặc quá nặng. Thêm lại hình (PNG hoặc JPG).`);
  for (const so of new Set(soKhungTrongDeBai(c.deBai))) if (so < 1 || so > hinh.length) loi.push(`${t}: đề bài có [Hình ${so}] nhưng câu chưa có khung hình số ${so}.`);
  if (hinh.some((h) => h.anh && laHinhAIVe(h) && laHinhBanDo({ moTa: h.moTa, deBai: c.deBai }))) {
    loi.push(`${t}: bản đồ, lược đồ do AI vẽ, không được dùng. Xóa hình và lấy lược đồ từ SGK.`);
  }

  if (c.dang === 'NLC') {
    const nhan = nhanLuaChonTheoLop(lop);
    const soCan = nhan.length;
    const co = c.luaChon.filter((x) => x.trim());
    if (c.luaChon.length !== soCan || co.length !== soCan) {
      loi.push(`${t}${lop ? ` – lớp ${lop}` : ''} hiện có ${co.length} phương án; cần đủ ${nhan.join(', ')}.`);
    } else if (new Set(c.luaChon.map(chuanHoa)).size < soCan) {
      loi.push(`${t}: có phương án trùng nhau.`);
    }
    if (!nhan.includes(c.dapAn.trim().toUpperCase())) {
      loi.push(`${t}: đáp án phải là ${nhan.slice(0, -1).join(', ')} hoặc ${nhan[nhan.length - 1]}.`);
    }
  } else if (c.hinhThuc === 'TN' && !c.dang && c.luaChon.some((x) => x.trim()) && c.dapAn.trim() && !chuCaiDapAnTN(c)) {
    loi.push(`${t}: đáp án "${c.dapAn.trim().slice(0, 40)}" chưa khớp phương án nào. Ghi chữ cái A, B, C hoặc D.`);
  } else if (c.dang === 'DS') {
    const soY = c.yNho?.length ?? c.luaChon.length;
    if (c.luaChon.length !== soY || c.luaChon.some((x) => !x.trim())) loi.push(`${t}: cần nội dung đủ ${soY} ý để chọn Đúng/Sai.`);
    const kyTu = Array.from(chuanHoaDapAnDS(c.dapAn));
    if (kyTu.length !== soY || kyTu.some((k) => k !== 'Đ' && k !== 'S')) loi.push(`${t}: đáp án cần ${soY} ký tự Đ hoặc S, ví dụ "ĐSĐS".`);
  } else if (c.dang === 'NOI') {
    const cap = c.luaChon.filter((x) => x.includes('::') && x.split('::').every((v) => v.trim()));
    if (cap.length < 2) loi.push(`${t}: dạng nối cặp cần ít nhất 2 cặp (định dạng "Cột A :: Cột B").`);
    if (!c.dapAn.trim()) loi.push(`${t}: chưa có đáp án các cặp nối đúng.`);
  } else if (c.dang === 'SAP_XEP') {
    const buoc = c.luaChon.filter((x) => x.trim());
    if (buoc.length < 2) loi.push(`${t}: dạng sắp xếp cần ít nhất 2 bước/mục.`);
    if (!c.dapAn.trim()) loi.push(`${t}: chưa có đáp án thứ tự đúng.`);
  } else if (c.dang === 'VIET') {
    if (!c.huongDanCham.trim()) loi.push(`${t}: bài viết cần hướng dẫn chấm (các ý cho điểm).`);
  } else {
    if (!c.dapAn.trim()) loi.push(`${t}: còn thiếu nội dung đáp án${c.hinhThuc === 'TL' ? ' (đáp án tham khảo)' : ''}.`);
    // Trắc nghiệm chưa rõ dạng (nối, điền, chọn…): lựa chọn là tùy chọn, nhưng đã nhập thì phải đủ để chọn
    const coChu = c.luaChon.filter((x) => x.trim());
    if (c.hinhThuc === 'TN' && coChu.length === 1) loi.push(`${t}: có lựa chọn nhưng mới nhập một phương án.`);
  }

  if (c.hinhThuc === 'TL' && c.dang !== 'VIET') {
    if (!c.huongDanCham.trim() && c.diem > 0.5) {
      loi.push(`${t}: câu ${String(c.diem).replace('.', ',')} điểm cần hướng dẫn chấm chia điểm.`);
    }
    const mBuoc = /nêu\s+(?:đủ\s+)?(\d+|hai|ba|bốn|năm)\s+bước/i.exec(c.huongDanCham);
    if (mBuoc && c.dapAn.trim()) {
      const can = docSo(mBuoc[1]);
      const co = c.dapAn.split(/\n+|(?=\(\d+\))|(?=Bước\s+\d+)/i).map((x) => x.trim()).filter(Boolean).length;
      if (can > 1 && co < can) loi.push(`${t}: còn thiếu nội dung đáp án đủ ${can} bước.`);
    }
  }
  return loi;
}

export interface TuyChonKiemDinhDe {
  /** Số phiên bản đặc tả đã xác nhận mới nhất, để báo khi đề kế thừa bản cũ. */
  phienBanDacTaMoiNhat?: number;
  /** Đề Tiếng Việt làm theo phần: chỉ kiểm tra câu và bài đọc của phần này (không xét tổng điểm cả đề). */
  phan?: 'docHieu' | 'thanhTieng' | 'viet';
  /** Khối lớp của đề (1–5) để kiểm tra đúng số phương án A–C (lớp 1–3) hoặc A–D (lớp 4–5). */
  lop?: number | null;
}

/** Câu (khóa) thuộc phần nào của đề Tiếng Việt. */
export function khoaThuocPhanTV(khoa: string, phan: 'docHieu' | 'thanhTieng' | 'viet'): boolean {
  if (phan === 'docHieu') return khoa.startsWith('doc/doc_hieu/');
  if (phan === 'viet') return khoa.startsWith('viet/');
  return false;
}

const SO_CHU_MAP: Record<string, number> = { một: 1, hai: 2, ba: 3, bốn: 4, năm: 5 };
const docSo = (s: string) => (/^\d+$/.test(s) ? Number(s) : (SO_CHU_MAP[s.toLowerCase()] ?? 0));

export const DIEM_THANH_PHAN_TOI_THIEU = 0.5;

export interface KetQuaPhanTichDiem {
  trangThai: 'HOP_LE' | 'MAU_THUAN' | 'CHUA_RO' | 'THIEU_DIEM_GOC';
  diemTinhDuoc: number;
  cachTinh: 'CONG_Y' | 'MUC_THAY_THE' | 'CHON_K_TRONG_N' | 'TOI_DA' | 'CHUA_RO' | 'THIEU_DIEM_GOC';
  doanLienQuan: string;
  phepTinh?: string;
}

const DAU_HIEU_MUC_THAY_THE = /(hoặc|chỉ\s+nêu|mới\s+nêu|chưa\s+đầy\s+đủ|chưa\s+rõ|không\s+trả\s+lời|trả\s+lời\s+đầy\s+đủ|làm\s+đúng\s+cả|cả\s+\d+\s+ý|đúng\s+\d+\s+trong|mức\s+tối\s+đa|sai\s+hoàn\s+toàn)/i;
const DAU_HIEU_THIEU_DIEM_GOC = /(một\s+nửa\s+số\s+điểm(\s+của\s+ý(\s+đó)?)?|1\/2\s+số\s+điểm|nửa\s+số\s+điểm)/i;

const RE_SO_DIEM = /(?<!\p{L})(\d+(?:[.,]\d+)?)\s*(?:điểm|đ)(?![\p{L}\d])/giu;
const RE_SO_DIEM_KHONG_TOI_DA = /(?<!\p{L})(\d+(?:[.,]\d+)?)\s*(?:điểm|đ)(?![\p{L}\d])(?!\s*tối\s*đa)/giu;

/** Tách chuỗi theo dấu phẩy/chấm phẩy ở ngoài ngoặc đơn (tránh cắt nhầm số thập phân 0,4 hay ghi chú trong ngoặc). */
function tachNgoaiNgoac(s: string): string[] {
  const kq: string[] = [];
  let batDau = 0;
  let ngoac = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(') ngoac++;
    else if (ch === ')' && ngoac > 0) ngoac--;
    else if (ngoac === 0 && (ch === '\n' || ch === ';')) {
      kq.push(s.slice(batDau, i).trim());
      batDau = i + 1;
    } else if (ngoac === 0 && ch === ',' && !/^\d/.test(s.slice(i + 1)) && RE_SO_DIEM.test(s.slice(batDau, i))) {
      RE_SO_DIEM.lastIndex = 0;
      kq.push(s.slice(batDau, i).trim());
      batDau = i + 1;
    }
    RE_SO_DIEM.lastIndex = 0;
  }
  kq.push(s.slice(batDau).trim());
  return kq.filter(Boolean);
}

/** Tách hướng dẫn chấm thành từng dòng: xuống dòng, hoặc dấu chấm kết thúc câu ở ngoài ngoặc. */
function tachCauHuongDan(s: string): string[] {
  const kq: string[] = [];
  for (const dong of s.split(/\n/)) {
    let batDau = 0;
    let ngoac = 0;
    for (let i = 0; i < dong.length; i++) {
      const ch = dong[i];
      if (ch === '(') ngoac++;
      else if (ch === ')' && ngoac > 0) ngoac--;
      else if (ch === '.' && ngoac === 0 && /\s/.test(dong[i + 1] ?? '') && /\p{Lu}/u.test(dong.slice(i + 1).trimStart().charAt(0)) && !/\btr$/i.test(dong.slice(batDau, i))) {
        kq.push(dong.slice(batDau, i).trim());
        batDau = i + 1;
      }
    }
    kq.push(dong.slice(batDau).trim());
  }
  return kq.filter(Boolean);
}

const DAU_HIEU_MUC_BO_PHAN = /\b(nếu\s+chỉ|chỉ\s+nêu|chỉ\s+viết|một\s+phần|nêu\s+được\s+\d+\s*ý|chưa\s+đầy\s+đủ|đúng\s+một\s+phần)\b/i;

/** Tách một đoạn thành các mục điểm riêng (kể cả khi nhiều ý có điểm nằm trên cùng một dòng). */
function tachCacMucDiem(chinh: string): { doan: string; diem: number }[] {
  const ketQua: { doan: string; diem: number }[] = [];
  for (const c of tachNgoaiNgoac(chinh)) {
    const ms = [...c.matchAll(RE_SO_DIEM_KHONG_TOI_DA)]
      // "trừ 0,5 điểm" là điểm trừ, không phải điểm của một ý
      .filter((m) => !/(trừ|bớt)(\s+chung)?\s*$/i.test(c.slice(0, m.index)))
      .map((m) => Number(m[1].replace(',', '.')))
      .filter((n) => Number.isFinite(n) && n >= 0);
    if (!ms.length) continue;
    // Nếu trong cùng một ý có mức bộ phận (hoặc nằm chung trong một cụm mô tả ý), lấy điểm tối đa của ý đó
    const diemCum = ms.length > 1 && (DAU_HIEU_MUC_BO_PHAN.test(c) || /\([^)]*\d+(?:[.,]\d+)?\s*(?:điểm|đ)[^)]*;[^)]*\d+(?:[.,]\d+)?\s*(?:điểm|đ)[^)]*\)/i.test(c))
      ? Math.max(...ms)
      : ms[0];
    ketQua.push({ doan: c, diem: diemCum });
  }
  return ketQua;
}

/**
 * Phân tích biểu điểm của một câu tự luận từ văn bản hướng dẫn chấm:
 * - Thiếu điểm gốc (chỉ ghi "một nửa số điểm của ý đó"): báo THIEU_DIEM_GOC, không tự đoán.
 * - Các ý độc lập: cộng điểm theo đúng trọng số từng ý (không mặc định bằng nhau).
 * - Các mức thay thế nhau (1; 0,5; 0,25 hoặc 1; 0,5; 0): lấy mức cao nhất.
 * - Quy tắc chọn k trong n ý ("nêu hai trong ba ý"): cộng k mức đầu.
 * - Văn bản tự do chưa rõ cách cộng/thay thế: trả CHUA_RO để nhắc xác nhận.
 */
export function phanTichDiemHuongDan(deBai: string, huongDan: string, diemCau: number): KetQuaPhanTichDiem | null {
  // AI hay viết cả hướng dẫn chấm thành một đoạn: tách thành từng câu (dấu chấm ngoài ngoặc, không phải số thập phân)
  // để mỗi ý, mỗi trường hợp phụ là một dòng riêng (sửa 01/12/2026: đề Công nghệ bị báo lệch điểm nhầm)
  const dongGoc = tachCauHuongDan(huongDan).filter((d) => !/^\s*(lưu ý|ghi chú|điểm tối đa|tổng)\b/i.test(d));
  const chinh = dongGoc.join('\n').trim();
  if (!chinh) return null;

  const muc = tachCacMucDiem(chinh);
  const fmt = (x: number) => String(lamTron(x)).replace('.', ',');

  // Tách từng câu/ý độc lập để phát hiện chính xác ý bị thiếu điểm gốc (kể cả khi viết liền trên 1 dòng như "...: .")
  const cacCauY = chinh
    .split(/\n+|;\s*|(?<!\d)\.\s+/)
    .map((x) => x.trim())
    .filter((x) => x.length >= 4 && !/^(cách chấm|đáp án|chấp nhận cách nói|lưu ý|ghi chú)[:\s]/i.test(x) && !/(không cho điểm|không tính điểm|chấp nhận)/i.test(x));
  const yThieuDiem = cacCauY.filter((x) => {
    RE_SO_DIEM.lastIndex = 0;
    const coDiem = RE_SO_DIEM.test(x);
    RE_SO_DIEM.lastIndex = 0;
    return !coDiem && (/:\s*\.?$/.test(x) || DAU_HIEU_THIEU_DIEM_GOC.test(x) || (muc.length > 0 && /^(?:ý\s*\d+|bước\s*\d+|\(\d+\))\s*:/i.test(x)));
  });
  const coGhiMotNua = DAU_HIEU_THIEU_DIEM_GOC.test(chinh);
  if (yThieuDiem.length > 0 && (coGhiMotNua || yThieuDiem.some((x) => /:\s*\.?$/.test(x) || /^(?:ý\s*\d+|bước\s*\d+|\(\d+\))\s*:/i.test(x)))) {
    return {
      trangThai: 'THIEU_DIEM_GOC',
      diemTinhDuoc: 0,
      cachTinh: 'THIEU_DIEM_GOC',
      doanLienQuan: yThieuDiem.join('; '),
    };
  }

  if (!muc.length) return null;

  // "Mỗi đặc điểm đúng được 0,5 điểm, tối đa 2 đặc điểm": 0,5 × 2
  const mMoi = /mỗi\s[^\n]*?(\d+(?:[.,]\d+)?)\s*điểm[^\n]*?tối\s*đa\s*(\d+|hai|ba|bốn|năm)\s+(?!điểm)\p{L}/iu.exec(chinh);
  if (mMoi) {
    const td = lamTron(Number(mMoi[1].replace(',', '.')) * docSo(mMoi[2]));
    if (td > 0) return { trangThai: td === lamTron(diemCau) ? 'HOP_LE' : 'MAU_THUAN', diemTinhDuoc: td, cachTinh: 'TOI_DA', doanLienQuan: chinh, phepTinh: `${fmt(Number(mMoi[1].replace(',', '.')))} × ${docSo(mMoi[2])}` };
  }

  // "Mỗi lời giải và phép tính đúng được 0,5 điểm" không ghi số bước (sửa 02/12/2026: Toán câu 11 báo lệch nhầm 0,5/1,5).
  // Điểm "mỗi" nhân được số bước còn lại cho tròn điểm câu thì hợp lệ; không thì chỉ nhắc xác nhận, không báo lỗi.
  const mucMoi = muc.filter((x) => /(^|[\s(-])mỗi\s/i.test(x.doan) && x.diem > 0);
  if (mucMoi.length === 1 && !/tối\s*đa/i.test(chinh)) {
    const moi = mucMoi[0].diem;
    const conLai = lamTron(muc.filter((x) => x !== mucMoi[0] && x.diem > 0 && !/(trừ|bớt)/i.test(x.doan)).reduce((s, x) => s + x.diem, 0));
    const k = (lamTron(diemCau) - conLai) / moi;
    if (Number.isInteger(Math.round(k * 1000) / 1000) && Math.round(k) >= 1) {
      const kk = Math.round(k);
      return { trangThai: 'HOP_LE', diemTinhDuoc: lamTron(diemCau), cachTinh: 'TOI_DA', doanLienQuan: chinh, phepTinh: `${fmt(moi)} × ${kk}${conLai ? ` + ${fmt(conLai)}` : ''}` };
    }
    return { trangThai: 'CHUA_RO', diemTinhDuoc: lamTron(conLai + moi), cachTinh: 'CHUA_RO', doanLienQuan: chinh, phepTinh: `${fmt(moi)} × ? ${conLai ? `+ ${fmt(conLai)}` : ''}`.trim() };
  }

  // Dòng mức bộ phận ("Học sinh chỉ nêu một trong hai ý thì được 0,5 điểm") không cộng thêm khi đã có các ý chính
  const laBoPhan = (d: string) => /(^|\s)(chỉ|thiếu|chưa\s+đủ|nêu\s+đúng\s+một\s+trong)(\s|$)/i.test(d);
  const mucChinh = muc.filter((x) => x.diem > 0 && !laBoPhan(x.doan));
  const mucDuong = mucChinh.length ? mucChinh : muc.filter((x) => x.diem > 0);
  if (!mucDuong.length) {
    return { trangThai: 'MAU_THUAN', diemTinhDuoc: 0, cachTinh: 'CONG_Y', doanLienQuan: chinh, phepTinh: '0' };
  }

  // "tối đa 2 đặc điểm" không phải "tối đa 2 điểm"
  const mToiDa = /tối\s*đa\s*(\d+(?:[.,]\d+)?)\s*(?:điểm|đ)(?![\p{L}\d])/iu.exec(chinh);
  if (mToiDa) {
    const td = lamTron(Number(mToiDa[1].replace(',', '.')));
    return {
      trangThai: td === lamTron(diemCau) ? 'HOP_LE' : 'MAU_THUAN',
      diemTinhDuoc: td,
      cachTinh: 'TOI_DA',
      doanLienQuan: chinh,
      phepTinh: fmt(td),
    };
  }

  // "chỉ nêu một trong hai ý thì được 0,5 điểm" là mức bộ phận, không phải quy tắc chọn k trong n
  const gop = `${deBai}\n${chinh.split('\n').filter((d) => !/(^|\s)(chỉ|nếu|thì\s+(được|cho))(\s|$)/i.test(d)).join('\n')}`;
  const mChon = /(?:nêu|chọn|đúng|trả lời)\s+(?:đúng\s+)?(một|hai|ba|bốn|\d+)\s+(?:trong(?:\s+các)?|\/)\s+(hai|ba|bốn|năm|\d+)?\s*(?:ý|biện pháp|cách|lợi ích|ví dụ)/i.exec(gop);
  if (mChon) {
    const k = docSo(mChon[1]);
    const n = mChon[2] ? docSo(mChon[2]) : mucDuong.length;
    if (k > 0 && n > k && mucDuong.length >= n) {
      const chon = mucDuong.slice(0, k);
      const td = lamTron(chon.reduce((s, x) => s + x.diem, 0));
      return {
        trangThai: td === lamTron(diemCau) ? 'HOP_LE' : 'MAU_THUAN',
        diemTinhDuoc: td,
        cachTinh: 'CHON_K_TRONG_N',
        doanLienQuan: chinh,
        phepTinh: chon.map((x) => fmt(x.diem)).join(' + '),
      };
    }
  }

  if (mucDuong.length === 1) {
    const d = lamTron(mucDuong[0].diem);
    return {
      trangThai: d === lamTron(diemCau) ? 'HOP_LE' : 'MAU_THUAN',
      diemTinhDuoc: d,
      cachTinh: muc.length > 1 ? 'MUC_THAY_THE' : 'CONG_Y',
      doanLienQuan: chinh,
      phepTinh: fmt(d),
    };
  }

  const tongCong = lamTron(mucDuong.reduce((s, x) => s + x.diem, 0));
  const caoNhat = lamTron(Math.max(...mucDuong.map((x) => x.diem)));
  const phepCong = mucDuong.map((x) => fmt(x.diem)).join(' + ');

  const giamDanChat = muc.every((x, i) => i === 0 || x.diem < muc[i - 1].diem);
  const tangDanChat = muc.every((x, i) => i === 0 || x.diem > muc[i - 1].diem);
  const coTuKhoaThayThe = muc.some((x) => DAU_HIEU_MUC_THAY_THE.test(x.doan)) || muc.some((x) => x.diem === 0);
  const coSoLuongGiam = muc.some((x) => /\b(\d+|ba|hai|một)\s+(dụng cụ|ý|bước|biện pháp|lợi ích)\b/i.test(x.doan)) && (giamDanChat || tangDanChat);

  if ((giamDanChat || tangDanChat) && (coTuKhoaThayThe || coSoLuongGiam || caoNhat === lamTron(diemCau))) {
    return {
      trangThai: caoNhat === lamTron(diemCau) ? 'HOP_LE' : 'MAU_THUAN',
      diemTinhDuoc: caoNhat,
      cachTinh: 'MUC_THAY_THE',
      doanLienQuan: chinh,
      phepTinh: `max(${muc.map((x) => fmt(x.diem)).join('; ')})`,
    };
  }

  if (tongCong === lamTron(diemCau)) {
    return { trangThai: 'HOP_LE', diemTinhDuoc: tongCong, cachTinh: 'CONG_Y', doanLienQuan: chinh, phepTinh: phepCong };
  }

  if (tongCong < lamTron(diemCau)) {
    return { trangThai: 'MAU_THUAN', diemTinhDuoc: tongCong, cachTinh: 'CONG_Y', doanLienQuan: chinh, phepTinh: phepCong };
  }

  if (caoNhat <= lamTron(diemCau)) {
    return { trangThai: 'CHUA_RO', diemTinhDuoc: tongCong, cachTinh: 'CHUA_RO', doanLienQuan: chinh, phepTinh: phepCong };
  }

  return { trangThai: 'MAU_THUAN', diemTinhDuoc: tongCong, cachTinh: 'CONG_Y', doanLienQuan: chinh, phepTinh: phepCong };
}

/**
 * Giữ lại hàm tiện ích tương thích: trả về tổng điểm tính được theo cách chấm của câu.
 */
export function tongDiemHuongDanCham(deBai: string, huongDan: string, diemCau = 0): number | null {
  const kq = phanTichDiemHuongDan(deBai, huongDan, diemCau);
  return kq && kq.trangThai !== 'THIEU_DIEM_GOC' ? kq.diemTinhDuoc : null;
}

/**
 * Kiểm tra số học biểu điểm toàn đề (bằng mã, không gọi AI).
 * Lưu ý nguồn quy định: docs/quyet-dinh-3-muc-danh-gia.md và matrix-template.ts chỉ bắt buộc bước điểm 0,5
 * cho điểm của từng câu (c.diem); điểm thành phần của từng ý trong câu được phép linh hoạt (vd 0,4 + 0,4 + 0,2 = 1)
 * và không dùng ngưỡng 0,5 cho từng ý để chặn xuất.
 */
export function kiemTraBieuDiemDe(de: Pick<DeKiemTra, 'ma_mon' | 'cau'>, canhBaoChuaRo?: string[]): string[] {
  const loi: string[] = [];
  const fmt = (x: number) => String(x).replace('.', ',');
  for (const c of de.cau) {
    if (c.hinhThuc !== 'TL' || c.dang === 'VIET' || !c.huongDanCham.trim()) continue;
    const kq = phanTichDiemHuongDan(c.deBai, c.huongDanCham, c.diem);
    if (!kq) continue;
    if (kq.trangThai === 'THIEU_DIEM_GOC') {
      canhBaoChuaRo?.push(`${nhanCau(c)}: Cần bổ sung điểm tối đa của từng ý (chưa rõ điểm gốc tại: "${kq.doanLienQuan.slice(0, 120)}").`);
    } else if (kq.trangThai === 'MAU_THUAN') {
      const ct = kq.phepTinh ? ` (${kq.phepTinh})` : '';
      loi.push(`${nhanCau(c)}: tổng điểm theo hướng dẫn chấm là ${fmt(kq.diemTinhDuoc)} điểm${ct}, lệch với điểm của câu là ${fmt(c.diem)} điểm.`);
    } else if (kq.trangThai === 'CHUA_RO' && canhBaoChuaRo) {
      canhBaoChuaRo.push(`${nhanCau(c)}: Cần xác nhận cách tính điểm (hướng dẫn: "${kq.doanLienQuan.replace(/\s+/g, ' ').slice(0, 140)}").`);
    }
  }
  return loi;
}

function loiKeThua(r: DacTa['dong'][number], c: CauDe, tuan: number | null): string[] {
  const loi: string[] = [];
  if (c.cau !== r.cau || JSON.stringify(c.yNho ?? []) !== JSON.stringify(r.yNho ?? []))
    loi.push('Số câu hoặc thứ tự các ý khác đặc tả. Hãy cập nhật đề từ đặc tả.');
  if (tuan != null && r.tuan != null && r.tuan > tuan)
    loi.push(`Bài học ở tuần ${r.tuan}, sau tuần kiểm tra ${tuan}. Kiểm tra lại phạm vi trong đặc tả.`);
  return loi;
}

export function nhacRaSoatCau(c: CauDe): string[] {
  const ds: string[] = [];
  if (c.hinhThuc === 'TL' && c.dang !== 'VIET' && !c.huongDanCham.trim())
    ds.push('Đã có điểm câu nhưng chưa có hướng dẫn chấm. Hãy ghi tiêu chí cho điểm.');
  const chon = c.huongDanCham.trim().match(/^(?:đáp án(?: đúng)?|chọn)\s*[:：]?\s*([A-D])(?=$|[.,)\s])/iu);
  if (c.dang === 'NLC' && chon && /^[A-D]$/i.test(c.dapAn.trim()) && chon[1].toUpperCase() !== c.dapAn.trim().toUpperCase())
    ds.push(`Hướng dẫn chấm ghi ${chon[1].toUpperCase()} nhưng đáp án là ${c.dapAn.trim().toUpperCase()}. Hãy kiểm tra lại sau khi đảo phương án.`);
  if (/(?:^|\n)\s*(?:đáp án(?: đúng)?|hướng dẫn chấm)\s*[:：]/iu.test(c.deBai))
    ds.push('Đề bài có thể chứa đáp án hoặc hướng dẫn chấm. Hãy xem lại bản dành cho học sinh.');
  return ds;
}

/** Kiểm định đề với đặc tả mà nó kế thừa: khớp từng câu, từng điểm, nội dung và đáp án đầy đủ, không trùng câu. */
export function kiemDinhDe(dacTaDu: DacTa, deDu: DeKiemTra, tuyChon: TuyChonKiemDinhDe = {}): KetQuaKiemDinhDe {
  const phan = dacTaDu.ma_mon === 'TIENG_VIET' ? tuyChon.phan : undefined;
  const dacTa: DacTa = phan ? { ...dacTaDu, dong: dacTaDu.dong.filter((r) => khoaThuocPhanTV(r.khoa, phan)) } : dacTaDu;
  const de: DeKiemTra = phan ? { ...deDu, cau: deDu.cau.filter((c) => khoaThuocPhanTV(c.khoa, phan)) } : deDu;
  const loi: string[] = [];
  const canhBao: string[] = [];

  if (tuyChon.lop === null) loi.push('Chưa xác định khối lớp của đề. Vui lòng chọn khối lớp trước khi kiểm định.');
  if (de.ma_mon !== dacTa.ma_mon || de.ky_kiem_tra !== dacTa.ky_kiem_tra) loi.push('Đề không cùng môn hoặc kì với đặc tả.');
  if (tuyChon.phienBanDacTaMoiNhat != null && de.phien_ban_dac_ta < tuyChon.phienBanDacTaMoiNhat) {
    loi.push(`Đề đang kế thừa đặc tả phiên bản ${de.phien_ban_dac_ta}, đã có phiên bản ${tuyChon.phienBanDacTaMoiNhat} mới hơn. Hãy cập nhật đề theo đặc tả mới.`);
  }

  if (new Set(dacTa.dong.map(r => r.khoa)).size !== dacTa.dong.length) loi.push('Đặc tả có dòng trùng khóa câu. Hãy kiểm tra lại ma trận.');
  const thieuTuan = dacTa.dong.filter(r => r.tuan == null || dacTa.tuan_kiem_tra == null);
  if (thieuTuan.length) canhBao.push(`Chưa đủ dữ liệu tuần dạy hoặc tuần kiểm tra để đối chiếu phạm vi của ${thieuTuan.length} câu. Hãy kiểm tra phân phối chương trình.`);
  const theoKhoa = new Map(de.cau.map((c) => [c.khoa, c]));
  if (theoKhoa.size !== de.cau.length) loi.push('Đề có câu bị trùng khóa.');

  for (const r of xepDongTheoCau(dacTa.dong)) {
    const c = theoKhoa.get(r.khoa);
    const t = r.cau && /^\d+$/.test(r.cau) ? `Câu ${r.cau}` : r.cau;
    if (!c) {
      loi.push(`${t}: có trong đặc tả nhưng chưa có trong đề.`);
      continue;
    }
    loi.push(...loiKeThua(r, c, dacTa.tuan_kiem_tra).map(x => `${t}: ${x}`));
    canhBao.push(...nhacRaSoatCau(c).map(x => `${t}: ${x}`));
    if (chuanHoa(c.yccd ?? '') !== chuanHoa(r.yccd ?? '')) loi.push(`${t}: yêu cầu cần đạt không khớp đặc tả.`);
    if (c.muc !== r.muc || c.hinhThuc !== r.hinhThuc || c.dang !== r.dang || lamTron(c.diem) !== lamTron(r.diem)) {
      loi.push(`${t}: mức, hình thức, dạng câu hoặc điểm không khớp đặc tả.`);
    }
  }
  const khoaDacTa = new Set(dacTa.dong.map((r) => r.khoa));
  for (const c of xepDongTheoCau(de.cau)) if (!khoaDacTa.has(c.khoa)) loi.push(`${nhanCau(c)}: không có trong đặc tả.`);

  if (de.cau.reduce((n, c) => n + (c.hinh ?? []).reduce((m, h) => m + h.anh.length, 0), 0) > TOI_DA_KY_TU_HINH_CA_DE) loi.push('Tổng dung lượng hình trong đề quá lớn. Bớt hình hoặc dùng hình nhỏ hơn.');

  if (dacTa.ma_mon === 'TIENG_VIET') {
    // Đề Tiếng Việt có hai bài (Đọc, Viết), mỗi bài 10 điểm; điểm đọc thành tiếng nằm ngoài các câu.
    // Nên so điểm từng bài với đặc tả (đặc tả đã được kiểm khớp ma trận) thay vì đòi tổng 10.
    for (const [tienTo, ten] of [['doc/', 'phần Đọc hiểu'], ['viet/', 'bài Viết']] as const) {
      const dt = lamTron(dacTa.dong.filter((r) => r.khoa.startsWith(tienTo)).reduce((s, r) => s + r.diem, 0));
      const d = lamTron(de.cau.filter((c) => c.khoa.startsWith(tienTo)).reduce((s, c) => s + c.diem, 0));
      if (dt !== d) loi.push(`Tổng điểm ${ten} là ${d}, đặc tả là ${dt}.`);
    }
  } else {
    const tong = lamTron(de.cau.reduce((s, c) => s + c.diem, 0));
    if (tong !== 10) loi.push(`Tổng điểm của đề là ${tong}, cần đúng 10.`);
  }

  for (const c of xepDongTheoCau(de.cau)) loi.push(...kiemDinhMotCau(c, tuyChon.lop));
  const xungDotNhom = kiemTraXungDotGomNhom(xepDongTheoCau(de.cau).filter((c) => c.hinhThuc === 'TN'));
  if (xungDotNhom) canhBao.push(xungDotNhom);
  const canhBaoBieuDiem: string[] = [];
  loi.push(...kiemTraBieuDiemDe(de, canhBaoBieuDiem));
  canhBao.push(...canhBaoBieuDiem);

  const hinhThucTheoCau = new Map<string, Set<HinhThucCau>>();
  for (const c of de.cau) {
    const s = hinhThucTheoCau.get(c.cau) ?? new Set<HinhThucCau>();
    s.add(c.hinhThuc);
    hinhThucTheoCau.set(c.cau, s);
  }
  for (const [so, s] of hinhThucTheoCau) {
    if (s.size > 1) {
      canhBao.push(`Câu ${so}: các ý đang khác hình thức (TN và TL). Cần dùng cùng một hình thức.`);
    }
  }

  if (dacTa.ma_mon === 'TIENG_VIET') {
    const tv = phan === 'viet' ? { loi: [], canhBao: [] } : kiemDinhTiengViet(dacTa.ky_kiem_tra as KyKiemTraBaiDoc, de.tiengViet, phan);
    loi.push(...tv.loi);
    canhBao.push(...tv.canhBao);
  }

  // Câu trùng đề bài
  const daGap = new Map<string, string>();
  for (const c of xepDongTheoCau(de.cau)) {
    const k = chuanHoa(c.deBai);
    if (k.length < 10) continue;
    const truoc = daGap.get(k);
    if (truoc) loi.push(`${nhanCau(c)} trùng đề bài với ${truoc}.`);
    else daGap.set(k, nhanCau(c));
  }

  for (const c of xepDongTheoCau(de.cau)) {
    if (c.hinhThuc === 'TL' && c.dang !== 'VIET' && c.diem >= 1 && c.huongDanCham.trim() && !/điểm|\d\s*đ\b/i.test(c.huongDanCham)) {
      canhBao.push(`${nhanCau(c)}: hướng dẫn chấm chưa ghi điểm từng ý (nên chia ${String(c.diem).replace('.', ',')} điểm theo các bước làm).`);
    }
  }

  // Câu lệch dạng bài giáo viên chọn ở đặc tả (nhận theo dấu hiệu trong chữ nên chỉ cảnh báo, giáo viên quyết định)
  const dongTheoKhoa = new Map(dacTa.dong.map((r) => [r.khoa, r]));
  for (const c of xepDongTheoCau(de.cau)) {
    for (const x of kiemTraDangBai(dongTheoKhoa.get(c.khoa)?.dangBai, c)) canhBao.push(`${nhanCau(c)}: ${x}`);
  }

  for (const c of xepDongTheoCau(de.cau)) {
    if (nhacHinhHoacBang(c.deBai) && !c.ghiChuHinh.trim() && !(c.hinh ?? []).length) {
      canhBao.push(`${nhanCau(c)}: đề bài nhắc đến hình hoặc bảng nhưng chưa ghi mô tả để dàn trang.`);
    }
  }

  for (const cb of kiemTraChatLuongToanDe(de)) {
    const chieu = cb.cauLienQuan.length > 1 ? cb.cauLienQuan.join(' → ') : cb.cau;
    canhBao.push(`${chieu}: ${cb.tomTat}`);
  }

  const cbDapAn = canhBaoPhanBoDapAn(de.cau);
  if (cbDapAn) canhBao.push(cbDapAn);

  return { hopLe: loi.length === 0, loi, canhBao };
}

/**
 * Đề bài có nhắc tới hình, bảng đi kèm không. "mô hình" (Công nghệ: mô hình bập bênh, rô-bốt), "hình thức",
 * "hình dạng" không tính. (Sửa 01/12/2026: chạy thử Công nghệ báo nhầm 5 câu.)
 */
export function nhacHinhHoacBang(deBai: string): boolean {
  const t = deBai.normalize('NFC').toLowerCase()
    .replace(/mô hình|hình thức|hình dạng|hình ảnh trong đầu|địa hình|hình thành/g, ' ')
    // "làm bảng giới thiệu", "bảng thông tin", "bảng lớp": tấm bảng trong tình huống, không phải bảng số liệu kèm đề
    .replace(/(làm|viết lên|treo|dán lên)\s+(một\s+)?(tấm\s+)?bảng|bảng\s+(thông tin|giới thiệu|tin|lớp|tên|đen|phụ|con)/g, ' ');
  return /(^|[^\p{L}])(hình|bảng|biểu đồ|sơ đồ|lược đồ|bản đồ)(?![\p{L}])/u.test(t);
}

/** Phương án không được đảo chỗ (nhắc tới phương án khác theo chữ cái hoặc theo vị trí). */
const PA_KHONG_DAO = /(tất cả|các ý trên|các phương án trên|cả [A-D] và [A-D]|không có (ý|phương án) nào|[A-D] và [A-D] đều)/i;

/**
 * Chia đều vị trí đáp án trắc nghiệm A–D (thầy Khái yêu cầu 01/12/2026: đáp án luân phiên, không dồn vào A hay C).
 * Duyệt các câu theo số câu; câu được phép đổi thì đảo phương án để đáp án rơi vào chữ ít dùng nhất,
 * khác chữ của câu liền trước. Câu không đổi được (thầy cô đã soạn, có phương án "tất cả các ý trên"…) giữ nguyên
 * nhưng vẫn tính vào số lần dùng. Chỉ đổi thứ tự phương án và chữ đáp án, không đổi nội dung.
 * @param duocDoi khoá các câu được phép đảo; bỏ trống = mọi câu.
 */
export function chiaDeuDapAn<T extends Pick<CauDe, 'khoa' | 'cau' | 'dapAn' | 'luaChon' | 'dang' | 'hinhThuc'>>(cau: T[], duocDoi?: Set<string>): Map<string, T> {
  const kq = new Map<string, T>();
  const dem: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
  let truoc = '';
  const thuTuUuTien = ['B', 'D', 'A', 'C'];
  let i = 0;
  for (const c of xepDongTheoCau(cau.map((x) => x))) {
    const chu = chuCaiDapAnTN(c);
    if (!chu) continue;
    const nhan = NHAN_LUA_CHON.slice(0, c.luaChon.length);
    const dao = (!duocDoi || duocDoi.has(c.khoa)) && [3, 4].includes(c.luaChon.length) && c.luaChon.every((x) => x.trim()) && !c.luaChon.some((x) => PA_KHONG_DAO.test(x));
    let dich = chu;
    // Chữ đang có đã đều (khác câu trước, thuộc nhóm ít dùng nhất) thì giữ, không đảo thừa
    const minKhacTruoc = Math.min(...nhan.filter((x) => x !== truoc).map((x) => dem[x]));
    if (dao && !(chu !== truoc && dem[chu] === minKhacTruoc)) {
      const ungVien = [...nhan].sort((a, b) =>
        (a === truoc ? 1 : 0) - (b === truoc ? 1 : 0)
        || dem[a] - dem[b]
        || ((thuTuUuTien.indexOf(a) - i + 4) % 4) - ((thuTuUuTien.indexOf(b) - i + 4) % 4));
      dich = ungVien[0];
      if (dich !== chu) {
        const cu = NHAN_LUA_CHON.indexOf(chu as (typeof NHAN_LUA_CHON)[number]);
        const moi = NHAN_LUA_CHON.indexOf(dich as (typeof NHAN_LUA_CHON)[number]);
        const khac = nhan.map((_, k) => k).filter((k) => k !== cu);
        const thuTu: number[] = [];
        for (let v = 0; v < nhan.length; v++) thuTu.push(v === moi ? cu : khac.shift()!);
        kq.set(c.khoa, { ...c, luaChon: thuTu.map((k) => c.luaChon[k]), dapAn: dich });
      }
    }
    dem[dich]++;
    truoc = dich;
    i++;
  }
  return kq;
}

/**
 * Đáp án trắc nghiệm dồn vào một chữ cái (3 câu liền cùng chữ, hoặc một chữ quá nửa số câu):
 * học sinh dễ đoán. Chỉ cảnh báo, gợi ý đảo phương án. (Thêm 01/12/2026: đề Công nghệ chạy thử có 3 câu liền đáp án A.)
 */
export function canhBaoPhanBoDapAn(cau: Pick<CauDe, 'cau' | 'dapAn' | 'luaChon' | 'dang' | 'hinhThuc'>[]): string | null {
  const ds = xepDongTheoCau(cau.map((c) => ({ ...c }))).map((c) => ({ cau: c.cau, chu: chuCaiDapAnTN(c) })).filter((x): x is { cau: string; chu: string } => !!x.chu);
  if (ds.length < 4) return null;
  let dai = 1;
  for (let i = 1; i < ds.length; i++) {
    dai = ds[i].chu === ds[i - 1].chu ? dai + 1 : 1;
    if (dai >= 3) return `Đáp án trắc nghiệm Câu ${ds[i - 2].cau}, ${ds[i - 1].cau}, ${ds[i].cau} cùng là ${ds[i].chu}: nên đảo thứ tự phương án để học sinh khó đoán.`;
  }
  const dem = new Map<string, number>();
  for (const x of ds) dem.set(x.chu, (dem.get(x.chu) ?? 0) + 1);
  for (const [chu, n] of dem) if (n > ds.length / 2) return `Đáp án trắc nghiệm có ${n}/${ds.length} câu là ${chu}: nên đảo thứ tự phương án cho đều hơn.`;
  return null;
}

/**
 * Chỗ lệch của TỪNG câu so với đặc tả, để đánh dấu ngay trên màn Xem đề: sai mức, dạng câu, điểm; thiếu đề bài,
 * phương án, đáp án; sai dạng bài giáo viên chọn. Khóa là khóa câu. Câu không lệch thì không có trong kết quả.
 */
export function lechTungCau(dacTa: DacTa, de: DeKiemTra, lop?: number | null): Record<string, string[]> {
  const kq: Record<string, string[]> = {};
  const dong = new Map(dacTa.dong.map((r) => [r.khoa, r]));
  const boTen = (x: string, c: CauDe) => x.replace(`${nhanCau(c)}: `, '');
  for (const c of de.cau) {
    const r = dong.get(c.khoa);
    const ds: string[] = [];
    if (!r) ds.push('Câu này không còn trong đặc tả.');
    else {
      if (chuanHoa(c.yccd ?? '') !== chuanHoa(r.yccd ?? '')) ds.push('Yêu cầu cần đạt không khớp đặc tả.');
      if (c.muc !== r.muc) ds.push(`Mức ${c.muc}, đặc tả ghi Mức ${r.muc}.`);
      if (c.hinhThuc !== r.hinhThuc || c.dang !== r.dang) ds.push('Hình thức hoặc dạng câu khác đặc tả.');
      if (lamTron(c.diem) !== lamTron(r.diem)) ds.push(`${String(c.diem).replace('.', ',')} điểm, đặc tả ghi ${String(r.diem).replace('.', ',')} điểm.`);
      ds.push(...loiKeThua(r, c, dacTa.tuan_kiem_tra));
      ds.push(...kiemTraDangBai(r.dangBai, c));
    }
    ds.push(...kiemTraBieuDiemDe({ ma_mon: de.ma_mon, cau: [c] }).map(x => boTen(x, c)));
    ds.push(...kiemDinhMotCau(c, lop).map((x) => boTen(x, c)));
    if (ds.length) kq[c.khoa] = [...new Set(ds)];
  }
  return kq;
}

export function trangThaiDeSauKiemDinh(hienTai: TrangThaiDe, kq: KetQuaKiemDinhDe): TrangThaiDe {
  if (TRANG_THAI_KHOA.includes(hienTai)) return hienTai;
  return kq.hopLe ? 'CAN_KIEM_TRA' : 'CO_LOI';
}

/** Sửa nội dung đề sau khi đã sẵn sàng duyệt thì phải kiểm tra lại. */
export function trangThaiDeSauKhiSua(hienTai: TrangThaiDe): TrangThaiDe {
  return TRANG_THAI_KHOA.includes(hienTai) ? 'CAN_KIEM_TRA_LAI' : 'BAN_NHAP';
}
