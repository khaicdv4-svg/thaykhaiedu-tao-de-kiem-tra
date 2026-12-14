import { describe, expect, it } from 'vitest';
import { MAU_MA_TRAN_CHUNG } from '../src/core/matrix/templates';
import { cacNhomLuaChon, danhSachCau, taoMaTranRiengRong, type LuaChon } from '../src/core/matrix/matrix-template';
import { taoDacTa } from '../src/core/dac-ta/dac-ta';
import { xepDongTheoCau } from '../src/core/dac-ta/dac-ta';
import { TRANG_THAI_CHI_DO_DUYET, soDongTraLoi, chiaDeuDapAn, lechTungCau, cauDaXong, dungLaiDe, kiemDinhDe, layNoiDung, taoDeTuDacTa, tienDoDe, trangThaiDeSauKhiSua, trangThaiDeSauKiemDinh, type DeKiemTra } from '../src/core/de/de';
import type { MaTranChung, MaTranRieng } from '../src/types/matrix-template';

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const congNghe = MAU_MA_TRAN_CHUNG.find((m) => m.ma_mon === 'LS_DL')!;

function maTranRieng(mtc: MaTranChung): MaTranRieng {
  const lc: LuaChon = {};
  for (const nhom of cacNhomLuaChon(mtc)) lc[nhom.ma] = nhom.phuong_an[0].ma;
  const mtr = taoMaTranRiengRong(mtc);
  mtr.lua_chon_da_dung = lc;
  mtr.cau_hoi = danhSachCau(mtc, lc).filter((c) => c.cau.dang !== 'VIET').map((c) => ({ khoa: c.khoa, yccd: c.dong.yccd[0] }));
  mtr.trang_thai = 'DA_XAC_NHAN';
  return mtr;
}

const dacTa = taoDacTa(congNghe, maTranRieng(congNghe), 1, { tuanKiemTra: 18 });

/** Điền đủ nội dung hợp lệ cho mọi câu. */
function dienDu(d: DeKiemTra): DeKiemTra {
  return {
    ...d,
    cau: d.cau.map((c, i) => ({
      ...c,
      deBai: `Đề bài số ${i + 1} về chủ đề khác nhau ${i * 7}`,
      luaChon: c.dang === 'NLC' ? ['Phương án một', 'Phương án hai', 'Phương án ba', 'Phương án bốn'] : c.dang === 'DS' ? c.luaChon.map((_, k) => `Ý số ${k + 1}`) : [],
      dapAn: c.dang === 'NLC' ? 'B' : c.dang === 'DS' ? 'Đ'.repeat(c.luaChon.length) : 'Đáp án viết ra',
      huongDanCham: c.hinhThuc === 'TL' ? 'Đúng mỗi ý cho điểm, trình bày đúng cho điểm.' : '',
    })),
  };
}

describe('Dựng đề từ đặc tả', () => {
  const de = taoDeTuDacTa(dacTa, 1);

  it('mỗi dòng đặc tả có một câu, thông tin lấy đúng từ đặc tả', () => {
    expect(de.cau).toHaveLength(dacTa.dong.length);
    const r = xepDongTheoCau(dacTa.dong)[0];
    expect([de.cau[0].khoa, de.cau[0].muc, de.cau[0].diem, de.cau[0].yccd]).toEqual([r.khoa, r.muc, r.diem, r.yccd]);
    expect(de.phien_ban_dac_ta).toBe(1);
  });

  it('nội dung để trống, không tự bịa; trắc nghiệm có sẵn 4 ô', () => {
    for (const c of de.cau) {
      expect(c.deBai).toBe('');
      expect(c.dapAn).toBe('');
      if (c.dang === 'NLC') expect(c.luaChon).toEqual(['', '', '', '']);
    }
    expect(tienDoDe(de).xong).toBe(0);
  });
});

