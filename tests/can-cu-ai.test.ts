import { describe, expect, it } from 'vitest';
import { docKetQuaDoiChieu, gioiHanTheoNguon } from '@/core/chuong-trinh/sach';
import { tongHopRaSoat } from '@/core/de/ra-soat-truoc-xuat';

const dat = { trongPhamVi: 'co', khopSach: 'co', dapAnDung: 'co', chepNguyenSach: 'khong' };
function thu(d = dat, sgk = 'Trang 7', sgv = '', doc = false) {
  const doi = gioiHanTheoNguon(docKetQuaDoiChieu(JSON.stringify(d))!, { sgk, sgv }, doc);
  return tongHopRaSoat([{ khoa: '1', cau: 'Câu 1', doi }]);
}

describe('Kiểm tra bằng chứng từ AI trước khi xuất', () => {
  it.each(Object.keys(dat))('không báo đạt khi giá trị %s lạ', (key) => {
    expect(thu({ ...dat, [key]: 'unknown' })).toMatchObject({ dat: 0, chuaDuCanCu: 1, coCanXacNhan: true });
  });
  it('chỉ có PPCT', () => expect(thu(dat, '  ').chuaDuCanCu).toBe(1));
  it('SGV không chứng minh trùng SGK', () => expect(thu(dat, '', 'SGV').chuaDuCanCu).toBe(1));
  it('đọc hiểu dùng bài đọc', () => expect(thu(dat, '', '', true).dat).toBe(1));
  it('vẫn ưu tiên lỗi đáp án và nêu thiếu nguồn', () => {
    const r = thu({ ...dat, dapAnDung: 'khong' }, '');
    expect(r.canSua).toBe(1);
    expect(r.danhSach[0].lyDo).toHaveLength(2);
  });
});

import { heThongTheoLop, loiNlcAI } from '@/core/de/kiem-tra-nlc-ai';
import { HE_THONG_SOAN_CAU_TU_SACH, HE_THONG_SOAN_NHIEU_CAU, HE_THONG_VIET_LAI_CAU } from '@/core/chuong-trinh/sach';

it.each([1, 2, 3, 4, 5])('kiểm tra câu do AI soạn cho lớp %i', (lop) => {
  const so = lop < 4 ? 3 : 4;
  for (const mau of [HE_THONG_SOAN_CAU_TU_SACH, HE_THONG_SOAN_NHIEU_CAU, HE_THONG_VIET_LAI_CAU]) {
    expect(heThongTheoLop(mau, lop)).toContain(`${so} phương án`);
  }
  const luaChon = ['Một', 'Hai', 'Ba', 'Bốn'].slice(0, so);
  expect(loiNlcAI({ luaChon, dapAn: 'B' }, lop)).toBeNull();
  expect(loiNlcAI({ luaChon, dapAn: lop < 4 ? 'D' : 'E' }, lop)).toBeTruthy();
  luaChon[0] = ' HAI ';
  expect(loiNlcAI({ luaChon, dapAn: 'B' }, lop)).toBeTruthy();
});
