/**
 * ThayKhaiEdu - Kho sách giáo khoa (SGK) và sách giáo viên (SGV). Bảng: sach, sach_trang (migration 20261107130000).
 * Xem cho mọi thành viên của trường; tải lên, xóa chỉ tổ trưởng / quản trị.
 */
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { canQuyenSua } from '@/lib/repositories/quyen-nap';
import { dsMucLucSgk } from '@/lib/repositories/chuong-trinh.repository';
import { ganNguCanhViet, type MucSgkViet, type NguCanhViet } from '@/core/de/de-viet-tv';
import { baiTrongKhoang, chonTrangSgv, gopBaiSgk, gopTrang, GHI_CHU_OCR, locBaiSgkTheoTen, type BaiSgkChu, khoangTrangCuaCau, trangPdfTuTrangSach, type NguCanhSach, type TrangSach } from '@/core/chuong-trinh/sach';

const VAI_TRO_SUA = ['GROUP_LEADER', 'DEPUTY_GROUP_LEADER', 'SCHOOL_ADMIN', 'SYSTEM_ADMIN'];
export const TOI_DA_TRANG_PDF = 400;
export const TOI_DA_KY_TU_MOT_TRANG = 20_000;

async function layNguoiDung() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Cần đăng nhập.');
  const { data: profile } = await supabase.from('profiles').select('organization_id, role').eq('id', user.id).single();
  if (!profile?.organization_id) throw new Error('Không tìm thấy trường của tài khoản.');
  return { supabase, user, orgId: profile.organization_id as string, role: profile.role as string };
}
function loiBang(msg: string): Error {
  return new Error(/(does not exist|schema cache|Could not find)/i.test(msg) && /sach/.test(msg) ? 'Cơ sở dữ liệu chưa có bảng kho sách. Cần chạy migration 20261107130000_kho_sach.sql trên Supabase.' : msg);
}

export interface SachTomTat {
  id: string; mon: string; lop: number; loai: 'SGK' | 'SGV'; tap: number; tenFile: string;
  soTrangPdf: number; trangDauPdf: number; soTrangCoChu: number; soTrangAiDoc: number; trangDaCo: number[]; taoLuc: string;
}

export async function dsSach(lop = 4): Promise<SachTomTat[]> {
  const { supabase, orgId } = await layNguoiDung();
  const { data, error } = await supabase.from('sach').select('id, ma_mon, khoi, loai, tap, ten_file, so_trang_pdf, trang_dau_pdf, created_at').eq('organization_id', orgId).eq('khoi', lop).order('ma_mon').order('loai').order('tap');
  if (error) throw loiBang(`Không đọc được kho sách: ${error.message}`);
  const kq: SachTomTat[] = [];
  for (const r of (data ?? []) as any[]) {
    const { data: daDoc, error: loiDoc } = await supabase.from('sach_trang').select('trang_pdf, nguon').eq('sach_id', r.id).neq('noi_dung', '').limit(TOI_DA_TRANG_PDF);
    if (loiDoc) throw loiBang(loiDoc.message);
    const trang = (daDoc ?? []) as { trang_pdf: number; nguon: string }[];
    kq.push({ id: r.id, mon: r.ma_mon, lop: r.khoi, loai: r.loai, tap: r.tap, tenFile: r.ten_file, soTrangPdf: r.so_trang_pdf, trangDauPdf: r.trang_dau_pdf, trangDaCo: trang.map(t => t.trang_pdf), soTrangCoChu: trang.filter(t => t.nguon === 'CHU').length, soTrangAiDoc: trang.filter(t => t.nguon === 'AI_DOC').length, taoLuc: r.created_at });
  }
  return kq;
}