describe('Kiểm định đề', () => {
  it('đề trống bị báo thiếu từng câu', () => {
    const kq = kiemDinhDe(dacTa, taoDeTuDacTa(dacTa, 1));
    expect(kq.hopLe).toBe(false);
    expect(kq.loi.some((l) => /chưa có đề bài/.test(l))).toBe(true);
  });

  it('đề điền đủ thì hợp lệ', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    const kq = kiemDinhDe(dacTa, de);
    expect(kq.loi).toEqual([]);
    expect(kq.hopLe).toBe(true);
    expect(tienDoDe(de).xong).toBe(de.cau.length);
  });

  it('bắt đáp án trắc nghiệm ngoài A–D', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    const i = de.cau.findIndex((c) => c.dang === 'NLC');
    expect(i).toBeGreaterThanOrEqual(0);
    de.cau[i].dapAn = 'E';
    expect(kiemDinhDe(dacTa, de).loi.some((l) => /A, B, C hoặc D/.test(l))).toBe(true);
    expect(cauDaXong(de.cau[i])).toBe(false);
  });

  it('bắt phương án trùng nhau', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    const i = de.cau.findIndex((c) => c.dang === 'NLC');
    de.cau[i].luaChon = ['Giống', 'giống ', 'Khác', 'Khác nữa'];
    expect(kiemDinhDe(dacTa, de).loi.some((l) => /trùng nhau/.test(l))).toBe(true);
  });

  it('bắt hai câu trùng đề bài', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    de.cau[1].deBai = de.cau[0].deBai;
    expect(kiemDinhDe(dacTa, de).loi.some((l) => /trùng đề bài/.test(l))).toBe(true);
  });

  it('bắt điểm hoặc mức không khớp đặc tả', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    de.cau[0].diem = de.cau[0].diem + 0.5;
    const kq = kiemDinhDe(dacTa, de);
    expect(kq.loi.some((l) => /không khớp đặc tả/.test(l))).toBe(true);
    expect(kq.loi.some((l) => /Tổng điểm/.test(l))).toBe(true);
  });

  it('bắt thiếu câu và thừa câu so với đặc tả', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    const bot = de.cau.slice(1);
    const kq = kiemDinhDe(dacTa, { ...de, cau: bot });
    expect(kq.loi.some((l) => /chưa có trong đề/.test(l))).toBe(true);
    const them = { ...de, cau: [...de.cau, { ...de.cau[0], khoa: 'khong/co/9' }] };
    expect(kiemDinhDe(dacTa, them).loi.some((l) => /không có trong đặc tả/.test(l))).toBe(true);
  });

  it('báo khi đề kế thừa đặc tả cũ hơn bản mới nhất', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    const kq = kiemDinhDe(dacTa, de, { phienBanDacTaMoiNhat: 2 });
    expect(kq.hopLe).toBe(false);
    expect(kq.loi[0]).toMatch(/mới hơn/);
  });

  it('cảnh báo khi đề nhắc hình mà chưa mô tả', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    de.cau[0].deBai = 'Quan sát hình dưới đây và trả lời câu hỏi sau';
    expect(kiemDinhDe(dacTa, de).canhBao.some((w) => /hình/.test(w))).toBe(true);
  });
});

describe('Dựng lại đề khi đặc tả đổi', () => {
  it('giữ nội dung câu còn khóa, báo câu mới và câu bị bỏ', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    const dacTaMoi = clone(dacTa);
    const bo = dacTaMoi.dong.pop()!;
    dacTaMoi.dong.push({ ...clone(dacTa.dong[0]), khoa: 'moi/1/1' });
    const kq = dungLaiDe(dacTaMoi, 2, de);
    expect(kq.moi).toEqual(['moi/1/1']);
    expect(kq.bo).toEqual([bo.khoa]);
    expect(kq.de.phien_ban_dac_ta).toBe(2);
    const k0 = dacTa.dong[0].khoa;
    expect(layNoiDung(kq.de)[k0].deBai).toBe(layNoiDung(de)[k0].deBai);
    expect(layNoiDung(kq.de)[k0].dapAn).toBe(layNoiDung(de)[k0].dapAn);
  });

  it('câu đổi YCCĐ hoặc mức thì bỏ nội dung cũ, soạn lại theo yêu cầu mới', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    const dacTaMoi = clone(dacTa);
    dacTaMoi.dong[0].yccd = 'Một YCCĐ hoàn toàn khác';
    const kq = dungLaiDe(dacTaMoi, 2, de);
    const k0 = dacTa.dong[0].khoa;
    expect(kq.doi).toEqual([k0]);
    expect(layNoiDung(kq.de)[k0].deBai).toBe('');
    expect(kq.de.cau.find((c) => c.khoa === k0)!.yccd).toBe('Một YCCĐ hoàn toàn khác');
    // câu khác giữ nguyên
    const k1 = dacTa.dong[1].khoa;
    expect(layNoiDung(kq.de)[k1].deBai).toBe(layNoiDung(de)[k1].deBai);
  });
});

