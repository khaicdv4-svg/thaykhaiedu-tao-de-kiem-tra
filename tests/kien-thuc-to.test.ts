import { describe, expect, it } from 'vitest';
import { docHinhDeXuat, kienThucToChoCau, quyTacHinh, soHinhHoTroToiDa } from '@/core/de/kien-thuc-to';
import { docCauAISoan, loiNhacSoanCau } from '@/core/chuong-trinh/sach';
import { phanTichDiemHuongDan } from '@/core/de/de';

describe('Kiến thức tổ khối 4 chuyển từ skill vào lời nhắc AI', () => {
  it('Toán: câu 7 đổi đơn vị, câu 11 ba phép tính, câu 12 thực hành có hình', () => {
    const c7 = kienThucToChoCau({ maMon: 'TOAN', ky: 'CUOI_HK1', cau: '7', muc: 2, hinhThuc: 'TL', diem: 1 }, false);
    expect(c7).toMatch(/ĐỔI ĐƠN VỊ ĐO/);
    expect(kienThucToChoCau({ maMon: 'TOAN', ky: 'CUOI_HK1', cau: '11', muc: 3, hinhThuc: 'TL', diem: 1.5 }, false)).toMatch(/ba phép tính/);
    const c12 = kienThucToChoCau({ maMon: 'TOAN', ky: 'CUOI_HK1', cau: '12', muc: 3, hinhThuc: 'TL', diem: 0.5 }, false);
    expect(c12).toMatch(/Lớp học hạnh phúc/);
    expect(c12).toMatch(/không lặp tiền tệ/);
    expect(c12).toMatch(/ƯU TIÊN có hình HO_TRO/);
  });
  it('Khoa học, LS&ĐL, Công nghệ: ưu tiên hình; lược đồ LS&ĐL lấy từ SGK, AI không vẽ', () => {
    expect(quyTacHinh({ maMon: 'CONG_NGHE', muc: 1, hinhThuc: 'TN', diem: 1 })).toMatch(/ƯU TIÊN có hình/);
    expect(quyTacHinh({ maMon: 'LS_DL', muc: 1, hinhThuc: 'TN', diem: 1 })).toMatch(/PHẢI LẤY TỪ SÁCH GIÁO KHOA, AI không vẽ/);
    expect(quyTacHinh({ maMon: 'KHOA_HOC', muc: 1, hinhThuc: 'TN', diem: 1 })).toMatch(/ưu tiên lấy từ SGK/);
    expect(quyTacHinh({ maMon: 'TIENG_VIET', muc: 1, hinhThuc: 'TN', diem: 0.5 })).toMatch(/không chèn hình/);
    expect(soHinhHoTroToiDa('KHOA_HOC')).toBe(3);
  });
  it('Đọc hiểu: vai trò câu 7, kiến thức Tiếng Việt cuối năm có cả học kì I', () => {
    expect(kienThucToChoCau({ maMon: 'TIENG_VIET', ky: 'CUOI_NAM', cau: '7', muc: 3, hinhThuc: 'TL', diem: 1, phanTV: 'docHieu' }, false)).toMatch(/Nếu em ở trong tình huống/);
    expect(kienThucToChoCau({ maMon: 'TIENG_VIET', ky: 'CUOI_NAM', cau: '10', muc: 2, hinhThuc: 'TL', diem: 1, phanTV: 'docHieu' }, false)).toMatch(/kiến thức học kì I/);
  });
  it('Hướng dẫn chấm: mỗi ý một dòng, Gợi ý; Hoặc chỉ cho Mức 3', () => {
    expect(kienThucToChoCau({ maMon: 'CONG_NGHE', cau: '7', muc: 2, hinhThuc: 'TL', diem: 1 }, false)).toMatch(/Không thêm "Hoặc:"/);
    expect(kienThucToChoCau({ maMon: 'CONG_NGHE', cau: '10', muc: 3, hinhThuc: 'TL', diem: 1 }, false)).toMatch(/thêm một dòng "Hoặc: …"/);
  });
  it('khối khác 4 không chèn khung của tổ; đặc tả đã yêu cầu hình thì không chèn quy tắc tự quyết', () => {
    expect(kienThucToChoCau({ maMon: 'TOAN', cau: '7', muc: 2, hinhThuc: 'TL', diem: 1, khoi: 5 }, false)).toBe('');
    expect(kienThucToChoCau({ maMon: 'CONG_NGHE', cau: '1', muc: 1, hinhThuc: 'TN', diem: 1 }, true)).not.toMatch(/HÌNH MINH HOẠ/);
  });
  it('lời nhắc soạn câu có phần kiến thức của tổ; đọc được đề xuất hình', () => {
    const t = loiNhacSoanCau({ tenMon: 'Công nghệ', dang: null, hinhThuc: 'TN', muc: 1, diem: 1, yccd: 'Kể tên các chi tiết', baiHoc: 'Bài 7', trangSgk: 'tr. 33', maMon: 'CONG_NGHE', ky: 'CUOI_NAM', cau: '1' }, { sgk: 'x', sgv: '' });
    expect(t).toMatch(/HÌNH MINH HOẠ/);
    const x = docCauAISoan('{"deBai":"Quan sát hình dưới đây.\\n[Hình 1]\\nĐây là dụng cụ gì?","luaChon":["a","b","c","d"],"dapAn":"B","huongDanCham":"","khongDuCanCu":false,"ghiChu":"","hinh":{"can":"BAT_BUOC","kieu":"MINH_HOA","moTa":"Một chiếc cờ-lê"}}');
    expect(x?.hinhDeXuat).toEqual({ can: 'BAT_BUOC', kieu: 'MINH_HOA', moTa: 'Một chiếc cờ-lê' });
    expect(docHinhDeXuat({ can: 'KHONG' })).toBeNull();
  });
  it('hướng dẫn chấm theo mẫu mới đếm đúng điểm, kể cả dòng trừ chung', () => {
    const h = '- Phép tính thứ nhất đúng: 0,5 điểm.\n- Phép tính thứ hai đúng: 0,5 điểm.\n- Phép tính thứ ba đúng: 0,5 điểm.\n- Thiếu đáp số hoặc sai đơn vị: trừ chung 0,5 điểm.';
    expect(phanTichDiemHuongDan('Bài toán', h, 1.5)?.trangThai).toBe('HOP_LE');
  });
});

