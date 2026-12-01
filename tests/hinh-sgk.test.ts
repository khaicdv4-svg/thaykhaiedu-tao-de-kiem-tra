import { describe, expect, it } from 'vitest';
import { laHinhAIVe, laHinhBanDo, tapTheoTuan, trangPdfCuaTrangSach, trangSgkDauTien } from '@/core/de/hinh-sgk';
import { HE_THONG_VE_HINH, loiNhacVeHinh } from '@/core/de/ve-hinh';
import { lechTungCau } from '@/core/de/de';
import type { CauDe, DeKiemTra } from '@/core/de/de';
import type { DacTa } from '@/core/dac-ta/dac-ta';

describe('bản đồ, lược đồ không để AI vẽ', () => {
  it('nhận ra yêu cầu bản đồ, lược đồ', () => {
    expect(laHinhBanDo({ kieu: 'LUOC_DO' })).toBe(true);
    expect(laHinhBanDo({ deBai: 'Quan sát lược đồ, cho biết vị trí A là thành phố nào?' })).toBe(true);
    expect(laHinhBanDo({ moTa: 'Bản đồ Việt Nam đánh dấu A, B, C, D' })).toBe(true);
    expect(laHinhBanDo({ kieu: 'BANG', moTa: 'Bảng lượng mưa các tháng', deBai: 'Tháng nào mưa nhiều nhất?' })).toBe(false);
    expect(laHinhBanDo({ deBai: 'Quan sát [Hình 1], vật nào làm bằng nhựa?' })).toBe(false);
  });

  it('lời nhắc vẽ hình cấm vẽ bản đồ, không còn kiểu lược đồ', () => {
    expect(HE_THONG_VE_HINH).toMatch(/TUYỆT ĐỐI KHÔNG vẽ bản đồ, lược đồ/);
    expect(loiNhacVeHinh({ tenMon: 'Lịch sử và Địa lí', deBai: 'x', luaChon: [], moTa: '', kieu: 'LUOC_DO' })).not.toMatch(/Kiểu hình: lược đồ/);
  });

  it('kiểm định báo lỗi khi đề còn lược đồ do AI vẽ', () => {
    const cau = { khoa: 'k1', cau: '1', yNho: null, muc: 1, hinhThuc: 'TN', dang: 'TLN', diem: 1, yccd: 'Xác định vị trí', deBai: 'Quan sát lược đồ [Hình 1], điểm A là thành phố nào?', luaChon: [], dapAn: 'Hà Nội', huongDanCham: '', ghiChuHinh: '', hinh: [{ ten: 'AI vẽ', chuThich: '', anh: 'data:image/png;base64,AAAA', rong: 300, cao: 200, moTa: 'lược đồ Việt Nam' }] } as unknown as CauDe;
    const dacTa = { dong: [{ khoa: 'k1', muc: 1, hinhThuc: 'TN', dang: 'TLN', diem: 1 }] } as unknown as DacTa;
    const loi = lechTungCau(dacTa, { cau: [cau] } as unknown as DeKiemTra).k1 ?? [];
    expect(loi.join(' ')).toMatch(/bản đồ, lược đồ do AI vẽ/);
    // Hình cắt từ SGK (tên khác "AI vẽ") thì không báo
    const sgk = { ...cau, hinh: [{ ...cau.hinh![0], ten: 'SGK tr. 64' }] };
    expect((lechTungCau(dacTa, { cau: [sgk] } as unknown as DeKiemTra).k1 ?? []).join(' ')).not.toMatch(/AI vẽ/);
  });

  it('nhận đúng hình AI vẽ', () => {
    expect(laHinhAIVe({ ten: 'AI vẽ' })).toBe(true);
    expect(laHinhAIVe({ ten: 'SGK tr. 64' })).toBe(false);
  });
});

describe('tìm trang sách để cắt hình', () => {
  it('đọc trang đầu tiên trong ô Trang SGK', () => {
    expect(trangSgkDauTien('tr. 64–67')).toBe(64);
    expect(trangSgkDauTien('Trang 12, 13')).toBe(12);
    expect(trangSgkDauTien('')).toBeNull();
  });
  it('đổi trang sách sang trang PDF và đoán tập theo tuần', () => {
    expect(trangPdfCuaTrangSach(64, 3)).toBe(66);
    expect(trangPdfCuaTrangSach(10, null)).toBe(10);
    expect(tapTheoTuan(25)).toBe(2);
    expect(tapTheoTuan(5)).toBe(1);
  });
});

describe('AI tự tìm hình trong trang SGK', () => {
  it('đọc kết quả hợp lệ: khung, vùng che, nhãn', async () => {
    const { docKetQuaTimHinh } = await import('@/core/de/hinh-sgk');
    const kq = docKetQuaTimHinh('```json\n{"coHinh": true, "trang": 66, "khung": [120, 300, 880, 760], "che": [[400, 420, 520, 450]], "nhan": [{"x": 450, "y": 500, "chu": "A"}, {"x": 1, "y": 1, "chu": "vùng"}], "lyDo": "Lược đồ tự nhiên vùng Bắc Trung Bộ"}\n```', [65, 66, 67]);
    expect(kq).toMatchObject({ coHinh: true, trang: 66, khung: [120, 300, 880, 760], che: [[400, 420, 520, 450]], nhan: [{ x: 450, y: 500, chu: 'A' }] });
  });

  it('trang không nằm trong các trang đã gửi hoặc khung quá nhỏ: coi như không có hình', async () => {
    const { docKetQuaTimHinh } = await import('@/core/de/hinh-sgk');
    expect(docKetQuaTimHinh('{"coHinh": true, "trang": 99, "khung": [0,0,500,500]}', [65, 66])?.coHinh).toBe(false);
    expect(docKetQuaTimHinh('{"coHinh": true, "trang": 65, "khung": [10,10,20,20]}', [65, 66])?.coHinh).toBe(false);
    expect(docKetQuaTimHinh('{"coHinh": false, "lyDo": "Sách không có hình"}', [65])).toMatchObject({ coHinh: false, lyDo: 'Sách không có hình' });
  });

  it('đổi toạ độ thang 0–1000 sang điểm ảnh, nới lề mà không ra ngoài trang', async () => {
    const { khungTuThang } = await import('@/core/utils/cat-hinh-sgk');
    expect(khungTuThang([100, 200, 600, 700], 1000, 2000)).toEqual({ x: 100, y: 400, w: 500, h: 1000 });
    const k = khungTuThang([0, 0, 1000, 1000], 1641, 2304, 0.015);
    expect(k).toEqual({ x: 0, y: 0, w: 1641, h: 2304 });
  });

  it('lời nhắc ghi đủ số trang, câu hỏi và hình cần có', async () => {
    const { loiNhacTimHinh, HE_THONG_TIM_HINH_SGK } = await import('@/core/de/hinh-sgk');
    const t = loiNhacTimHinh({ tenMon: 'Lịch sử và Địa lí', deBai: 'Quan sát [Hình 1], vùng A là vùng nào?', luaChon: [], moTa: 'Lấy từ SGK: lược đồ tự nhiên vùng Bắc Trung Bộ, trang 66', trangs: [65, 66, 67, 68] });
    expect(t).toContain('SGK trang 65, 66, 67, 68');
    expect(t).toContain('lược đồ tự nhiên');
    expect(HE_THONG_TIM_HINH_SGK).toMatch(/Hoàng Sa, Trường Sa/);
  });
});