describe('Trạng thái đề', () => {
  it('kiểm định đạt thì CAN_KIEM_TRA, lỗi thì CO_LOI; sửa sau khi sẵn sàng duyệt thì phải kiểm tra lại', () => {
    expect(trangThaiDeSauKiemDinh('BAN_NHAP', { hopLe: true, loi: [], canhBao: [] })).toBe('CAN_KIEM_TRA');
    expect(trangThaiDeSauKiemDinh('BAN_NHAP', { hopLe: false, loi: ['x'], canhBao: [] })).toBe('CO_LOI');
    expect(trangThaiDeSauKhiSua('SAN_SANG_DUYET')).toBe('CAN_KIEM_TRA_LAI');
    expect(trangThaiDeSauKhiSua('CAN_KIEM_TRA')).toBe('BAN_NHAP');
  });

  it('đề đã duyệt mà sửa thì phải kiểm tra lại; trạng thái duyệt không do trình duyệt tự đặt', () => {
    expect(trangThaiDeSauKhiSua('DA_DUYET')).toBe('CAN_KIEM_TRA_LAI');
    expect(trangThaiDeSauKiemDinh('DA_DUYET', { hopLe: false, loi: ['x'], canhBao: [] })).toBe('DA_DUYET');
    expect(TRANG_THAI_CHI_DO_DUYET).toEqual(['DA_DUYET', 'TRA_LAI']);
  });
});

describe('Thứ tự câu và số dòng chấm', () => {
  it('khung đề xếp câu theo số câu tăng dần', () => {
    const so = taoDeTuDacTa(dacTa, 1).cau.map((c) => (/^\d+$/.test(c.cau) ? Number(c.cau) : Infinity));
    expect(so).toEqual([...so].sort((a, b) => a - b));
  });
  it('Toán chừa dòng vừa đủ (đề giới hạn 3 trang); đặt tính, giải toán đủ dòng; câu vẽ, viết tên 2 dòng; bài viết 18 dòng', () => {
    const c = (diem: number, deBai = 'x', dang: 'VIET' | null = null) => ({ diem, deBai, dang });
    expect(soDongTraLoi(c(1), 'TOAN')).toBe(4);
    expect(soDongTraLoi(c(0.5), 'TOAN')).toBe(3);
    expect(soDongTraLoi(c(0.5, 'Đặt tính rồi tính'), 'KHOA_HOC')).toBe(6);
    expect(soDongTraLoi(c(0.5, 'Giải bài toán sau'), 'TOAN')).toBe(5);
    expect(soDongTraLoi(c(1.5), 'TOAN')).toBe(6);
    expect(soDongTraLoi(c(1, 'Đoạn thẳng nào song song với AB? Viết tên đoạn thẳng đó.'), 'TOAN')).toBe(2);
    expect(soDongTraLoi(c(0.5, 'Dùng ê ke vẽ đường thẳng đi qua M'), 'TOAN')).toBe(2);
    expect(soDongTraLoi(c(5, 'x', 'VIET'), 'TIENG_VIET')).toBe(18);
  });
});

describe('Tách các ý a), b), c), d) trong đề bài', () => {
  it('đặt tính 4 phép tính trên một dòng', async () => {
    const { tachYTrongDeBai } = await import('../src/core/de/de');
    const r = tachYTrongDeBai('Đặt tính rồi tính: a) 45 678 + 23 456; b) 90 000 - 34 567; c) 123 456 + 78 944; d) 500 000 - 128 349');
    expect(r?.datTinh).toBe(true);
    expect(r?.dau).toBe('Đặt tính rồi tính:');
    expect(r?.y.map((k) => k.nd)).toEqual(['45 678 + 23 456', '90 000 - 34 567', '123 456 + 78 944', '500 000 - 128 349']);
  });
  it('một ý hoặc không có ý thì không tách', async () => {
    const { tachYTrongDeBai } = await import('../src/core/de/de');
    expect(tachYTrongDeBai('Tính: a) 5 + 3')).toBeNull();
    expect(tachYTrongDeBai('Một cửa hàng có 3 tấn gạo.')).toBeNull();
  });
});

