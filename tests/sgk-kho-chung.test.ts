import { describe, expect, it } from 'vitest';
import { gopBaiSgk, locBaiSgkTheoTen, TOI_DA_BAI_SGK } from '@/core/chuong-trinh/sach';

const bai = (soBai: string, trangTu: number, trangDen: number, noiDung = 'Nội dung bài.') => ({ soBai, ten: `Bài ${soBai}`, trangTu, trangDen, noiDung });

describe('gopBaiSgk', () => {
  it('chỉ lấy bài giao với khoảng trang và xếp theo trang', () => {
    const t = gopBaiSgk([bai('3', 20, 22), bai('2', 17, 19), bai('9', 60, 62)], 18, 21);
    expect(t.indexOf('Bài 2')).toBeLessThan(t.indexOf('Bài 3'));
    expect(t).not.toContain('Bài 9');
    expect(t).toContain('tr. 17–19');
  });
  it('bỏ bài không có chữ và giới hạn số bài', () => {
    const nhieu = Array.from({ length: 6 }, (_, i) => bai(String(i + 1), 10, 12));
    expect(gopBaiSgk([bai('7', 10, 12, '   '), ...nhieu], 10, 12).split('[SGK ').length - 1).toBe(TOI_DA_BAI_SGK);
  });
  it('trả chuỗi rỗng khi không có bài phù hợp', () => {
    expect(gopBaiSgk([bai('1', 5, 6)], 50, 52)).toBe('');
  });
});

describe('locBaiSgkTheoTen', () => {
  const ds = [
    { soBai: '12', ten: 'Các số có nhiều chữ số', trangTu: 42, trangDen: 45, noiDung: 'Nội dung bài 12' },
    { soBai: '13', ten: 'So sánh các số có nhiều chữ số', trangTu: 46, trangDen: 48, noiDung: 'Nội dung bài 13' },
    { soBai: '14', ten: 'Làm tròn số', trangTu: 49, trangDen: 51, noiDung: '   ' },
  ];
  it('khớp theo số bài khi đặc tả ghi số bài', () => {
    const kq = locBaiSgkTheoTen(ds, 'Bài 12. Các số có nhiều chữ số');
    expect(kq).toHaveLength(1);
    expect(kq[0].soBai).toBe('12');
  });
  it('khớp theo tên bài khi không có số bài', () => {
    const kq = locBaiSgkTheoTen(ds, 'So sánh các số có nhiều chữ số');
    expect(kq).toHaveLength(1);
    expect(kq[0].soBai).toBe('13');
  });
  it('bỏ qua bài chưa có nội dung chữ', () => {
    expect(locBaiSgkTheoTen(ds, 'Bài 14. Làm tròn số')).toEqual([]);
  });
});

import { khoangTrangCuaCau, trangCanDoc, canCuSach } from '@/core/chuong-trinh/sach';
describe('Đối chiếu nguồn và đọc ảnh bổ sung', () => {
  it.each(['Tập 2, tr. 35–37', 'Tập II trang 35-37'])('phân biệt tập với trang %s', trangSgk => {
    expect(khoangTrangCuaCau({ baiHoc:'Phép chia', tuan:21, trangSgk },[])).toMatchObject({tap:2, tu:35, den:37});
  });
  it('không chọn bài trùng số nhưng khác tên', () => {
    expect(locBaiSgkTheoTen([{...bai('5',1,2),ten:'Phép nhân'}], 'Bài 5. Phép chia')).toEqual([]);
  });
  it('không lấy bài trống tên khi tìm bằng chữ', () => {
    expect(locBaiSgkTheoTen([{...bai('5',1,2),ten:''}], 'Phép chia')).toEqual([]);
  });
  it('chỉ đọc trang còn trống', () => {
    expect(trangCanDoc(2,6,10,[1,2,4,5])).toEqual([3,6]);
    expect(trangCanDoc(2,3,10,[2,3])).toEqual([]);
  });
  it.each([[0,2],[1,41],[7,6],[1,51]])('từ chối phạm vi %i–%i', (a,b) => {
    expect(()=>trangCanDoc(a,b,50,[])).toThrow();
  });
  it('không ghi nhận SGV khi đã ẩn đáp án', () => {
    const s = { sgk:'abc',sgv:'xyz',trangSgv:[9],sgvOcr:true,trangSgkCoChu:[2,4],khoang:null,thieu:[] };
    expect(canCuSach(s).join()).toContain('SGV trang 9');
    expect(canCuSach({...s,sgv:''}).join()).not.toContain('SGV');
  });
});