describe('Hình in trắng đen', () => {
  it('phần tô xám quá nhạt đổi về xám vừa, trắng và none giữ nguyên', async () => {
    const { toXamRo, lamSachSvg } = await import('@/core/de/ve-hinh');
    expect(toXamRo('#e6e6e6')).toBe('#b5b5b5');
    expect(toXamRo('#eee')).toBe('#b5b5b5');
    expect(toXamRo('lightgray')).toBe('#b5b5b5');
    expect(toXamRo('#ffffff')).toBe('#ffffff');
    expect(toXamRo('none')).toBe('none');
    expect(toXamRo('#000')).toBe('#000');
    const kq = lamSachSvg('<svg viewBox="0 0 100 50"><rect x="0" y="0" width="50" height="50" fill="#f0f0f0" stroke="#000"/></svg>');
    expect(kq.svg).toContain('fill="#b5b5b5"');
  });
});

describe('Chạy thử LS&ĐL Cuối năm', () => {
  it('đáp án Đúng/Sai AI ghi "a) Đ; b) S…" được hiểu là ĐSĐS', async () => {
    const { chuanHoaDapAnDS } = await import('@/core/de/de');
    expect(chuanHoaDapAnDS('a) Đ; b) S; c) Đ; d) S')).toBe('ĐSĐS');
    expect(chuanHoaDapAnDS('ĐSĐS')).toBe('ĐSĐS');
    expect(chuanHoaDapAnDS('Đúng, Sai, Đúng, Sai')).toBe('ĐSĐS');
    expect(chuanHoaDapAnDS('Đ, S, S, Đ')).toBe('ĐSSĐ');
  });
  it('"làm bảng giới thiệu", "bảng thông tin" không bị báo là bảng kèm đề', async () => {
    const { nhacHinhHoacBang } = await import('@/core/de/de');
    expect(nhacHinhHoacBang('Lớp 4A làm bảng giới thiệu bốn dân tộc ở Nam Bộ.')).toBe(false);
    expect(nhacHinhHoacBang('Lớp em làm bảng thông tin về truyền thống yêu nước.')).toBe(false);
    expect(nhacHinhHoacBang('Dựa vào bảng số liệu dưới đây, em hãy cho biết…')).toBe(true);
  });
});

