/**
 * ThayKhaiEdu - Xử lý và kiểm định ma trận chung, ma trận riêng (mẫu tổ khối 4).
 *
 * Quy tắc: docs/mau-ma-tran/README-mau-ma-tran.md, mục 1 và mục 4.
 * - Lỗi bắt buộc sửa (errors) chặn chuyển bước.
 * - Cảnh báo chuyên môn (warnings) để giáo viên xem xét.
 *
 * Mọi hàm ở đây là hàm thuần, không đọc ghi cơ sở dữ liệu.
 */

import type {
  BaiKiemTraMaTran,
  CauHoiMaTran,
  CauHoiMaTranRieng,
  DongMaTran,
  MaTranChung,
  MaTranRieng,
  MucDo,
  PhanMaTran,
  SuaCauMaTranRieng,
} from '@/types/matrix-template';
import type { CognitiveLevel, MatrixSpecificationItem } from '@/types/curriculum';

// ---------------------------------------------------------------------------
// Duyệt cấu trúc
// ---------------------------------------------------------------------------

/** Mã nhóm lựa chọn → mã phương án. */
export type LuaChon = Record<string, string>;

export interface CauTrongMaTran {
  khoa: string;
  bai: BaiKiemTraMaTran;
  phan: PhanMaTran;
  dong: DongMaTran;
  cau: CauHoiMaTran;
}

/** Mọi YCCĐ đã gắn cho một câu của ma trận riêng: YCCĐ chính rồi YCCĐ thêm, bỏ trùng, bỏ trống. */
export function yccdCuaCauRieng(c: Pick<CauHoiMaTranRieng, 'yccd' | 'yccd_them'>): string[] {
  return [...new Set([c.yccd, ...(c.yccd_them ?? [])].map((y) => (y ?? '').trim()).filter(Boolean))];
}

/** Câu có nhiều ý nhỏ thì được gắn nhiều YCCĐ, tối đa bằng số ý nhỏ. */
export const soYccdToiDa = (cau: CauHoiMaTran) => Math.max(1, cau.y_nho?.length ?? 1);

export function khoaCau(bai: BaiKiemTraMaTran, phan: PhanMaTran, cau: CauHoiMaTran): string {
  return `${bai.ma}/${phan.ma}/${cau.khoa_goc ?? cau.cau}`;
}

/**
 * Câu chia ý nằm ở nhiều dòng ma trận, ví dụ Câu 8 (a) ở mạch Hình học, Câu 8 (b, c, d) ở mạch Đo lường.
 * Hợp lệ khi mọi phần đều ghi ý nhỏ và các ý không trùng nhau.
 */
export function laCauTachY(ds: Pick<CauHoiMaTran, 'y_nho'>[]): boolean {
  if (ds.length < 2 || ds.some((c) => !c.y_nho?.length)) return false;
  const tat = ds.flatMap((c) => c.y_nho!.map((y) => y.toLowerCase()));
  return new Set(tat).size === tat.length;
}

/** Đặt khóa riêng cho từng phần của câu chia ý (8a, 8bcd) để mỗi phần có YCCĐ, đặc tả, nội dung riêng. */
export function danhKhoaCauTach(mtc: MaTranChung): MaTranChung {
  for (const bai of mtc.bai_kiem_tra) {
    for (const phan of bai.phan) {
      const cacTo = [phan.dong, ...(phan.lua_chon?.phuong_an ?? []).map((pa) => [...phan.dong, ...pa.dong])];
      for (const dsDong of cacTo) {
        const theoSo = new Map<string, CauHoiMaTran[]>();
        for (const d of dsDong) for (const c of d.cau_hoi) theoSo.set(c.cau, [...(theoSo.get(c.cau) ?? []), c]);
        for (const [so, ds] of theoSo) {
          if (!laCauTachY(ds)) continue;
          for (const c of ds) if (!c.khoa_goc) c.khoa_goc = `${so}${c.y_nho!.join('')}`;
        }
      }
    }
  }
  return mtc;
}

/** Tên các dạng trắc nghiệm để giáo viên chọn ở bước ma trận. */
export const TEN_DANG_TN: Record<string, string> = {
  NLC: 'Nhiều lựa chọn (A–D)',
  DS: 'Đúng / Sai',
  NOI: 'Nối cột',
  DIEN: 'Điền khuyết',
  SAP_XEP: 'Sắp xếp thứ tự',
  TLN: 'Trả lời ngắn',
};
export const CAC_DANG_TN = ['NLC', 'DS', 'NOI', 'DIEN', 'SAP_XEP', 'TLN'] as const;

/**
 * Áp những chỗ giáo viên sửa (số câu, mức, TN/TL, điểm) vào một bản sao ma trận chung.
 * Khóa câu giữ theo số câu gốc nên YCCĐ đã chọn không mất khi đánh lại số câu.
 */