/** Tạo (hoặc thay) cuốn sách của đúng môn, loại, tập. Cuốn cũ cùng khóa và các trang của nó bị xóa. */
export async function taoSach(p: { mon: string; lop: number; loai: 'SGK' | 'SGV'; tap: number; tenFile: string; soTrangPdf: number; trangDauPdf: number }): Promise<{ id: string }> {
  if (p.loai !== 'SGK' && p.loai !== 'SGV') throw new Error('Loại sách phải là SGK hoặc SGV.');
  if (p.tap !== 1 && p.tap !== 2) throw new Error('Tập phải là 1 hoặc 2.');
  if (!(p.soTrangPdf >= 1 && p.soTrangPdf <= TOI_DA_TRANG_PDF)) throw new Error(`File PDF tối đa ${TOI_DA_TRANG_PDF} trang.`);
  if (!(p.trangDauPdf >= 1 && p.trangDauPdf <= p.soTrangPdf)) throw new Error('Trang số 1 của sách phải nằm trong file PDF.');
  const { supabase, user, orgId, role } = await layNguoiDung();
  await canQuyenSua(supabase);
  const loc = { organization_id: orgId, khoi: p.lop, ma_mon: p.mon, loai: p.loai, tap: p.tap };
  const { error: eX } = await supabase.from('sach').delete().match(loc);
  if (eX) throw loiBang(`Không thay được sách cũ: ${eX.message}`);
  const { data, error } = await supabase.from('sach').insert({ ...loc, ten_file: p.tenFile.slice(0, 200), so_trang_pdf: p.soTrangPdf, trang_dau_pdf: p.trangDauPdf, created_by: user.id }).select('id').single();
  if (error) throw loiBang(`Không tạo được sách: ${error.message}`);
  return { id: data.id as string };
}

export async function luuTrangSach(sachId: string, trangs: { trang: number; chu: string }[], nguon: 'CHU' | 'AI_DOC'): Promise<{ soTrang: number }> {
  if (!trangs.length || trangs.length > 25) throw new Error('Mỗi lần gửi từ 1 đến 25 trang.');
  const { supabase, orgId, role } = await layNguoiDung();
  await canQuyenSua(supabase);
  const { data: s, error: e0 } = await supabase.from('sach').select('id, so_trang_pdf').eq('id', sachId).eq('organization_id', orgId).maybeSingle();
  if (e0) throw loiBang(e0.message);
  if (!s) throw new Error('Không tìm thấy cuốn sách.');
  const hang = trangs.map((t) => {
    if (!Number.isInteger(t.trang) || t.trang < 1 || t.trang > (s.so_trang_pdf as number)) throw new Error(`Trang ${t.trang} nằm ngoài file PDF.`);
    return { sach_id: sachId, organization_id: orgId, trang_pdf: t.trang, noi_dung: String(t.chu ?? '').slice(0, TOI_DA_KY_TU_MOT_TRANG), nguon };
  });
  if (nguon === 'AI_DOC') {
    let soTrang = 0;
    for (const h of hang) {
      if (!h.noi_dung.trim()) continue;
      const { data, error } = await supabase.from('sach_trang').update({ noi_dung: h.noi_dung, nguon })
        .match({ sach_id: sachId, organization_id: orgId, trang_pdf: h.trang_pdf, noi_dung: '' }).select('trang_pdf');
      if (error) throw loiBang(error.message);
      soTrang += data?.length ?? 0;
    }
    return { soTrang };
  }
  const { error } = await supabase.from('sach_trang').upsert(hang, { onConflict: 'sach_id,trang_pdf' });
  if (error) throw loiBang(`Không lưu được trang: ${error.message}`);
  return { soTrang: hang.length };
}

export async function xoaSach(id: string): Promise<void> {
  const { supabase, orgId, role } = await layNguoiDung();
  await canQuyenSua(supabase);
  const { error } = await supabase.from('sach').delete().eq('id', id).eq('organization_id', orgId);
  if (error) throw loiBang(`Không xóa được sách: ${error.message}`);
}

