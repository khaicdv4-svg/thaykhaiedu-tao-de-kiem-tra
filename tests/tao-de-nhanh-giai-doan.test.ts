import { describe, expect, it } from 'vitest';
import { GIAI_DOAN_LAM_NHANH, giaiDoanTuBuoc } from '@/core/ho-so-de/lam-nhanh';

describe('Tạo đề nhanh: các giai đoạn hiển thị', () => {
  it('có đủ 5 giai đoạn theo đúng thứ tự, đối chiếu SGK đứng trước Xem đề', () => {
    expect(GIAI_DOAN_LAM_NHANH.map((g) => g.ma)).toEqual(['MA_TRAN', 'DAC_TA', 'SOAN', 'DOI_CHIEU', 'XEM']);
  });

  it('bước lưu trong cờ chuyển đúng sang giai đoạn hiển thị', () => {
    expect(giaiDoanTuBuoc('MA_TRAN')).toBe('MA_TRAN');
    expect(giaiDoanTuBuoc('DAC_TA')).toBe('DAC_TA');
    expect(giaiDoanTuBuoc('TAO_DE')).toBe('SOAN');
  });

  it('mỗi giai đoạn có tên và lời giải thích cho người dùng', () => {
    for (const g of GIAI_DOAN_LAM_NHANH) {
      expect(g.ten.trim()).not.toBe('');
      expect(g.moTa.trim().length).toBeGreaterThan(20);
    }
  });

  it('giai đoạn đối chiếu SGK nói rõ app không tự sửa câu', () => {
    expect(GIAI_DOAN_LAM_NHANH.find((g) => g.ma === 'DOI_CHIEU')?.moTa).toMatch(/không tự sửa/);
  });
});