describe('Hình đi kèm câu hỏi', () => {
  const hinhOk = { ten: 'g', chuThich: 'Hình A', anh: 'data:image/png;base64,iVBORw0KGgo=', rong: 10, cao: 10 };
  it('hình hợp lệ không gây lỗi; hình sai định dạng hoặc quá nhiều thì báo lỗi', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    const sach = kiemDinhDe(dacTa, { ...de, cau: de.cau.map((c, i) => (i === 0 ? { ...c, hinh: [hinhOk] } : c)) });
    expect(sach.loi.filter((l) => /hình/.test(l))).toEqual([]);
    const xau = kiemDinhDe(dacTa, { ...de, cau: de.cau.map((c, i) => (i === 0 ? { ...c, hinh: [{ ...hinhOk, anh: 'http://x/y.png' }] } : c)) });
    expect(xau.loi.some((l) => /hình không đúng định dạng/.test(l))).toBe(true);
    const nhieu = kiemDinhDe(dacTa, { ...de, cau: de.cau.map((c, i) => (i === 0 ? { ...c, hinh: Array(7).fill(hinhOk) } : c)) });
    expect(nhieu.loi.some((l) => /tối đa 6 hình/.test(l))).toBe(true);
  });
  it('dựng lại đề giữ nguyên hình của câu', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    const co = { ...de, cau: de.cau.map((c, i) => (i === 0 ? { ...c, hinh: [hinhOk] } : c)) };
    const kq = dungLaiDe(dacTa, 2, co);
    expect(kq.de.cau.find((c) => c.khoa === de.cau[0].khoa)?.hinh).toEqual([hinhOk]);
  });
});

import { saoChepDeSangKyMoi } from '../src/core/de/de';
describe('làm đề mới từ đề đã duyệt', () => {
  it('chép câu trùng mã, hình thức, dạng; câu khác để trống; không chép bài đọc', () => {
    const goc = taoDeTuDacTa(dacTa, 1);
    goc.cau = goc.cau.map((c, i) => ({ ...c, deBai: `Đề ${i}`, dapAn: c.dang === 'NLC' ? 'B' : c.dapAn }));
    const dich = { ...dacTa, dong: dacTa.dong.map((r, i) => (i === 0 ? { ...r, hinhThuc: r.hinhThuc === 'TN' ? ('TL' as const) : ('TN' as const) } : r)) };
    const kq = saoChepDeSangKyMoi(dich, 2, goc);
    expect(kq.trong).toHaveLength(1);
    expect(kq.daChep.length).toBe(dacTa.dong.length - 1);
    expect(kq.de.phien_ban_dac_ta).toBe(2);
    const daChepCau = kq.de.cau.find((c) => c.khoa === kq.daChep[0])!;
    expect(daChepCau.deBai.startsWith('Đề ')).toBe(true);
    expect(kq.de.cau.find((c) => c.khoa === kq.trong[0])!.deBai).toBe('');
  });
});

describe('Kiểm định đề Tiếng Việt theo phần', () => {
  const tv = MAU_MA_TRAN_CHUNG.find((m) => m.ma_mon === 'TIENG_VIET' && m.ky_kiem_tra === 'CUOI_HK1')!;
  const mtrTV = maTranRieng(tv);
  mtrTV.cau_hoi = danhSachCau(tv, mtrTV.lua_chon_da_dung).map((c) => ({ khoa: c.khoa, yccd: c.dong.yccd[0] }));
  const dtTV = taoDacTa(tv, mtrTV, 1, { tuanKiemTra: 18 });
  const deDu = dienDu(taoDeTuDacTa(dtTV, 1));
  // Phần Viết còn trống, như lúc mới soạn xong Phần 1
  const deDocXong = { ...deDu, cau: deDu.cau.map((c) => (c.khoa.startsWith('viet/') ? { ...c, deBai: '', huongDanCham: '' } : c)) };

  it('không đòi tổng 10 cho cả đề Tiếng Việt (Đọc và Viết là hai bài)', () => {
    const kq = kiemDinhDe(dtTV, deDu);
    expect(kq.loi.some((l) => /Tổng điểm/.test(l))).toBe(false);
  });

  it('đang ở Phần 1 Đọc hiểu: không báo lỗi của Viết và Đọc thành tiếng', () => {
    const kq = kiemDinhDe(dtTV, deDocXong, { phan: 'docHieu' });
    expect(kq.loi.some((l) => /Viết|thành tiếng|Tổng điểm/.test(l))).toBe(false);
    expect(kiemDinhDe(dtTV, deDocXong).loi.some((l) => /Viết: chưa có đề bài/.test(l))).toBe(true);
  });
});