async function trangCuaSach(supabase: any, sachId: string, tuPdf?: number, denPdf?: number): Promise<{ trangPdf: number; noiDung: string; ocr: boolean }[]> {
  let q = supabase.from('sach_trang').select('trang_pdf, noi_dung, nguon').eq('sach_id', sachId).neq('noi_dung', '').order('trang_pdf');
  if (tuPdf !== undefined) q = q.gte('trang_pdf', tuPdf);
  if (denPdf !== undefined) q = q.lte('trang_pdf', denPdf);
  const { data, error } = await q.limit(400);
  if (error) throw loiBang(error.message);
  return ((data ?? []) as any[]).map((r) => ({ trangPdf: r.trang_pdf as number, noiDung: r.noi_dung as string, ocr: r.nguon === 'AI_DOC' }));
}

/** Mã môn của Xưởng → tiền tố mã môn trong kho SGK chung (PPCT HUB). */
export const MON_KHO_CHUNG: Record<string, string> = {
  TOAN: 'subj-toan',
  TIENG_VIET: 'subj-tv',
  KHOA_HOC: 'subj-kh',
  LS_DL: 'subj-lsdl',
  CONG_NGHE: 'subj-cn',
  DAO_DUC: 'subj-dd',
  HDTN: 'subj-hdtn',
  TIN_HOC: 'subj-tinhoc',
  TIENG_ANH: 'subj-ta',
  GDTC: 'subj-gdtc',
  AM_NHAC: 'subj-amnhac',
  MY_THUAT: 'subj-mythuat',
};

type DongSectionKhoChung = {
  volume?: number | null;
  kind?: string | null;
  number_label?: string | null;
  title?: string | null;
  printed_page_start?: number | null;
  printed_page_end?: number | null;
  text_content?: string | null;
};

const laLoiThieuRpc = (msg: string) => /(Could not find the function|does not exist|schema cache)/i.test(msg);

/** Đọc các mục SGK có chữ từ kho SGK chung (ưu tiên RPC dùng chung vượt RLS theo trường, fallback query trực tiếp). */
async function docSectionsKhoChung(
  supabase: any,
  subject: string,
  lop: number,
  tap: number | null,
  tu?: number,
  den?: number,
  gioiHan = 200
): Promise<{ rows: DongSectionKhoChung[]; loi?: string }> {
  const { data: rpcData, error: rpcErr } = await supabase.rpc('tao_de_tim_bai_sgk_hub', {
    p_subject_id: subject,
    p_grade: lop,
    p_volume: tap,
    p_tu: tu ?? null,
    p_den: den ?? null,
  });
  if (!rpcErr) {
    if (rpcData?.length || tap === null) return { rows: ((rpcData ?? []) as DongSectionKhoChung[]).slice(0, gioiHan) };
    // Sách cả năm có volume NULL, RPC cũ chỉ tìm theo số tập.
    const caNam = await docSectionsKhoChung(supabase, subject, lop, null, tu, den, gioiHan);
    return { ...caNam, rows: caNam.rows.filter(r => r.volume === null) };
  }
  if (!laLoiThieuRpc(rpcErr.message)) {
    return { rows: [], loi: `Lỗi đọc kho SGK chung: ${rpcErr.message}` };
  }

  let qBook = supabase
    .from('sgk_books')
    .select('id, volume, status')
    .eq('subject_id', subject)
    .eq('grade', lop)
    .neq('status', 'NGUNG_DUNG');
  if (tap !== null) qBook = qBook.or(`volume.eq.${tap},volume.is.null`);
  const { data: sach, error: eBook } = await qBook.order('volume');
  if (eBook) return { rows: [], loi: `Không đọc được danh mục SGK kho chung: ${eBook.message}` };
  const dsSach = (sach ?? []) as { id: string; volume: number | null; status?: string }[];
  if (!dsSach.length) return { rows: [] };

  const tapTheoId = new Map(dsSach.map((b) => [b.id, b.volume ?? null]));
  let qSec = supabase
    .from('sgk_sections')
    .select('book_id, kind, number_label, title, printed_page_start, printed_page_end, text_content')
    .in('book_id', dsSach.map((b) => b.id))
    .neq('kind', 'CHU_DE')
    .not('text_content', 'is', null)
    .order('order_index')
    .limit(gioiHan);
  if (tu !== undefined && den !== undefined) {
    qSec = qSec.lte('printed_page_start', den).gte('printed_page_end', tu);
  }
  const { data: secData, error: eSec } = await qSec;
  if (eSec) return { rows: [], loi: `Không đọc được nội dung SGK kho chung: ${eSec.message}` };
  return {
    rows: ((secData ?? []) as (DongSectionKhoChung & { book_id: string })[]).map((r) => ({
      ...r,
      volume: tapTheoId.get(r.book_id) ?? tap,
    })),
  };
}

