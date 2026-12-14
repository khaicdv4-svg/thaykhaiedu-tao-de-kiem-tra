'use client';

/**
 * Tạo đề (MOD-05) – bước 4 của quy trình tạo đề.
 * Đề kế thừa đặc tả ĐÃ XÁC NHẬN: mỗi dòng đặc tả một câu. Thầy nhập đề bài, phương án, đáp án, hướng dẫn chấm.
 * Mức, hình thức, dạng câu, điểm lấy từ đặc tả, không sửa ở đây. Ứng dụng không tự bịa đề hay đáp án.
 */

import { tenMon as tenMonKT } from '@/core/ho-so-de/mon-ky';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Download, Eye, FilePlus2, ImagePlus, Lock, MoreHorizontal, PenLine, Trash2, Loader2, RefreshCw, Save, Send, ShieldCheck, Sparkles, Wand2 } from 'lucide-react';
import { TienTrinh5Buoc } from '@/components/ui/TienTrinh5Buoc';
import { ValidationPanel } from '@/components/matrices/ValidationPanel';
import { BaiDocTiengViet } from '@/components/de/BaiDocTiengViet';
import { XemTruocDe } from '@/components/de/XemTruocDe';
import { NganHangCauHoi } from '@/components/de/NganHangCauHoi';
import { VietLaiCauAI } from '@/components/de/VietLaiCauAI';
import { LayHinhTuSgk } from '@/components/de/LayHinhTuSgk';
import { LY_DO_KHONG_VE_BAN_DO, laHinhAIVe, laHinhBanDo } from '@/core/de/hinh-sgk';
import { hinhTuKetQuaTim } from '@/core/utils/cat-hinh-sgk';
import { coNoiDung, dauCauHoi } from '@/core/de/kho-cau';
import { goiYTuNganHang, type GoiYMotCau } from '@/core/de/goi-y-ngan-hang';
import { demSoCauDacTa, TEN_KIEU_HINH } from '@/core/dac-ta/dac-ta';
import { svgSangHinh } from '@/core/utils/anh-de';
import { apBaiDocChon, baiDocChonCoGi, taoNoiDungTiengVietRong, type BaiDocChon, type NoiDungTiengViet } from '@/core/de/tieng-viet';
import type { KyKiemTraBaiDoc } from '@/core/reading-passages/quy-dinh';
import { ChuPhanSo } from '@/components/de/ChuPhanSo';
import { DANH_SACH_KY, type KyDung } from '@/core/matrix/dung-tu-chuong-trinh';
import { xepDongTheoCau, type DacTa } from '@/core/dac-ta/dac-ta';
import { cauTrenDiaChi, cuonToiCau, docHoSoDe, duongDanCau, luuHoSoDe } from '@/core/ho-so-de/ho-so-de';
import { ThanhHoSoDe, nutCheDo } from '@/components/ui/ThanhHoSoDe';
import { tongHopPhi, type LuotAI } from '@/core/services/ai/cau-hinh-ai';
import { useAuth } from '@/core/contexts/AuthContext';
import { khoaThuocPhan, mucCuaCau, type MucTV, type NhungTV } from '@/components/quy-trinh/nhung';
import { kiemTraChatLuongToanDe } from '@/core/de/chat-luong-de';
import { tomTatRaSoat, tongHopRaSoat } from '@/core/de/ra-soat-truoc-xuat';
import { dangLamNhanh, dungLamNhanh, type GiaiDoanLamNhanh } from '@/core/ho-so-de/lam-nhanh';
import { soHinhHoTroToiDa } from '@/core/de/kien-thuc-to';
import { ThanhLamNhanh } from '@/components/quy-trinh/ThanhLamNhanh';
import { uocLuongDanTrangDe } from '@/core/de/xuat-word';
import {
  NHAN_LUA_CHON,
  chuCaiDapAnTN,
  chiaDeuDapAn,
  chuanHoaDapAnDS,
  khoaThuocPhanTV,
  tongDiemHuongDanCham,
  nhanLuaChonTheoLop,
  cauDaXong,
  chenKhungVaoDeBai,
  soKhungTrongDeBai,
  xoaKhungKhoiDeBai,
  dungLaiDe,
  kiemDinhDe,
  nhacRaSoatCau,
  lechTungCau,
  nhanCau,
  taoDeTuDacTa,
  tienDoDe,
  demCauConTrong,
  nhomOTheoCau,
  trangThaiDeSauKhiSua,
  trangThaiDeSauKiemDinh,
  type CauDe,
  type DeKiemTra,
  type HinhCau,
  type KetQuaKiemDinhDe,
  type NoiDungCau,
  type TrangThaiDe,
} from '@/core/de/de';

interface BanDacTaApi { id: string; phienBan: number | null; duLieu: DacTa; trangThai?: string }
interface BanDeApi { id: string; trangThai: TrangThaiDe; dacTaId: string; phienBanDacTa: number; duLieu: DeKiemTra }


