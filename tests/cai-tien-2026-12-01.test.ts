import { describe, expect, it } from 'vitest';
import { MAU_MA_TRAN_CHUNG } from '@/core/matrix/templates';
import { danhSachCau, ganSanYccdDuyNhat, goiYYccdChoCauTrong, kiemDinhMaTranRieng, laManhYccd, taoMaTranRiengRong } from '@/core/matrix/matrix-template';
import { canhBaoPhanBoDapAn, chuCaiDapAnTN } from '@/core/de/de';
import { docCoTuChuoi } from '@/core/ho-so-de/lam-nhanh';
import type { MaTranChung } from '@/types/matrix-template';

describe('Gợi ý YCCĐ cho câu còn trống', () => {
  for (const mtc of MAU_MA_TRAN_CHUNG.filter((m) => m.ma_mon !== 'TIENG_VIET')) {
    it(`${mtc.ma_mon}: mọi câu có YCCĐ, ma trận riêng hợp lệ`, () => {
      const { mtr, soCau } = goiYYccdChoCauTrong(mtc, ganSanYccdDuyNhat(mtc, taoMaTranRiengRong(mtc)));
      expect(soCau).toBeGreaterThanOrEqual(0);
      expect(kiemDinhMaTranRieng(mtc, mtr).loi.filter((l) => /chưa chọn YCCĐ/.test(l))).toEqual([]);
    });
  }

  it('rải đều: hai câu cùng dòng nhận hai YCCĐ khác nhau', () => {
    const mtc = MAU_MA_TRAN_CHUNG.find((m) => m.ma_mon === 'KHOA_HOC')!;
    const { mtr } = goiYYccdChoCauTrong(mtc, taoMaTranRiengRong(mtc));
    const theoDong = new Map<string, string[]>();
    for (const c of danhSachCau(mtc, {})) {
      const y = mtr.cau_hoi.find((x) => x.khoa === c.khoa)?.yccd;
      const k = `${c.dong.mach}|${c.dong.noi_dung}`;
      if (y && c.dong.yccd.length >= 2) theoDong.set(k, [...(theoDong.get(k) ?? []), y]);
    }
    for (const ds of theoDong.values()) if (ds.length === 2) expect(new Set(ds).size).toBe(2);
  });

  it('giữ YCCĐ thầy cô đã chọn, không gợi ý mảnh YCCĐ bị ngắt dòng', () => {
    const mtc: MaTranChung = JSON.parse(JSON.stringify(MAU_MA_TRAN_CHUNG.find((m) => m.ma_mon === 'TOAN')!));
    const dong = mtc.bai_kiem_tra[0].phan[0].dong![0];
    dong.yccd = ['thông dụng', ...dong.yccd];
    const c0 = danhSachCau(mtc, {})[0];
    const daChon = { ...taoMaTranRiengRong(mtc), cau_hoi: [{ khoa: c0.khoa, yccd: dong.yccd[dong.yccd.length - 1] }] };
    const { mtr } = goiYYccdChoCauTrong(mtc, daChon);
    expect(mtr.cau_hoi.find((x) => x.khoa === c0.khoa)?.yccd).toBe(dong.yccd[dong.yccd.length - 1]);
    expect(mtr.cau_hoi.some((x) => x.yccd === 'thông dụng')).toBe(false);
    expect(laManhYccd('liệu)')).toBe(true);
    expect(laManhYccd('Đọc, viết được')).toBe(false);
  });

  it('YCCĐ lấy từ Kho chương trình thì không tự gợi ý', () => {
    const mtc = MAU_MA_TRAN_CHUNG.find((m) => m.ma_mon === 'TOAN')!;
    expect(goiYYccdChoCauTrong(mtc, { ...taoMaTranRiengRong(mtc), nguon_yccd: 'CHUONG_TRINH' }).soCau).toBe(0);
  });
});

