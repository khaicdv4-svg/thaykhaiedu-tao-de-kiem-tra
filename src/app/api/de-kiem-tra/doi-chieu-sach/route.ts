import { NextRequest, NextResponse } from 'next/server';
import { goiAITheoViec, trangThaiViecAI } from '@/lib/repositories/cai-dat-ai.repository';
import { nguCanhChoCau } from '@/lib/repositories/sach.repository';
import { nguCanhChuongTrinhDe } from '@/lib/repositories/pham-vi-de.repository';
import { HE_THONG_DOI_CHIEU_DOC_HIEU, HE_THONG_DOI_CHIEU_SACH, docKetQuaDoiChieu, loiNhacDoiChieu } from '@/core/chuong-trinh/sach';
import { TEN_MON } from '@/core/chuong-trinh/mon';
import { layKhoiLamViec } from '@/lib/khoi-lam-viec.server';

export const maxDuration = 120;

interface Dong { cau?: string | null; phanTV?: 'docHieu' | 'viet' | 'thanhTieng' | null; baiHoc?: string; trangSgk?: string; tuan?: number | null; tuanKiemTra?: number | null; yccd?: string; dang?: string | null; hinhThuc?: string; muc?: number; diem?: number }
interface Cau { deBai?: string; luaChon?: string[]; dapAn?: string; huongDanCham?: string }
interface BaiDoc { tieuDe?: string; tacGia?: string; noiDung?: string }

/**
 * AI đối chiếu một câu thầy đã soạn với sách (SGK, SGV), yêu cầu cần đạt và phạm vi chương trình đã học đến tuần kiểm tra.
 * Câu đọc hiểu Tiếng Việt: đối chiếu với bài đọc của đề (bài đọc không lấy trong SGK).
 * POST { mon, ky, dong, cau, baiDoc? }. Không lưu, không sửa đề; chỉ nhận xét để thầy quyết định.
 */
export async function POST(req: NextRequest) {
  try {
    const b = (await req.json()) as { mon?: string; ky?: string; dong?: Dong; cau?: Cau; baiDoc?: BaiDoc };
    const d = b.dong;
    const c = b.cau;
    if (!b.mon || !TEN_MON[b.mon] || !d || !c) return NextResponse.json({ error: 'Thiếu môn, dòng đặc tả hoặc câu.' }, { status: 400 });
    if (!c.deBai?.trim()) return NextResponse.json({ error: 'Câu chưa có đề bài để đối chiếu.' }, { status: 400 });
    const tt = await trangThaiViecAI('SOAN_DE');
    if (!tt.daCauHinh) return NextResponse.json({ error: `Chưa dùng được AI: ${tt.lyDo ?? 'chưa cấu hình'}` }, { status: 503 });
    const khoi = await layKhoiLamViec();

    const laDocHieu = b.mon === 'TIENG_VIET' && (d.phanTV === 'docHieu' || !!b.baiDoc?.noiDung?.trim());
    const baiDoc = laDocHieu && b.baiDoc?.noiDung?.trim() ? b.baiDoc : null;
    if (laDocHieu && !baiDoc) return NextResponse.json({ error: 'Đề chưa có bài đọc hiểu nên chưa đối chiếu được câu đọc hiểu.' }, { status: 422 });

    const ngu = baiDoc
      ? { sgk: '', sgv: '', khoang: null, trangSgkCoChu: [] as number[], thieu: [] as string[] }
      : await nguCanhChoCau(b.mon, khoi, { baiHoc: d.baiHoc ?? '', trangSgk: d.trangSgk ?? '', tuan: typeof d.tuan === 'number' ? d.tuan : null });
    const chuongTrinh = baiDoc ? '' : await nguCanhChuongTrinhDe(b.mon, khoi, b.ky ?? null, typeof d.tuanKiemTra === 'number' ? d.tuanKiemTra : null).catch(() => '');
    // Thiếu trang sách nhưng có phạm vi chương trình: vẫn đối chiếu được phạm vi và đáp án
    if (!baiDoc && !ngu.sgk.trim() && !ngu.sgv.trim() && !chuongTrinh.trim()) {
      return NextResponse.json({ error: `Chưa có trang sách hay phân phối chương trình làm căn cứ để đối chiếu. ${ngu.thieu.filter((x) => !/không bắt buộc/.test(x)).join(' ')}`, thieu: ngu.thieu }, { status: 422 });
    }

    const noiDung = loiNhacDoiChieu({
      tenMon: TEN_MON[b.mon], dang: d.dang ?? null, hinhThuc: d.hinhThuc ?? 'TL', muc: d.muc ?? 1, diem: d.diem ?? 0.5, yccd: d.yccd ?? '', baiHoc: d.baiHoc ?? '', trangSgk: d.trangSgk ?? '',
      maMon: b.mon, ky: b.ky ?? null, tuan: typeof d.tuan === 'number' ? d.tuan : null, khoi, cau: typeof d.cau === 'string' ? d.cau.slice(0, 10) : null, phanTV: d.phanTV ?? null,
      deBai: c.deBai.slice(0, 2500), luaChon: (c.luaChon ?? []).slice(0, 6).map((x) => String(x).slice(0, 300)), dapAn: (c.dapAn ?? '').slice(0, 300), huongDanCham: (c.huongDanCham ?? '').slice(0, 1500),
    }, ngu, { chuongTrinh, baiDoc });

    let kq = null;
    for (let lan = 0; lan < 2 && !kq; lan++) {
      const r = await goiAITheoViec('SOAN_DE', { heThong: baiDoc ? HE_THONG_DOI_CHIEU_DOC_HIEU : HE_THONG_DOI_CHIEU_SACH, noiDung: lan ? `${noiDung}\n\nLần trước chưa trả đúng khối JSON. Trả lại đúng định dạng.` : noiDung, toiDaToken: 1800, timWeb: false });
      kq = docKetQuaDoiChieu(r.traLoi);
    }
    if (!kq) return NextResponse.json({ error: 'AI chưa trả về kết quả hợp lệ. Thầy bấm đối chiếu lại.' }, { status: 422 });
    // Câu đọc hiểu: bài đọc không thuộc SGK nên không có chuyện chép sách
    if (baiDoc) kq.chepNguyenSach = 'khong';
    return NextResponse.json({ success: true, ketQua: kq, khoang: ngu.khoang, trangDaDung: ngu.trangSgkCoChu, thieu: ngu.thieu, coSgv: !!ngu.sgv, theoBaiDoc: !!baiDoc, model: tt.model });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