describe('Chia đều vị trí đáp án trắc nghiệm', () => {
  const tn = (cau: string, dapAn: string, luaChon = ['p1', 'p2', 'p3', 'p4']) => ({ khoa: `k${cau}`, cau, dapAn, luaChon, dang: null, hinhThuc: 'TN' as const });
  it('đề có 4/6 câu C được đảo cho luân phiên, nội dung đáp án đúng giữ nguyên', async () => {
    const { chiaDeuDapAn, chuCaiDapAnTN } = await import('@/core/de/de');
    const ds = [tn('1', 'B'), tn('2', 'C'), tn('3', 'C'), tn('4', 'A'), tn('5', 'C'), tn('6', 'C')];
    const doi = chiaDeuDapAn(ds);
    const sau = ds.map((c) => doi.get(c.khoa) ?? c);
    const chu = sau.map((c) => chuCaiDapAnTN(c));
    for (let i = 1; i < chu.length; i++) expect(chu[i]).not.toBe(chu[i - 1]);
    const dem: Record<string, number> = {};
    for (const x of chu) dem[x!] = (dem[x!] ?? 0) + 1;
    expect(Math.max(...Object.values(dem))).toBeLessThanOrEqual(2);
    // Phương án đúng vẫn là nội dung cũ
    ds.forEach((c, i) => {
      const cu = c.luaChon['ABCD'.indexOf(c.dapAn)];
      const moi = sau[i].luaChon['ABCD'.indexOf(sau[i].dapAn)];
      expect(moi).toBe(cu);
    });
    // Chạy lại không đảo thêm
    expect(chiaDeuDapAn(sau).size).toBe(0);
  });
  it('không đảo câu có phương án "Tất cả các ý trên" và câu không được phép', async () => {
    const { chiaDeuDapAn } = await import('@/core/de/de');
    const ds = [tn('1', 'A'), tn('2', 'A', ['x', 'y', 'z', 'Tất cả các ý trên']), tn('3', 'A')];
    const doi = chiaDeuDapAn(ds, new Set(['k1', 'k3']));
    expect(doi.has('k2')).toBe(false);
    expect(doi.get('k3')?.dapAn).not.toBe('A');
  });
});

describe('Lược đồ, bảng số liệu cho LS&ĐL', () => {
  it('được dùng lược đồ đơn giản, bảng, biểu đồ khi cần', async () => {
    const { quyTacHinh, docHinhDeXuat } = await import('@/core/de/kien-thuc-to');
    const t = quyTacHinh({ maMon: 'LS_DL', muc: 1, hinhThuc: 'TN', diem: 1 });
    expect(t).toMatch(/ĐƯỢC dùng lược đồ/);
    expect(t).toMatch(/LUOC_DO/);
    expect(docHinhDeXuat({ can: 'BAT_BUOC', kieu: 'LUOC_DO', moTa: 'Lược đồ vùng A, B, C' })?.kieu).toBe('LUOC_DO');
  });
});