describe('Đáp án trắc nghiệm AI ghi bằng chữ', () => {
  const pa = ['8 000', '80 000', '800 000', '8 000 000'];
  const c = (dapAn: string) => ({ dapAn, luaChon: pa, dang: null, hinhThuc: 'TN' as const });
  it('đổi về chữ cái', () => {
    expect(chuCaiDapAnTN(c('C'))).toBe('C');
    expect(chuCaiDapAnTN(c('C. 800 000'))).toBe('C');
    expect(chuCaiDapAnTN(c('800 000'))).toBe('C');
    expect(chuCaiDapAnTN(c('Tám trăm nghìn (phương án thứ ba)'))).toBe('C');
    expect(chuCaiDapAnTN(c('không rõ'))).toBeNull();
    expect(chuCaiDapAnTN({ dapAn: 'ĐSĐS', luaChon: ['a', 'b', 'c', 'd'], dang: 'DS', hinhThuc: 'TN' })).toBeNull();
  });
  it('cảnh báo đáp án dồn một chữ', () => {
    const tn = (cau: string, d: string) => ({ cau, dapAn: d, luaChon: pa, dang: null, hinhThuc: 'TN' as const });
    expect(canhBaoPhanBoDapAn([tn('1', 'A'), tn('2', 'A'), tn('3', 'A'), tn('4', 'C'), tn('5', 'C')])).toMatch(/Câu 1, 2, 3 cùng là A/);
    expect(canhBaoPhanBoDapAn([tn('1', 'B'), tn('2', 'C'), tn('3', 'C'), tn('4', 'B'), tn('5', 'A'), tn('6', 'C')])).toBeNull();
  });
});

describe('Cờ tạo đề nhanh', () => {
  it('đọc cờ hợp lệ, bỏ cờ hết hạn hoặc sai', () => {
    const now = 1_000_000_000;
    expect(docCoTuChuoi(JSON.stringify({ buoc: 'DAC_TA', batDau: now - 1000 }), now)?.buoc).toBe('DAC_TA');
    expect(docCoTuChuoi(JSON.stringify({ buoc: 'DAC_TA', batDau: now - 31 * 60 * 1000 }), now)).toBeNull();
    expect(docCoTuChuoi('{"buoc":"KHAC","batDau":1}', now)).toBeNull();
    expect(docCoTuChuoi('rác', now)).toBeNull();
  });
});

describe('Nhận ra đề bài có hình, bảng đi kèm', () => {
  it('"mô hình", "địa hình" không tính là hình đi kèm', async () => {
    const { nhacHinhHoacBang } = await import('@/core/de/de');
    expect(nhacHinhHoacBang('Chi tiết nào thuộc bộ lắp ghép mô hình kĩ thuật?')).toBe(false);
    expect(nhacHinhHoacBang('Địa hình vùng Tây Nguyên có đặc điểm gì?')).toBe(false);
    expect(nhacHinhHoacBang('Quan sát hình dưới đây và cho biết...')).toBe(true);
    expect(nhacHinhHoacBang('Dựa vào bảng số liệu, em hãy...')).toBe(true);
    expect(nhacHinhHoacBang('Quan sát lược đồ, em hãy...')).toBe(true);
  });
});

describe('Đọc điểm hướng dẫn chấm AI viết thành một đoạn (đề Công nghệ chạy thử)', () => {
  it('tách câu, không cộng dòng mức bộ phận, bỏ điểm trừ, hiểu "mỗi … tối đa N"', async () => {
    const { phanTichDiemHuongDan } = await import('@/core/de/de');
    const ds = [
      'Sắp xếp đúng thứ tự cả ba việc: 0,5 điểm. Sắp xếp sai thứ tự: 0 điểm phần này. Nêu đúng chi tiết chính của ít nhất hai trong ba việc: 0,5 điểm. Nêu đúng chi tiết của một việc: 0 điểm phần này.',
      'Nêu được cách sửa đúng: 0,5 điểm. Nêu được việc đặt thử lại: 0,5 điểm. Học sinh chỉ nêu một trong hai ý thì được 0,5 điểm. Trả lời sai: 0 điểm.',
      'Tổng 1 điểm. Việc 1 (lắp chân): 0,5 điểm. Việc 2 (hoàn thiện): 0,5 điểm. Làm đúng nội dung nhưng sai thứ tự hai việc: trừ 0,5 điểm.',
      'Tổng 1 điểm. Mỗi đặc điểm đúng được 0,5 điểm, tối đa 2 đặc điểm. Học sinh chỉ nêu đúng 1 đặc điểm được 0,5 điểm.',
    ];
    for (const h of ds) expect(phanTichDiemHuongDan('Em hãy nêu.', h, 1)?.trangThai).toBe('HOP_LE');
    expect(phanTichDiemHuongDan('Em hãy nêu.', 'Nêu đúng ý chính: 0,5 điểm.', 1)?.trangThai).toBe('MAU_THUAN');
  });
});