const sangBaiSgkChu = (rows: DongSectionKhoChung[]): BaiSgkChu[] =>
  rows.map((r) => ({
    soBai: String(r.number_label ?? '').replace(/\D+/g, ''),
    ten: String(r.title ?? ''),
    trangTu: Number(r.printed_page_start ?? 0),
    trangDen: Number(r.printed_page_end ?? 0),
    noiDung: String(r.text_content ?? ''),
  }));

/** Chữ SGK theo bài từ kho SGK chung (bảng sgk_sections). */
async function baiSgkKhoChung(
  supabase: any,
  mon: string,
  lop: number,
  tap: number | null,
  tu: number,
  den: number
): Promise<{ bai: BaiSgkChu[]; loi?: string }> {
  const goc = MON_KHO_CHUNG[mon];
  if (!goc) return { bai: [] };
  const res = await docSectionsKhoChung(supabase, `${goc}${lop}`, lop, tap, tu, den, TOI_DA_BAI);
  return { bai: sangBaiSgkChu(res.rows), loi: res.loi };
}

/** Tìm bài trong kho SGK chung theo số bài / tên bài khi đặc tả chưa có trang SGK. */
async function timBaiSgkKhoChungTheoTen(
  supabase: any,
  mon: string,
  lop: number,
  tap: number | null,
  baiHoc: string
): Promise<{ bai: BaiSgkChu[]; tapTimThay: number | null; loi?: string }> {
  const goc = MON_KHO_CHUNG[mon];
  if (!goc || !baiHoc.trim()) return { bai: [], tapTimThay: null };
  const res = await docSectionsKhoChung(supabase, `${goc}${lop}`, lop, tap, undefined, undefined, 250);
  if (res.loi) return { bai: [], tapTimThay: null, loi: res.loi };
  const khop = locBaiSgkTheoTen(sangBaiSgkChu(res.rows), baiHoc);
  if (!khop.length) return { bai: [], tapTimThay: null };
  const mau = res.rows.find((r) => String(r.title ?? '') === khop[0].ten && Number(r.printed_page_start ?? 0) === khop[0].trangTu);
  return { bai: khop, tapTimThay: mau?.volume ?? tap };
}
const TOI_DA_BAI = 6;

/**
 * Ngữ cảnh sách cho một câu: trang SGK theo đặc tả (hoặc mục lục) và trang SGV tìm theo tên bài.
 * Thiếu sách, thiếu trang, trang chưa có chữ đều được ghi vào `thieu` để AI và thầy biết căn cứ chưa đủ.
 */
