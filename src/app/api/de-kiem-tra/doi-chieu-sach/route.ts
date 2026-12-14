import { phiToken, type LuotAI } from '@/core/services/ai/cau-hinh-ai';
import { NextRequest, NextResponse } from 'next/server';
import { goiAITheoViec, trangThaiViecAI } from '@/lib/repositories/cai-dat-ai.repository';
import { nguCanhChoCau } from '@/lib/repositories/sach.repository';
import { chiDanPhanBien, phanBien } from '@/core/de/phan-bien';
import { TOI_DA_HINH_MOT_CAU, TOI_DA_KY_TU_MOT_HINH, TOI_DA_KY_TU_HINH_CA_DE } from '@/core/de/de';
import type { YeuCauAI } from '@/lib/ai/goi-ai';
import { canCuChuongTrinhDe } from '@/lib/repositories/pham-vi-de.repository';
import { canCuSach, type NguCanhSach, HE_THONG_DOI_CHIEU_DOC_HIEU, HE_THONG_DOI_CHIEU_SACH, gioiHanTheoNguon, docKetQuaDoiChieu, loiNhacDoiChieu } from '@/core/chuong-trinh/sach';
import { TEN_MON } from '@/core/chuong-trinh/mon';
import { layKhoiLamViec } from '@/lib/khoi-lam-viec.server';

export const maxDuration = 120;

interface Dong { cau?: string | null; phanTV?: 'docHieu' | 'viet' | 'thanhTieng' | null; baiHoc?: string; trangSgk?: string; tuan?: number | null; tuanKiemTra?: number | null; yccd?: string; dang?: string | null; hinhThuc?: string; muc?: number; diem?: number }
interface Cau { coHinh?: boolean; anh?: string[]; deBai?: string; luaChon?: string[]; dapAn?: string; huongDanCham?: string }
interface BaiDoc { tieuDe?: string; tacGia?: string; noiDung?: string }

/**
 * AI đối chiếu một câu thầy đã soạn với sách (SGK, SGV), yêu cầu cần đạt và phạm vi chương trình đã học đến tuần kiểm tra.
 * Câu đọc hiểu Tiếng Việt: đối chiếu với bài đọc của đề (bài đọc không lấy trong SGK).
 * POST { mon, ky, dong, cau, baiDoc? }. Không lưu, không sửa đề; chỉ nhận xét để thầy quyết định.
 */
