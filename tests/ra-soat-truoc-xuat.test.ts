import { describe, expect, it } from 'vitest';
import { danhGiaDoiChieu, tomTatRaSoat, tongHopRaSoat, type DoiChieuRaSoat } from '@/core/de/ra-soat-truoc-xuat';

const DAT: DoiChieuRaSoat = { trongPhamVi: 'co', khopSach: 'co', dapAnDung: 'co', chepNguyenSach: 'khong' };

describe('danhGiaDoiChieu', () => {
  it('đạt khi cả bốn tiêu chí đều đúng', () => {
    expect(danhGiaDoiChieu(DAT)).toEqual({ mucDo: 'DAT', lyDo: [] });
  });

  it('cần sửa khi đáp án sai theo sách, kèm lý do', () => {
    const kq = danhGiaDoiChieu({ ...DAT, dapAnDung: 'khong' });
    expect(kq.mucDo).toBe('CAN_SUA');
    expect(kq.lyDo).toContain('Đáp án hoặc hướng dẫn chấm chưa đúng');
  });

  it('ngoài phạm vi chỉ là cần xem, không phải cần sửa', () => {
    expect(danhGiaDoiChieu({ ...DAT, trongPhamVi: 'khong' }).mucDo).toBe('CAN_XEM');
  });

  it('cần sửa khi nội dung sai kiến thức sách', () => {
    expect(danhGiaDoiChieu({ ...DAT, khopSach: 'khong' }).mucDo).toBe('CAN_SUA');
  });

  it('chưa đủ căn cứ về phạm vi nhưng đáp án đúng: chỉ báo chưa đủ căn cứ', () => {
    const kq = danhGiaDoiChieu({ ...DAT, trongPhamVi: 'khong_du_can_cu' });
    expect(kq.mucDo).toBe('CHUA_DU_CAN_CU');
    expect(kq.lyDo[0]).toMatch(/phạm vi/);
  });

  it('cần xem lại khi câu gần như chép nguyên bài tập trong sách', () => {
    const kq = danhGiaDoiChieu({ ...DAT, chepNguyenSach: 'co' });
    expect(kq.mucDo).toBe('CAN_XEM');
    expect(kq.lyDo[0]).toMatch(/chép nguyên/);
  });

  it('chưa đủ căn cứ khi AI không kết luận được và không có lỗi nào khác', () => {
    expect(danhGiaDoiChieu({ ...DAT, khopSach: 'khong_du_can_cu' }).mucDo).toBe('CHUA_DU_CAN_CU');
  });

  it('ưu tiên cần sửa hơn cần xem khi có cả hai', () => {
    expect(danhGiaDoiChieu({ ...DAT, khopSach: 'khong', chepNguyenSach: 'co' }).mucDo).toBe('CAN_SUA');
  });
});