const NHAN_TRANG_THAI: Record<TrangThaiDe, { ten: string; mau: string }> = {
  BAN_NHAP: { ten: 'Đang soạn', mau: 'bg-slate-100 text-slate-700 border-slate-200' },
  CAN_KIEM_TRA: { ten: 'Đã kiểm tra, chưa chuyển duyệt', mau: 'bg-blue-50 text-blue-700 border-blue-200' },
  CO_LOI: { ten: 'Có lỗi cần sửa', mau: 'bg-red-50 text-red-700 border-red-200' },
  SAN_SANG_DUYET: { ten: 'Sẵn sàng duyệt', mau: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CAN_KIEM_TRA_LAI: { ten: 'Cần kiểm tra lại', mau: 'bg-amber-50 text-amber-800 border-amber-200' },
  DA_DUYET: { ten: 'Đã duyệt', mau: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  TRA_LAI: { ten: 'Bị trả lại, cần sửa', mau: 'bg-red-50 text-red-700 border-red-200' },
  DANG_THAM_DINH: { ten: 'Đang thẩm định', mau: 'bg-sky-50 text-sky-700 border-sky-200' },
  DA_DUYET_CHEO: { ten: 'Đã duyệt chéo', mau: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  DA_XAC_NHAN_TO: { ten: 'Đã duyệt cấp tổ', mau: 'bg-teal-50 text-teal-700 border-teal-200' },
  CHO_BGH_DUYET: { ten: 'Chờ Ban giám hiệu duyệt', mau: 'bg-violet-50 text-violet-700 border-violet-200' },
  DA_PHAT_HANH: { ten: 'Đã phát hành', mau: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  DA_LUU_TRU: { ten: 'Đã lưu trữ', mau: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const GHI_CHU_KHOA: Partial<Record<TrangThaiDe, string>> = {
  SAN_SANG_DUYET: 'Đề đã gửi kiểm tra chéo. Nếu sửa, đề được thu hồi về bản nháp và phải gửi lại.',
  DANG_THAM_DINH: 'Đề đang được kiểm tra chéo. Nếu sửa, đề được thu hồi về bản nháp và phải gửi lại.',
  DA_DUYET_CHEO: 'Đề đã được duyệt chéo, đang chờ tổ duyệt nên chưa sửa được. Cần sửa thì nhờ tổ trưởng hoặc người phụ trách môn yêu cầu chỉnh sửa.',
  DA_XAC_NHAN_TO: 'Tổ đã duyệt đề, đề đang chờ chọn nộp Ban giám hiệu nên chưa sửa được. Cần sửa thì nhờ người duyệt yêu cầu chỉnh sửa.',
  CHO_BGH_DUYET: 'Đề đang chờ Ban giám hiệu duyệt nên chưa sửa được. Cần sửa thì nhờ Ban giám hiệu yêu cầu chỉnh sửa.',
  DA_DUYET: 'Đề đã được duyệt. Sửa đề sẽ tạo phiên bản mới, bản đã duyệt cũ vẫn giữ nguyên.',
  DA_PHAT_HANH: 'Đề đã phát hành. Sửa đề sẽ tạo phiên bản mới, bản đã phát hành cũ vẫn giữ nguyên.',
  DA_LUU_TRU: 'Đề đã lưu trữ.',
};

/** Lọc danh sách câu cần AI điền: chỉ lấy câu còn trống (trừ khi chọn viết lại tất cả). */
export function layCauTrongDeAI<T extends { khoa: string; deBai: string }>(
  cau: T[],
  trongPhan: (khoa: string) => boolean,
  vietLaiTatCa = false,
): T[] {
  return cau.filter((c) => trongPhan(c.khoa) && (vietLaiTatCa || !c.deBai.trim()));
}

/** Chỉ xóa đề nháp khi người dùng đã xác nhận. */
export async function thucHienXoaDeNhap(
  xacNhan: () => boolean,
  xoa: () => Promise<void>,
): Promise<boolean> {
  if (!xacNhan()) return false;
  await xoa();
  return true;
}

const nutChinh = 'nut-tke text-sm';
const nutPhu = 'inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
const o = 'rounded-lg border border-slate-300 px-2 py-1.5 text-sm bg-white w-full';
const fmtDiem = (x: number) => String(x).replace('.', ',');
const TEN_MUC = ['', 'Mức 1', 'Mức 2', 'Mức 3'];
const TEN_DANG: Record<string, string> = { NLC: 'Nhiều lựa chọn', DS: 'Đúng/Sai', TLN: 'Trả lời ngắn', NOI: 'Nối', DIEN: 'Điền', VIET: 'Viết' };

async function goiJson<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; j: T & { error?: string } }> {
  try {
    // Quá 4 phút không có trả lời thì báo lỗi, không để nút đứng im
    const r = await fetch(url, { ...init, signal: init?.signal ?? AbortSignal.timeout(240000) });
    return { ok: r.ok, status: r.status, j: (await r.json().catch(() => ({}))) as T & { error?: string } };
  } catch {
    return { ok: false, status: 0, j: { error: 'Không kết nối được hệ thống hoặc hệ thống trả lời quá lâu. Thử lại sau ít phút.' } as T & { error?: string } };
  }
}

/**
 * nhung: chạy trong trang đề Tiếng Việt. docHieu / viet: chỉ soạn các câu của phần đó; thanhTieng: câu hỏi đọc thành tiếng;
 * hoanChinh: xem cả đề như bản in, sửa câu nào thì mở đúng phần, xuất Word, gửi duyệt.
 */
export function TaoDeView({ nhung }: { nhung?: NhungTV } = {}) {
  const { khoiLamViec, profile } = useAuth();
  const [maMon, setMaMon] = useState('TOAN');
  const [ky, setKy] = useState<KyDung>('CUOI_HK1');
  // Chỉ nạp sau khi đọc hồ sơ đề (môn, kì), tránh nạp nhầm môn mặc định rồi ghi đè
  const [sanSang, setSanSang] = useState(false);
  const lanNap = useRef(0);
  const lanSuaTay = useRef(0);
  const [dangTai, setDangTai] = useState(false);
  const [napXong, setNapXong] = useState(false);
  const [loiTai, setLoiTai] = useState<string | null>(null);
  const [dacTaBan, setDacTaBan] = useState<BanDacTaApi | null>(null); // đặc tả đã xác nhận mới nhất
  const [de, setDe] = useState<DeKiemTra | null>(null);
  const [trangThai, setTrangThai] = useState<TrangThaiDe>('BAN_NHAP');
  const [deId, setDeId] = useState<string | null>(null);
  // Chỉ lưu số liệu sử dụng trong thẻ trình duyệt, không lưu đề hoặc khóa.
  const khoaPhi = JSON.stringify(['phi-ai-v1', profile.id, khoiLamViec, maMon, ky, dacTaBan?.id]);
  const [phi, setPhi] = useState<{ key: string; ds: LuotAI[] }>({ key: '', ds: [] });
  const docPhi = (key: string): LuotAI[] => {
    try {
      const ds = JSON.parse(sessionStorage.getItem(key) ?? '[]');
      return Array.isArray(ds) ? ds : [];
    } catch { return []; }
  };
  useEffect(() => { setPhi({ key: khoaPhi, ds: docPhi(khoaPhi) }); }, [khoaPhi]);
  const tongPhi = tongHopPhi(phi.key === khoaPhi ? phi.ds : []);
  const goiCoPhi = async <T,>(url: string, init: RequestInit) => {
    const r = await goiJson<T & { luotAI?: LuotAI[] }>(url, init);
    const moi = r.j.luotAI;
    if (moi?.length) {
      const ds = [...docPhi(khoaPhi), ...moi];
      try {
        sessionStorage.setItem(khoaPhi, JSON.stringify(ds));
        setPhi(cu => cu.key === khoaPhi ? { key: khoaPhi, ds } : cu);
      } catch { setPhi(cu => cu.key === khoaPhi ? { ...cu, ds: [...cu.ds, ...moi] } : cu); }
    }
    return r;
  };
  const [ketQua, setKetQua] = useState<KetQuaKiemDinhDe | null>(null);
  const [thongBao, setThongBao] = useState<string | null>(null);
  const [dangGui, setDangGui] = useState(false);
  const [truong, setTruong] = useState('TRƯỜNG TIỂU HỌC TRẦN VĂN ƠN');
  const [namHoc, setNamHoc] = useState('2026 - 2027');
  const [phut, setPhut] = useState(35);
  const [dangXuat, setDangXuat] = useState(false);
  // Hai chế độ: soạn từng câu, hoặc xem cả đề như bản in (từ đó bấm sửa đúng câu, đúng bước, rồi xuất Word)
  const [cheDoGoc, setCheDo] = useState<'soan' | 'xem'>('soan');
  // Trang đề Tiếng Việt: mỗi phần có Soạn và Xem trước phần đó; mục Hoàn chỉnh đề chỉ xem
  const [xemPhan, setXemPhan] = useState(false);
  const coXemPhan = !!nhung && (nhung.phan === 'docHieu' || nhung.phan === 'viet');
  const cheDo: 'soan' | 'xem' = nhung ? (nhung.phan === 'hoanChinh' || (coXemPhan && xemPhan) ? 'xem' : 'soan') : cheDoGoc;
  const laXemPhan = coXemPhan && cheDo === 'xem';
  // Kiểm tra đề theo phần đang làm (không báo lỗi của phần khác, không đòi tổng điểm cả đề)
  const phanKiem = nhung && nhung.phan !== 'hoanChinh' ? nhung.phan : undefined;
  const trongPhan = (khoa: string) => !nhung || khoaThuocPhan(khoa, nhung.phan);
  const hrefDacTa = (cau?: string) => (nhung ? nhung.lienKet(cau?.startsWith('viet/') || nhung.phan === 'viet' ? 'p3-dac-ta' : 'p1-dac-ta', cau) : cau ? duongDanCau('/dac-ta', { mon: maMon, ky }, cau) : `/dac-ta?mon=${maMon}&ky=${ky}`);
  const MUC_TIEP: Partial<Record<string, MucTV>> = { docHieu: 'p2-chon-bai', thanhTieng: 'p3-kieu-bai', viet: 'hoan-chinh' };
  // Đặc tả đang được sửa ở bước 3 (chưa lưu hoặc còn lỗi): chưa cho tạo đề theo bản cũ
  const [dacTaDangSua, setDacTaDangSua] = useState<string | null>(null);
  // Có thay đổi chưa lưu lên hệ thống (để xuất Word đúng bản đang xem)
  const [daSua, setDaSua] = useState(false);
  const deRef = useRef<DeKiemTra | null>(null);
  const [goiY, setGoiY] = useState<Record<string, { dang?: boolean; text?: string; canh?: string }>>({});
  type KetQuaSach = { dau?: string; dang?: 'soan' | 'doi'; loi?: string; thieu?: string[]; trang?: string; soan?: { deBai: string; luaChon: string[]; dapAn: string; huongDanCham: string; khongDuCanCu: boolean; ghiChu: string; cacDe?: { deBai: string; huongDanCham: string }[]; moTaHinh?: string; hinhDeXuat?: { can: 'BAT_BUOC' | 'HO_TRO' | 'KHONG'; kieu: string; moTa: string } }; doi?: { canXem?: string[]; thieu?: string[]; trongPhamVi: string; khopSach: string; dapAnDung: string; chepNguyenSach: string; nhanXet: string[]; goiY: string } };
  const [ketQuaSach, setSach] = useState<Record<string, KetQuaSach>>({});
  /** Câu đang mở công cụ lấy hình từ SGK */
  const [layHinhSgk, setLayHinhSgk] = useState<string | null>(null);
  // Bài đọc Tiếng Việt chọn ở bước 1 (null: chưa chọn ở bước 1, đề giữ bài đang có)
  const [baiDocChon, setBaiDocChon] = useState<BaiDocChon | null>(null);
  // Tự lưu bản nháp như bước 3
  const [dangTuLuu, setDangTuLuu] = useState(false);
  const [loiTuLuu, setLoiTuLuu] = useState(false);

  useEffect(() => {
    try {
      setTruong(localStorage.getItem('tke.truong') || 'TRƯỜNG TIỂU HỌC TRẦN VĂN ƠN');
      setNamHoc(localStorage.getItem('tke.namHoc') || '2026 - 2027');
      setPhut(Number(localStorage.getItem('tke.phut')) || 35);
    } catch { /* không có localStorage */ }
    // Hồ sơ đề (môn, kì) chọn ở bước 1: địa chỉ ?mon=&ky= hoặc hồ sơ lưu trên máy
    const h = docHoSoDe();
    if (h) { setMaMon(h.mon); setKy(h.ky); luuHoSoDe(h); }
    setSanSang(true);
  }, []);

  const nap = useCallback(async () => {
    setDangTai(true);
    setNapXong(false);
    setLoiTai(null);
    setThongBao(null);
    setKetQua(null);
    setDe(null);
    setDacTaBan(null);
    setSach({});
    setTaoDeAI(null);
    setGoiYNH(null);
    setDangGoiY(false);
    setDacTaDangSua(null);
    setDaSua(false);
    setBaiDocChon(null);
    const toi = ++lanNap.current;
    const [dt, d, bdc] = await Promise.all([
      goiJson<{ moiNhat: BanDacTaApi | null; banNhap: BanDacTaApi | null }>(`/api/dac-ta?mon=${maMon}&ky=${ky}`),
      goiJson<{ de: BanDeApi | null; dacTaDaCat?: boolean }>(`/api/de-kiem-tra?mon=${maMon}&ky=${ky}`),
      maMon === 'TIENG_VIET'
        ? goiJson<{ baiDoc: BaiDocChon | null; tuDe?: boolean }>(`/api/bai-doc-chon?ky=${ky}`)
        : Promise.resolve({ ok: false, status: 0, j: { baiDoc: null } as { baiDoc: BaiDocChon | null; tuDe?: boolean; error?: string } }),
    ]);
    if (toi !== lanNap.current) return;
    if (bdc.ok && !bdc.j.tuDe && baiDocChonCoGi(bdc.j.baiDoc)) setBaiDocChon(bdc.j.baiDoc);
    if (!dt.ok) { setLoiTai(dt.j.error ?? 'Không đọc được bản đặc tả.'); setDangTai(false); setNapXong(true); return; }
    const moiNhat = dt.j.moiNhat;
    setDacTaBan(moiNhat);
    if (!moiNhat) { setDangTai(false); setNapXong(true); return; }
    // Bản nháp đặc tả đang sửa dở hoặc còn lỗi: phải lưu xong ở bước 3 rồi mới tạo đề, tránh soạn đề theo bản cũ
    const nhapDt = dt.j.banNhap;
    if (nhapDt && nhapDt.trangThai && nhapDt.trangThai !== 'DA_XAC_NHAN') { setDacTaDangSua(nhapDt.trangThai); setDangTai(false); setNapXong(true); return; }
    if (!d.ok) { setLoiTai(d.j.error ?? 'Không đọc được đề kiểm tra.'); setDangTai(false); setNapXong(true); return; }
    const ban = d.j.de;
    setDeId(ban?.id ?? null);
    if (ban) {
      setDe(maMon === 'TIENG_VIET' && !ban.duLieu.tiengViet ? { ...ban.duLieu, tiengViet: taoNoiDungTiengVietRong() } : ban.duLieu);
      setTrangThai(ban.trangThai);
      if (d.j.dacTaDaCat && ban.dacTaId !== moiNhat.id) {
        // Thầy cô đã bấm "Tạo mới" ở bước 1: soạn đề mới hoàn toàn theo đặc tả mới, không mang nội dung cũ
        const moi = taoDeTuDacTa(moiNhat.duLieu, moiNhat.phienBan ?? 1, {}, undefined, khoiLamViec);
        setDe(maMon === 'TIENG_VIET' && !moi.tiengViet ? { ...moi, tiengViet: taoNoiDungTiengVietRong() } : moi);
        setTrangThai('BAN_NHAP');
        setThongBao(`Đề mới theo đặc tả phiên bản ${moiNhat.phienBan}: ${demSoCauDacTa(moiNhat.duLieu.dong)} câu, nội dung để trống. Đề cũ đã duyệt vẫn giữ trong kho đề. Soạn xong bấm Lưu.`);
      } else if (ban.phienBanDacTa < (moiNhat.phienBan ?? 0) || ban.dacTaId !== moiNhat.id) {
        // Đặc tả đã có bản mới: tự dựng lại đề theo đặc tả mới, không hiện đề cũ.
        // Chỉ giữ câu còn y nguyên yêu cầu; câu đổi YCCĐ, mức, dạng thì để trống cho thầy soạn lại.
        const kq = dungLaiDe(moiNhat.duLieu, moiNhat.phienBan ?? 1, ban.duLieu, khoiLamViec);
        setDe(maMon === 'TIENG_VIET' && !kq.de.tiengViet ? { ...kq.de, tiengViet: taoNoiDungTiengVietRong() } : kq.de);
        setTrangThai('CAN_KIEM_TRA_LAI');
        setCauDoiHinh(kq.doiHinh);
        const ten = (ds: string[]) => ds.map((k) => { const c = kq.de.cau.find((x) => x.khoa === k); return c ? nhanCau(c) : k; }).join(', ');
        const giu = kq.de.cau.filter((c) => c.deBai.trim()).length;
        setThongBao(`Đặc tả đã có bản mới (phiên bản ${moiNhat.phienBan}, đề đang soạn theo phiên bản ${ban.phienBanDacTa}). App đã đổi đề sang đặc tả mới: giữ ${giu} câu không đổi yêu cầu.${kq.doi.length ? ` Câu đổi YCCĐ hoặc mức nên đã xóa nội dung cũ, cần soạn lại: ${ten(kq.doi)}.` : ''}${kq.moi.length ? ` Câu mới cần soạn: ${ten(kq.moi)}.` : ''}${kq.bo.length ? ` Đã bỏ ${kq.bo.length} câu không còn trong đặc tả.` : ''}${kq.doiHinh.length ? ` Câu đổi yêu cầu hình (giữ nguyên chữ, đã bỏ hình cũ): ${ten(kq.doiHinh)}. Bấm "Làm lại hình các câu này" ở đầu màn hình.` : ''} Muốn làm đề mới hoàn toàn thì bấm "Làm lại đề trống". Soạn xong bấm Lưu.`);
      }
      // Thầy đã đổi đặc tả nên phải soạn lại: ở chế độ soạn. Đề đủ nội dung: mở thẳng màn Xem đề
      else if (ban.duLieu.cau.length && ban.duLieu.cau.every((c) => c.deBai.trim()) && !cauTrenDiaChi()) setCheDo('xem');
      if (d.j.dacTaDaCat || ban.phienBanDacTa < (moiNhat.phienBan ?? 0) || ban.dacTaId !== moiNhat.id) setDaSua(true);
    } else setTrangThai('BAN_NHAP');
    setDangTai(false); setNapXong(true);
  }, [maMon, ky, khoiLamViec]);

  useEffect(() => { if (sanSang) void nap(); }, [nap, sanSang]);

  // Bài đọc chọn ở bước 1 tự vào đề (bước sau theo bước trước). Bài đổi chữ thì câu hỏi đọc thành tiếng của bài đó để trống.
  useEffect(() => {
    if (!de || dangTai || !baiDocChon || maMon !== 'TIENG_VIET') return;
    const kq = apBaiDocChon(de.tiengViet, baiDocChon);
    if (!kq.doi.length) return;
    setDe({ ...de, tiengViet: kq.tv });
    setDaSua(true);
    setThongBao((t) => `${t ? `${t} ` : ''}Đã lấy bài đọc chọn ở bước 1 (${kq.doi.join(', ')}). Bài đọc hiểu đổi thì thầy cô xem lại các câu đọc hiểu.`);
  }, [de, dangTai, baiDocChon, maMon]);

  useEffect(() => {
    if (!daSua) return;
    const nhac = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener('beforeunload', nhac);
    return () => window.removeEventListener('beforeunload', nhac);
  }, [daSua]);

  // Tự lưu bản nháp 3 giây sau lần sửa cuối (đề đang khóa ở các bước duyệt thì không tự lưu)
  useEffect(() => {
    if (!daSua || !de || !dacTaBan || dangTai || dangGui || dacTaDangSua || GHI_CHU_KHOA[trangThai]) return;
    const t = window.setTimeout(() => { void gui('BAN_NHAP', de, true); }, 3000);
    return () => window.clearTimeout(t);
  }, [daSua, de, dacTaBan, dangTai, dangGui, dacTaDangSua, trangThai]);

  // Mở Xem đề là tự kiểm tra cả đề (không đổi trạng thái đề)
  useEffect(() => {
    if (cheDo !== 'xem' || !de || !dacTaBan) return;
    setKetQua(kiemDinhDe(dacTaBan.duLieu, de, { phienBanDacTaMoiNhat: dacTaBan.phienBan ?? undefined, phan: phanKiem, lop: khoiLamViec }));
  }, [cheDo, dacTaBan, khoiLamViec]);
  deRef.current = de;

  // Mở từ màn Xem đề hoặc địa chỉ có ?cau=: chuyển sang soạn và cuộn tới đúng câu
  /** Câu đặc tả vừa đổi yêu cầu hình, chờ làm lại hình. */
  const [cauDoiHinh, setCauDoiHinh] = useState<string[]>([]);
  /** Câu đang làm lại ngay trên màn Xem đề. */
  const [dangLamCau, setDangLamCau] = useState<{ khoa: string; viec: 'soan' | 'hinh' } | null>(null);
  const moCau = (khoa: string) => {
    setCheDo('soan');
    window.setTimeout(() => cuonToiCau(khoa), 150);
  };
  const daMoCau = useRef(false);
  useEffect(() => {
    if (daMoCau.current || !de || dangTai) return;
    daMoCau.current = true;
    const khoa = cauTrenDiaChi();
    if (khoa) moCau(khoa);
  }, [de, dangTai]);

  const taoMoi = () => {
    if (!dacTaBan) return;
    if (de && de.cau.some((c) => c.deBai.trim()) && !window.confirm('Xóa hết nội dung đang soạn và làm lại đề trống theo đặc tả mới nhất? Đề đã duyệt trước đây vẫn giữ trong kho đề.')) return;
    lanSuaTay.current++;
    setDe(taoDeTuDacTa(dacTaBan.duLieu, dacTaBan.phienBan ?? 1, {}, undefined, khoiLamViec));
    setTrangThai('BAN_NHAP');
    setDaSua(true);
    setCheDo('soan');
    setKetQua(null);
    setThongBao('Đã tạo khung đề từ đặc tả. Nhập đề bài, phương án và đáp án cho từng câu rồi lưu bản nháp.');
  };

  // Xóa hẳn đề nháp đang dang dở (không dùng lại). Phải hỏi xác nhận trước khi xóa.
  const [moMenuKhac, setMoMenuKhac] = useState(false);
  const [dangXoa, setDangXoa] = useState(false);
  const xoaDuoc = !GHI_CHU_KHOA[trangThai] && trangThai !== 'SAN_SANG_DUYET';
  const xoaDeNhap = async () => {
    setMoMenuKhac(false);
    await thucHienXoaDeNhap(
      () => window.confirm('Xóa hẳn đề nháp này? Nội dung đang soạn sẽ mất và không thể khôi phục.'),
      async () => {
        if (deId) {
          setDangXoa(true);
          const r = await goiJson<{ success?: boolean }>(`/api/de-kiem-tra?id=${encodeURIComponent(deId)}`, { method: 'DELETE' });
          setDangXoa(false);
          if (!r.ok) { setThongBao(`Chưa xóa được: ${r.j.error ?? 'lỗi không rõ'}`); return; }
        }
        lanSuaTay.current++;
        try { sessionStorage.removeItem(khoaPhi); } catch { /* thẻ chặn lưu */ }
        setPhi({ key: khoaPhi, ds: [] });
        setDe(null);
        setDeId(null);
        setTrangThai('BAN_NHAP');
        setDaSua(false);
        setKetQua(null);
        setSach({});
        setThongBao('Đã xóa đề nháp. Muốn làm đề mới thì bấm "Tạo khung đề từ đặc tả".');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    );
  };

  // Chưa có đề: tự dựng khung đề từ đặc tả để thầy cô bấm "AI hỗ trợ tạo đề" hoặc tự nhập ngay
  const daTuDung = useRef('');
  useEffect(() => {
    if (!dacTaBan || de || dangTai || loiTai || dacTaDangSua) return;
    const khoa = `${maMon}|${ky}|${dacTaBan.id}`;
    if (daTuDung.current === khoa) return;
    daTuDung.current = khoa;
    setDe(taoDeTuDacTa(dacTaBan.duLieu, dacTaBan.phienBan ?? 1, {}, undefined, khoiLamViec));
    setTrangThai('BAN_NHAP');
    setDaSua(true);
    setThongBao(`Đã dựng khung ${demSoCauDacTa(dacTaBan.duLieu.dong)} câu theo đặc tả phiên bản ${dacTaBan.phienBan}. Bấm "AI hỗ trợ tạo đề" để xem câu đã kiểm định trước khi AI soạn phần còn thiếu.`);
  }, [dacTaBan, de, dangTai, loiTai, maMon, ky, dacTaDangSua]);

  const [goiYNH, setGoiYNH] = useState<{ ds: GoiYMotCau[]; chon: Record<string, boolean>; tin?: string; nhanh?: boolean } | null>(null);
  const [dangGoiYNH, setDangGoiY] = useState(false);
  const locNH = {
    lop: khoiLamViec, mon: maMon, ky,
    trongPhan: (k: string) => trongPhan(k) && !(maMon === 'TIENG_VIET' && khoaThuocPhanTV(k, 'docHieu')),
    dangBai: (k: string) => dacTaBan?.duLieu.dong.find(r => r.khoa === k)?.dangBai ?? undefined,
  };
  const docNH = () => goiJson<{ cau?: Parameters<typeof goiYTuNganHang>[1] }>(`/api/ngan-hang?mon=${maMon}&daKiemDinh=1`);
  const layGoiYNH = async (tuDong = false, nhanh = false) => {
    if (!de || dangGoiYNH || taoDeAI?.dang) return true;
    if (!de.cau.some(c => locNH.trongPhan(c.khoa) && !coNoiDung(c))) {
      if (!tuDong) setThongBao('Không có ô trống phù hợp. Câu đọc hiểu cần chọn thủ công theo đúng bài đọc.');
      return false;
    }
    const luot = lanNap.current;
    setDangGoiY(true);
    setGoiYNH(null);
    const r = await docNH();
    if (luot !== lanNap.current) return true;
    setDangGoiY(false);
    if (deRef.current !== de) { setThongBao('Đề đã thay đổi. Hãy tìm lại câu phù hợp.'); return true; }
    if (!r.ok) {
      if (!tuDong) setThongBao(r.j.error ?? 'Không đọc được ngân hàng câu hỏi.');
      return false;
    }
    const ds = goiYTuNganHang(de.cau, r.j.cau ?? [], locNH);
    if (!ds.length) {
      if (!tuDong) setGoiYNH({ ds, chon: {}, tin: 'Chưa tìm thấy câu đã kiểm định khớp YCCĐ, mức, dạng và điểm.' });
      return false;
    }
    setCheDo('soan');
    setThongBao(null);
    setGoiYNH({ ds, nhanh, chon: Object.fromEntries(ds.map(g => [g.khoa, g.cauNganHang.ky === ky])) });
    return true;
  };
  const apDungGoiYNH = async (tiep = false, boQua = false) => {
    if (!goiYNH || !de || dangGoiYNH || taoDeAI?.dang) return;
    let ban = de;
    const chon = goiYNH.ds.filter(g => !boQua && goiYNH.chon[g.khoa]);
    if (chon.length) {
      setDangGoiY(true);
      const r = await docNH();
      setDangGoiY(false);
      if (!r.ok || deRef.current !== de) { setThongBao('Chưa xác nhận được dữ liệu mới nhất. Hãy tìm lại câu.'); return; }
      const daCo = new Set(de.cau.filter(c => c.deBai.trim()).map(dauCauHoi));
      for (const g of chon) {
        const c = de.cau.find(x => x.khoa === g.khoa);
        const b = r.j.cau?.find(x => x.id === g.cauNganHang.id);
        if (!c || !b || JSON.stringify(b.noiDung) !== JSON.stringify(g.cauNganHang.noiDung) ||
          !goiYTuNganHang([c], [b], locNH).length || daCo.has(dauCauHoi(b.noiDung))) {
          setThongBao('Câu đã đổi, trùng hoặc không còn đủ điều kiện. Chưa áp dụng câu nào. Hãy tìm lại.');
          setGoiYNH(null);
          return;
        }
        daCo.add(dauCauHoi(b.noiDung));
        const { deBai, luaChon, dapAn, huongDanCham, ghiChuHinh, hinh } = b.noiDung;
        ban = { ...ban, cau: ban.cau.map(x => x.khoa === c.khoa ? { ...x, deBai, luaChon, dapAn, huongDanCham, ghiChuHinh, hinh: hinh ?? [] } : x) };
      }
      lanSuaTay.current++;
      setDe(ban);
      setDaSua(true);
      setTrangThai(t => trangThaiDeSauKhiSua(t));
      setKetQua(null);
    }
    setGoiYNH(null);
    if (!tiep) { setThongBao(`Đã dùng ${chon.length} câu đã kiểm định. Hãy xem lại trước khi gửi duyệt.`); return; }
    const sua = lanSuaTay.current;
    if (chon.length && !(await gui('BAN_NHAP', ban))) return;
    if (sua !== lanSuaTay.current || deRef.current !== ban) return;
    const con = ban.cau.some(c => trongPhan(c.khoa) && !coNoiDung(c));
    const kq = con ? await taoDeBangAI(false, { ban, giuCheDo: goiYNH.nhanh }) : ban;
    if (kq && goiYNH.nhanh) {
      setCheDo('xem');
      await raSoatCaDe(kq);
    } else if (!con) setCheDo('xem');
  };
  const [moNganHang, setMoNganHang] = useState<string | null>(null);
  const [tinNganHang, setTinNganHang] = useState<Record<string, string>>({});
  const luuNganHang = async (c: CauDe) => {
    const r = await goiJson<{ daCo?: boolean }>('/api/ngan-hang', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hanhDong: 'LUU', ky, mon: maMon, cau: c, chuDe: c.yccd }) });
    setTinNganHang((t) => ({ ...t, [c.khoa]: r.ok ? (r.j.daCo ? 'Câu này đã có trong ngân hàng.' : 'Đã lưu vào ngân hàng.') : (r.j.error ?? 'Chưa lưu được.') }));
  };
  const dungTuNganHang = (c: CauDe, n: NoiDungCau) => {
    if (coNoiDung(c) && !window.confirm('Câu này đã có nội dung. Thay bằng câu từ ngân hàng?')) return;
    suaCau(c.khoa, { deBai: n.deBai, luaChon: n.luaChon, dapAn: n.dapAn, huongDanCham: n.huongDanCham, ghiChuHinh: n.ghiChuHinh, hinh: n.hinh ?? [] });
    setSach((g) => ({ ...g, [c.khoa]: {} }));
    setMoNganHang(null);
  };
  const suaCau = (khoa: string, p: Partial<NoiDungCau>, tuLoAI = false) => {
    if (!tuLoAI) lanSuaTay.current++;
    setDe((d) => (d ? { ...d, cau: d.cau.map((c) => (c.khoa === khoa ? { ...c, ...p } : c)) } : d));
    setTrangThai((t) => trangThaiDeSauKhiSua(t));
    setDaSua(true);
    setKetQua(null);
  };
  const suaLuaChon = (c: CauDe, i: number, v: string) => {
    const moi = [...c.luaChon];
    while (moi.length <= i) moi.push('');
    moi[i] = v;
    suaCau(c.khoa, { luaChon: moi });
  };

  const nhoAI = async (c: CauDe) => {
    setGoiY((g) => ({ ...g, [c.khoa]: { dang: true } }));
    const r = await goiJson<{ huongDan?: string; lechDiem?: number | null }>('/api/de-kiem-tra/goi-y-cham', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mon: maMon, cau: { deBai: c.deBai, luaChon: c.luaChon, dapAn: c.dapAn, diem: c.diem, dang: c.dang, hinhThuc: c.hinhThuc, muc: c.muc, yccd: c.yccd } }),
    });
    if (!r.ok || !r.j.huongDan) { setGoiY((g) => ({ ...g, [c.khoa]: { canh: r.j.error ?? 'AI chưa trả lời được.' } })); return; }
    setGoiY((g) => ({ ...g, [c.khoa]: { text: r.j.huongDan, canh: r.j.lechDiem != null ? `Tổng điểm các ý AI ghi là ${fmtDiem(r.j.lechDiem)}, chưa bằng ${fmtDiem(c.diem)}. Thầy sửa lại điểm từng ý.` : undefined } }));
  };

  const dongDacTaCua = (c: CauDe) => {
    const d = dacTaBan?.duLieu.dong.find((r) => r.khoa === c.khoa);
    const phanTV = maMon !== 'TIENG_VIET' ? null : khoaThuocPhanTV(c.khoa, 'docHieu') ? 'docHieu' : khoaThuocPhanTV(c.khoa, 'viet') ? 'viet' : null;
    return { cau: c.cau, phanTV, yNho: c.yNho, baiHoc: d?.baiHoc ?? '', trangSgk: d?.trangSgk ?? '', tuan: d?.tuan ?? null, yccd: c.yccd, dang: c.dang, hinhThuc: c.hinhThuc, muc: c.muc, diem: c.diem, yeuCauHinh: c.yeuCauHinh ? `${TEN_KIEU_HINH[c.yeuCauHinh.kieu]}${c.yeuCauHinh.moTa ? `: ${c.yeuCauHinh.moTa}` : ''}` : undefined, dangBai: d?.dangBai?.trim() || undefined, noiDung: d?.noiDung ?? null, tuanKiemTra: dacTaBan?.duLieu.tuan_kiem_tra ?? null };
  };
  const dangBaiCua = (c: CauDe) => dacTaBan?.duLieu.dong.find((r) => r.khoa === c.khoa)?.dangBai?.trim() || '';
  /** Ghi chú riêng của thầy ở đặc tả: AI luôn soạn theo (dạng bài gửi riêng ở dòng đặc tả). */
  const ghiChuRieng = (c: CauDe) => dacTaBan?.duLieu.dong.find((r) => r.khoa === c.khoa)?.ghiChu?.trim() || undefined;
  /** Dạng bài và ghi chú gộp lại, cho chỗ AI viết lại câu (chỉ nhận một ô yêu cầu). */
  const ghiChuDacTa = (c: CauDe) => [dangBaiCua(c) && `Dạng bài bắt buộc: ${dangBaiCua(c)}`, ghiChuRieng(c)].filter(Boolean).join('. ') || undefined;
  const moTaTrang = (kh: { tap: number | null; tu: number; den: number } | null | undefined, co: number[] | undefined) =>
    kh ? `SGK${kh.tap ? ` tập ${kh.tap}` : ''} tr. ${kh.tu}${kh.den > kh.tu ? `–${kh.den}` : ''}${co?.length ? `, có chữ ${co.length} trang` : ', chưa xác minh từng trang'}` : undefined;
  const soanTuSach = async (c: CauDe) => {
    setSach((g) => ({ ...g, [c.khoa]: { dang: 'soan' } }));
    const r = await goiCoPhi<{ nguon?: string[]; cau?: NonNullable<KetQuaSach['soan']>; khoang?: { tap: number | null; tu: number; den: number }; trangDaDung?: number[]; thieu?: string[] }>('/api/de-kiem-tra/soan-cau', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mon: maMon, ky, dong: dongDacTaCua(c), ghiChu: ghiChuRieng(c) }),
    });
    if (!r.ok || !r.j.cau) { setSach((g) => ({ ...g, [c.khoa]: { loi: r.j.error ?? 'AI chưa soạn được.', thieu: r.j.thieu } })); return; }
    setSach((g) => ({ ...g, [c.khoa]: { soan: r.j.cau, thieu: r.j.thieu, trang: r.j.nguon?.join(' · ') || moTaTrang(r.j.khoang, r.j.trangDaDung) } }));
  };
  // Vòng lặp kết xuất gọi dauCau ngay khi có kết quả đối chiếu đầu tiên.
  const laCauDocHieu = (c: CauDe) => {
    const d = dacTaBan?.duLieu.dong.find((r) => r.khoa === c.khoa);
    return maMon === 'TIENG_VIET' && /đọc hiểu/i.test(`${d?.baiKiemTra ?? ''} ${d?.phan ?? ''}`);
  };
  // Chỉ hiện kết quả của đúng đề, đặc tả, bài đọc và nội dung đã gửi.
  const dauCau = (c: CauDe, ban: DeKiemTra | null) => JSON.stringify([
    khoiLamViec, maMon, ky, dacTaBan?.id, dacTaBan?.phienBan, dongDacTaCua(c),
    c.deBai, c.luaChon, c.dapAn, c.huongDanCham, c.hinh, laCauDocHieu(c) || dongDacTaCua(c).phanTV === 'docHieu' ? ban?.tiengViet?.baiDocHieu : null,
  ]);
  const sach: Record<string, KetQuaSach> = {};
  for (const c of de?.cau ?? []) {
    const k = ketQuaSach[c.khoa];
    if (k && (!k.dau || k.dau === dauCau(c, de))) sach[c.khoa] = k;
  }
  const [giaiDocLap, setGiaiDocLap] = useState(false);
  const doiChieuSach = async (c: CauDe, ban = de, guiHinh = false, docLap = false): Promise<NonNullable<KetQuaSach['doi']> | null> => {
    const dau = dauCau(c, ban);
    const yeuCau: KetQuaSach = { dang: 'doi', dau };
    setSach((g) => ({ ...g, [c.khoa]: yeuCau }));
    const nhan = (kq: KetQuaSach) => setSach((g) => g[c.khoa] === yeuCau ? { ...g, [c.khoa]: { ...kq, dau } } : g);
    const r = await goiCoPhi<{ nguon?: string[]; ketQua?: NonNullable<KetQuaSach['doi']>; khoang?: { tap: number | null; tu: number; den: number }; trangDaDung?: number[]; thieu?: string[] }>('/api/de-kiem-tra/doi-chieu-sach', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ giaiDocLap: docLap, mon: maMon, ky, dong: dongDacTaCua(c), cau: { coHinh: !!c.hinh?.length || !!c.yeuCauHinh, anh: guiHinh ? c.hinh?.map(h => h.anh) : undefined, deBai: c.deBai, luaChon: c.luaChon, dapAn: c.dapAn, huongDanCham: c.huongDanCham }, ...((laCauDocHieu(c) || dongDacTaCua(c).phanTV === 'docHieu') && ban?.tiengViet?.baiDocHieu?.noiDung?.trim() ? { baiDoc: ban.tiengViet.baiDocHieu } : {}) }),
    });
    if (!r.ok || !r.j.ketQua) { nhan({ loi: r.j.error ?? 'AI chưa đối chiếu được.', thieu: r.j.thieu }); return null; }
    nhan({ doi: r.j.ketQua, thieu: r.j.thieu, trang: r.j.nguon?.join(' · ') });
    return r.j.ketQua;
  };
  // Rà soát cả đề trước khi xuất: đối chiếu SGK mọi câu (3 câu một lượt), gom với lỗi ma trận và cảnh báo chất lượng
  const [raSoatDang, setRaSoatDang] = useState<{ xong: number; tong: number } | null>(null);
  const NHAN_MUC_RA_SOAT: Record<string, string> = { CAN_SUA: 'cần sửa', CAN_XEM: 'cần xem lại', CHUA_DOI_CHIEU: 'chưa đối chiếu', CHUA_DU_CAN_CU: 'chưa đủ căn cứ' };
  const raSoatCaDe = async (deDung: DeKiemTra | null = de, chiCauMoi = false, docLap = false) => {
    if (!deDung) return;
    const cauCanDoi = deDung.cau.filter((c) => c.deBai.trim() && (!chiCauMoi || !sach[c.khoa]?.doi));
    setRaSoatDang({ xong: 0, tong: cauCanDoi.length });
    try {
      for (let i = 0; i < cauCanDoi.length; i += 3) {
        await Promise.all(cauCanDoi.slice(i, i + 3).map(async (c) => {
          await doiChieuSach(c, deDung, false, docLap);
          setRaSoatDang((s) => (s ? { ...s, xong: s.xong + 1 } : s));
        }));
      }
    } finally {
      setRaSoatDang(null);
    }
  };
  const raSoatDe = de ? (() => {
    const lech = dacTaBan ? lechTungCau(dacTaBan.duLieu, de, khoiLamViec) : {};
    const chatLuong = kiemTraChatLuongToanDe(de);
    return tongHopRaSoat(de.cau.map((c) => ({
      khoa: c.khoa,
      cau: nhanCau(c),
      doi: sach[c.khoa]?.doi,
      loiMatrix: lech[c.khoa],
      chatLuong: [...nhacRaSoatCau(c), ...chatLuong.filter((cb) => cb.khoa === c.khoa).map((cb) => cb.tomTat)],
      nhanXet: sach[c.khoa]?.loi ? [sach[c.khoa]!.loi!] : sach[c.khoa]?.doi?.nhanXet,
      goiY: sach[c.khoa]?.doi?.goiY,
      canCu: sach[c.khoa]?.trang,
    })));
  })() : null;
  /** Trước khi xuất hoặc gửi duyệt: còn câu cần xem thì hỏi lại thầy, thầy đồng ý mới đi tiếp. */
  const xacNhanRaSoat = (hanh: string) => {
    if (!de || !dacTaBan) return false;
    const kq = kiemDinhDe(dacTaBan.duLieu, de, { lop: khoiLamViec, phan: phanKiem, phienBanDacTaMoiNhat: dacTaBan.phienBan ?? undefined });
    setKetQua(kq);
    const ds = [...new Set([...kq.loi, ...kq.canhBao])];
    if (!ds.length && !raSoatDe?.coCanXacNhan) return true;
    const noiDung = [raSoatDe?.coCanXacNhan && tomTatRaSoat(raSoatDe), ...ds.slice(0, 4),
      ds.length > 4 && `Còn ${ds.length - 4} mục. Xem kết quả kiểm định để biết chi tiết.`,
      `Thầy vẫn muốn ${hanh}?`];
    return window.confirm(noiDung.filter(Boolean).join('\n\n'));
  };
  const dungCauSach = async (c: CauDe, x: NonNullable<KetQuaSach['soan']>) => {
    const lc = [...x.luaChon]; while (c.dang !== 'NLC' && lc.length < c.luaChon.length) lc.push('');
    const p: Partial<NoiDungCau> = { deBai: x.deBai, luaChon: lc.length ? lc : c.luaChon, dapAn: x.dapAn || c.dapAn, ...(c.hinhThuc === 'TL' && x.huongDanCham ? { huongDanCham: x.huongDanCham } : {}), ...(x.cacDe?.length ? { deLuaChon: x.cacDe } : {}) };
    suaCau(c.khoa, p);
    setSach((g) => ({ ...g, [c.khoa]: {} }));
    // Đặc tả yêu cầu hình mà câu chưa có hình (hoặc vừa xóa hình cũ): AI vẽ lại theo đề bài mới
    if (c.yeuCauHinh && !(c.hinh ?? []).some((h) => h.anh)) {
      try {
        const ve = await layHinhTuDong(c, x.deBai, lc, x.moTaHinh ?? '');
        if (ve.p) suaCau(c.khoa, { ...p, ...ve.p });
      } catch { /* chưa vẽ được thì câu vẫn dùng được */ }
    }
  };

  /**
   * Hình cho câu, tự động theo quy định của tổ: trước hết AI tìm hình trong trang SGK của bài và cắt sẵn
   * (che chữ lộ đáp án, ghi nhãn A, B, C). Sách không có hình phù hợp: bản đồ, lược đồ thì để trống, nhắc thầy;
   * hình khác thì AI vẽ.
   */
  const layHinhTuDong = async (c: CauDe, deBai: string, luaChon: string[], moTa: string, kieuAI?: string): Promise<{ p?: Partial<NoiDungCau>; loi?: string; canSgk?: boolean }> => {
    const kieu = c.yeuCauHinh?.kieu ?? kieuAI;
    if (!kieu || kieu === 'PHUONG_AN' || (c.hinh ?? []).some((h) => h.anh)) return {};
    const moTaHinh = moTa || c.yeuCauHinh?.moTa || '';
    const d = dacTaBan?.duLieu.dong.find((r) => r.khoa === c.khoa);
    try {
      const r = await goiJson<{ coHinh?: boolean; anh?: string; trang?: number; khung?: [number, number, number, number]; che?: [number, number, number, number][]; nhan?: { x: number; y: number; chu: string }[]; lyDo?: string }>('/api/de-kiem-tra/hinh-sgk', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mon: maMon, dong: { baiHoc: d?.baiHoc ?? '', trangSgk: d?.trangSgk ?? '', tuan: d?.tuan ?? null }, deBai, luaChon, moTa: moTaHinh }),
      });
      if (r.ok && r.j.coHinh && r.j.anh && r.j.khung && r.j.trang) {
        const h = await hinhTuKetQuaTim({ anh: r.j.anh, trang: r.j.trang, khung: r.j.khung, che: r.j.che ?? [], nhan: r.j.nhan ?? [], lyDo: r.j.lyDo });
        const coKhung = soKhungTrongDeBai(deBai).includes(1);
        return { p: { hinh: [h], deBai: coKhung ? deBai : chenKhungVaoDeBai(deBai, 1) } };
      }
    } catch { /* chưa lấy được từ SGK: xử lí như sách không có hình */ }
    return veHinhTuDong(c, deBai, luaChon, moTaHinh, kieu);
  };

  /**
   * Câu đặc tả yêu cầu hình: AI vẽ ngay theo mô tả AI soạn kèm đề bài, gắn vào khung [Hình 1].
   * Hình cho từng phương án A–D vẫn để thầy cô vẽ ở từng câu. Trả về lỗi (nếu có) để báo lại, không chặn việc soạn.
   */
  const veHinhTuDong = async (c: CauDe, deBai: string, luaChon: string[], moTa: string, kieuAI?: string): Promise<{ p?: Partial<NoiDungCau>; loi?: string; canSgk?: boolean }> => {
    // Kiểu hình: theo đặc tả; đặc tả chưa yêu cầu thì theo kiểu AI đề xuất khi soạn (quy tắc hình của tổ)
    const kieu = c.yeuCauHinh?.kieu ?? kieuAI;
    if (!kieu || kieu === 'PHUONG_AN' || (c.hinh ?? []).some((h) => h.anh)) return {};
    const moTaVe = moTa || c.yeuCauHinh?.moTa || '';
    // Bản đồ, lược đồ: AI không vẽ, thầy cắt từ SGK
    if (laHinhBanDo({ kieu, moTa: moTaVe, deBai })) return { loi: LY_DO_KHONG_VE_BAN_DO, canSgk: true };
    const r = await goiJson<{ svg?: string; rong?: number; cao?: number }>('/api/de-kiem-tra/ve-hinh', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mon: maMon, deBai, luaChon, moTa: moTaVe, kieu }),
    });
    if (!r.ok || !r.j.svg) return { loi: r.j.error ?? 'AI chưa vẽ được hình' };
    const h = await svgSangHinh(r.j.svg, r.j.rong ?? 400, r.j.cao ?? 250, moTaVe);
    const coKhung = soKhungTrongDeBai(deBai).includes(1);
    return { p: { hinh: [{ ...h, chuThich: '' }], deBai: coKhung ? deBai : chenKhungVaoDeBai(deBai, 1) } };
  };

  /** Tạo đề: AI soạn mọi câu còn trống theo đặc tả (bài, trang SGK, YCCĐ, mức, dạng, điểm), điền thẳng vào đề rồi lưu bản nháp. */
  const [taoDeAI, setTaoDeAI] = useState<{ dang: boolean; xong: number; tong: number; loi: string[] } | null>(null);
  const taoDeBangAI = async (vietLaiTatCa = false, tuyChon: { giuCheDo?: boolean; ban?: DeKiemTra } = {}): Promise<DeKiemTra | null> => {
    const de = tuyChon.ban ?? deRef.current;
    if (!de || !dacTaBan || taoDeAI?.dang) return null;
    const ds = layCauTrongDeAI(de.cau, trongPhan, vietLaiTatCa).filter(c => vietLaiTatCa || !coNoiDung(c));
    if (!vietLaiTatCa && !tuyChon.ban && await layGoiYNH(true, !!tuyChon.giuCheDo)) return null;
    if (!ds.length) setThongBao('Các ô còn lại đang nhập dở. Hãy hoàn thiện thủ công để giữ nội dung.');
    if (!ds.length) return null;
    if (vietLaiTatCa && !window.confirm(`AI viết lại cả ${ds.length} câu? Nội dung đang có sẽ được thay.`)) return null;
    const baiDoc = de.tiengViet?.baiDocHieu;
    const luot = lanNap.current;
    const sua = lanSuaTay.current;
    const conHieuLuc = () => luot === lanNap.current && sua === lanSuaTay.current;
    let deTam: DeKiemTra = de;
    const loi: string[] = [];
    let xong = 0;
    let soDaSoan = 0;
    let soHoTro = (de.cau ?? []).filter((y) => (y.hinh ?? []).some((h) => h.anh) && !y.yeuCauHinh).length;
    const hoTro: string[] = [];
    const daSoanKhoa = new Set<string>();
    setTaoDeAI({ dang: true, xong: 0, tong: ds.length, loi: [] });
    const soanMot = async (c: CauDe) => {
      const docHieu = laCauDocHieu(c);
      if (docHieu && !baiDoc?.noiDung?.trim()) { loi.push(`${nhanCau(c)}: chưa có bài đọc hiểu, chọn bài đọc trước.`); return; }
      const goiAI = (ghiChuThem?: string) => goiCoPhi<{ cau?: NonNullable<KetQuaSach['soan']> }>('/api/de-kiem-tra/soan-cau', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mon: maMon, ky, dong: dongDacTaCua(c), ghiChu: [ghiChuRieng(c), ghiChuThem].filter(Boolean).join('. ') || undefined, ...(docHieu ? { baiDoc } : {}) }),
      });
      let r = await goiAI();
      // Câu tự luận: hướng dẫn chấm AI chia điểm lệch điểm câu (chạy thử 01/12: Công nghệ 3/5 câu 1 điểm chỉ chia 0,5) thì nhờ AI soạn lại một lần
      const tongHdc = (y: NonNullable<KetQuaSach['soan']> | undefined) => (y?.deBai && y.huongDanCham ? tongDiemHuongDanCham(y.deBai, y.huongDanCham, c.diem) : null);
      const tLech = c.hinhThuc === 'TL' && c.dang !== 'VIET' ? tongHdc(r.j.cau) : null;
      if (tLech !== null && Math.abs(tLech - c.diem) > 1e-9) {
        const lai = await goiAI(`Hướng dẫn chấm phải chia đủ ${String(c.diem).replace('.', ',')} điểm (bản trước chỉ cộng được ${String(tLech).replace('.', ',')} điểm)`);
        const t2 = tongHdc(lai.j.cau);
        if (lai.ok && lai.j.cau?.deBai && (t2 === null || Math.abs(t2 - c.diem) < 1e-9)) r = lai;
      }
      const x = r.j.cau;
      if (!r.ok || !x) { loi.push(`${nhanCau(c)}: ${r.j.error ?? 'AI chưa soạn được'}`); return; }
      if (x.khongDuCanCu || !x.deBai) { loi.push(`${nhanCau(c)}: ${x.ghiChu || 'sách chưa đủ căn cứ'}`); return; }
      const lc = [...x.luaChon];
      while (c.dang !== 'NLC' && lc.length < c.luaChon.length) lc.push('');
      // Trắc nghiệm: AI hay ghi đáp án bằng nội dung phương án hoặc "… (phương án thứ hai)"; đổi về chữ cái A–D
      const dapAnAI = x.dapAn || c.dapAn;
      const chuCai = chuCaiDapAnTN({ dapAn: dapAnAI, luaChon: lc.length ? lc : c.luaChon, dang: c.dang, hinhThuc: c.hinhThuc });
      let p: Partial<NoiDungCau> = { deBai: x.deBai, luaChon: lc.length ? lc : c.luaChon, dapAn: chuCai ?? (c.dang === 'DS' && chuanHoaDapAnDS(dapAnAI).length === (c.yNho?.length || lc.length) ? chuanHoaDapAnDS(dapAnAI) : dapAnAI), ...(x.huongDanCham ? { huongDanCham: x.huongDanCham } : {}), ...(x.cacDe?.length ? { deLuaChon: x.cacDe } : {}) };
      if (c.yeuCauHinh) {
        try {
          const ve = await layHinhTuDong(c, x.deBai, lc, x.moTaHinh ?? '');
          if (ve.p) p = { ...p, ...ve.p };
          else if (ve.canSgk) loi.push(`${nhanCau(c)}: sách không có lược đồ, bản đồ hợp với câu này (AI không tự vẽ bản đồ). Thầy cô bấm "Cắt hình từ SGK" ở câu này hoặc đổi câu hỏi.`);
          else if (ve.loi) loi.push(`${nhanCau(c)}: đã soạn câu nhưng ${ve.loi.charAt(0).toLowerCase()}${ve.loi.slice(1)}. Câu vẫn dùng được, thầy cô dán hình vào bản Word sau khi xuất.`);
        } catch (e) { loi.push(`${nhanCau(c)}: đã soạn câu nhưng chưa vẽ được hình (${e instanceof Error ? e.message : String(e)}).`); }
      } else if (x.hinhDeXuat && !(c.hinh ?? []).some((h) => h.anh)) {
        // Đặc tả chưa yêu cầu hình: AI tự đề xuất theo quy tắc hình của tổ (skill đề kiểm tra). Hình bắt buộc luôn vẽ;
        // hình hỗ trợ vẽ tối đa vài hình mỗi đề để giữ số trang
        const hd = x.hinhDeXuat;
        const duocVe = hd.can === 'BAT_BUOC' || soHoTro < soHinhHoTroToiDa(maMon);
        if (duocVe && hd.can === 'HO_TRO') soHoTro++;
        let daVe = false;
        if (duocVe) {
          try {
            const ve = await layHinhTuDong(c, x.deBai, lc, hd.moTa, hd.kieu);
            if (ve.p) { p = { ...p, ...ve.p }; daVe = true; if (hd.can === 'HO_TRO') hoTro.push(c.khoa); }
            else if (ve.canSgk && hd.can === 'BAT_BUOC') loi.push(`${nhanCau(c)}: sách không có lược đồ, bản đồ hợp với câu này (AI không tự vẽ bản đồ). Thầy cô bấm "Cắt hình từ SGK" ở câu này hoặc đổi câu hỏi.`);
            else if (ve.loi && hd.can === 'BAT_BUOC') loi.push(`${nhanCau(c)}: câu cần hình nhưng ${ve.loi.charAt(0).toLowerCase()}${ve.loi.slice(1)}. Thầy cô vẽ lại hình ở câu này.`);
          } catch { /* chưa vẽ được: xử lí như không có hình */ }
        }
        // Không vẽ được hoặc không đủ chỗ: bỏ dòng [Hình 1] để đề không báo thiếu hình
        if (!daVe && hd.can === 'HO_TRO' && p.deBai) p = { ...p, deBai: xoaKhungKhoiDeBai(p.deBai, 1) };
      } else if (p.deBai && soKhungTrongDeBai(p.deBai).length && !(c.hinh ?? []).length && !c.yeuCauHinh) {
        p = { ...p, deBai: xoaKhungKhoiDeBai(p.deBai, 1) };
      }
      if (!conHieuLuc()) return;
      deTam = { ...deTam, cau: deTam.cau.map((y) => (y.khoa === c.khoa ? { ...y, ...p } : y)) };
      suaCau(c.khoa, p, true);
      soDaSoan++;
      daSoanKhoa.add(c.khoa);
    };
    // Soạn ba câu cùng lúc cho nhanh
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(3, ds.length) }, async () => {
      while (i < ds.length && conHieuLuc()) {
        const c = ds[i++];
        try { await soanMot(c); } catch (e) { loi.push(`${nhanCau(c)}: ${e instanceof Error ? e.message : String(e)}`); }
        if (!conHieuLuc()) return;
        xong++;
        setTaoDeAI({ dang: true, xong, tong: ds.length, loi: [...loi] });
      }
    }));
    if (!conHieuLuc()) {
      if (luot === lanNap.current) {
        setTaoDeAI(null);
        setThongBao('Đã dừng lượt soạn vì đề vừa thay đổi. Các chỉnh sửa được giữ lại. Có thể soạn tiếp câu trống.');
      }
      return null;
    }
    // Đáp án trắc nghiệm phân bố đều, không dồn vào một chữ (thầy Khái yêu cầu 01/12/2026): chỉ đảo các câu AI vừa soạn
    for (const [k, moi] of chiaDeuDapAn(deTam.cau, daSoanKhoa)) {
      const p2: Partial<NoiDungCau> = { luaChon: moi.luaChon, dapAn: moi.dapAn };
      deTam = { ...deTam, cau: deTam.cau.map((y) => (y.khoa === k ? { ...y, ...p2 } : y)) };
      suaCau(k, p2, true);
    }
    // Đề vượt số trang của tổ (Khoa học, LS&ĐL, Công nghệ 2 trang; Toán 3 trang): bỏ bớt hình hỗ trợ, giữ số trang (skill: "thiếu chỗ thì bỏ hình")
    if (maMon !== 'TIENG_VIET') {
      for (const k of [...hoTro].reverse()) {
        if (!uocLuongDanTrangDe(deTam).vuotTrang) break;
        const cu = deTam.cau.find((y) => y.khoa === k);
        if (!cu) continue;
        const bo: Partial<NoiDungCau> = { hinh: [], deBai: xoaKhungKhoiDeBai(cu.deBai, 1) };
        deTam = { ...deTam, cau: deTam.cau.map((y) => (y.khoa === k ? { ...y, ...bo } : y)) };
        suaCau(k, bo, true);
        loi.push(`${nhanCau(cu)}: đã bỏ hình minh hoạ để đề không vượt số trang quy định.`);
      }
    }
    setTaoDeAI({ dang: false, xong, tong: ds.length, loi });
    const daSoan = soDaSoan;
    if (daSoan > 0 && !(await gui('BAN_NHAP', deTam))) {
      setDaSua(true);
      setLoiTuLuu(true);
      setThongBao('Đã soạn được câu nhưng chưa lưu được bản nháp. Giữ trang này mở và bấm Lưu lại khi kết nối ổn định.');
      return null;
    }
    if (!conHieuLuc()) return null;
    const soLech = Object.keys(lechTungCau(dacTaBan.duLieu, deTam, khoiLamViec)).length;
    if (daSoan > 0 && !loi.length && !tuyChon.giuCheDo) { if (!nhung) setCheDo('xem'); else if (coXemPhan) { setXemPhan(true); window.scrollTo({ top: 0, behavior: 'smooth' }); } }
    setThongBao(daSoan
      ? `AI đã soạn ${daSoan}/${ds.length} câu cùng đáp án và đã lưu bản nháp.${ds.length - daSoan ? ` Còn ${ds.length - daSoan} câu chưa soạn được (xem danh sách bên dưới).` : ''}${loi.length > ds.length - daSoan ? ' Có câu đã soạn nhưng chưa vẽ được hình (xem bên dưới).' : ''} ${soLech ? `Có ${soLech} câu cần xem lại (đánh dấu đỏ ở màn Xem đề).` : ''} Thầy cô xem lại cả đề, bấm "Sửa câu này" ở câu cần sửa, xem đúng rồi xuất Word.`
      : 'AI chưa soạn được câu nào. Xem lí do bên dưới.');
    return daSoan > 0 ? deTam : null;
  };

  /**
   * Làm lại hình một câu ngay trên màn Xem đề (02/12/2026): bỏ hình cũ, lấy hình theo đặc tả mới nhất
   * (SGK trước, không có thì AI vẽ; bản đồ, lược đồ không vẽ). Chữ của câu giữ nguyên.
   */
  const lamLaiHinhCau = async (khoa: string): Promise<boolean> => {
    const c = de?.cau.find((x) => x.khoa === khoa);
    if (!c) return false;
    setDangLamCau({ khoa, viec: 'hinh' });
    try {
      const kieuCu = c.yeuCauHinh?.kieu ?? ((c.hinh ?? []).some((h) => h.anh) ? 'MINH_HOA' : undefined);
      const khongHinh = { ...c, hinh: [] };
      const kq = await layHinhTuDong(khongHinh, c.deBai, c.luaChon, c.yeuCauHinh?.moTa ?? '', kieuCu);
      if (kq.p?.hinh?.length) {
        suaCau(khoa, kq.p);
        setCauDoiHinh((ds) => ds.filter((k) => k !== khoa));
        setThongBao(`${nhanCau(c)}: đã làm lại hình theo đặc tả. Thầy cô xem lại trên đề, app tự lưu bản nháp.`);
        return true;
      }
      setThongBao(`${nhanCau(c)}: ${kq.loi ?? (kq.canSgk ? 'sách không có hình phù hợp, AI không tự vẽ bản đồ, lược đồ. Thầy cô bấm "Sửa câu này" rồi "Cắt hình từ SGK".' : 'chưa làm được hình mới, hình cũ vẫn giữ.')}`);
      return false;
    } finally {
      setDangLamCau(null);
    }
  };
  const lamLaiHinhCacCau = async () => {
    for (const k of [...cauDoiHinh]) await lamLaiHinhCau(k);
  };
  /** AI soạn lại cả câu theo đặc tả mới nhất, ngay trên màn Xem đề. Hỏi trước vì nội dung cũ bị thay. */
  const soanLaiCau = async (khoa: string) => {
    const c = de?.cau.find((x) => x.khoa === khoa);
    if (!c || !window.confirm(`AI soạn lại ${nhanCau(c)} theo bản đặc tả mới nhất? Đề bài, đáp án, hướng dẫn chấm và hình của câu này sẽ được thay.`)) return;
    setDangLamCau({ khoa, viec: 'soan' });
    try {
      const r = await goiCoPhi<{ cau?: NonNullable<KetQuaSach['soan']> }>('/api/de-kiem-tra/soan-cau', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mon: maMon, ky, dong: dongDacTaCua(c), ghiChu: ghiChuRieng(c) }),
      });
      if (!r.ok || !r.j.cau) { setThongBao(`${nhanCau(c)}: ${r.j.error ?? 'AI chưa soạn lại được.'} Nội dung cũ vẫn giữ.`); return; }
      const khongHinh = { ...c, hinh: [], deBai: xoaKhungKhoiDeBai(c.deBai, 1) };
      suaCau(khoa, { hinh: [] });
      await dungCauSach(khongHinh, r.j.cau);
      setCauDoiHinh((ds) => ds.filter((k) => k !== khoa));
      setThongBao(`${nhanCau(c)}: AI đã soạn lại theo đặc tả. Thầy cô đọc lại câu và đáp án, app tự lưu bản nháp.`);
    } finally {
      setDangLamCau(null);
    }
  };

  /** Đề soạn trước đây còn lược đồ AI vẽ: bỏ hình đó, AI tìm lược đồ trong SGK thay vào. */
  const [dangThayHinh, setDangThayHinh] = useState<string | null>(null);
  const thayHinhAIBangSgk = async (c: CauDe) => {
    setDangThayHinh(c.khoa);
    const conLai = (c.hinh ?? []).filter((h) => !laHinhAIVe(h));
    const cu = { ...c, hinh: conLai };
    const kq = await layHinhTuDong(cu, c.deBai, c.luaChon, (c.hinh ?? []).find(laHinhAIVe)?.moTa ?? '', 'LUOC_DO');
    if (kq.p?.hinh?.[0]) chenHinhSgk(cu, kq.p.hinh[0]);
    else setThongBao(`${nhanCau(c)}: ${kq.loi ?? 'chưa tìm được lược đồ phù hợp trong SGK.'}`);
    setDangThayHinh(null);
  };

  /** Chèn hình cắt từ SGK: thay hình AI vẽ đầu tiên (giữ đúng khung [Hình n]), không có thì thêm hình mới. */
  const chenHinhSgk = (c: CauDe, h: HinhCau) => {
    const ds = [...(c.hinh ?? [])];
    const i = ds.findIndex((x) => !x.anh || laHinhAIVe(x));
    const viTri = i >= 0 ? i : ds.length;
    ds[viTri] = { ...h, chuThich: ds[viTri]?.chuThich ?? '' };
    const so = viTri + 1;
    const deBai = soKhungTrongDeBai(c.deBai).includes(so) ? c.deBai : chenKhungVaoDeBai(c.deBai, so);
    suaCau(c.khoa, { hinh: ds, deBai });
    setLayHinhSgk(null);
  };

  /** Xóa một hình đã có của câu (kèm dòng [Hình n] trong đề bài). */
  const xoaHinh = (c: CauDe, i: number) => {
    const ds = [...(c.hinh ?? [])];
    ds.splice(i, 1);
    suaCau(c.khoa, { hinh: ds, deBai: xoaKhungKhoiDeBai(c.deBai, i + 1) });
  };

  const suaTiengViet = (g: NoiDungTiengViet) => {
    lanSuaTay.current++;
    setDe((d) => (d ? { ...d, tiengViet: g } : d));
    setTrangThai((t) => trangThaiDeSauKhiSua(t));
    setDaSua(true);
    setKetQua(null);
  };

  const kiemTra = (): KetQuaKiemDinhDe | null => {
    if (!dacTaBan || !de) return null;
    const kq = kiemDinhDe(dacTaBan.duLieu, de, { phienBanDacTaMoiNhat: dacTaBan.phienBan ?? undefined, phan: phanKiem, lop: khoiLamViec });
    setKetQua(kq);
    setTrangThai((t) => trangThaiDeSauKiemDinh(t, kq));
    return kq;
  };

  const gui = async (tt: TrangThaiDe, deGui: DeKiemTra | null = de, imLang = false, sauLuu?: (id: string) => void): Promise<boolean> => {
    if (!dacTaBan || !deGui) return false;
    if (imLang) setDangTuLuu(true); else setDangGui(true);
    const r = await goiJson<{ ban?: BanDeApi; kiemDinh?: KetQuaKiemDinhDe }>('/api/de-kiem-tra', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mon: maMon, ky, dacTaId: dacTaBan.id, de: deGui, trangThai: tt }),
    });
    setDangGui(false);
    setDangTuLuu(false);
    if (!r.ok) { if (imLang) { setLoiTuLuu(true); return false; } setThongBao(r.status === 403 ? `Chưa lưu được: ${r.j.error ?? 'tài khoản này chỉ được xem.'}` : `Chưa lưu được: ${r.j.error}`); return false; }
    if (r.j.ban) { setTrangThai(r.j.ban.trangThai); setDeId(r.j.ban.id); sauLuu?.(r.j.ban.id); }
    if (deRef.current === deGui || tt === 'SAN_SANG_DUYET') setDaSua(false);
    setLoiTuLuu(false);
    if (imLang) return true;
    if (phanKiem && dacTaBan) setKetQua(kiemDinhDe(dacTaBan.duLieu, deGui, { phienBanDacTaMoiNhat: dacTaBan.phienBan ?? undefined, phan: phanKiem, lop: khoiLamViec }));
    else if (r.j.kiemDinh) setKetQua(r.j.kiemDinh);
    setThongBao(tt === 'SAN_SANG_DUYET' ? 'Đã gửi đề đi thẩm định. Theo dõi nhận xét và các bước duyệt ở Kho đề.' : 'Đã lưu đề lên hệ thống. Đề của thầy/cô chỉ mình thầy/cô xem, đến khi chia sẻ hoặc gửi thẩm định.');
    return true;
  };


  const xuatWord = async (goi: 'hocsinh' | 'giaovien' | 'chung' | 'matran') => {
    const maTran = goi === 'matran';
    const nhan = { hocsinh: 'De-HocSinh', giaovien: 'DapAn-GiaoVien', chung: 'De', matran: 'MaTran-DacTa' }[goi];
    if (!maTran && !xacNhanRaSoat('xuất Word')) return;
    // Word xuất từ bản đã lưu: đang có thay đổi thì lưu trước, để file đúng với bản đang xem
    let idXuat = daSua ? null : deId;
    if (daSua && !(await gui('BAN_NHAP', de, false, id => { idXuat = id; }))) return;
    if (!idXuat || deRef.current !== de) {
      setThongBao('Chưa xác định được bản đề vừa lưu hoặc nội dung đã thay đổi. Hãy lưu và xuất lại.');
      return;
    }
    setDangXuat(true);
    try {
      try { localStorage.setItem('tke.truong', truong); localStorage.setItem('tke.namHoc', namHoc); localStorage.setItem('tke.phut', String(phut)); } catch { /* bỏ qua */ }
      const q = new URLSearchParams({ mon: maMon, ky, id: idXuat, truong, namHoc, phut: String(phut), goi });
      const r = await fetch(`/api/de-kiem-tra/xuat?${q}`);
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        setThongBao(`Chưa xuất được: ${j.error ?? 'lỗi không rõ.'}`);
      } else {
        const laBanNhap = r.headers.get('X-Ban-Nhap') === '1';
        const url = URL.createObjectURL(await r.blob());
        const a = document.createElement('a');
        a.href = url;
        a.download = `${nhan}-${maMon}-${ky}${!maTran && laBanNhap ? '-Ban-nhap' : ''}.docx`;
        a.click();
        URL.revokeObjectURL(url);
        const mau = decodeURIComponent(r.headers.get('X-Mau-De') ?? '');
        const ghiMau = mau.startsWith('da-dung:') ? ` Đầu bài theo mẫu đề của tổ (${mau.slice(8)}).`
          : mau.startsWith('loi:') ? ` Chưa dùng được mẫu đề của tổ (${mau.slice(4)}), đầu bài theo khung mặc định.`
          : mau === 'chua-co' ? ' Môn này chưa có mẫu đề của tổ, đầu bài theo khung mặc định.' : '';
        const ghiBanNhap = !maTran && laBanNhap ? ' (Bản nháp: đề còn lỗi biểu điểm, cần sửa trước khi Gửi duyệt.)' : '';
        setThongBao(maTran ? 'Đã xuất tệp ma trận và bản đặc tả.' : `Đã xuất ${goi === 'hocsinh' ? 'đề học sinh' : goi === 'giaovien' ? 'đáp án và hướng dẫn chấm' : 'đề kèm hướng dẫn chấm'}. ${ghiBanNhap}${ghiMau}`);
      }
    } catch {
      setThongBao('Chưa xuất được: không kết nối được hệ thống.');
    }
    setDangXuat(false);
  };

  const tenMon = tenMonKT(maMon);
  const nhan = NHAN_TRANG_THAI[trangThai];
  const tienDo = useMemo(() => (de ? tienDoDe(de, khoiLamViec) : { xong: 0, tong: 0 }), [de, khoiLamViec]);
  const nhom = useMemo(() => {
    const dong = new Map((dacTaBan?.duLieu.dong ?? []).map((r) => [r.khoa, r]));
    const m = new Map<string, CauDe[]>();
    for (const c of xepDongTheoCau(de?.cau ?? [])) {
      const r = dong.get(c.khoa);
      const ten = r ? `${r.baiKiemTra}${r.phan ? ` – ${r.phan}` : ''}` : 'Câu khác';
      m.set(ten, [...(m.get(ten) ?? []), c]);
    }
    return [...m.entries()];
  }, [de, dacTaBan]);
  const tongDiem = Math.round((de?.cau.reduce((s, c) => s + c.diem, 0) ?? 0) * 100) / 100;

  // Thanh công cụ gọn: chế độ Soạn/Xem, tiến độ, làm lại, xóa nháp
  // Đếm theo câu: Câu 8 (a) và Câu 8 (b, c, d) là một câu
  const conTrong = de ? demCauConTrong(de.cau.filter((c) => trongPhan(c.khoa))) : 0;
  // Tạo đề nhanh: khung đề dựng xong thì AI soạn ngay các câu còn trống, xong mở Xem đề
  const [lamNhanh, setLamNhanh] = useState(false);
  const [giaiDoanNhanh, setGiaiDoanNhanh] = useState<GiaiDoanLamNhanh>('SOAN');
  const daChayNhanh = useRef(false);
  useEffect(() => { setLamNhanh(!nhung && sanSang && dangLamNhanh(maMon, ky, 'TAO_DE')); }, [nhung, sanSang, maMon, ky]);
  const dungNhanh = (lyDo?: string) => {
    dungLamNhanh(maMon, ky);
    setLamNhanh(false);
    if (lyDo) setThongBao(lyDo);
  };
  useEffect(() => {
    if (!lamNhanh || daChayNhanh.current || !napXong || dangTai) return;
    if (loiTai || dacTaDangSua || !dacTaBan) { daChayNhanh.current = true; dungNhanh(`Tạo đề nhanh dừng ở bước Tạo đề: ${loiTai ?? (dacTaDangSua ? 'bản đặc tả đang sửa dở, chưa lưu.' : 'chưa có bản đặc tả đã lưu.')}`); return; }
    if (!de) return; // chờ app dựng khung đề
    daChayNhanh.current = true;
    void (async () => {
      try {
        let deDoi: DeKiemTra | null = de;
        if (conTrong) {
          setGiaiDoanNhanh('SOAN');
          deDoi = await taoDeBangAI(false, { giuCheDo: true });
          if (!deDoi) return;
        }
        if (deDoi && deDoi.cau.some((c) => c.deBai.trim())) {
          setGiaiDoanNhanh('DOI_CHIEU');
          await raSoatCaDe(deDoi);
          setThongBao('Đã kết thúc lượt rà soát. Hãy kiểm tra các câu chưa đối chiếu hoặc chưa đủ căn cứ. Khung "Rà soát đề" ở đầu bản xem cho biết câu nào cần sửa. App không tự sửa câu nào, thầy cô quyết định.');
        }
        setGiaiDoanNhanh('XEM');
        setCheDo('xem');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } finally {
        dungLamNhanh(maMon, ky);
        setLamNhanh(false);
      }
    })();
  }, [lamNhanh, napXong, dangTai, loiTai, dacTaDangSua, dacTaBan, de, conTrong]);

  // Nút "Chia đều đáp án A–D": dùng cho đề đã soạn trước đây hoặc sau khi thầy cô sửa tay
  const soCauDaoDuoc = useMemo(() => (de ? chiaDeuDapAn(de.cau.filter((c) => trongPhan(c.khoa))).size : 0), [de]);
  const chiaDeuDapAnCaDe = () => {
    if (!de) return;
    const doi = chiaDeuDapAn(de.cau.filter((c) => trongPhan(c.khoa)));
    for (const [k, moi] of doi) suaCau(k, { luaChon: moi.luaChon, dapAn: moi.dapAn });
    setThongBao(`Đã đảo phương án ${doi.size} câu để đáp án trắc nghiệm luân phiên ${nhanLuaChonTheoLop(khoiLamViec).join(', ')}. Nội dung câu và đáp án không đổi. Thầy cô bấm Lưu để giữ.`);
  };

  const thanhCongCu = de ? (<>
    {!nhung && <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Thanh hành động tạo đề">
      <button type="button" onClick={() => { setCheDo('soan'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className={`${nutCheDo(cheDo === 'soan')} whitespace-nowrap shrink-0`}>
        <PenLine className="w-4 h-4 shrink-0" /> Soạn đề thủ công
      </button>
      <button type="button" disabled={dangGoiYNH || !!taoDeAI?.dang || !conTrong} onClick={() => { setCheDo('soan'); void taoDeBangAI(); }} className={`${nutChinh} whitespace-nowrap shrink-0`}>
        {taoDeAI?.dang ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Wand2 className="w-4 h-4 shrink-0" />}
        {taoDeAI?.dang ? `AI đang soạn… ${taoDeAI.xong}/${taoDeAI.tong}` : 'AI hỗ trợ tạo đề'}
      </button>
      {soCauDaoDuoc > 0 && (
        <button type="button" onClick={chiaDeuDapAnCaDe} className={`${nutPhu} whitespace-nowrap shrink-0`} title="Đảo thứ tự phương án để đáp án trắc nghiệm phân bố đều, không dồn vào một chữ">
          <RefreshCw className="w-4 h-4 shrink-0" /> Chia đều đáp án A–D
        </button>
      )}
      <button type="button" disabled={dangGoiYNH || !!taoDeAI?.dang || !conTrong} onClick={() => { setCheDo('soan'); void layGoiYNH(); }} className={`${nutPhu} whitespace-nowrap shrink-0`}>
        {dangGoiYNH ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Sparkles className="w-4 h-4 shrink-0" />} Lấy từ ngân hàng
      </button>
      <button type="button" onClick={() => { setCheDo('xem'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className={`${nutCheDo(cheDo === 'xem')} whitespace-nowrap shrink-0`}>
        <Eye className="w-4 h-4 shrink-0" /> Xem đề
      </button>
    </div>}
    <span className="whitespace-nowrap">{nhomOTheoCau(de.cau).length} câu · <b>{fmtDiem(tongDiem)}</b> điểm · soạn xong <b>{tienDo.xong}/{tienDo.tong}</b></span>
    <div className="h-1.5 w-24 rounded-full bg-slate-200 overflow-hidden shrink-0" aria-hidden>
      <div className="h-full bg-emerald-500" style={{ width: `${tienDo.tong ? (tienDo.xong / tienDo.tong) * 100 : 0}%` }} />
    </div>
    {daSua && <span className="text-xs text-amber-700 whitespace-nowrap">Có thay đổi chưa lưu</span>}
    <div className="relative ml-auto shrink-0">
      <button
        type="button"
        aria-label="Thao tác khác"
        aria-expanded={moMenuKhac}
        aria-haspopup="menu"
        onClick={() => setMoMenuKhac((m) => !m)}
        className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-slate-700 hover:bg-slate-50"
        title="Thao tác khác"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
      {moMenuKhac && (
        <div role="menu" className="absolute right-0 top-full z-20 mt-1 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
            onClick={() => { setMoMenuKhac(false); taoMoi(); }}
          >
            <RefreshCw className="w-4 h-4 shrink-0" /> Làm lại đề trống
          </button>
          {xoaDuoc && (
            <button
              type="button"
              role="menuitem"
              disabled={dangXoa}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
              onClick={() => void xoaDeNhap()}
            >
              {dangXoa ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Trash2 className="w-4 h-4 shrink-0" />} Xóa đề nháp
            </button>
          )}
        </div>
      )}
    </div>
  </>) : null;

  return (
    <div className="space-y-4 max-w-6xl mx-auto pb-8">
      {!nhung && <TienTrinh5Buoc buocHienTai={4} daXong={[1, 2, 3]} choBam />}
      {lamNhanh && (
        <ThanhLamNhanh
          buoc="TAO_DE"
          giaiDoan={giaiDoanNhanh}
          viec={raSoatDang
            ? `Đang đối chiếu câu với SGK, YCCĐ và phạm vi đã học (${raSoatDang.xong}/${raSoatDang.tong}, 3 câu một lượt)…`
            : taoDeAI?.dang
              ? `AI đang soạn đề bài, đáp án, hướng dẫn chấm (${taoDeAI.xong}/${taoDeAI.tong} câu, 3 câu cùng lúc)…`
              : 'Đang dựng khung đề từ bản đặc tả…'}
          tienDo={raSoatDang ?? (taoDeAI?.dang ? { xong: taoDeAI.xong, tong: taoDeAI.tong } : null)}
          onDung={() => dungNhanh()}
        />
      )}

      {!nhung && <ThanhHoSoDe mon={maMon} ky={ky} ghiChu={dacTaBan?.phienBan ? `Đặc tả phiên bản ${dacTaBan.phienBan}` : undefined} dangTai={dangTai} trangThai={de ? nhan : null}>
        {de && dacTaBan && !lamNhanh ? thanhCongCu : null}
      </ThanhHoSoDe>}

      {tongPhi.so > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
          <details>
            <summary className="cursor-pointer">Soạn và phản biện · {tongPhi.so} lượt · {tongPhi.thieu === tongPhi.so ? 'Chưa tính được phí' : `Ước tính ${tongPhi.usd.toFixed(6)} USD`}</summary>
            <p className="mt-2 text-xs">Theo đặc tả trong thẻ này, gồm các lần AI trả kết quả và lần soạn lại. Chưa gồm tạo hình, các công cụ khác hoặc phí không được cổng báo. {tongPhi.thieu > 0 && `${tongPhi.thieu} lượt thiếu giá hoặc token.`}</p>
            {[...new Set(phi.ds.map(x => x.ten))].map(ten => {
              const nhom = phi.ds.filter(x => x.ten === ten);
              const t = tongHopPhi(nhom);
              return <p key={ten}>{ten} · {t.so} lượt · {t.thieu === t.so ? 'chưa rõ phí' : t.usd.toFixed(6) + ' USD'} · trung bình {(nhom.reduce((a, x) => a + x.ms, 0) / t.so / 1000).toFixed(1)} giây</p>;
            })}
          </details>
          {tongPhi.bao.map(x => <p key={x} role="status" className="text-amber-800">{x}</p>)}
        </div>
      )}
      {thongBao && <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{thongBao}</div>}
      {cauDoiHinh.length > 0 && de && !lamNhanh && (
        <div className="rounded-xl border border-sky-300 bg-sky-50 p-3 text-sm text-sky-900 flex flex-wrap items-center gap-3">
          <span className="flex-1 min-w-56">Đặc tả vừa đổi yêu cầu hình ở {cauDoiHinh.map((k) => { const c = de.cau.find((x) => x.khoa === k); return c ? nhanCau(c) : k; }).join(', ')}. Chữ của câu giữ nguyên, hình cũ đã bỏ.</span>
          <button type="button" className={nutChinh} disabled={!!dangLamCau} onClick={() => void lamLaiHinhCacCau()}>
            {dangLamCau?.viec === 'hinh' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />} Làm lại hình các câu này
          </button>
        </div>
      )}
      {loiTai && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{loiTai}</div>}

      {!dangTai && !loiTai && !dacTaBan && (
        <div className="the-tke p-6 space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Chưa có đặc tả đã xác nhận</h2>
          <p className="text-sm text-slate-600">Đề chỉ tạo từ đặc tả đã xác nhận của {tenMon}, {DANH_SACH_KY.find((k) => k.ma === ky)?.ten}. Thầy lập và xác nhận đặc tả ở bước 3.</p>
          <Link href={hrefDacTa()} className={nutChinh}><ArrowLeft className="w-4 h-4" /> {nhung ? 'Về bản đặc tả' : 'Về bước 3: Đặc tả'}</Link>
        </div>
      )}

      {dacTaDangSua && !dangTai && (
        <div className="the-tke p-6 space-y-3 border-2 border-amber-300">
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2"><Lock className="w-5 h-5 text-amber-600" /> Đặc tả đang được chỉnh sửa</h2>
          <p className="text-sm text-slate-700">
            {dacTaDangSua === 'CO_LOI'
              ? 'Bản đặc tả ở bước 3 còn lỗi. '
              : 'Bản đặc tả ở bước 3 có thay đổi chưa lưu xong. '}
            Để đề soạn đúng theo đặc tả mới, thầy cô mở bước 3, xem lại và bấm <b>Lưu</b>. Lưu xong, không còn lỗi thì quay lại đây tạo đề.
          </p>
          <Link href={hrefDacTa()} className={nutChinh}><ArrowLeft className="w-4 h-4" /> {nhung ? 'Về bản đặc tả' : 'Về bước 3: Đặc tả'}</Link>
        </div>
      )}

      {dacTaBan && !de && !dangTai && !loiTai && !dacTaDangSua && (
        <div className="the-tke p-6 space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Tạo khung đề cho {tenMon}</h2>
          <p className="text-sm text-slate-600">Ứng dụng dựng sẵn {demSoCauDacTa(dacTaBan.duLieu.dong)} câu theo đặc tả phiên bản {dacTaBan.phienBan}. Nội dung để trống, thầy nhập từng câu.</p>
          <button type="button" className={nutChinh} onClick={taoMoi}><FilePlus2 className="w-4 h-4" /> Tạo khung đề từ đặc tả</button>
        </div>
      )}

      {de && dacTaBan && (
        <>
          {coXemPhan && <div className="the-tke px-3 py-2 flex flex-wrap items-center gap-2" role="tablist" aria-label="Soạn hoặc xem trước phần này">
            {([[false, nhung!.phan === 'viet' ? 'Soạn đề bài viết' : 'Soạn câu hỏi', PenLine], [true, 'Xem trước phần này', Eye]] as const).map(([k, t, Icon]) => (
              <button key={String(k)} type="button" role="tab" aria-selected={xemPhan === k} onClick={() => { setXemPhan(k); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                className={nutCheDo(xemPhan === k)}>
                <Icon className="w-4 h-4" /> {t}
              </button>
            ))}
            {daSua && <span className="text-xs text-amber-700">Có thay đổi chưa lưu</span>}
          </div>}
          {nhung?.phan === 'hoanChinh' && <div className="the-tke px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-700">{thanhCongCu}</div>}

          {cheDo === 'soan' && !lamNhanh && (<>
          {nhung?.phan !== 'thanhTieng' && (!!nhung || !conTrong || (taoDeAI && !taoDeAI.dang && taoDeAI.loi.length > 0) || !!goiYNH?.tin || (goiYNH && goiYNH.ds.length > 0)) && (() => {
            const daCo = nhomOTheoCau(de.cau.filter((c) => trongPhan(c.khoa))).filter((ds) => ds.every((c) => c.deBai.trim())).length;
            return (
            <div className="the-tke px-4 py-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {nhung && nhung.phan !== 'hoanChinh' && (
                  <>
                    <button type="button" className={nutChinh} disabled={dangGoiYNH || !!taoDeAI?.dang || !conTrong} onClick={() => void taoDeBangAI()}>
                      {taoDeAI?.dang ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                      {taoDeAI?.dang ? `AI đang soạn… ${taoDeAI.xong}/${taoDeAI.tong} câu` : nhung.phan === 'docHieu' ? 'AI hỗ trợ tạo đề đọc hiểu' : 'AI hỗ trợ tạo đề bài viết'}
                    </button>
                    {conTrong > 0 && nhung.phan !== 'viet' && (
                      <button type="button" className={nutPhu} disabled={dangGoiYNH} onClick={() => void layGoiYNH()}>
                        {dangGoiYNH ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Lấy từ ngân hàng
                      </button>
                    )}
                  </>
                )}
                {!conTrong && !taoDeAI?.dang && (
                  <button type="button" className={nutPhu} onClick={() => void taoDeBangAI(true)}><RefreshCw className="w-4 h-4" /> Viết lại tất cả</button>
                )}
                <span className="text-slate-500">
                  {conTrong
                    ? (daCo > 0 ? `Còn ${conTrong} câu trống (${daCo} câu đã soạn sẽ được giữ nguyên).` : `AI điền ${conTrong} câu còn trống theo đặc tả.`)
                    : 'Các câu đã có nội dung.'}
                </span>
              </div>
              {taoDeAI && !taoDeAI.dang && taoDeAI.loi.length > 0 && (
                <ul className="text-xs text-amber-800 list-disc pl-5 space-y-0.5">
                  {taoDeAI.loi.map((l) => <li key={l}>{l}</li>)}
                </ul>
              )}
              {goiYNH?.tin && <div className="text-sm text-slate-600">{goiYNH.tin}</div>}
              {goiYNH && goiYNH.ds.length > 0 && (
                <div className="space-y-2">
                  <p className="font-semibold text-emerald-800">Tìm thấy {goiYNH.ds.length} câu đã kiểm định. Chọn câu dùng lại trước khi AI soạn phần còn thiếu.</p>
                  <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {goiYNH.ds.map((g) => {
                      const c = de.cau.find((x) => x.khoa === g.khoa);
                      if (!c) return null;
                      return (
                        <li key={g.khoa} className="p-3 flex gap-3 items-start">
                          <input type="checkbox" className="mt-1" aria-label={`Dùng gợi ý cho ${nhanCau(c)}`} checked={!!goiYNH.chon[g.khoa]} onChange={(e) => setGoiYNH((v) => (v ? { ...v, chon: { ...v.chon, [g.khoa]: e.target.checked } } : v))} />
                          <div className="text-sm space-y-0.5">
                            <div className="font-semibold text-slate-900">{nhanCau(c)} <span className="font-normal text-xs text-slate-500">· {TEN_MUC[c.muc]}{g.cauNganHang.daKiemDinh ? ' · câu đã kiểm định' : ''}{g.cauNganHang.yccd && g.cauNganHang.yccd === c.yccd ? ' · cùng YCCĐ' : ''}</span></div>
                            <div className="text-slate-800 whitespace-pre-line">{g.cauNganHang.noiDung.deBai}</div>
                            <div className="text-xs text-slate-600">{g.cauNganHang.ky ? 'Cùng kì' : 'Chưa ghi kì, cần xem lại'} · {c.diem} điểm · {c.yccd}</div>
                            {g.cauNganHang.noiDung.luaChon.map((x,i) => x && <div key={i}>{'ABCD'[i] ?? i+1}. {x}</div>)}
                            {g.cauNganHang.noiDung.hinh?.map((h,i) => h.anh && <img key={i} src={h.anh} alt={h.chuThich || 'Hình của câu'} className="max-h-44" />)}
                            <div className="text-xs text-slate-500">Đáp án: {g.cauNganHang.noiDung.dapAn || 'chưa có'}</div>
                            {g.cauNganHang.noiDung.huongDanCham && <div className="text-xs text-slate-600 whitespace-pre-line">Hướng dẫn chấm: {g.cauNganHang.noiDung.huongDanCham}</div>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={nutChinh} disabled={dangGoiYNH} onClick={() => void apDungGoiYNH(true)}>Dùng câu đã chọn và tiếp tục</button>
                    <button type="button" className={nutPhu} disabled={dangGoiYNH} onClick={() => void apDungGoiYNH(true, true)}>Bỏ qua, để AI soạn</button>
                    <button type="button" className={nutPhu} disabled={dangGoiYNH || !Object.values(goiYNH.chon).some(Boolean)} onClick={() => void apDungGoiYNH()}>Chỉ dùng {Object.values(goiYNH.chon).filter(Boolean).length} câu đã chọn</button>
                    <button type="button" className={nutPhu} onClick={() => setGoiYNH(null)}>Đóng</button>
                  </div>
                </div>
              )}
            </div>
            );
          })()}

          {de.tiengViet && (!nhung || nhung.phan === 'docHieu' || nhung.phan === 'thanhTieng') && (
            <BaiDocTiengViet ky={ky as KyKiemTraBaiDoc} gia={de.tiengViet} onDoi={suaTiengViet}
              hrefDoiBai={nhung ? nhung.lienKet('p2-chon-bai') : `/test-builder?mon=${maMon}&ky=${ky}`}
              hrefDoiBaiHieu={nhung ? nhung.lienKet('p1-ma-tran') : undefined}
              chiPhan={nhung?.phan === 'docHieu' ? 'docHieu' : nhung?.phan === 'thanhTieng' ? 'thanhTieng' : undefined} />
          )}

          <div className="space-y-4">
            {nhom.map(([ten, tatCa]) => [ten, tatCa.filter((c) => trongPhan(c.khoa))] as const).filter(([, ds]) => ds.length > 0).map(([ten, cauNhom]) => (
              <div key={ten} className="the-tke p-4 space-y-3">
                <h2 className="font-semibold text-slate-900">{ten}</h2>
                <div className="space-y-4">
                  {cauNhom.map((c) => (
                    <div key={c.khoa} id={`cau-${c.khoa}`} className={`rounded-xl border-2 bg-white p-4 space-y-2 scroll-mt-24 transition-shadow ${cauDaXong(c, khoiLamViec) ? 'border-slate-300' : 'border-amber-300'}`}>
                      <div className={`-mx-4 -mt-4 mb-3 rounded-t-[10px] border-b px-4 py-2.5 ${cauDaXong(c, khoiLamViec) ? 'border-slate-300 bg-slate-100' : 'border-amber-300 bg-amber-50'}`}>
                        <div className="flex flex-wrap items-baseline gap-x-3">
                          <span className="text-base font-bold text-slate-900">{nhanCau(c)}{c.yNho ? ` (${c.yNho.join(', ')})` : ''}</span>
                          <span className="text-xs text-slate-600">{TEN_MUC[c.muc]} · {c.hinhThuc}{c.dang ? ` · ${TEN_DANG[c.dang] ?? c.dang}` : ''} · {fmtDiem(c.diem)} điểm</span>
                          <span className={`ml-auto text-xs font-semibold ${cauDaXong(c, khoiLamViec) ? 'text-emerald-700' : 'text-amber-800'}`}>{cauDaXong(c, khoiLamViec) ? 'Đã đủ' : 'Chưa xong'}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-600">YCCĐ: {c.yccd || 'chưa có'}</div>
                      </div>
                      {dangBaiCua(c) && <div className="text-xs text-indigo-800"><b>Dạng bài (đặc tả):</b> {dangBaiCua(c)}</div>}
                      {(() => { const l = lechTungCau(dacTaBan.duLieu, { ...de, cau: [c] }, khoiLamViec)[c.khoa]?.filter((x) => /dạng|Mức|điểm, đặc tả|Hình thức/.test(x)); return l?.length ? <div className="text-xs text-red-700">{l.join(' ')}</div> : null; })()}

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <button type="button" className="rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-50" onClick={() => setMoNganHang(moNganHang === c.khoa ? null : c.khoa)}>{moNganHang === c.khoa ? 'Đóng ngân hàng' : 'Lấy từ ngân hàng'}</button>
                        <button type="button" className="rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-50 disabled:opacity-40" disabled={!c.deBai.trim()} onClick={() => void luuNganHang(c)}>Lưu vào ngân hàng</button>
                        {tinNganHang[c.khoa] && <span className="text-slate-600">{tinNganHang[c.khoa]}</span>}
                        {c.deBai.trim() && (
                          <VietLaiCauAI mon={maMon} meta={{ muc: c.muc, hinhThuc: c.hinhThuc, dang: c.dang, yccd: c.yccd, diem: c.diem, ky, yNho: c.yNho, ghiChuDacTa: ghiChuDacTa(c) }} noiDung={c} nhanDung="Dùng bản này cho câu" onDung={(nd) => suaCau(c.khoa, { deBai: nd.deBai, luaChon: nd.luaChon, dapAn: nd.dapAn, huongDanCham: nd.huongDanCham })} />
                        )}
                      </div>
                      {moNganHang === c.khoa && (
                        <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-3">
                          <NganHangCauHoi mon={maMon} muc={c.muc} hinhThuc={c.hinhThuc} dang={c.dang} onChon={(x) => dungTuNganHang(c, x.noiDung)} />
                        </div>
                      )}
                      {c.dang === 'VIET' && (c.deLuaChon?.length ?? 0) > 1 && (
                        <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
                          <div className="text-sm font-semibold text-slate-800">AI soạn {c.deLuaChon!.length} đề. Chọn một đề để in vào bài kiểm tra:</div>
                          {c.deLuaChon!.map((e, i) => {
                            const dangDung = e.deBai.trim() === c.deBai.trim();
                            return (
                              <label key={i} className={`flex items-start gap-2 rounded-lg border p-2.5 text-sm cursor-pointer ${dangDung ? 'border-indigo-500 bg-white' : 'border-slate-200 bg-white/60 hover:bg-white'}`}>
                                <input type="radio" className="mt-1" name={`de-viet-${c.khoa}`} checked={dangDung} aria-label={`Dùng đề ${i + 1}`}
                                  onChange={() => suaCau(c.khoa, { deBai: e.deBai, huongDanCham: e.huongDanCham || c.huongDanCham })} />
                                <span><b>Đề {i + 1}:</b> <span className="whitespace-pre-line">{e.deBai}</span>{dangDung && <span className="ml-2 text-xs font-semibold text-indigo-700">(đang dùng)</span>}</span>
                              </label>
                            );
                          })}
                          <div className="text-xs text-slate-500">Chỉ đề đang chọn được in và xuất Word.</div>
                        </div>
                      )}
                      <label className="block text-xs text-slate-500">Đề bài
                        <textarea aria-label={`Đề bài ${nhanCau(c)}`} rows={3} className={`${o} mt-0.5 ${c.deBai.trim() ? '' : 'border-amber-400 bg-amber-50'}`} placeholder="Phân số viết 3/4, hỗn số viết 2 1/3" value={c.deBai} onChange={(e) => suaCau(c.khoa, { deBai: e.target.value })} />
                      </label>

                      {(c.hinh ?? []).some((h) => h.anh) && (
                        <div className="flex flex-wrap items-start gap-2">
                          {(c.hinh ?? []).map((h, i) => h.anh ? (
                            <div key={i} className="rounded-lg border border-slate-200 bg-white p-1.5 text-center">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={h.anh} alt={h.chuThich || `Hình ${i + 1}`} className="mx-auto max-h-24 object-contain" />
                              <button type="button" className="mt-1 inline-flex items-center gap-1 text-xs text-red-700" onClick={() => xoaHinh(c, i)}><Trash2 className="w-3 h-3" /> Xóa hình</button>
                            </div>
                          ) : null)}
                        </div>
                      )}

                      {(c.hinh ?? []).some((h) => h.anh && laHinhAIVe(h) && laHinhBanDo({ moTa: h.moTa, deBai: c.deBai })) && (
                        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-300 bg-red-50 p-2 text-xs text-red-800">
                          <span className="flex-1 min-w-48">Lược đồ, bản đồ do AI vẽ không được dùng trong đề.</span>
                          <button type="button" className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-white px-2 py-1 font-medium hover:bg-red-100 disabled:opacity-50" disabled={dangThayHinh === c.khoa} onClick={() => void thayHinhAIBangSgk(c)}>
                            {dangThayHinh === c.khoa ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />} Thay bằng lược đồ trong SGK
                          </button>
                        </div>
                      )}
                      {layHinhSgk === c.khoa ? (
                        <LayHinhTuSgk
                          mon={maMon}
                          trangSgk={dacTaBan?.duLieu.dong.find((r) => r.khoa === c.khoa)?.trangSgk ?? ''}
                          tuan={dacTaBan?.duLieu.dong.find((r) => r.khoa === c.khoa)?.tuan ?? null}
                          onXong={(h) => chenHinhSgk(c, h)}
                          onDong={() => setLayHinhSgk(null)}
                        />
                      ) : (
                        <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50" onClick={() => setLayHinhSgk(c.khoa)}>
                          <ImagePlus className="w-3.5 h-3.5" /> {(c.hinh ?? []).some((h) => h.anh) ? 'Cắt lại hình từ SGK' : 'Cắt hình từ SGK'}
                        </button>
                      )}

                      {c.dang === 'DS' ? (
                        <div className="space-y-1.5">
                          {(c.yNho ?? c.luaChon.map((_, i) => String.fromCharCode(97 + i))).map((y, i) => (
                            <label key={y} className="flex items-center gap-2 text-xs text-slate-500">
                              <span className="w-6 font-semibold text-slate-700">{y})</span>
                              <input aria-label={`Ý ${y} ${nhanCau(c)}`} className={o} value={c.luaChon[i] ?? ''} onChange={(e) => suaLuaChon(c, i, e.target.value)} />
                            </label>
                          ))}
                        </div>
                      ) : c.hinhThuc === 'TN' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {(c.dang === 'NLC' ? nhanLuaChonTheoLop(khoiLamViec) : NHAN_LUA_CHON).map((n, i) => (
                            <label key={n} className="flex items-center gap-2 text-xs text-slate-500">
                              <span className="w-6 font-semibold text-slate-700">{n}.</span>
                              <input aria-label={`Phương án ${n} ${nhanCau(c)}`} className={o} placeholder={c.dang === 'NLC' ? '' : 'nếu có'} value={c.luaChon[i] ?? ''} onChange={(e) => suaLuaChon(c, i, e.target.value)} />
                            </label>
                          ))}
                        </div>
                      ) : null}

                      {c.dang !== 'VIET' && (
                        <label className="block text-xs text-slate-500">
                          {c.dang === 'NLC' ? `Đáp án (${nhanLuaChonTheoLop(khoiLamViec).join(', ')})` : c.dang === 'DS' ? 'Đáp án (Đ hoặc S theo từng ý, ví dụ ĐSĐS)' : 'Đáp án'}
                          {c.dang === 'NLC' ? (
                            <select aria-label={`Đáp án ${nhanCau(c)}`} className={`${o} mt-0.5 sm:w-32`} value={c.dapAn} onChange={(e) => suaCau(c.khoa, { dapAn: e.target.value })}>
                              <option value="">Chọn…</option>
                              {nhanLuaChonTheoLop(khoiLamViec).map((n) => <option key={n} value={n}>{n}</option>)}
                            </select>
                          ) : (
                            <input aria-label={`Đáp án ${nhanCau(c)}`} className={`${o} mt-0.5 ${c.dapAn.trim() ? '' : 'border-amber-400 bg-amber-50'}`} value={c.dapAn} onChange={(e) => suaCau(c.khoa, { dapAn: e.target.value })} />
                          )}
                        </label>
                      )}

                      {c.hinhThuc === 'TL' && (<>
                      <label className="block text-xs text-slate-500">
                        Hướng dẫn chấm (từng bước làm, điểm từng ý, lưu ý chấm)
                        <textarea aria-label={`Hướng dẫn chấm ${nhanCau(c)}`} rows={c.hinhThuc === 'TL' ? 4 : 2} className={`${o} mt-0.5`} placeholder={c.hinhThuc === 'TL' && c.dang !== 'VIET' ? 'Ví dụ:\nĐổi 3 tấn = 3 000 kg (0,5 điểm)\nĐổi 5 yến = 50 kg; 3 000 + 50 = 3 050 kg (0,5 điểm)\nLưu ý chấm: thiếu đơn vị trừ 0,25 điểm.' : ''} value={c.huongDanCham} onChange={(e) => suaCau(c.khoa, { huongDanCham: e.target.value })} />
                      </label>
                      {c.dang !== 'VIET' && c.deBai.trim() && c.dapAn.trim() && (
                        <div className="space-y-1.5">
                          <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-800 hover:bg-violet-100 disabled:opacity-50" disabled={goiY[c.khoa]?.dang} onClick={() => void nhoAI(c)}>
                            {goiY[c.khoa]?.dang ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />} AI viết hướng dẫn chấm chi tiết
                          </button>
                          {goiY[c.khoa]?.canh && <div className="text-xs text-amber-800">{goiY[c.khoa]?.canh}</div>}
                          {goiY[c.khoa]?.text && (
                            <div className="rounded-lg border border-violet-200 bg-violet-50/60 p-3 space-y-2">
                              <div className="text-xs font-semibold text-violet-900">Gợi ý của AI (thầy kiểm tra kĩ trước khi dùng)</div>
                              <div className="text-sm text-slate-800 whitespace-pre-line">{goiY[c.khoa]?.text}</div>
                              <div className="flex gap-2">
                                <button type="button" className={nutChinh} onClick={() => { suaCau(c.khoa, { huongDanCham: goiY[c.khoa]!.text! }); setGoiY((g) => ({ ...g, [c.khoa]: {} })); }}>Dùng gợi ý này</button>
                                <button type="button" className={nutPhu} onClick={() => setGoiY((g) => ({ ...g, [c.khoa]: {} }))}>Bỏ</button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      </>)}
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap gap-2">
                          <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-800 hover:bg-sky-100 disabled:opacity-50" disabled={!!sach[c.khoa]?.dang} onClick={() => void soanTuSach(c)}>
                            {sach[c.khoa]?.dang === 'soan' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />} AI soạn câu từ SGK
                          </button>
                          {c.deBai.trim() && (
                            <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-white px-3 py-1.5 text-xs font-medium text-sky-800 hover:bg-sky-50 disabled:opacity-50" disabled={!!sach[c.khoa]?.dang} onClick={() => void doiChieuSach(c)}>
                              {sach[c.khoa]?.dang === 'doi' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />} Phản biện câu hỏi
                            </button>
                          )}
                          {c.deBai.trim() && c.dang !== 'NLC' && c.dang !== 'DS' && (
                            <button type="button" className={nutPhu} disabled={!!sach[c.khoa]?.dang}
                              onClick={() => void doiChieuSach(c, de, false, true)}>Giải độc lập, ẩn đáp án</button>
                          )}
                          {c.deBai.trim() && !!c.hinh?.length && c.hinh.every(h => h.anh) && (
                            <button type="button" className={nutPhu} disabled={!!sach[c.khoa]?.dang}
                              title="Gửi kèm hình của câu này đến mô hình AI đã cấu hình"
                              onClick={() => void doiChieuSach(c, de, true)}>Đối chiếu kèm hình</button>
                          )}
                        </div>
                        {sach[c.khoa]?.loi && <div className="text-xs text-amber-800">{sach[c.khoa]?.loi}{' '}<Link className="underline" href="/chuong-trinh">Mở Kho sách</Link></div>}
                        {sach[c.khoa]?.trang && <div className="text-xs text-slate-500">Căn cứ: {sach[c.khoa]?.trang}</div>}
                        {(sach[c.khoa]?.thieu ?? []).map((t) => <div key={t} className="text-xs text-amber-800">{t}</div>)}
                        {sach[c.khoa]?.soan && (
                          <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3 space-y-2">
                            <div className="text-xs font-semibold text-sky-900">Câu AI soạn từ sách (thầy đọc kĩ, sửa trước khi dùng)</div>
                            {sach[c.khoa]!.soan!.khongDuCanCu && <div className="text-xs text-amber-800">AI báo căn cứ trong sách chưa đủ, câu dưới đây chỉ để tham khảo.</div>}
                            <div className="text-sm text-slate-800 whitespace-pre-line"><ChuPhanSo chu={sach[c.khoa]!.soan!.deBai} /></div>
                            {sach[c.khoa]!.soan!.luaChon.filter((x) => x.trim()).map((x, i) => <div key={i} className="text-sm text-slate-700">{'ABCD'[i] ?? i + 1}. <ChuPhanSo chu={x} /></div>)}
                            <div className="text-sm text-slate-700">Đáp án: {sach[c.khoa]!.soan!.dapAn || '(chưa có)'}</div>
                            {sach[c.khoa]!.soan!.huongDanCham && <div className="text-sm text-slate-700 whitespace-pre-line">Hướng dẫn chấm: <ChuPhanSo chu={sach[c.khoa]!.soan!.huongDanCham} /></div>}
                            {sach[c.khoa]!.soan!.ghiChu && <div className="text-xs text-slate-600">{sach[c.khoa]!.soan!.ghiChu}</div>}
                            <div className="flex gap-2">
                              <button type="button" className={nutChinh} onClick={() => void dungCauSach(c, sach[c.khoa]!.soan!)}>Dùng câu này</button>
                              <button type="button" className={nutPhu} onClick={() => setSach((g) => ({ ...g, [c.khoa]: {} }))}>Bỏ</button>
                            </div>
                          </div>
                        )}
                        {sach[c.khoa]?.doi && (() => {
                          const d = sach[c.khoa]!.doi!;
                          const nhan = (v: string) => (v === 'co' ? 'Có' : v === 'khong' ? 'Không' : 'Chưa đủ căn cứ');
                          const hang: [string, string, boolean][] = [['Đúng YCCĐ, đã học đến tuần kiểm tra', d.trongPhamVi, true], ['Đúng kiến thức sách (hoặc bài đọc)', d.khopSach, true], [c.dang === 'NLC' || c.dang === 'DS' ? 'Đáp án khớp kết quả AI tự giải' : 'Đáp án, hướng dẫn chấm đúng', d.dapAnDung, true], ['Chép nguyên bài tập trong sách', d.chepNguyenSach, false]];
                          return (
                            <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3 space-y-2">
                              <div className="text-xs font-semibold text-sky-900">Kết quả đối chiếu (AI chỉ gợi ý, thầy quyết định)</div>
                              <ul className="text-sm text-slate-800 space-y-0.5">
                                {hang.map(([t, v, tot]) => <li key={t}>{t}: <b className={v === 'khong_du_can_cu' ? 'text-slate-500' : (v === 'co') === tot ? 'text-emerald-700' : 'text-red-700'}>{nhan(v)}</b></li>)}
                              </ul>
                              {[...(d.canXem ?? []), ...(d.thieu ?? [])].map((x, i) => <div key={i} className="text-sm text-amber-900">{x}</div>)}
                              {d.nhanXet.map((x, i) => <div key={i} className="text-sm text-slate-700">• {x}</div>)}
                              {d.goiY && <div className="text-sm text-slate-700">Gợi ý sửa: {d.goiY}</div>}
                              <button type="button" className={nutPhu} onClick={() => setSach((g) => ({ ...g, [c.khoa]: {} }))}>Đóng</button>
                            </div>
                          );
                        })()}
                      </div>
                      <label className="block text-xs text-slate-500">Hình, bảng, bài đọc đi kèm (mô tả để dàn trang)
                        <input aria-label={`Hình đi kèm ${nhanCau(c)}`} className={`${o} mt-0.5`} value={c.ghiChuHinh} onChange={(e) => suaCau(c.khoa, { ghiChuHinh: e.target.value })} />
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {nhung && MUC_TIEP[nhung.phan]
              ? <Link href={nhung.lienKet(MUC_TIEP[nhung.phan]!)} className={nutChinh} onClick={() => { if (daSua) void gui('BAN_NHAP'); }}>{nhung.phan === 'docHieu' ? 'Tiếp theo: Phần 2 – Đọc thành tiếng' : nhung.phan === 'thanhTieng' ? 'Tiếp theo: Phần 3 – Viết' : 'Tiếp theo: Hoàn chỉnh đề'} <ArrowRight className="w-4 h-4" /></Link>
              : <button type="button" className={nutChinh} onClick={() => { setCheDo('xem'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Eye className="w-4 h-4" /> Xem đề và hoàn tất</button>}
          </div>
          </>)}

          {cheDo === 'xem' && (() => {
            const lechDu = lechTungCau(dacTaBan.duLieu, de, khoiLamViec);
            const lech = laXemPhan ? Object.fromEntries(Object.entries(lechDu).filter(([k]) => trongPhan(k))) : lechDu;
            const soLech = Object.keys(lech).length;
            const danTrang = maMon === 'TIENG_VIET' ? null : uocLuongDanTrangDe(de);
            const chatLuong = kiemTraChatLuongToanDe(laXemPhan ? { cau: de.cau.filter((c) => trongPhan(c.khoa)) } : de);
            return (<>
              <div className={`rounded-xl border p-4 text-sm flex flex-wrap items-center justify-between gap-3 ${soLech ? 'border-red-200 bg-red-50 text-red-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
                <span>{soLech ? `Có ${soLech} câu cần xem lại (đánh dấu đỏ ngay trên câu). Sai nội dung câu thì bấm "Sửa câu này"; sai từ gốc (YCCĐ, dạng bài, bài học) thì bấm "Sửa ở bước Đặc tả".` : 'Các câu đều khớp đặc tả. Thầy cô đọc lại toàn đề và đáp án, đúng rồi thì xuất Word.'}</span>
                {soLech > 0 && <button type="button" className={nutPhu} onClick={() => { const k = Object.keys(lech)[0]; document.getElementById(`xem-${k}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>Tới câu đầu tiên cần sửa</button>}
              </div>
              {danTrang && (
                <div className={`rounded-xl border p-3 text-sm ${danTrang.vuotTrang ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                  {danTrang.vuotTrang
                    ? `Ước lượng trên web: phần học sinh khoảng ${danTrang.soTrangUocLuong} trang A4 (vượt quy định ${danTrang.gioiHanTrang} trang). Khối có thể tràn: ${danTrang.cauGayTran.join(', ')}. Thầy cô rút gọn bớt ở các câu trên trước khi xuất bản chính thức.`
                    : `Ước lượng trên web: phần học sinh vừa ${danTrang.soTrangUocLuong}${danTrang.gioiHanTrang ? `/${danTrang.gioiHanTrang}` : ''} trang A4 (khi mở Word/PDF thực tế có thể chênh lệch nhẹ theo máy in).`}
                </div>
              )}
              {raSoatDe && (
                <div className={`rounded-xl border p-4 text-sm space-y-3 ${raSoatDe.coCanXacNhan ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex-1 min-w-60">
                      <div className="font-semibold">Rà soát cả đề trước khi xuất</div>
                      <div>{tomTatRaSoat(raSoatDe)}</div>
                      {dacTaBan && <div className="text-xs mt-1">Đặc tả đang mở kế thừa ma trận riêng phiên bản {dacTaBan.duLieu.phien_ban_ma_tran_rieng}. Đề dựa trên đặc tả phiên bản {de.phien_ban_dac_ta}. {dacTaBan.duLieu.tuan_kiem_tra == null ? 'Chưa có tuần kiểm tra.' : `Phạm vi đến tuần ${dacTaBan.duLieu.tuan_kiem_tra}.`}</div>}
                    </div>
                    <label className="flex items-start gap-2 text-xs max-w-xs">
                      <input type="checkbox" checked={giaiDocLap} disabled={!!raSoatDang} onChange={e => setGiaiDocLap(e.target.checked)} />
                      <span>Ẩn đáp án cả với tự luận và các dạng khác khi phản biện cả đề. Thầy cô tự đối chiếu bài giải. Câu nhiều lựa chọn và đúng – sai luôn ẩn đáp án.</span>
                    </label>
                    {raSoatDe.chuaDoiChieu > 0 && raSoatDe.chuaDoiChieu < raSoatDe.tong && de.cau.some(c => c.deBai.trim() && !sach[c.khoa]?.doi) && (
                      <button type="button" className={nutPhu} disabled={!!raSoatDang || dangXuat} onClick={() => void raSoatCaDe(de, true, giaiDocLap)}>
                        Chỉ kiểm tra câu chưa đối chiếu
                      </button>
                    )}
                    <button type="button" className={nutPhu} disabled={!!raSoatDang || dangXuat} onClick={() => void raSoatCaDe(de, false, giaiDocLap)}>
                      {raSoatDang ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                      {raSoatDang ? `Đang đối chiếu ${raSoatDang.xong}/${raSoatDang.tong} câu` : raSoatDe.chuaDoiChieu === raSoatDe.tong ? 'Phản biện cả đề' : 'Đối chiếu lại cả đề'}
                    </button>
                  </div>
                  <details className="rounded-lg border border-slate-200 bg-white p-3 text-slate-800">
                    <summary className="cursor-pointer font-medium">Nguồn và yêu cầu cần đạt từng câu</summary>
                    {de.cau.map(c => {
                      const d = dongDacTaCua(c);
                      const k = sach[c.khoa];
                      return <div key={c.khoa} className="mt-2 border-t pt-2 text-sm break-words">
                        <b>{nhanCau(c)}</b> · {d.baiHoc || 'Chưa ghi bài học'} · {d.tuan ? `Tuần ${d.tuan}` : 'Chưa ghi tuần'}
                        {d.trangSgk && ` · Trang theo đặc tả: ${d.trangSgk}`}
                        <div>{c.yccd || 'Chưa có yêu cầu cần đạt'}</div>
                        <div className="text-xs text-slate-600">{k?.doi ? k.trang || 'Chưa có thông tin nguồn' : k?.loi || 'Chưa đối chiếu trong phiên này'}</div>
                      </div>;
                    })}
                  </details>
                  {raSoatDe.danhSach.length > 0 && (
                    <ul className="space-y-2">
                      {raSoatDe.danhSach.map((v) => (
                        <li key={v.khoa} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-amber-200 bg-white p-3">
                          <div className="flex-1 min-w-60">
                            <span className="font-medium text-slate-900">{v.cau} ({NHAN_MUC_RA_SOAT[v.mucDo]}):</span>{' '}
                            <span className="text-slate-800">{v.lyDo.join('; ')}</span>
                            {(v.nhanXet.length > 0 || v.goiY || v.canCu) && (
                              <div className="mt-1.5 space-y-0.5 border-l-2 border-amber-200 pl-2 text-xs text-slate-600">
                                {v.nhanXet.map((x, i) => <div key={i}>• {x}</div>)}
                                {v.goiY && <div>Gợi ý: {v.goiY}</div>}
                                {v.canCu && <div className="text-slate-500">Căn cứ: {v.canCu}</div>}
                              </div>
                            )}
                          </div>
                          <button type="button" className={nutPhu} onClick={() => moCau(v.khoa)}>Sửa câu này</button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-xs text-slate-600">AI chỉ gợi ý. Với câu có hình, chọn “Đối chiếu kèm hình” trong phần soạn câu để gửi ảnh cho AI. Thầy đọc lại từng câu rồi quyết định, app không tự sửa đề.</p>
                </div>
              )}
              {chatLuong.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 space-y-2">
                  <div className="font-semibold">Cảnh báo chất lượng toàn đề ({chatLuong.length})</div>
                  {chatLuong.map((cb, idx) => (
                    <div key={`${cb.khoa}-${idx}`} className="rounded-lg border border-amber-200 bg-white p-3 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex-1 min-w-60">
                          <span className="font-medium text-slate-900">{cb.cauLienQuan.join(' → ')}:</span>{' '}
                          <span className="text-slate-800">{cb.tomTat}</span>
                        </div>
                        <button type="button" className={nutPhu} onClick={() => moCau(cb.khoa)}>Sửa câu này</button>
                      </div>
                      <details className="text-xs text-slate-700">
                        <summary className="cursor-pointer font-medium text-amber-900 select-none">Xem chi tiết</summary>
                        <div className="mt-2 space-y-1 pl-2 border-l-2 border-amber-200">
                          {cb.trichDoanNguon && <div><b>Trích câu nguồn (HS thấy):</b> {cb.trichDoanNguon}</div>}
                          {cb.trichDoanDich && <div><b>Yêu cầu / ý chấm câu đích:</b> {cb.trichDoanDich}</div>}
                          <div><b>Giải thích:</b> {cb.giaiThich}</div>
                          <div><b>Đề xuất sửa:</b> {cb.deXuatSua}</div>
                          {cb.doiMucDoHoacYccd && <div className="text-amber-800"><b>Lưu ý YCCĐ / mức độ:</b> {cb.doiMucDoHoacYccd}</div>}
                        </div>
                      </details>
                    </div>
                  ))}
                </div>
              )}
              <XemTruocDe de={laXemPhan ? { ...de, cau: de.cau.filter((c) => trongPhan(c.khoa)) } : de} truong={truong} tenMon={tenMon} phut={phut}
                tieuDe={laXemPhan ? (nhung!.phan === 'viet' ? 'Xem trước Phần 3: Viết' : 'Xem trước Phần 1: Đọc hiểu') : 'Xem đề'}
                chiPhan={laXemPhan ? (nhung!.phan as 'docHieu' | 'viet') : undefined}
                congCu={{ lech, onSuaCau: laXemPhan ? (k) => { setXemPhan(false); window.setTimeout(() => cuonToiCau(k), 150); } : nhung ? (k) => { window.location.href = nhung.lienKet(mucCuaCau(k), k); } : moCau, hrefDacTa: (k) => hrefDacTa(k), ...(nhung ? {} : { onSoanLai: (k: string) => void soanLaiCau(k), onLamLaiHinh: (k: string) => void lamLaiHinhCau(k), dangLam: dangLamCau }) }} />
              {laXemPhan && MUC_TIEP[nhung!.phan] && <div className="flex flex-wrap gap-3">
                <button type="button" className={nutPhu} onClick={() => { setXemPhan(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><PenLine className="w-4 h-4" /> Quay lại soạn</button>
                <Link href={nhung!.lienKet(MUC_TIEP[nhung!.phan]!)} className={nutChinh} onClick={() => { if (daSua) void gui('BAN_NHAP'); }}>{nhung!.phan === 'docHieu' ? 'Tiếp theo: Phần 2 – Đọc thành tiếng' : 'Tiếp theo: Hoàn chỉnh đề'} <ArrowRight className="w-4 h-4" /></Link>
              </div>}
            </>);
          })()}

          {ketQua && <div className="the-tke p-6"><ValidationPanel ketQua={ketQua} tieuDe="Kết quả kiểm tra đề" /></div>}

          {GHI_CHU_KHOA[trangThai] && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-emerald-900">
              <span>{GHI_CHU_KHOA[trangThai]}</span>
              <Link href="/tests" className={nutChinh}>Mở Kho đề</Link>
            </div>
          )}
          {trangThai === 'TRA_LAI' && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-red-900">
              <span>Đề bị trả lại. Xem nhận xét ở Kho đề, sửa xong thì bấm gửi thẩm định lại.</span>
              <Link href="/tests" className={nutChinh}>Xem nhận xét</Link>
            </div>
          )}

          {cheDo === 'xem' && !laXemPhan && <div className="the-tke p-4 space-y-3 text-sm">
            <h2 className="font-semibold text-slate-900">Hoàn tất</h2>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex-1 min-w-60">
                <span className="block text-slate-600 mb-1">Tên trường (in ở đầu đề)</span>
                <input aria-label="Tên trường" className={o} value={truong} onChange={(e) => setTruong(e.target.value)} />
              </label>
              <label>
                <span className="block text-slate-600 mb-1">Năm học</span>
                <input aria-label="Năm học" className={`${o} w-32`} value={namHoc} onChange={(e) => setNamHoc(e.target.value)} />
              </label>
              <label>
                <span className="block text-slate-600 mb-1">Thời gian (phút)</span>
                <input aria-label="Thời gian làm bài" type="number" min={5} max={120} className={`${o} w-28`} value={phut} onChange={(e) => setPhut(Number(e.target.value) || 35)} />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={nutChinh} disabled={dangXuat || dangGui} onClick={() => void xuatWord('hocsinh')}>
                <Download className="w-4 h-4" /> Đề học sinh (.docx)
              </button>
              <button type="button" className={nutPhu} disabled={dangXuat || dangGui} onClick={() => void xuatWord('giaovien')}>
                <Download className="w-4 h-4" /> Đáp án giáo viên (.docx)
              </button>
              <button type="button" className={nutPhu} disabled={dangXuat || dangGui} onClick={() => void xuatWord('chung')}>
                {dangXuat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Xuất Word (đề + hướng dẫn chấm)
              </button>
              <button type="button" className={nutPhu} disabled={dangXuat || dangGui} onClick={() => void xuatWord('matran')}>
                <Download className="w-4 h-4" /> Xuất Word (ma trận + đặc tả)
              </button>
              {!GHI_CHU_KHOA[trangThai] && (
                <button type="button" className={nutChinh} disabled={dangGui} onClick={() => { const kq = kiemTra(); if (kq?.hopLe && xacNhanRaSoat('gửi duyệt')) void gui('SAN_SANG_DUYET'); }}>
                  {dangGui ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Gửi duyệt
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">File Word xuất đúng bản đang xem{daSua ? '; app lưu các thay đổi trước khi xuất' : ''}. Gửi duyệt: app kiểm tra lại cả đề, còn lỗi thì chưa gửi.</p>
          </div>}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {nhung?.phan === 'hoanChinh' ? <span /> : <Link href={hrefDacTa()} className={nutPhu}><ArrowLeft className="w-4 h-4" /> Về đặc tả</Link>}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className={loiTuLuu ? 'text-red-700' : 'text-slate-500'}>
                {dangTuLuu || dangGui ? 'Đang lưu…' : loiTuLuu ? 'Chưa tự lưu được, bấm Lưu.' : daSua ? 'Có thay đổi, app sẽ tự lưu.' : 'Đã lưu.'}
              </span>
              <button type="button" className={nutPhu} disabled={dangGui} onClick={() => void gui('BAN_NHAP')}><Save className="w-4 h-4" /> Lưu</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
