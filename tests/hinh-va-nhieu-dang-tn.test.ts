import { describe, expect, it } from 'vitest';
import { Packer } from 'docx';
import { quyetDinhHinhTheoNguCanh } from '@/core/de/quyet-dinh-hinh';
import {
  daoPhuongAnCau,
  gomNhomTracNghiem,
  kiemDinhDe,
  kiemTraXungDotGomNhom,
  nhanLuaChonTheoLop,
  taoDeTuDacTa,
  type CauDe,
  type DeKiemTra,
} from '@/core/de/de';
import { dungTaiLieuDe, uocLuongDanTrangDe } from '@/core/de/xuat-word';
import { MAU_MA_TRAN_CHUNG } from '@/core/matrix/templates';
import { cacNhomLuaChon, danhSachCau, taoMaTranRiengRong, type LuaChon } from '@/core/matrix/matrix-template';
import { taoDacTa } from '@/core/dac-ta/dac-ta';
import { docTepTrongZip } from '@/core/utils/docx-text';

const ANH_MAU = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function taoCau(p: Partial<CauDe> & { cau: string }): CauDe {
  return {
    khoa: `chinh/p1/${p.cau}`,
    yNho: null,
    muc: 1,
    hinhThuc: 'TN',
    dang: 'NLC',
    diem: 1,
    yccd: 'YCCĐ mẫu',
    deBai: `Đề bài câu ${p.cau}`,
    luaChon: ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'],
    dapAn: 'A',
    huongDanCham: '',
    ghiChuHinh: '',
    ...p,
  };
}

describe('I. Quyết định hình theo ngữ cảnh & kiểm định hình bắt buộc/hỗ trợ', () => {
  it('phân biệt hình bắt buộc, hình hỗ trợ và câu chữ đủ rõ', () => {
    const batBuoc = quyetDinhHinhTheoNguCanh({
      lop: 4,
      maMon: 'CONG_NGHE',
      yccd: 'Quan sát hai dụng cụ A và B, chọn dụng cụ thích hợp để xúc giá thể',
      muc: 1,
    });
    expect(batBuoc.vaiTro).toBe('BAT_BUOC');

    const duRo = quyetDinhHinhTheoNguCanh({
      lop: 4,
      maMon: 'CONG_NGHE',
      yccd: 'Nêu hai lợi ích của hoa, cây cảnh',
      muc: 1,
    });
    expect(duRo.vaiTro).toBe('KHONG');

    const canhBaoTrinhTu = quyetDinhHinhTheoNguCanh({
      lop: 4,
      maMon: 'CONG_NGHE',
      yccd: 'Sắp xếp trình tự quy trình gieo hạt',
      muc: 2,
      dang: 'SAP_XEP',
      hinhKem: 'SO_DO',
    });
    expect(canhBaoTrinhTu.canhBaoLoDapAn).toBeTruthy();
  });

  it('chặn khi thiếu hình bắt buộc nhưng cho phép bỏ hình hỗ trợ', () => {
    const mtc = MAU_MA_TRAN_CHUNG.find((m) => m.ma_mon === 'CONG_NGHE')!;
    const lc: LuaChon = {};
    for (const nhom of cacNhomLuaChon(mtc)) lc[nhom.ma] = nhom.phuong_an[0].ma;
    const mtr = taoMaTranRiengRong(mtc);
    mtr.lua_chon_da_dung = lc;
    mtr.cau_hoi = danhSachCau(mtc, lc).map((c) => ({ khoa: c.khoa, yccd: c.dong.yccd[0] }));
    mtr.trang_thai = 'DA_XAC_NHAN';
    const dt = taoDacTa(mtc, mtr, 1, { tuanKiemTra: 17 });
    dt.dong[0].hinhKem = 'MINH_HOA';
    dt.dong[0].vaiTroHinh = 'BAT_BUOC';
    dt.dong[1].hinhKem = 'MINH_HOA';
    dt.dong[1].vaiTroHinh = 'HO_TRO';

    const de = taoDeTuDacTa(dt, 1, {}, undefined, 4);
    de.cau = de.cau.map((c) => ({
      ...c,
      deBai: `Nội dung ${c.cau}`,
      luaChon: c.dang === 'NLC' ? ['A1', 'B1', 'C1', 'D1'] : c.luaChon,
      dapAn: c.dang === 'NLC' ? 'A' : 'Đáp án mẫu',
      huongDanCham: c.hinhThuc === 'TL' ? 'Nêu đúng (1 điểm)' : '',
    }));

    const kqThieu = kiemDinhDe(dt, de, { lop: 4 });
    expect(kqThieu.hopLe).toBe(false);
    expect(kqThieu.loi.some((x) => x.includes('hình là dữ kiện bắt buộc'))).toBe(true);
    expect(kqThieu.loi.some((x) => x.includes('Câu 2') && x.includes('hình'))).toBe(false);
  });
});

