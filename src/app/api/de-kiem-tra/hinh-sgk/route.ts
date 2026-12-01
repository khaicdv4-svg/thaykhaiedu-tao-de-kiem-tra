import { NextRequest, NextResponse } from 'next/server';
import { goiAITheoViec, trangThaiViecAI } from '@/lib/repositories/cai-dat-ai.repository';
import { layAnhTrangSgk, nguCanhChoCau } from '@/lib/repositories/sach.repository';
import { HE_THONG_TIM_HINH_SGK, docKetQuaTimHinh, loiNhacTimHinh } from '@/core/de/hinh-sgk';
import { TEN_MON } from '@/core/chuong-trinh/mon';
import { layKhoiLamViec } from '@/lib/khoi-lam-viec.server';

export const maxDuration = 120;

interface Dong { baiHoc?: string; trangSgk?: string; tuan?: number | null }

/**
 * AI tự tìm hình trong SGK cho một câu: lấy ảnh các trang của bài (kho SGK chung), AI chọn hình, khung cắt,
 * vùng che chữ lộ đáp án và nhãn A, B, C. Trả ảnh trang + toạ độ để trình duyệt cắt. Không lưu gì.
 * POST { mon, dong, deBai, luaChon, moTa }
 */
export async function POST(req: NextRequest) {
  try {
    const b = (await req.json()) as { mon?: string; dong?: Dong; deBai?: string; luaChon?: string[]; moTa?: string };
    if (!b.mon || !TEN_MON[b.mon] || !b.dong) return NextResponse.json({ error: 'Thiếu môn hoặc dòng đặc tả.' }, { status: 400 });
    if (!b.deBai?.trim()) return NextResponse.json({ error: 'Câu chưa có đề bài.' }, { status: 400 });
    const tt = await trangThaiViecAI('SOAN_DE');
    if (!tt.daCauHinh) return NextResponse.json({ error: `Chưa dùng được AI: ${tt.lyDo ?? 'chưa cấu hình'}` }, { status: 503 });
    const khoi = await layKhoiLamViec();
    const d = b.dong;
    const ngu = await nguCanhChoCau(b.mon, khoi, { baiHoc: d.baiHoc ?? '', trangSgk: d.trangSgk ?? '', tuan: typeof d.tuan === 'number' ? d.tuan : null });
    if (!ngu.khoang) return NextResponse.json({ coHinh: false, lyDo: 'Chưa xác định được trang SGK của câu.' });
    const anh = await layAnhTrangSgk(b.mon, khoi, ngu.khoang.tap, ngu.khoang.tu, ngu.khoang.den, 4);
    if (!anh.length) return NextResponse.json({ coHinh: false, lyDo: 'Kho SGK chung chưa có ảnh trang sách của bài này.' });

    const noiDung = loiNhacTimHinh({ tenMon: TEN_MON[b.mon], deBai: b.deBai.slice(0, 2000), luaChon: (b.luaChon ?? []).slice(0, 6).map((x) => String(x).slice(0, 200)), moTa: (b.moTa ?? '').slice(0, 600), trangs: anh.map((a) => a.trang) });
    let kq = null;
    for (let lan = 0; lan < 2 && !kq; lan++) {
      const r = await goiAITheoViec('SOAN_DE', {
        heThong: HE_THONG_TIM_HINH_SGK,
        noiDung: lan ? `${noiDung}\n\nLần trước chưa trả đúng khối JSON. Trả lại đúng định dạng.` : noiDung,
        anh: anh.map((a) => ({ loai: 'image/jpeg' as const, base64: a.base64 })),
        toiDaToken: 1200,
        timWeb: false,
      });
      kq = docKetQuaTimHinh(r.traLoi, anh.map((a) => a.trang));
    }
    if (!kq || !kq.coHinh) return NextResponse.json({ coHinh: false, lyDo: kq?.lyDo || 'Sách không có hình phù hợp.' });
    const trang = anh.find((a) => a.trang === kq.trang)!;
    return NextResponse.json({ ...kq, anh: trang.base64, rong: trang.rong, cao: trang.cao, model: tt.model });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

/** Ảnh một trang SGK trong kho SGK chung, cho công cụ cắt hình: GET ?mon=&tap=&trang= → { anh, rong, cao } */
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const mon = sp.get('mon') ?? '';
    const trang = Number(sp.get('trang'));
    const tap = sp.get('tap') ? Number(sp.get('tap')) : null;
    if (!TEN_MON[mon] || !(trang > 0)) return NextResponse.json({ error: 'Thiếu môn hoặc trang.' }, { status: 400 });
    const [a] = await layAnhTrangSgk(mon, await layKhoiLamViec(), tap, trang, trang, 1);
    if (!a) return NextResponse.json({ error: `Kho SGK chung chưa có ảnh trang ${trang}${tap ? ` tập ${tap}` : ''}.` }, { status: 404 });
    return NextResponse.json({ anh: a.base64, rong: a.rong, cao: a.cao });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