describe('Đáp án trắc nghiệm luôn có chữ cái', () => {
  const c = (dapAn: string) => ({ khoa: 'x/1', cau: '1', yNho: null, muc: 1, hinhThuc: 'TN', dang: null, diem: 0.5, yccd: '', deBai: 'Góc bé hơn góc vuông là góc nào?', luaChon: ['Góc nhọn', 'Góc tù', 'Góc bẹt', 'Góc vuông'], dapAn, huongDanCham: '', ghiChuHinh: '' }) as DeKiemTra['cau'][number];
  it('đáp án lưu bằng nội dung hoặc chữ cái đều hiện "A. Góc nhọn"', async () => {
    const { dapAnHienThi } = await import('../src/core/de/de');
    expect(dapAnHienThi(c('Góc nhọn'))).toBe('A. Góc nhọn');
    expect(dapAnHienThi(c('A'))).toBe('A. Góc nhọn');
    expect(dapAnHienThi(c('A. Góc nhọn'))).toBe('A. Góc nhọn');
  });
});

describe('Dựng lại đề khi đặc tả chỉ đổi yêu cầu hình (02/12/2026)', () => {
  const hinhCu = { ten: 'h', chuThich: '', anh: 'data:image/png;base64,AAAA', rong: 100, cao: 80 };

  it('đổi mô tả hình: giữ chữ, bỏ hình cũ, báo trong doiHinh', () => {
    const dacTaHinh = clone(dacTa);
    dacTaHinh.dong[0].hinhKem = 'MINH_HOA';
    dacTaHinh.dong[0].moTaHinh = 'Bốn góc A, B, C, D';
    const de = dienDu(taoDeTuDacTa(dacTaHinh, 1));
    const co = { ...de, cau: de.cau.map((c) => (c.khoa === dacTaHinh.dong[0].khoa ? { ...c, hinh: [hinhCu] } : c)) };
    const dacTaMoi = clone(dacTaHinh);
    dacTaMoi.dong[0].moTaHinh = 'Bốn góc, chỉ góc C là góc tù, nhãn đặt ở đỉnh';
    const kq = dungLaiDe(dacTaMoi, 2, co);
    const k0 = dacTaHinh.dong[0].khoa;
    expect(kq.doiHinh).toEqual([k0]);
    expect(kq.doi).toEqual([]);
    const cauMoi = kq.de.cau.find((c) => c.khoa === k0)!;
    expect(cauMoi.deBai).toBe(co.cau.find((c) => c.khoa === k0)!.deBai);
    expect(cauMoi.hinh).toEqual([]);
    expect(cauMoi.yeuCauHinh?.moTa).toBe('Bốn góc, chỉ góc C là góc tù, nhãn đặt ở đỉnh');
  });

  it('hình không đổi thì không báo, giữ nguyên hình', () => {
    const dacTaHinh = clone(dacTa);
    dacTaHinh.dong[0].hinhKem = 'MINH_HOA';
    dacTaHinh.dong[0].moTaHinh = 'Bốn góc';
    const de = dienDu(taoDeTuDacTa(dacTaHinh, 1));
    const co = { ...de, cau: de.cau.map((c) => (c.khoa === dacTaHinh.dong[0].khoa ? { ...c, hinh: [hinhCu] } : c)) };
    const kq = dungLaiDe(clone(dacTaHinh), 2, co);
    expect(kq.doiHinh).toEqual([]);
    expect(kq.de.cau.find((c) => c.khoa === dacTaHinh.dong[0].khoa)!.hinh).toEqual([hinhCu]);
  });
});