describe('II. Quy tắc A-C (lớp 1-3) vs A-D (lớp 4-5), nhiều dạng TN và gom nhóm', () => {
  it('áp dụng đúng 3 phương án A-C cho lớp 3 và 4 phương án A-D cho lớp 4-5, phát hiện khi xóa 1 phương án', () => {
    expect(nhanLuaChonTheoLop(3)).toEqual(['A', 'B', 'C']);
    expect(nhanLuaChonTheoLop(4)).toEqual(['A', 'B', 'C', 'D']);

    const mtc = MAU_MA_TRAN_CHUNG.find((m) => m.ma_mon === 'CONG_NGHE')!;
    const lc: LuaChon = {};
    for (const nhom of cacNhomLuaChon(mtc)) lc[nhom.ma] = nhom.phuong_an[0].ma;
    const mtr = taoMaTranRiengRong(mtc);
    mtr.lua_chon_da_dung = lc;
    mtr.cau_hoi = danhSachCau(mtc, lc).map((c) => ({ khoa: c.khoa, yccd: c.dong.yccd[0] }));
    mtr.trang_thai = 'DA_XAC_NHAN';
    const dt = taoDacTa(mtc, mtr, 1, { tuanKiemTra: 17 });
    const de = taoDeTuDacTa(dt, 1, {}, undefined, 4);
    de.cau = de.cau.map((c) => ({
      ...c,
      deBai: `Nội dung ${c.cau}`,
      luaChon: c.dang === 'NLC' ? ['PA1', 'PA2', 'PA3', 'PA4'] : c.luaChon,
      dapAn: c.dang === 'NLC' ? 'A' : 'Đáp án mẫu',
      huongDanCham: c.hinhThuc === 'TL' ? 'Nêu đúng (1 điểm)' : '',
    }));

    // Xóa 1 phương án ở câu NLC đầu tiên của đề lớp 4
    const cauNlc = de.cau.find((c) => c.hinhThuc === 'TN')!;
    cauNlc.dang = 'NLC';
    cauNlc.luaChon = ['PA1', 'PA2', 'PA3', ''];
    cauNlc.dapAn = 'A';
    const dtTest = { ...dt, dong: dt.dong.map((d) => (d.khoa === cauNlc.khoa ? { ...d, dang: 'NLC' as const } : d)) };
    const kq4 = kiemDinhDe(dtTest, de, { lop: 4 });
    expect(kq4.hopLe).toBe(false);
    expect(kq4.loi.some((x) => x.includes(`Câu ${cauNlc.cau} – lớp 4 hiện có 3 phương án; cần đủ A, B, C, D.`))).toBe(true);

    // Chưa xác định khối lớp
    const kqThieuLop = kiemDinhDe(dt, de, { lop: null });
    expect(kqThieuLop.loi.some((x) => x.includes('Chưa xác định khối lớp'))).toBe(true);
  });

  it('gom nhóm nhiều dạng trắc nghiệm (NLC, NOI, SAP_XEP), giữ lời dẫn, phát hiện xung đột vị trí và cập nhật đáp án khi đảo phương án', async () => {
    const c1 = taoCau({ cau: '1', khoa: 'p1/1', dang: 'NLC', dapAn: 'B' });
    const c2 = taoCau({ cau: '2', khoa: 'p1/2', dang: 'NOI', luaChon: ['Bình tưới :: Tưới nước', 'Xẻng nhỏ :: Xúc đất'], dapAn: '1-a, 2-b' });
    const c3 = taoCau({ cau: '3', khoa: 'p1/3', dang: 'NLC', dapAn: 'A' });
    const c4 = taoCau({ cau: '4', khoa: 'p1/4', dang: 'SAP_XEP', luaChon: ['Cho giá thể vào chậu', 'Tưới nước', 'Gieo hạt'], dapAn: '1 -> 3 -> 2' });

    const xungDot = kiemTraXungDotGomNhom([c1, c2, c3, c4]);
    expect(xungDot).toContain('đổi thứ tự hiển thị');

    const nhom = gomNhomTracNghiem([c1, c2, c3, c4]);
    expect(nhom.map((g) => g.dang)).toEqual(['NLC', 'NOI', 'SAP_XEP']);
    expect(nhom[0].cau.map((c) => c.khoa)).toEqual(['p1/1', 'p1/3']);

    // Đảo phương án câu 1 (B đang ở index 1 -> chuyển lên index 0)
    const daDao = daoPhuongAnCau(c1, [1, 0, 2, 3]);
    expect(daDao.dapAn).toBe('A');
    expect(daDao.luaChon[0]).toBe('Phương án B');

    const de: DeKiemTra = { loai: 'DE', ma_mon: 'CONG_NGHE', ky_kiem_tra: 'CUOI_HK1', phien_ban_dac_ta: 1, cau: [c1, c2, c3, c4] };
    const buf = new Uint8Array(await Packer.toBuffer(dungTaiLieuDe({ tenTruong: 'TRƯỜNG TH', tieuDeKy: 'KIỂM TRA', tenMon: 'CÔNG NGHỆ', thoiGianPhut: 35, lop: 4 }, de)));
    const xml = new TextDecoder().decode((await docTepTrongZip(buf.buffer, 'word/document.xml')) ?? new Uint8Array());
    expect(xml).toContain('Khoanh vào chữ cái trước đáp án đúng.');
    expect(xml).toContain('Nối mỗi nội dung ở cột A với nội dung phù hợp ở cột B.');
    expect(xml).toContain('Ghi số thứ tự vào ô để sắp xếp các bước cho đúng.');
  });
});