export async function nguCanhChoCau(mon: string, lop: number, dong: { baiHoc: string; trangSgk: string; tuan: number | null }): Promise<NguCanhSach> {
  const { supabase, orgId } = await layNguoiDung();
  const thieu: string[] = [];
  let mucLuc: { tap: number; baiSo: number; tuan: number | null; trang: number }[] = [];
  try {
    mucLuc = (await dsMucLucSgk(mon, lop)).map((m) => ({ tap: m.tap, baiSo: m.baiSo, tuan: m.tuan, trang: m.trang }));
  } catch (e) {
    thieu.push(`Lỗi đọc mục lục SGK: ${e instanceof Error ? e.message : String(e)}`);
  }
  const khoang = khoangTrangCuaCau(dong, mucLuc);
  const { data: ds, error } = await supabase.from('sach').select('id, loai, tap, trang_dau_pdf').eq('organization_id', orgId).eq('khoi', lop).eq('ma_mon', mon);
  if (error) throw loiBang(error.message);
  const sach = (ds ?? []) as { id: string; loai: 'SGK' | 'SGV'; tap: number; trang_dau_pdf: number }[];
  const rong: NguCanhSach = { sgk: '', sgv: '', khoang, trangSgkCoChu: [], thieu };

  if (!khoang) thieu.push('Chưa xác định được trang SGK của câu: ô "Trang SGK" trong đặc tả để trống và mục lục không có bài này. Thầy điền trang SGK ở bước 3.');
  const tap = khoang?.tap ?? ((dong.tuan ?? 0) > 18 ? 2 : 1);
  const sgk = sach.find((s) => s.loai === 'SGK' && s.tap === tap) ?? (!['TOAN','TIENG_VIET'].includes(mon) && sach.filter((s) => s.loai === 'SGK').length === 1 ? sach.find((s) => s.loai === 'SGK') : undefined);
  if (khoang) {
    if (!sgk) thieu.push(`Chưa tải SGK tập ${tap} của môn này lên Kho sách.`);
    else {
      const tu = trangPdfTuTrangSach(khoang.tu, sgk.trang_dau_pdf);
      const den = trangPdfTuTrangSach(khoang.den, sgk.trang_dau_pdf);
      const t = await trangCuaSach(supabase, sgk.id, tu, den);
      const trangs: TrangSach[] = t.map((x) => ({ trang: x.trangPdf - sgk.trang_dau_pdf + 1, noiDung: x.noiDung }));
      rong.sgkOcr = t.some(x => x.ocr);
      rong.sgk = gopTrang('SGK', trangs);
      rong.trangSgkCoChu = trangs.filter(x => x.noiDung.trim()).map((x) => x.trang);
      if (!trangs.length) thieu.push(`SGK tr. ${khoang.tu}–${khoang.den} chưa có chữ (PDF ảnh quét chưa được đọc hoặc trang nằm ngoài file). Thầy kiểm tra "Trang số 1 của sách" khi tải lên, hoặc cho AI đọc các trang này.`);
      else if (trangs.length < khoang.den - khoang.tu + 1) thieu.push(`Chỉ có chữ của ${trangs.length}/${khoang.den - khoang.tu + 1} trang SGK trong khoảng tr. ${khoang.tu}–${khoang.den}.`);
    }
  }
  const tapChung = ['KHOA_HOC', 'LS_DL', 'CONG_NGHE'].includes(mon) ? null : tap;
  const nhanBai = (b: BaiSgkChu) => `${b.ten} (tr. ${b.trangTu}–${b.trangDen})`;
  if (khoang && !rong.sgk) {
    const kqChung = await baiSgkKhoChung(supabase, mon, lop, tapChung, khoang.tu, khoang.den);
    if (kqChung.loi) thieu.push(kqChung.loi);
    const chu = gopBaiSgk(kqChung.bai, khoang.tu, khoang.den);
    if (chu) {
      rong.sgk = chu;
      rong.sgkOcr = true;
      rong.baiChung = baiTrongKhoang(kqChung.bai, khoang.tu, khoang.den).map(nhanBai);
      const i = thieu.findIndex((x) => x.startsWith(`SGK tr. ${khoang.tu}`) || x.startsWith(`Chưa tải SGK tập ${tap}`));
      if (i >= 0) thieu.splice(i, 1);
      thieu.push(GHI_CHU_OCR);
    } else if (!kqChung.loi) {
      thieu.push(`Kho SGK chung (PPCT HUB) chưa có chữ cho môn ${mon} lớp ${lop} tập ${tap} (tr. ${khoang.tu}–${khoang.den}).`);
    }
  }
  if (!khoang && !rong.sgk && dong.baiHoc.trim()) {
    const tapUuTien = dong.tuan !== null ? tapChung : null;
    const kqTen = await timBaiSgkKhoChungTheoTen(supabase, mon, lop, tapUuTien, dong.baiHoc);
    if (kqTen.loi) thieu.push(kqTen.loi);
    if (kqTen.bai.length) {
      const tuBai = Math.min(...kqTen.bai.map((b) => b.trangTu).filter((n) => n > 0));
      const denBai = Math.max(...kqTen.bai.map((b) => b.trangDen).filter((n) => n > 0));
      const tu = Number.isFinite(tuBai) ? tuBai : 1;
      const den = Number.isFinite(denBai) && denBai >= tu ? denBai : tu;
      const chu = gopBaiSgk(kqTen.bai, tu, den);
      if (chu) {
        rong.sgk = chu;
        rong.sgkOcr = true;
        rong.baiChung = baiTrongKhoang(kqTen.bai, tu, den).map(nhanBai);
        rong.khoang = { tap: kqTen.tapTimThay, tu, den, nguon: 'MUC_LUC' };
        const i = thieu.findIndex((x) => x.startsWith('Chưa xác định được trang SGK'));
        if (i >= 0) thieu.splice(i, 1);
        thieu.push(GHI_CHU_OCR);
      }
    } else if (!kqTen.loi) {
      thieu.push(`Kho SGK chung (PPCT HUB) chưa có dữ liệu chữ cho bài "${dong.baiHoc}" (môn ${mon} lớp ${lop}).`);
    }
  }
  const sgvSach = sach.find((s) => s.loai === 'SGV' && s.tap === tap) ?? (mon === 'TIENG_VIET' ? undefined : sach.find((s) => s.loai === 'SGV'));
  if (!sgvSach) thieu.push(`Chưa có SGV phù hợp cho môn này, tập ${tap} (không bắt buộc).`);
  else if (dong.baiHoc.trim()) {
    const t = await trangCuaSach(supabase, sgvSach.id);
    const trangs: TrangSach[] = t.map((x) => ({ trang: x.trangPdf - sgvSach.trang_dau_pdf + 1, noiDung: x.noiDung }));
    const chon = chonTrangSgv(trangs, dong.baiHoc);
    rong.sgv = gopTrang('SGV', chon);
    rong.trangSgv = chon.filter(x => x.noiDung.trim()).map(x => x.trang);
    rong.sgvOcr = t.some(x => x.ocr && chon.some(y => y.trang === x.trangPdf - sgvSach.trang_dau_pdf + 1));
    if (!t.some(x => x.noiDung.trim())) thieu.push('SGV đã tải lên nhưng chưa có văn bản. Hãy đọc chữ từ PDF trong Kho sách nếu cần đối chiếu SGV.');
    else if (!chon.length) thieu.push('Không tìm thấy trang SGV nhắc tên bài này.');
  }
  if (rong.sgkOcr && !thieu.includes(GHI_CHU_OCR)) thieu.push(GHI_CHU_OCR);
  return rong;
}