describe('tongHopRaSoat', () => {
  it('đề đã đối chiếu hết, không lỗi: không cần xác nhận', () => {
    const tong = tongHopRaSoat([{ khoa: 'a', cau: 'Câu 1', doi: DAT }, { khoa: 'b', cau: 'Câu 2', doi: DAT }]);
    expect(tong).toMatchObject({ tong: 2, dat: 2, coCanXacNhan: false, danhSach: [] });
    expect(tomTatRaSoat(tong)).toMatch(/đều đã đối chiếu/);
  });

  it('câu chưa đối chiếu làm đề phải xác nhận lại', () => {
    const tong = tongHopRaSoat([{ khoa: 'a', cau: 'Câu 1', doi: DAT }, { khoa: 'b', cau: 'Câu 2' }]);
    expect(tong.chuaDoiChieu).toBe(1);
    expect(tong.coCanXacNhan).toBe(true);
    expect(tong.danhSach[0]).toMatchObject({ khoa: 'b', mucDo: 'CHUA_DOI_CHIEU' });
    expect(tomTatRaSoat(tong)).toMatch(/chưa đối chiếu SGK/);
  });

  it('lệch ma trận luôn là cần sửa, dù SGK đã khớp', () => {
    const tong = tongHopRaSoat([{ khoa: 'a', cau: 'Câu 1', doi: DAT, loiMatrix: ['Mức 2, đặc tả ghi Mức 1.'] }]);
    expect(tong.canSua).toBe(1);
    expect(tong.danhSach[0].lyDo).toContain('Mức 2, đặc tả ghi Mức 1.');
  });

  it('cảnh báo chất lượng nâng câu đạt lên cần xem, không chặn xuất', () => {
    const tong = tongHopRaSoat([{ khoa: 'a', cau: 'Câu 1', doi: DAT, chatLuong: ['Câu dẫn lộ đáp án'] }]);
    expect(tong.canXem).toBe(1);
    expect(tong.coCanXacNhan).toBe(true);
  });

  it('mang theo nhận xét, gợi ý và căn cứ của AI để thầy tự phán đoán', () => {
    const tong = tongHopRaSoat([{ khoa: 'a', cau: 'Câu 1', doi: { ...DAT, dapAnDung: 'khong' }, nhanXet: ['Tính lại được 1 250, không phải 1 205.'], goiY: 'Sửa đáp án C.', canCu: 'SGK tập 2 tr. 45' }]);
    expect(tong.danhSach[0]).toMatchObject({ nhanXet: ['Tính lại được 1 250, không phải 1 205.'], goiY: 'Sửa đáp án C.', canCu: 'SGK tập 2 tr. 45' });
  });

  it('đếm đúng từng nhóm khi trộn nhiều trường hợp', () => {
    const tong = tongHopRaSoat([
      { khoa: 'a', cau: 'Câu 1', doi: DAT },
      { khoa: 'b', cau: 'Câu 2', doi: { ...DAT, dapAnDung: 'khong' } },
      { khoa: 'c', cau: 'Câu 3', doi: { ...DAT, chepNguyenSach: 'co' } },
      { khoa: 'd', cau: 'Câu 4', doi: { ...DAT, khopSach: 'khong_du_can_cu' } },
      { khoa: 'e', cau: 'Câu 5' },
    ]);
    expect(tong).toMatchObject({ tong: 5, dat: 1, canSua: 1, canXem: 1, chuaDuCanCu: 1, chuaDoiChieu: 1 });
    expect(tomTatRaSoat(tong)).toMatch(/1 câu cần sửa, 1 câu cần xem lại/);
  });
});

describe('lời nhắc đối chiếu', () => {
  it('đưa phạm vi chương trình vào và không đòi câu in y trong trang sách', async () => {
    const { loiNhacDoiChieu, HE_THONG_DOI_CHIEU_SACH } = await import('@/core/chuong-trinh/sach');
    const t = loiNhacDoiChieu({ tenMon: 'Toán', dang: 'NLC', hinhThuc: 'TN', muc: 2, diem: 0.5, yccd: 'Cộng số có nhiều chữ số', baiHoc: 'Phép cộng', trangSgk: 'tr. 20', maMon: 'TOAN', ky: 'CUOI_NAM', deBai: '12 345 + 4 321 = ?' }, { sgk: 'SGK tr. 20 ...', sgv: '' }, { chuongTrinh: 'Đã học đến tuần 34: ...' });
    expect(t).toContain('PHẠM VI CHƯƠNG TRÌNH ĐÃ HỌC ĐẾN TUẦN KIỂM TRA');
    expect(t).toContain('không cần in y trong trang này');
    expect(HE_THONG_DOI_CHIEU_SACH).toMatch(/đổi số liệu, tình huống/);
  });

  it('câu đọc hiểu đối chiếu với bài đọc của đề, không dùng trang SGK', async () => {
    const { loiNhacDoiChieu, HE_THONG_DOI_CHIEU_DOC_HIEU } = await import('@/core/chuong-trinh/sach');
    const t = loiNhacDoiChieu({ tenMon: 'Tiếng Việt', dang: 'NLC', hinhThuc: 'TN', muc: 1, diem: 0.5, yccd: 'Nhận biết chi tiết', baiHoc: '', trangSgk: '', maMon: 'TIENG_VIET', ky: 'CUOI_NAM', phanTV: 'docHieu', deBai: 'Bạn nhỏ đi đâu?' }, { sgk: 'SGK tr. 99', sgv: '' }, { baiDoc: { tieuDe: 'Mùa nước nổi', noiDung: 'Bạn nhỏ theo ba đi thăm ruộng.' } });
    expect(t).toContain('BÀI ĐỌC HIỂU CỦA ĐỀ');
    expect(t).not.toContain('SGK tr. 99');
    expect(HE_THONG_DOI_CHIEU_DOC_HIEU).toMatch(/KHÔNG lấy trong SGK/);
  });
});