export function apDungSuaCau(mtc: MaTranChung, sua: Record<string, SuaCauMaTranRieng> | undefined): MaTranChung {
  if (!sua || Object.keys(sua).length === 0) return mtc;
  const suaDong = (bai: BaiKiemTraMaTran, phan: PhanMaTran) => (d: DongMaTran): DongMaTran => ({
    ...d,
    cau_hoi: d.cau_hoi.map((c) => {
      const s = sua[khoaCau(bai, phan, c)];
      if (!s) return c;
      const doiHinhThuc = s.hinh_thuc !== undefined && s.hinh_thuc !== c.hinh_thuc;
      return {
        ...c,
        khoa_goc: c.khoa_goc ?? c.cau,
        ...(s.cau !== undefined ? { cau: s.cau } : {}),
        ...(s.muc !== undefined ? { muc: s.muc } : {}),
        ...(s.diem !== undefined ? { diem: s.diem } : {}),
        // Đổi TN/TL thì dạng câu cũ (NLC, Đ/S...) không còn đúng, để trống cho hình thức quyết định
        ...(doiHinhThuc ? { hinh_thuc: s.hinh_thuc!, dang: null } : {}),
        // Dạng câu giáo viên chọn (chỉ cho câu trắc nghiệm sau khi đã áp hình thức)
        ...(s.dang !== undefined && (s.hinh_thuc ?? c.hinh_thuc) === 'TN' ? { dang: s.dang } : {}),
      };
    }),
  });
  return {
    ...mtc,
    bai_kiem_tra: mtc.bai_kiem_tra.map((bai) => ({
      ...bai,
      phan: bai.phan.map((phan) => ({
        ...phan,
        dong: phan.dong.map(suaDong(bai, phan)),
        ...(phan.lua_chon
          ? { lua_chon: { ...phan.lua_chon, phuong_an: phan.lua_chon.phuong_an.map((pa) => ({ ...pa, dong: pa.dong.map(suaDong(bai, phan)) })) } }
          : {}),
      })),
    })),
  };
}

/** Bỏ những mục sửa trùng với ma trận chung, để chỉ ghi chỗ thật sự khác. */
export function chuanHoaSuaCau(mtc: MaTranChung, sua: Record<string, SuaCauMaTranRieng>): Record<string, SuaCauMaTranRieng> {
  const goc = new Map(toHopLuaChon(mtc).flatMap((lc) => danhSachCau(mtc, lc)).map((c) => [c.khoa, c.cau]));
  const out: Record<string, SuaCauMaTranRieng> = {};
  for (const [khoa, s] of Object.entries(sua)) {
    const c = goc.get(khoa);
    if (!c) continue;
    const m: SuaCauMaTranRieng = {};
    if (s.cau !== undefined && s.cau.trim() && s.cau.trim() !== c.cau) m.cau = s.cau.trim();
    if (s.muc !== undefined && s.muc !== c.muc) m.muc = s.muc;
    if (s.hinh_thuc !== undefined && s.hinh_thuc !== c.hinh_thuc) m.hinh_thuc = s.hinh_thuc;
    const hinhThucMoi = m.hinh_thuc ?? c.hinh_thuc;
    // Dạng chỉ có nghĩa với câu TN; đổi TN→TL thì dạng mất. Đổi TL→TN mà chưa chọn dạng thì để trống.
    if (s.dang !== undefined && hinhThucMoi === 'TN' && (m.hinh_thuc !== undefined || (s.dang ?? null) !== (c.dang ?? null))) m.dang = s.dang ?? null;
    if (s.diem !== undefined && Math.abs(s.diem - c.diem) > 1e-9) m.diem = s.diem;
    if (Object.keys(m).length) out[khoa] = m;
  }
  return out;
}

/** Các dòng của một phần theo lựa chọn: dòng của phương án đã chọn đứng trước, rồi tới dòng dùng chung. */
export function dongCuaPhan(phan: PhanMaTran, luaChon: LuaChon): DongMaTran[] {
  if (!phan.lua_chon) return phan.dong;
  const ma = luaChon[phan.lua_chon.ma];
  const pa = phan.lua_chon.phuong_an.find((p) => p.ma === ma);
  return [...(pa ? pa.dong : []), ...phan.dong];
}

/** Mọi tổ hợp lựa chọn có thể có của ma trận chung (Tiếng Việt: 2 × 2 = 4 tổ hợp). */
export function toHopLuaChon(mtc: MaTranChung): LuaChon[] {
  let ketQua: LuaChon[] = [{}];
  for (const bai of mtc.bai_kiem_tra) {
    for (const phan of bai.phan) {
      if (!phan.lua_chon) continue;
      const nhom = phan.lua_chon;
      ketQua = ketQua.flatMap((lc) => nhom.phuong_an.map((pa) => ({ ...lc, [nhom.ma]: pa.ma })));
    }
  }
  return ketQua;
}

export function cacNhomLuaChon(mtc: MaTranChung) {
  return mtc.bai_kiem_tra.flatMap((b) => b.phan.flatMap((p) => (p.lua_chon ? [p.lua_chon] : [])));
}