export async function POST(req: NextRequest) {
  const luotAI: LuotAI[] = [];
  const han = Date.now() + 110000;
  try {
    const b = (await req.json()) as { giaiDocLap?: boolean; mon?: string; ky?: string; dong?: Dong; cau?: Cau; baiDoc?: BaiDoc };
    const d = b.dong;
    const c = b.cau;
    if (!b.mon || !TEN_MON[b.mon] || !d || !c) return NextResponse.json({ error: 'Thiếu môn, dòng đặc tả hoặc câu.' }, { status: 400 });
    if (!c.deBai?.trim()) return NextResponse.json({ error: 'Câu chưa có đề bài để đối chiếu.' }, { status: 400 });
    const tt = await trangThaiViecAI('PHAN_BIEN');
    if (!tt.daCauHinh) return NextResponse.json({ error: `Chưa dùng được AI: ${tt.lyDo ?? 'chưa cấu hình'}` }, { status: 503 });
    const khoi = await layKhoiLamViec();

    const laDocHieu = b.mon === 'TIENG_VIET' && (d.phanTV === 'docHieu' || !!b.baiDoc?.noiDung?.trim());
    const baiDoc = laDocHieu && b.baiDoc?.noiDung?.trim() ? b.baiDoc : null;
    if (laDocHieu && !baiDoc) return NextResponse.json({ error: 'Đề chưa có bài đọc hiểu nên chưa đối chiếu được câu đọc hiểu.' }, { status: 422 });

    const sach: NguCanhSach = baiDoc
      ? { sgk: '', sgv: '', khoang: null, trangSgkCoChu: [] as number[], thieu: [] as string[] }
      : await nguCanhChoCau(b.mon, khoi, { baiHoc: d.baiHoc ?? '', trangSgk: d.trangSgk ?? '', tuan: typeof d.tuan === 'number' ? d.tuan : null });
    const ct = baiDoc ? null : await canCuChuongTrinhDe(b.mon, khoi, b.ky ?? null, d.tuanKiemTra);
    const tuanBai = ct?.tuanCuaBai(d.baiHoc ?? '') ?? [];
    const moc = tuanBai.length ? `Bài trùng tên trong PPCT ở tuần ${tuanBai.join(', ')}` : '';
    const chuongTrinh = [ct?.noiDung, moc].filter(Boolean).join('\n');
    // Ma trận cũ có câu chọn phương án chỉ ghi TN, chưa gắn mã dạng.
    const nlc = d.dang === 'NLC' || (!d.dang && d.hinhThuc === 'TN' && !!c.luaChon?.some(v => v.trim()));
    const ds = d.dang === 'DS';
    const giaiMo = !nlc && !ds && b.giaiDocLap === true;
    const anDapAn = nlc || ds || giaiMo;
    // Sách giáo viên có thể chứa lời giải mẫu của chính câu đang kiểm tra.
    const ngu = anDapAn ? { ...sach, sgv: '' } : sach;
    const anh: NonNullable<YeuCauAI['anh']> = [];
    if (c.anh !== undefined) {
      if (!Array.isArray(c.anh) || c.anh.length > TOI_DA_HINH_MOT_CAU) return NextResponse.json({ error: 'Danh sách hình không hợp lệ.' }, { status: 400 });
      let tong = 0;
      for (const data of c.anh) {
        const m = typeof data === 'string' && data.length <= TOI_DA_KY_TU_MOT_HINH && /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
        if (!m || (tong += data.length) > TOI_DA_KY_TU_HINH_CA_DE) return NextResponse.json({ error: 'Kiểm tra lại hình đính kèm và dung lượng.' }, { status: 400 });
        anh.push({ loai: m[1] === 'png' ? 'image/png' : 'image/jpeg', base64: m[2] });
      }
    }
    const coHinh = !!c.coHinh || anh.length > 0 || /\[Hình \d+\]/i.test(c.deBai);
    // Thiếu trang sách nhưng có phạm vi chương trình: vẫn đối chiếu được phạm vi và đáp án
    if (!baiDoc && !ngu.sgk.trim() && !sach.sgv.trim() && !ct?.coPpct) {
      return NextResponse.json({ error: `Chưa có trang sách hay phân phối chương trình làm căn cứ để đối chiếu. ${ngu.thieu.filter((x) => !/không bắt buộc/.test(x)).join(' ')}`, thieu: ngu.thieu }, { status: 422 });
    }

    const noiDung = loiNhacDoiChieu({
      tenMon: TEN_MON[b.mon], dang: d.dang ?? null, hinhThuc: d.hinhThuc ?? 'TL', muc: d.muc ?? 1, diem: d.diem ?? 0.5, yccd: d.yccd ?? '', baiHoc: d.baiHoc ?? '', trangSgk: d.trangSgk ?? '',
      maMon: b.mon, ky: b.ky ?? null, tuan: typeof d.tuan === 'number' ? d.tuan : null, khoi, cau: typeof d.cau === 'string' ? d.cau.slice(0, 10) : null, phanTV: d.phanTV ?? null,
      deBai: c.deBai.slice(0, 2500), luaChon: (c.luaChon ?? []).slice(0, 6).map((x) => String(x).slice(0, 300)), dapAn: anDapAn ? '' : (c.dapAn ?? '').slice(0, 300), huongDanCham: anDapAn ? '' : (c.huongDanCham ?? '').slice(0, 1500),
    }, ngu, { chuongTrinh, baiDoc });

    const heThong = chiDanPhanBien(baiDoc ? HE_THONG_DOI_CHIEU_DOC_HIEU : HE_THONG_DOI_CHIEU_SACH, nlc, coHinh, anh.length > 0, ds, giaiMo);
    let kq = null;
    for (let lan = 0; lan < 2 && !kq; lan++) {
      const con = han - Date.now();
      if (con < 5000) break;
      const r = await goiAITheoViec('PHAN_BIEN', { heThong, anh, giuNguyenNoiDung: true, noiDung: lan ? `${noiDung}\n\nLần trước chưa trả đúng khối JSON. Trả lại đúng định dạng.` : noiDung, toiDaToken: 1800, timWeb: false, choDuPhong: true, choToiDa: con });
      if (r.model) luotAI.push({ ten: r.model.ten, usd: phiToken(r.model, r), ms: r.thoiGianMs, bao: r.bao });
      kq = docKetQuaDoiChieu(r.traLoi);
    }
    if (!kq) return NextResponse.json({ luotAI, error: 'AI chưa trả về kết quả hợp lệ. Thầy bấm đối chiếu lại.' }, { status: 422 });
    kq = gioiHanTheoNguon(kq, ngu, !!baiDoc);
    const ketQua = phanBien(kq, {
      yccd: d.yccd, muc: d.muc, tuan: d.tuan, den: ct?.tuanDen ?? d.tuanKiemTra ?? 35,
      docHieu: !!baiDoc, coPpct: !!ct?.coPpct, coHinh, daGuiHinh: anh.length > 0,
      nlc, ds, giaiMo, dapAn: c.dapAn, soLuaChon: c.luaChon?.length ?? 0,
      biCat: c.deBai.length > 2500 || (c.luaChon?.length ?? 0) > 6 || !!c.luaChon?.some(v => v.length > 300)
        || (baiDoc?.noiDung?.length ?? 0) > 6000 || (!anDapAn && ((c.dapAn?.length ?? 0) > 300 || (c.huongDanCham?.length ?? 0) > 1500)),
    });
    if (ct && tuanBai.length && tuanBai.every(t => t > ct.tuanDen)) {
      ketQua.trongPhamVi = 'khong';
      ketQua.canXem.push(`${moc}, sau tuần kiểm tra ${ct.tuanDen}. Đối chiếu lại bài và YCCĐ.`);
    } else if (tuanBai.length && d.tuan && !tuanBai.includes(d.tuan)) {
      ketQua.canXem.push(`Đặc tả ghi tuần ${d.tuan}. ${moc}.`);
    }
    if (ngu.sgkOcr || (ngu.sgv && ngu.sgvOcr)) ketQua.canXem.push('Có nguồn OCR chưa kiểm chứng. Đối chiếu chữ, số và hình với sách gốc.');
    if (ngu.khoang && ngu.trangSgkCoChu.length && ngu.trangSgkCoChu.length < ngu.khoang.den - ngu.khoang.tu + 1)
      ketQua.thieu.push('Chưa đọc đủ trang SGK của câu.');
    const nguon = [
      ...canCuSach(ngu),
      anDapAn ? 'Giải độc lập (ẩn đáp án, hướng dẫn chấm và SGV)' : 'Đối chiếu kèm đáp án',
      moc,
      baiDoc ? 'Bài đọc của đề' : '',
      ct?.coPpct ? `PPCT đến tuần ${ct.tuanDen}` : '',
      d.yccd?.trim() ? 'YCCĐ trong đặc tả' : '',
      ngu.sgk.trim() ? 'SGK' : '', ngu.sgv.trim() ? 'SGV' : '',
      anh.length ? `${anh.length} hình` : '',
    ].filter(Boolean);
    return NextResponse.json({ success: true, ketQua, nguon, khoang: ngu.khoang, trangDaDung: ngu.trangSgkCoChu, thieu: ngu.thieu, coSgv: !!ngu.sgv, theoBaiDoc: !!baiDoc, luotAI, model: luotAI.at(-1)?.ten ?? tt.model });
  } catch (e) {
    return NextResponse.json({ luotAI, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