describe('Kiểm định theo khối từ đặc tả đến rà soát đề', () => {
  it.each([1, 2, 3, 4, 5])('lớp %i dùng cùng số phương án ở mọi bước', (lop) => {
    const so = lop <= 3 ? 3 : 4;
    const trong = taoDeTuDacTa(dacTa, 1, {}, undefined, lop);
    expect(trong.cau.find(c => c.dang === 'NLC')!.luaChon).toHaveLength(so);
    const de = dienDu(trong);
    for (const c of de.cau) if (c.dang === 'NLC') c.luaChon = c.luaChon.slice(0, so);
    expect(kiemDinhDe(dacTa, de, { lop }).loi).toEqual([]);
    expect(lechTungCau(dacTa, de, lop)).toEqual({});
    expect(tienDoDe(de, lop).xong).toBe(tienDoDe(de, lop).tong);
    expect(kiemDinhDe(dacTa, de, { lop: so === 3 ? 4 : 3 }).hopLe).toBe(false);
  });
  it('phát hiện YCCĐ lệch ngay cả khi điểm và mức vẫn đúng', () => {
    const de = dienDu(taoDeTuDacTa(dacTa, 1));
    de.cau[0].yccd = 'Nội dung khác';
    expect(kiemDinhDe(dacTa, de).loi.join()).toMatch(/yêu cầu cần đạt/);
    expect(lechTungCau(dacTa, de)[de.cau[0].khoa].join()).toMatch(/Yêu cầu cần đạt/);
  });
});

it('đảo ba lựa chọn vẫn giữ đáp án và không sinh phương án D', () => {
  const mau = dienDu(taoDeTuDacTa(dacTa, 1)).cau.find(c => c.dang === 'NLC')!;
  const cau = Array.from({ length: 6 }, (_, i) => ({ ...mau, khoa: String(i), cau: String(i+1), luaChon: ['Sai', 'Đúng', 'Khác'], dapAn: 'B' }));
  const doi = chiaDeuDapAn(cau);
  expect(doi.size).toBeGreaterThan(0);
  for (const c of doi.values()) {
    expect(c.luaChon).toHaveLength(3);
    expect(c.luaChon['ABC'.indexOf(c.dapAn)]).toBe('Đúng');
  }
});

describe('Rà soát trước khi gửi duyệt và xuất Word', () => {
  const tao = () => dienDu(taoDeTuDacTa(dacTa, 1));
  it('phân biệt thiếu tuần với bài vượt phạm vi', () => {
    const dt = clone(dacTa);
    const de = tao();
    expect(kiemDinhDe(dt, de).canhBao.join()).toContain('Chưa đủ dữ liệu tuần');
    dt.dong[0].tuan = 19;
    expect(kiemDinhDe(dt, de).loi.join()).toContain('sau tuần kiểm tra 18');
    expect(lechTungCau(dt, de)[dt.dong[0].khoa].join()).toContain('tuần 19');
    dt.dong[0].tuan = 18;
    expect(kiemDinhDe(dt, de).hopLe).toBe(true);
  });
  it('phát hiện trùng khóa trong đặc tả', () => {
    const dt = clone(dacTa);
    dt.dong.push(dt.dong[0]);
    expect(kiemDinhDe(dt, tao()).loi.join()).toContain('trùng khóa');
  });
  it.each([{ cau: '99' }, { yNho: ['b', 'a'] }])('kiểm tra nhãn câu và các ý %j', thay => {
    const de = tao();
    Object.assign(de.cau[0], thay);
    expect(kiemDinhDe(dacTa, de).loi.join()).toContain('thứ tự các ý');
    expect(lechTungCau(dacTa, de)[de.cau[0].khoa].join()).toContain('thứ tự các ý');
  });
  it('nhắc giáo viên khi đáp án khác hướng dẫn hoặc lộ trong đề', () => {
    const de = tao();
    const c = de.cau.find(x => x.dang === 'NLC')!;
    c.huongDanCham = 'Chọn A.';
    c.deBai += '\nĐáp án: B';
    const kq = kiemDinhDe(dacTa, de);
    expect(kq.canhBao.join()).toContain('nhưng đáp án là B');
    expect(kq.canhBao.join()).toContain('bản dành cho học sinh');
    c.huongDanCham = 'Đáp án đúng: B';
    expect(kiemDinhDe(dacTa, de).canhBao.join()).not.toContain('nhưng đáp án');
  });
  it('đưa lỗi cộng điểm vào đúng câu', () => {
    const de = tao();
    const c = de.cau.find(x => x.hinhThuc === 'TL')!;
    Object.assign(c, { diem: 1, deBai: 'Em hãy nêu.', huongDanCham: 'Nêu đúng ý chính: 0,5 điểm.' });
    expect(lechTungCau(dacTa, de)[c.khoa].join()).toContain('tổng điểm theo hướng dẫn');
    c.huongDanCham = '';
    expect(kiemDinhDe(dacTa, de).canhBao.join()).toContain('chưa có hướng dẫn chấm');
  });
});