/** Danh sách câu của ma trận theo một tổ hợp lựa chọn. */
export function danhSachCau(mtc: MaTranChung, luaChon: LuaChon = {}): CauTrongMaTran[] {
  const out: CauTrongMaTran[] = [];
  for (const bai of mtc.bai_kiem_tra) {
    for (const phan of bai.phan) {
      for (const dong of dongCuaPhan(phan, luaChon)) {
        for (const cau of dong.cau_hoi) {
          out.push({ khoa: khoaCau(bai, phan, cau), bai, phan, dong, cau });
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Tổng hợp số liệu
// ---------------------------------------------------------------------------

export interface TongHop {
  tongDiem: number;
  soCau: number;
  soCauTN: number;
  soCauTL: number;
  diemTN: number;
  diemTL: number;
  diemTheoMuc: Record<MucDo, number>;
  soCauTheoMuc: Record<MucDo, number>;
  diemTheoMach: Record<string, number>;
}

const lamTron = (x: number) => Math.round(x * 100) / 100;

export function tongHop(cauList: CauTrongMaTran[]): TongHop {
  const t: TongHop = {
    tongDiem: 0, soCau: 0, soCauTN: 0, soCauTL: 0, diemTN: 0, diemTL: 0,
    diemTheoMuc: { 1: 0, 2: 0, 3: 0 }, soCauTheoMuc: { 1: 0, 2: 0, 3: 0 }, diemTheoMach: {},
  };
  const daDem = new Set<string>();
  const daDemTN = new Set<string>();
  const daDemTL = new Set<string>();
  const daDemMuc: Record<MucDo, Set<string>> = { 1: new Set(), 2: new Set(), 3: new Set() };
  for (const { bai, dong, cau } of cauList) {
    const id = `${bai.ma}|${cau.cau}`;
    t.tongDiem += cau.diem;
    daDem.add(id);
    if (cau.hinh_thuc === 'TN') { daDemTN.add(id); t.diemTN += cau.diem; }
    else { daDemTL.add(id); t.diemTL += cau.diem; }
    if (cau.muc in t.diemTheoMuc) {
      t.diemTheoMuc[cau.muc] += cau.diem;
      daDemMuc[cau.muc].add(id);
    }
    t.diemTheoMach[dong.mach] = (t.diemTheoMach[dong.mach] ?? 0) + cau.diem;
  }
  t.soCau = daDem.size;
  t.soCauTN = daDemTN.size;
  t.soCauTL = daDemTL.size;
  for (const k of [1, 2, 3] as MucDo[]) t.soCauTheoMuc[k] = daDemMuc[k].size;
  t.tongDiem = lamTron(t.tongDiem);
  t.diemTN = lamTron(t.diemTN);
  t.diemTL = lamTron(t.diemTL);
  for (const k of [1, 2, 3] as MucDo[]) t.diemTheoMuc[k] = lamTron(t.diemTheoMuc[k]);
  for (const k of Object.keys(t.diemTheoMach)) t.diemTheoMach[k] = lamTron(t.diemTheoMach[k]);
  return t;
}

/** Tổng hợp riêng phần câu hỏi (bỏ phần chấm theo tiêu chí và bài viết), dùng để so tỉ lệ mức. */
export function tongHopPhanCauHoi(mtc: MaTranChung, luaChon: LuaChon = {}): TongHop {
  return tongHop(danhSachCau(mtc, luaChon).filter((c) => (c.phan.kieu ?? 'CAU_HOI') === 'CAU_HOI'));
}

/** Điểm của một bài kiểm tra = điểm câu hỏi + điểm tiêu chí (Đọc thành tiếng). */
export function diemBaiKiemTra(bai: BaiKiemTraMaTran, luaChon: LuaChon): number {
  let s = 0;
  for (const phan of bai.phan) s += diemPhan(phan, luaChon);
  return lamTron(s);
}

export function diemPhan(phan: PhanMaTran, luaChon: LuaChon): number {
  let s = 0;
  for (const dong of dongCuaPhan(phan, luaChon)) {
    s += dong.tieu_chi_diem ?? 0;
    for (const c of dong.cau_hoi) s += c.diem;
  }
  return lamTron(s);
}

// ---------------------------------------------------------------------------
// Kiểm định
// ---------------------------------------------------------------------------

export interface KetQuaKiemDinh {
  hopLe: boolean;
  loi: string[];
  canhBao: string[];
}

const laBoiSo05 = (x: number) => Math.abs(x * 2 - Math.round(x * 2)) < 1e-9;
const fmt = (x: number) => String(lamTron(x)).replace('.', ',');

function moTaLuaChon(mtc: MaTranChung, lc: LuaChon): string {
  const ten: string[] = [];
  for (const nhom of cacNhomLuaChon(mtc)) {
    const pa = nhom.phuong_an.find((p) => p.ma === lc[nhom.ma]);
    if (pa) ten.push(pa.ma);
  }
  return ten.length ? ` (phương án ${ten.join(', ')})` : '';
}

/** Kiểm định cấu trúc dùng chung cho cả ma trận chung và ma trận riêng, theo một tổ hợp lựa chọn. */
function kiemDinhCauTruc(mtc: MaTranChung, lc: LuaChon, loi: string[], canhBao: string[]) {
  const nhan = moTaLuaChon(mtc, lc);

  for (const bai of mtc.bai_kiem_tra) {
    // 1. Tổng điểm từng bài kiểm tra
    const tong = diemBaiKiemTra(bai, lc);
    if (Math.abs(tong - bai.tong_diem) > 0.001) {
      loi.push(`${bai.ten}${nhan}: tổng điểm là ${fmt(tong)}, phải bằng ${fmt(bai.tong_diem)}.`);
    }

    for (const phan of bai.phan) {
      const tenPhan = phan.ten ?? bai.ten;
      if (phan.tong_diem !== undefined) {
        const dp = diemPhan(phan, lc);
        if (Math.abs(dp - phan.tong_diem) > 0.001) {
          loi.push(`${tenPhan}${nhan}: tổng điểm là ${fmt(dp)}, phải bằng ${fmt(phan.tong_diem)}.`);
        }
      }

      const soThuTu: number[] = [];
      const cacPhan = new Map<number, CauHoiMaTran[]>();
      for (const dong of dongCuaPhan(phan, lc)) {
        if (dong.tieu_chi_diem !== undefined && !laBoiSo05(dong.tieu_chi_diem)) {
          loi.push(`${tenPhan}: tiêu chí "${dong.yccd[0] ?? ''}" có điểm ${fmt(dong.tieu_chi_diem)}, không phải bội số của 0,5.`);
        }
        if (dong.cau_hoi.length > 0 && dong.yccd.filter((y) => y.trim()).length === 0) {
          loi.push(`${tenPhan}: dòng "${dong.noi_dung ?? dong.mach}" có câu hỏi nhưng chưa có YCCĐ.`);
        }
        for (const c of dong.cau_hoi) {
          const ten = `${tenPhan}, Câu ${c.cau}`;
          // 2. Bước điểm 0,5
          if (!(c.diem > 0) || !laBoiSo05(c.diem)) {
            loi.push(`${ten}: điểm ${fmt(c.diem)} không phải bội số của 0,5.`);
          }
          // 3. Chỉ Mức 1, 2, 3
          if (![1, 2, 3].includes(c.muc)) {
            loi.push(`${ten}: mức "${String(c.muc)}" không hợp lệ. Chỉ có Mức 1, Mức 2, Mức 3.`);
          }
          if (!Number.isInteger(c.so_cau_tinh) || c.so_cau_tinh <= 0) {
            loi.push(`${ten}: số câu tính phải là số nguyên dương.`);
          }
          if (c.y_nho && c.y_nho.length !== c.so_cau_tinh) {
            canhBao.push(`${ten}: có ${c.y_nho.length} ý nhỏ nhưng tính ${c.so_cau_tinh} câu.`);
          }
          if (c.y_nho && c.diem / c.y_nho.length < 0.5 - 1e-9) {
            canhBao.push(`${ten}: mỗi ý nhỏ dưới 0,5 điểm.`);
          }
          const n = Number(c.cau);
          if (Number.isInteger(n)) { soThuTu.push(n); cacPhan.set(n, [...(cacPhan.get(n) ?? []), c]); }
        }
      }

      // 4. Số thứ tự câu liên tục từ 1, không trùng (bỏ qua phần bài viết)
      if ((phan.kieu ?? 'CAU_HOI') === 'CAU_HOI' && soThuTu.length > 0) {
        // Câu chia ý ở nhiều dòng (Câu 8 (a) và Câu 8 (b, c, d)) chỉ tính một số thứ tự
        const sapXep = [...new Set(soThuTu.filter((x) => laCauTachY(cacPhan.get(x) ?? [])))]
          .concat(soThuTu.filter((x) => !laCauTachY(cacPhan.get(x) ?? [])))
          .sort((a, b) => a - b);
        const trung = sapXep.filter((x, i) => i > 0 && x === sapXep[i - 1]);
        if (trung.length) loi.push(`${tenPhan}${nhan}: trùng số thứ tự câu ${[...new Set(trung)].join(', ')}.`);
        const thieu = sapXep.length ? Array.from({ length: sapXep[sapXep.length - 1] }, (_, i) => i + 1).filter((x) => !sapXep.includes(x)) : [];
        if (thieu.length) loi.push(`${tenPhan}${nhan}: thiếu Câu ${thieu.join(', ')} (số thứ tự câu phải liên tục từ 1).`);
        for (const [so, ds] of cacPhan) {
          if (ds.length < 2) continue;
          if (new Set(ds.map((c) => c.hinh_thuc)).size > 1) {
            canhBao.push(`${tenPhan}${nhan}, Câu ${so}: các ý đang khác hình thức (TN và TL). Cần dùng cùng một hình thức.`);
          }
        }
      }
    }
  }

  // Cảnh báo tỉ lệ mức (chỉ phần câu hỏi), theo quy định của môn, không cố định 50 – 30 – 20
  const th = tongHopPhanCauHoi(mtc, lc);
  if (mtc.ti_le_muc_quy_dinh_doc_hieu) {
    const qd = mtc.ti_le_muc_quy_dinh_doc_hieu;
    for (const k of [1, 2, 3] as MucDo[]) {
      const muon = qd[String(k) as '1' | '2' | '3'];
      if (Math.abs(th.diemTheoMuc[k] - muon) > 0.001) {
        canhBao.push(`Mức ${k}${nhan}: ${fmt(th.diemTheoMuc[k])} điểm, quy định của tổ là ${fmt(muon)} điểm.`);
      }
    }
  } else if (mtc.ti_le_muc_quy_dinh && th.tongDiem > 0) {
    for (const k of [1, 2, 3] as MucDo[]) {
      const muon = mtc.ti_le_muc_quy_dinh[String(k) as '1' | '2' | '3'];
      const thuc = (th.diemTheoMuc[k] / th.tongDiem) * 100;
      if (Math.abs(thuc - muon) > 0.5) {
        canhBao.push(`Mức ${k}${nhan}: ${fmt(thuc)}%, quy định của tổ là ${muon}%.`);
      }
    }
  }
}

/** Kiểm định ma trận chung: kiểm mọi tổ hợp lựa chọn. */
export function kiemDinhMaTranChung(mtc: MaTranChung): KetQuaKiemDinh {
  const loi: string[] = [];
  const canhBao: string[] = [];
  for (const lc of toHopLuaChon(mtc)) kiemDinhCauTruc(mtc, lc, loi, canhBao);

  // Dòng YCCĐ chưa gắn câu: được phép ở ma trận chung, chỉ nhắc
  for (const bai of mtc.bai_kiem_tra) {
    for (const phan of bai.phan) {
      if ((phan.kieu ?? 'CAU_HOI') !== 'CAU_HOI') continue;
      const tatCaDong = [...phan.dong, ...(phan.lua_chon?.phuong_an.flatMap((p) => p.dong) ?? [])];
      for (const d of tatCaDong) {
        if (d.cau_hoi.length === 0 && d.tieu_chi_diem === undefined) {
          canhBao.push(`Dòng "${d.noi_dung ?? d.mach}" chưa gắn câu hỏi nào (ma trận riêng sẽ bỏ dòng này).`);
        }
      }
    }
  }
  const dsLoi = [...new Set(loi)];
  return { hopLe: dsLoi.length === 0, loi: dsLoi, canhBao: [...new Set(canhBao)] };
}

// ---------------------------------------------------------------------------
// Ma trận riêng
// ---------------------------------------------------------------------------

/** Câu bài viết đánh giá cả bài theo mọi YCCĐ của thể loại, không chọn một YCCĐ. */
export const laCauBaiViet = (c: CauTrongMaTran) => c.cau.dang === 'VIET' || c.phan.kieu === 'VIET';

/**
 * Chuyển bản nháp ma trận riêng lập theo phiên bản ma trận chung cũ sang phiên bản mới
 * (ví dụ mẫu viết sẵn "1.0" → file của tổ "kho-2"). Không xóa bừa công giáo viên:
 * giữ phương án, YCCĐ đã chọn và chỗ sửa câu nếu vẫn khớp với ma trận chung mới; bỏ phần không còn khớp.
 * Kết quả luôn là bản nháp, giáo viên kiểm tra rồi xác nhận lại.
 */
export function chuyenMaTranRiengSangBanMoi(mtc: MaTranChung, cu: MaTranRieng): { mtr: MaTranRieng; giu: number; bo: number } {
  const luaChon: LuaChon = {};
  for (const nhom of cacNhomLuaChon(mtc)) {
    const ma = cu.lua_chon_da_dung?.[nhom.ma];
    if (ma && nhom.phuong_an.some((p) => p.ma === ma)) luaChon[nhom.ma] = ma;
  }
  // Câu theo mọi phương án (chưa chọn đủ phương án thì vẫn giữ YCCĐ của câu thuộc phương án nào cũng được)
  const cauTheoKhoa = new Map(toHopLuaChon(mtc).flatMap((lc) => danhSachCau(mtc, { ...lc, ...luaChon })).map((c) => [c.khoa, c]));
  const nguonCT = cu.nguon_yccd === 'CHUONG_TRINH';
  let giu = 0;
  let bo = 0;
  const cauHoi: CauHoiMaTranRieng[] = [];
  for (const ch of cu.cau_hoi ?? []) {
    const c = cauTheoKhoa.get(ch.khoa);
    const hopLe = (y: string) => !!c && (nguonCT || c.dong.yccd.includes(y));
    if (!c || !hopLe(ch.yccd)) { bo++; continue; }
    const them = (ch.yccd_them ?? []).filter(hopLe).slice(0, soYccdToiDa(c.cau) - 1);
    bo += (ch.yccd_them ?? []).length - them.length;
    giu++;
    cauHoi.push(them.length ? { khoa: ch.khoa, yccd: ch.yccd, yccd_them: them } : { khoa: ch.khoa, yccd: ch.yccd });
  }
  const sua = cu.sua_cau ? chuanHoaSuaCau(mtc, cu.sua_cau) : {};
  const mtr: MaTranRieng = {
    ...taoMaTranRiengRong(mtc),
    lua_chon_da_dung: luaChon,
    cau_hoi: cauHoi,
    ...(Object.keys(sua).length ? { sua_cau: sua } : {}),
    ...(cu.nguon_yccd ? { nguon_yccd: cu.nguon_yccd } : {}),
  };
  return { mtr, giu, bo };
}

/**
 * Câu chỉ có một YCCĐ thì gắn sẵn, giáo viên không phải chọn.
 * YCCĐ lấy từ Kho chương trình (nguon_yccd = CHUONG_TRINH) thì không gắn, trừ khi ma trận chung là khung dựng từ chương trình.
 */
export function ganSanYccdDuyNhat(mtc: MaTranChung, mtr: MaTranRieng, laKhungDung = false): MaTranRieng {
  if (mtr.nguon_yccd === 'CHUONG_TRINH' && !laKhungDung) return mtr;
  const daCo = new Set(mtr.cau_hoi.map((c) => c.khoa));
  const them = danhSachCau(mtc, mtr.lua_chon_da_dung)
    .filter((c) => c.cau.dang !== 'VIET' && c.phan.kieu !== 'VIET' && c.dong.yccd.length === 1 && !daCo.has(c.khoa))
    .map((c) => ({ khoa: c.khoa, yccd: c.dong.yccd[0] }));
  return them.length ? { ...mtr, cau_hoi: [...mtr.cau_hoi, ...them] } : mtr;
}

/**
 * Gợi ý YCCĐ cho mọi câu còn trống (cải tiến 01/12/2026): giáo viên không phải chọn tay từng câu nữa.
 * Chỉ chọn trong danh sách YCCĐ của chính dòng chứa câu (ma trận chung của tổ), không bịa.
 * Rải đều: câu sau ưu tiên YCCĐ chưa câu nào dùng, để các YCCĐ của một mạch đều có câu
 * (đúng quy tắc "một câu – một YCCĐ" mà bước Đặc tả kiểm tra). Câu đã chọn giữ nguyên.
 * Không áp cho bài viết và khi YCCĐ lấy từ Kho chương trình (trừ khung dựng từ chương trình).
 */
/**
 * Một dòng chữ là mảnh bị ngắt từ YCCĐ phía trước (ô Word/Excel xuống hàng giữa chừng):
 * mở đầu bằng chữ thường hoặc dấu ) , ; . Ví dụ "thông dụng", "liệu)".
 */
export function laManhYccd(s: string): boolean {
  const c = s.trim().normalize('NFC').charAt(0);
  if (!c) return false;
  if (/[),;.]/.test(c)) return true;
  return c !== c.toUpperCase() && c === c.toLowerCase();
}

export function goiYYccdChoCauTrong(mtc: MaTranChung, mtr: MaTranRieng, laKhungDung = false): { mtr: MaTranRieng; soCau: number } {
  if (mtr.nguon_yccd === 'CHUONG_TRINH' && !laKhungDung) return { mtr, soCau: 0 };
  const cauList = danhSachCau(apDungSuaCau(mtc, mtr.sua_cau), mtr.lua_chon_da_dung);
  const daCo = new Set(mtr.cau_hoi.filter((c) => c.yccd?.trim()).map((c) => c.khoa));
  const soLanDung = new Map<string, number>();
  for (const c of mtr.cau_hoi) for (const y of yccdCuaCauRieng(c)) soLanDung.set(y, (soLanDung.get(y) ?? 0) + 1);
  const them: CauHoiMaTranRieng[] = [];
  for (const c of cauList) {
    // Bỏ qua mảnh YCCĐ bị ngắt dòng khi đọc file cũ (như "thông dụng"): không gợi ý mảnh vỡ
    const dsYccd = c.dong.yccd.filter((y) => y.trim() && !laManhYccd(y));
    if (daCo.has(c.khoa) || laCauBaiViet(c) || !dsYccd.length) continue;
    // YCCĐ dùng ít lần nhất; bằng nhau thì lấy theo thứ tự trong ma trận (thường là thứ tự bài dạy)
    let chon = dsYccd[0];
    for (const y of dsYccd) if ((soLanDung.get(y) ?? 0) < (soLanDung.get(chon) ?? 0)) chon = y;
    soLanDung.set(chon, (soLanDung.get(chon) ?? 0) + 1);
    them.push({ khoa: c.khoa, yccd: chon });
    daCo.add(c.khoa);
  }
  if (!them.length) return { mtr, soCau: 0 };
  const boTrong = mtr.cau_hoi.filter((c) => c.yccd?.trim());
  return { mtr: { ...mtr, cau_hoi: [...boTrong, ...them] }, soCau: them.length };
}

export function taoMaTranRiengRong(mtc: MaTranChung): MaTranRieng {
  return {
    loai: 'MA_TRAN_RIENG',
    ma_tran_chung_ma_mon: mtc.ma_mon,
    ma_tran_chung_ky: mtc.ky_kiem_tra,
    phien_ban_ma_tran_chung: mtc.phien_ban_mau,
    lua_chon_da_dung: {},
    cau_hoi: [],
    trang_thai: 'BAN_NHAP',
  };
}

/**
 * @param yccdChuongTrinh Danh sách YCCĐ đã duyệt của môn, lớp trong Kho chương trình. Chỉ dùng khi
 * mtr.nguon_yccd = CHUONG_TRINH; không truyền thì chỉ kiểm tra mỗi câu có đúng một YCCĐ.
 */
export function kiemDinhMaTranRieng(mtcGoc: MaTranChung, mtr: MaTranRieng, yccdChuongTrinh?: string[]): KetQuaKiemDinh {
  const loi: string[] = [];
  const canhBao: string[] = [];
  const mtc = apDungSuaCau(mtcGoc, mtr.sua_cau);

  if (mtr.ma_tran_chung_ma_mon !== mtc.ma_mon || mtr.ma_tran_chung_ky !== mtc.ky_kiem_tra) {
    loi.push('Ma trận riêng không thuộc ma trận chung này (khác môn hoặc khác kì).');
  }
  if (mtr.phien_ban_ma_tran_chung !== mtc.phien_ban_mau) {
    loi.push(`Ma trận chung đã đổi từ phiên bản ${mtr.phien_ban_ma_tran_chung} sang ${mtc.phien_ban_mau}. Cần xem lại và xác nhận lại ma trận riêng.`);
  }

  // Phải chọn đủ phương án ở mọi nhóm
  for (const nhom of cacNhomLuaChon(mtc)) {
    const ma = mtr.lua_chon_da_dung[nhom.ma];
    if (!ma) loi.push(`Chưa chọn: ${nhom.ten}.`);
    else if (!nhom.phuong_an.some((p) => p.ma === ma)) loi.push(`${nhom.ten}: phương án "${ma}" không có trong ma trận chung.`);
  }

  // Cấu trúc (số câu, mức, điểm) sau khi áp chỗ giáo viên sửa, theo lựa chọn đã dùng
  kiemDinhCauTruc(mtc, mtr.lua_chon_da_dung, loi, canhBao);

  // Nhắc những câu đã sửa khác ma trận chung của tổ
  const goc = new Map(danhSachCau(mtcGoc, mtr.lua_chon_da_dung).map((c) => [c.khoa, c.cau]));
  for (const c of danhSachCau(mtc, mtr.lua_chon_da_dung)) {
    const g = goc.get(c.khoa);
    if (!g) continue;
    const khac: string[] = [];
    if (g.cau !== c.cau.cau) khac.push(`số câu ${g.cau} → ${c.cau.cau}`);
    if (g.muc !== c.cau.muc) khac.push(`Mức ${g.muc} → Mức ${c.cau.muc}`);
    if (g.hinh_thuc !== c.cau.hinh_thuc) khac.push(`${g.hinh_thuc} → ${c.cau.hinh_thuc}`);
    else if (c.cau.hinh_thuc === 'TN' && (g.dang ?? null) !== (c.cau.dang ?? null)) khac.push(`dạng ${TEN_DANG_TN[g.dang ?? ''] ?? 'chưa ghi'} → ${TEN_DANG_TN[c.cau.dang ?? ''] ?? 'chưa ghi'}`);
    if (Math.abs(g.diem - c.cau.diem) > 1e-9) khac.push(`${fmt(g.diem)} → ${fmt(c.cau.diem)} điểm`);
    if (khac.length) canhBao.push(`${c.phan.ten ?? c.bai.ten}, Câu ${g.cau} khác ma trận chung: ${khac.join(', ')}.`);
  }

  // Mỗi câu một YCCĐ thuộc dòng gốc; câu nhiều ý nhỏ được gắn thêm, tối đa bằng số ý nhỏ
  const cauList = danhSachCau(mtc, mtr.lua_chon_da_dung);
  const daChon = new Map<string, string[]>();
  const soBanGhi = new Map<string, number>();
  for (const c of mtr.cau_hoi) {
    daChon.set(c.khoa, [...(daChon.get(c.khoa) ?? []), ...yccdCuaCauRieng(c)]);
    soBanGhi.set(c.khoa, (soBanGhi.get(c.khoa) ?? 0) + 1);
  }
  const khoaHopLe = new Set(cauList.map((c) => c.khoa));

  for (const c of cauList) {
    if (laCauBaiViet(c)) continue;
    const ten = `${c.phan.ten ?? c.bai.ten}, Câu ${c.cau.cau}`;
    const chon = (daChon.get(c.khoa) ?? []).filter((y) => y.trim());
    const toiDa = soYccdToiDa(c.cau);
    if (chon.length === 0) loi.push(`${ten}: chưa chọn YCCĐ.`);
    else if ((soBanGhi.get(c.khoa) ?? 0) > 1) {
      loi.push(toiDa === 1 ? `${ten}: chỉ được gắn một YCCĐ, đang có ${chon.length}.` : `${ten}: bị gắn YCCĐ hai lần, cần chọn lại.`);
    }
    else if (chon.length > toiDa) {
      loi.push(toiDa === 1
        ? `${ten}: chỉ được gắn một YCCĐ, đang có ${chon.length}. Câu có nhiều ý nhỏ (a, b, c…) mới gắn được nhiều YCCĐ.`
        : `${ten}: có ${toiDa} ý nhỏ nên gắn tối đa ${toiDa} YCCĐ, đang có ${chon.length}.`);
    } else {
      for (const y of chon) {
        // Một YCCĐ: giữ câu báo quen thuộc; nhiều YCCĐ: ghi rõ YCCĐ nào sai
        const tenYccd = chon.length > 1 ? `YCCĐ "${y.slice(0, 60)}"` : 'YCCĐ đã chọn';
        if (mtr.nguon_yccd === 'CHUONG_TRINH') {
          if (yccdChuongTrinh && !yccdChuongTrinh.includes(y)) loi.push(`${ten}: ${tenYccd} không có trong Kho chương trình (đã duyệt).`);
        } else if (!c.dong.yccd.includes(y)) loi.push(`${ten}: ${tenYccd} không thuộc dòng "${c.dong.noi_dung ?? c.dong.mach}" của ma trận chung.`);
      }
    }
  }
  for (const k of daChon.keys()) {
    if (!khoaHopLe.has(k)) loi.push(`Có YCCĐ gắn cho câu "${k}" không có trong ma trận theo phương án đã chọn.`);
  }

  const dsLoi = [...new Set(loi)];
  return { hopLe: dsLoi.length === 0, loi: dsLoi, canhBao: [...new Set(canhBao)] };
}

/**
 * Trạng thái sau khi kiểm định. Không tự chuyển sang DA_XAC_NHAN:
 * giáo viên phải bấm xác nhận (Phụ lục 1.1, mục 2.4).
 */
export function trangThaiSauKiemDinh(mtr: MaTranRieng, kq: KetQuaKiemDinh): MaTranRieng['trang_thai'] {
  if (mtr.trang_thai === 'DA_XAC_NHAN' || mtr.trang_thai === 'CAN_XAC_NHAN_LAI') {
    return kq.hopLe ? mtr.trang_thai : 'CO_LOI';
  }
  return kq.hopLe ? 'CAN_KIEM_TRA' : 'CO_LOI';
}

/** Gọi khi giáo viên sửa ma trận riêng: nếu đã xác nhận thì chuyển sang cần xác nhận lại. */
export function trangThaiSauKhiSua(mtr: MaTranRieng): MaTranRieng['trang_thai'] {
  return mtr.trang_thai === 'DA_XAC_NHAN' || mtr.trang_thai === 'CAN_XAC_NHAN_LAI' ? 'CAN_XAC_NHAN_LAI' : 'BAN_NHAP';
}

/**
 * Dựng ma trận riêng để trình bày: cùng cấu trúc ma trận chung nhưng
 * - chỉ giữ phương án đã chọn (nhóm lựa chọn được thay bằng các dòng của phương án),
 * - mỗi dòng chỉ còn YCCĐ đã gắn cho câu của dòng đó,
 * - bỏ dòng không có câu hỏi (giữ dòng tiêu chí chấm của Đọc thành tiếng).
 */
export function dungMaTranRieng(mtcGoc: MaTranChung, mtr: MaTranRieng): MaTranChung {
  const mtc = apDungSuaCau(mtcGoc, mtr.sua_cau);
  const chon = new Map(mtr.cau_hoi.map((c) => [c.khoa, yccdCuaCauRieng(c)]));
  return {
    ...mtc,
    tieu_de: mtc.tieu_de.replace('MA TRẬN CHUNG', 'MA TRẬN'),
    bai_kiem_tra: mtc.bai_kiem_tra.map((bai) => ({
      ...bai,
      phan: bai.phan.flatMap((phan): PhanMaTran[] => {
        const dong = dongCuaPhan(phan, mtr.lua_chon_da_dung)
          .filter((d) => d.cau_hoi.length > 0 || d.tieu_chi_diem !== undefined)
          .map((d) => {
            if (d.cau_hoi.length === 0) return d;
            const yc = d.cau_hoi.map((c) => {
              const ct = { cau: c, phan, bai, dong: d, khoa: khoaCau(bai, phan, c) };
              return laCauBaiViet(ct) ? null : chon.get(ct.khoa) ?? null;
            });
            const giuNguyen = yc.every((y) => y === null);
            return { ...d, yccd: giuNguyen ? d.yccd : [...new Set(yc.flatMap((y) => y ?? []))] };
          });
        if (dong.length === 0) return [];
        return [{ ...phan, lua_chon: undefined, dong }];
      }),
    })),
  };
}

// ---------------------------------------------------------------------------
// Tương thích với kiểu cũ (src/types/curriculum.ts)
// ---------------------------------------------------------------------------

const MUC_SANG_LEVEL: Record<MucDo, CognitiveLevel> = { 1: 'LEVEL_1', 2: 'LEVEL_2', 3: 'LEVEL_3' };

function loaiCauCu(c: CauHoiMaTran): MatrixSpecificationItem['questionType'] {
  switch (c.dang) {
    case 'DS': return 'TRUE_FALSE';
    case 'NOI': return 'MATCHING';
    case 'TLN':
    case 'DIEN': return 'SHORT_ANSWER';
    case 'VIET': return 'ESSAY';
    default: return c.hinh_thuc === 'TN' ? 'MULTIPLE_CHOICE' : 'SHORT_ANSWER';
  }
}

/** Chuyển ma trận riêng sang danh sách MatrixSpecificationItem cũ (mỗi câu một dòng). */
export function toLegacyMatrixItems(mtcGoc: MaTranChung, mtr: MaTranRieng, matrixId: string): MatrixSpecificationItem[] {
  const mtc = apDungSuaCau(mtcGoc, mtr.sua_cau);
  const chon = new Map(mtr.cau_hoi.map((c) => [c.khoa, c.yccd]));
  return danhSachCau(mtc, mtr.lua_chon_da_dung)
    .filter((c) => (c.phan.kieu ?? 'CAU_HOI') === 'CAU_HOI')
    .map((c) => {
      const tong = c.bai.tong_diem || 10;
      return {
        id: `${matrixId}:${c.khoa}`,
        matrixId,
        yccdId: chon.get(c.khoa) ?? c.dong.yccd[0] ?? '',
        topicName: c.dong.mach,
        cognitiveLevel: MUC_SANG_LEVEL[c.cau.muc],
        questionType: loaiCauCu(c.cau),
        questionCount: c.cau.so_cau_tinh,
        pointsPerQuestion: c.cau.diem / c.cau.so_cau_tinh,
        totalPoints: c.cau.diem,
        percentageWeight: lamTron((c.cau.diem / tong) * 100),
      };
    });
}
