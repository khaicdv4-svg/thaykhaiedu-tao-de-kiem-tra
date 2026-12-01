import { describe, expect, it } from 'vitest';
import { apDungSuaCau, chuanHoaSuaCau, danhSachCau, kiemDinhMaTranRieng, taoMaTranRiengRong } from '@/core/matrix/matrix-template';
import type { MaTranChung } from '@/types/matrix-template';

const mtc = {
  loai: 'MA_TRAN_CHUNG', ma_mon: 'KHOA_HOC', ky: 'CUOI_NAM', phien_ban: '1',
  bai_kiem_tra: [{ ma: 'KH', ten: 'Khoa học', tong_diem: 2, phan: [{ ma: 'P', ten: null, dong: [{ mach: 'Chất', noi_dung: null, yccd: ['Nêu tính chất của nước'], cau_hoi: [
    { cau: '1', y_nho: null, so_cau_tinh: 1, muc: 1, hinh_thuc: 'TN', dang: null, diem: 1 },
    { cau: '2', y_nho: null, so_cau_tinh: 1, muc: 2, hinh_thuc: 'TL', dang: null, diem: 1 },
  ] }] }] }],
} as unknown as MaTranChung;

const khoa = (so: string) => danhSachCau(mtc, {}).find((c) => c.cau.cau === so)!.khoa;
const cauSau = (sua: Parameters<typeof apDungSuaCau>[1], so: string) => danhSachCau(apDungSuaCau(mtc, sua), {}).find((c) => (c.cau.khoa_goc ?? c.cau.cau) === so)!.cau;

describe('chọn dạng trắc nghiệm ở bước ma trận', () => {
  it('câu TN nhận dạng thầy chọn', () => {
    expect(cauSau({ [khoa('1')]: { dang: 'DS' } }, '1').dang).toBe('DS');
  });

  it('đổi câu TL sang TN kèm dạng nối', () => {
    const c = cauSau({ [khoa('2')]: { hinh_thuc: 'TN', dang: 'NOI' } }, '2');
    expect(c).toMatchObject({ hinh_thuc: 'TN', dang: 'NOI' });
  });

  it('đổi sang TL thì bỏ dạng trắc nghiệm', () => {
    const sua = chuanHoaSuaCau(mtc, { [khoa('1')]: { hinh_thuc: 'TL', dang: 'DS' } });
    expect(sua[khoa('1')]).toEqual({ hinh_thuc: 'TL' });
    expect(cauSau(sua, '1').dang).toBeNull();
  });

  it('chọn lại đúng dạng của ma trận chung thì không ghi là sửa', () => {
    expect(chuanHoaSuaCau(mtc, { [khoa('1')]: { dang: null } })).toEqual({});
  });

  it('kiểm định nhắc dạng khác ma trận chung', () => {
    const mtr = { ...taoMaTranRiengRong(mtc), sua_cau: { [khoa('1')]: { dang: 'DS' as const } } };
    const kq = kiemDinhMaTranRieng(mtc, mtr);
    expect(kq.canhBao.join(' ')).toMatch(/dạng chưa ghi → Đúng \/ Sai/);
  });
});