/** Mã môn của Xưởng → mã môn trong kho SGK chung, dùng cho đề bài Viết. */
const MON_KHO_CHUNG_VIET: Record<string, string> = { TIENG_VIET: 'subj-tv' };

/**
 * Ngữ cảnh soạn đề bài Viết (Tiếng Việt): các tiết Viết và Ôn tập có cùng kiểu bài trong SGK, đến tuần kiểm tra.
 * Không cần trang SGK trong đặc tả. Lỗi hoặc thiếu dữ liệu thì trả ngữ cảnh rỗng, không chặn việc soạn.
 */
export async function nguCanhBaiViet(mon: string, lop: number, tuanDen: number, re: RegExp): Promise<NguCanhViet> {
  const rong: NguCanhViet = { thamKhao: '', deSgk: [], nguon: [] };
  const goc = MON_KHO_CHUNG_VIET[mon];
  if (!goc) return rong;
  try {
    const { supabase } = await layNguoiDung();
    const cacTap = tuanDen > 18 ? [1, 2] : [1];
    // Trang cuối đã học: theo mục lục (tuần ≤ tuần kiểm tra); không có mục lục thì không giới hạn
    const mucLuc = await dsMucLucSgk(mon, lop).catch(() => []);
    const muc: MucSgkViet[] = [];
    for (const tap of cacTap) {
      const res = await docSectionsKhoChung(supabase, `${goc}${lop}`, lop, tap, undefined, undefined, 200);
      if (res.loi || !res.rows.length) continue;
      const trongTap = mucLuc.filter((m) => m.tap === tap && m.tuan !== null && m.trang !== null);
      const sau = trongTap.filter((m) => (m.tuan as number) > tuanDen).map((m) => m.trang as number);
      const trangToiDa = sau.length ? Math.min(...sau) - 1 : Infinity;
      for (const r of res.rows) {
        const tu = Number(r.printed_page_start ?? 0);
        if (Number.isFinite(trangToiDa) && tu > trangToiDa) continue;
        muc.push({
          nhan: `${tap === 2 ? 'Tập 2, ' : ''}${String(r.number_label ?? '')}`,
          ten: String(r.title ?? ''),
          trangTu: tu,
          trangDen: Number(r.printed_page_end ?? tu),
          laOnTap: r.kind === 'ON_TAP',
          noiDung: String(r.text_content ?? ''),
        });
      }
    }
    muc.sort((a, b) => (a.nhan.startsWith('Tập 2') ? 1000 : 0) + a.trangTu - ((b.nhan.startsWith('Tập 2') ? 1000 : 0) + b.trangTu));
    return ganNguCanhViet(muc, re);
  } catch {
    return rong;
  }
}