describe('III. Tách Đáp án tham khảo và Hướng dẫn chấm (Câu 9, Câu 10) + 2 trang Công nghệ có hình', () => {
  it('hiển thị đủ cả Đáp án tham khảo và Hướng dẫn chấm cho câu 9, câu 10 trong Word và giữ đúng 2 trang học sinh', async () => {
    const de: DeKiemTra = {
      loai: 'DE',
      ma_mon: 'CONG_NGHE',
      ky_kiem_tra: 'CUOI_HK1',
      phien_ban_dac_ta: 1,
      cau: [
        taoCau({
          cau: '1',
          deBai: 'Quan sát hai dụng cụ A và B dưới đây, chọn dụng cụ thích hợp để xúc giá thể.\n[Hình 1]',
          hinh: [{ ten: 'dung-cu.png', chuThich: 'Dụng cụ A và B', anh: ANH_MAU, rong: 180, cao: 90 }],
          yeuCauHinh: { kieu: 'MINH_HOA', moTa: 'Dụng cụ A và B', vaiTro: 'BAT_BUOC' },
        }),
        taoCau({ cau: '2' }),
        taoCau({ cau: '3' }),
        taoCau({ cau: '4' }),
        taoCau({ cau: '5' }),
        taoCau({ cau: '6', hinhThuc: 'TL', dang: 'TLN', dapAn: 'Trang trí lớp học; làm sạch không khí.', huongDanCham: 'Mỗi ý đúng: 0,5 điểm' }),
        taoCau({ cau: '7', hinhThuc: 'TL', dang: 'TLN', dapAn: 'Chậu nhựa nhẹ, chậu xi măng nặng.', huongDanCham: 'Nêu đúng mỗi chậu: 0,5 điểm' }),
        taoCau({ cau: '8', hinhThuc: 'TL', dang: 'TLN', dapAn: 'Bình tưới – tưới nước; xẻng nhỏ – xúc đất; găng tay – bảo vệ tay.', huongDanCham: 'Mỗi cặp đúng 0,3–0,4 điểm (tối đa 1 điểm)' }),
        taoCau({
          cau: '9',
          hinhThuc: 'TL',
          dang: 'TLN',
          deBai: 'Em hãy trình bày các bước gieo hạt hoa vào chậu.',
          dapAn: '(1) Chuẩn bị hạt giống, chậu, giá thể và dụng cụ gieo hạt.\n(2) Cho giá thể vào chậu.\n(3) Gieo hạt rồi phủ giá thể lên hạt.\n(4) Tưới nước nhẹ lên bề mặt giá thể.',
          huongDanCham: 'Mỗi bước đúng nội dung và đúng thứ tự được 0,25 điểm, tối đa 1 điểm.',
        }),
        taoCau({
          cau: '10',
          hinhThuc: 'TL',
          dang: 'TLN',
          deBai: 'Hãy nêu một biện pháp phù hợp để chăm sóc chậu hoa đang để ở góc tối.',
          dapAn: 'Em sẽ chuyển chậu hoa từ góc tối đến gần cửa sổ có ánh sáng phù hợp với cây.',
          huongDanCham: 'Nêu được một biện pháp cụ thể, hợp lí để cây nhận đủ ánh sáng: 1 điểm.\nChỉ nói "cho cây thêm ánh sáng" mà chưa nêu cách thực hiện: 0,5 điểm.\nTrả lời sai hoặc bỏ trống: 0 điểm.',
        }),
      ],
    };

    expect(uocLuongDanTrangDe(de).soTrangUocLuong).toBeLessThanOrEqual(2);

    const doc = dungTaiLieuDe({ tenTruong: 'TRƯỜNG TH TRẦN VĂN ƠN', tieuDeKy: 'KIỂM TRA CUỐI HỌC KÌ I', tenMon: 'CÔNG NGHỆ', thoiGianPhut: 35, lop: 4 }, de);
    const buf = new Uint8Array(await Packer.toBuffer(doc));
    const xml = new TextDecoder().decode((await docTepTrongZip(buf.buffer, 'word/document.xml')) ?? new Uint8Array());
    expect(xml).toContain('Đáp án và hướng dẫn chấm');
    expect(xml).toContain('Điểm tối đa');
    expect(xml).toContain('Đáp án tham khảo:');
    expect(xml).toContain('Hướng dẫn chấm:');
    expect(xml).toContain('(1) Chuẩn bị hạt giống, chậu, giá thể và dụng cụ gieo hạt.');
    expect(xml).toContain('Em sẽ chuyển chậu hoa từ góc tối đến gần cửa sổ có ánh sáng phù hợp với cây.');

    if (process.env.EXPORT_SAMPLE_DIR) {
      const { writeFileSync, mkdirSync } = await import('node:fs');
      const path = await import('node:path');
      mkdirSync(process.env.EXPORT_SAMPLE_DIR, { recursive: true });
      writeFileSync(path.join(process.env.EXPORT_SAMPLE_DIR, 'De-CONG_NGHE-CUOI_HK1-moi.docx'), buf);
    }
  });
});