export interface AnhTrangSgk { trang: number; base64: string; rong: number; cao: number }

/**
 * Ảnh các trang SGK trong kho SGK chung (bucket sgk-pages, bảng sgk_books / sgk_pages).
 * Trang sách in → trang PDF bằng cộng printed_page_offset. Không có sách hoặc ảnh thì trả mảng rỗng.
 */
export async function layAnhTrangSgk(mon: string, lop: number, tap: number | null, tu: number, den: number, toiDa = 4): Promise<AnhTrangSgk[]> {
  const { supabase } = await layNguoiDung();
  const goc = MON_KHO_CHUNG[mon];
  if (!goc) return [];
  let q = supabase.from('sgk_books').select('id, volume, printed_page_offset').eq('subject_id', `${goc}${lop}`).eq('grade', lop).neq('status', 'NGUNG_DUNG');
  if (tap !== null) q = q.or(`volume.eq.${tap},volume.is.null`);
  const { data: sach } = await q.order('volume');
  const ds = (sach ?? []) as { id: string; volume: number | null; printed_page_offset: number | null }[];
  // Môn chỉ có một tập (LS&ĐL, Khoa học, Công nghệ): dùng cuốn duy nhất
  const cuon = ds.find((b) => b.volume === tap) ?? (ds.length === 1 ? ds[0] : undefined);
  if (!cuon) return [];
  const lech = cuon.printed_page_offset ?? 0;
  const trangs = Array.from({ length: Math.max(0, Math.min(den, tu + toiDa - 1) - tu + 1) }, (_, i) => tu + i);
  if (!trangs.length) return [];
  const { data: hang } = await supabase.from('sgk_pages').select('pdf_page, storage_path, width, height').eq('book_id', cuon.id).in('pdf_page', trangs.map((t) => t + lech));
  const kq: AnhTrangSgk[] = [];
  for (const h of ((hang ?? []) as { pdf_page: number; storage_path: string; width: number; height: number }[]).sort((a, b) => a.pdf_page - b.pdf_page)) {
    const { data: tep } = await supabase.storage.from('sgk-pages').download(h.storage_path);
    if (!tep) continue;
    kq.push({ trang: h.pdf_page - lech, base64: Buffer.from(await tep.arrayBuffer()).toString('base64'), rong: h.width, cao: h.height });
  }
  return kq;
}
