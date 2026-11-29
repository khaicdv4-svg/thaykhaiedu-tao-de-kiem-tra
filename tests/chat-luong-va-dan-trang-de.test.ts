import { describe, expect, it } from 'vitest';
import { Packer } from 'docx';
import { kiemTraChatLuongToanDe } from '@/core/de/chat-luong-de';
import { kiemDinhDe, kiemTraBieuDiemDe, phanTichDiemHuongDan, soDongTraLoi, taoDeTuDacTa, tongDiemHuongDanCham, type CauDe, type DeKiemTra } from '@/core/de/de';
import { doiChieuNoiDungXuatWord, dungMaTranDacTa, dungTaiLieuDe, GIOI_HAN_TRANG, uocLuongDanTrangDe } from '@/core/de/xuat-word';
import { MAU_MA_TRAN_CHUNG } from '@/core/matrix/templates';
import { cacNhomLuaChon, danhSachCau, taoMaTranRiengRong, type LuaChon } from '@/core/matrix/matrix-template';
import { taoDacTa } from '@/core/dac-ta/dac-ta';
import { docTepTrongZip } from '@/core/utils/docx-text';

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

function taoDeCongNgheMau(): DeKiemTra {
  return {
    loai: 'DE',
    ma_mon: 'CONG_NGHE',
    ky_kiem_tra: 'CUOI_HK1',
    phien_ban_dac_ta: 1,
    cau: [
      taoCau({ cau: '1', diem: 1, deBai: 'Lợi ích nào sau đây là của cây cảnh đối với môi trường?', luaChon: ['Thanh lọc không khí, tạo không gian xanh mát', 'Làm tăng tiếng ồn', 'Gây ô nhiễm đất', 'Làm khô không khí'], dapAn: 'A' }),
      taoCau({ cau: '2', diem: 1, deBai: 'Loài hoa nào thường nở vào dịp Tết ở miền Nam?', luaChon: ['Hoa mai', 'Hoa phượng', 'Hoa bằng lăng', 'Hoa sữa'], dapAn: 'A' }),
      taoCau({ cau: '3', diem: 1, deBai: 'Bộ ba dụng cụ trồng cây gồm xẻng nhỏ, bình tưới và găng tay làm vườn dùng để làm gì?', luaChon: ['Trồng và chăm sóc cây', 'Nấu ăn', 'May vá', 'Sửa chữa điện'], dapAn: 'A' }),
      taoCau({ cau: '4', diem: 1, deBai: 'Bình tưới dùng để làm gì khi chăm sóc cây?', luaChon: ['Cung cấp nước đều và nhẹ cho cây', 'Đào hố trồng cây', 'Cắt tỉa cành', 'Bón phân hạt'], dapAn: 'A' }),
      taoCau({ cau: '5', diem: 1, deBai: 'Chậu trồng cây thường có lỗ thoát nước ở đáy để làm gì?', luaChon: ['Tránh ngập úng rễ cây', 'Cho cây mọc ngược', 'Giữ bụi bẩn', 'Làm chậu nặng hơn'], dapAn: 'A' }),
      taoCau({ cau: '6', hinhThuc: 'TL', dang: 'TLN', diem: 1, deBai: 'Em hãy nêu hai lợi ích của hoa và cây cảnh.', luaChon: [], dapAn: 'Thanh lọc không khí; trang trí làm đẹp cảnh quan.', huongDanCham: 'Nêu được lợi ích 1 (0,5 điểm)\nNêu được lợi ích 2 (0,5 điểm)' }),
      taoCau({ cau: '7', hinhThuc: 'TL', dang: 'TLN', diem: 1, deBai: 'Hãy so sánh chất liệu của chậu nhựa và chậu xi măng.', luaChon: [], dapAn: 'Chậu nhựa nhẹ, bền; chậu xi măng nặng, chắc chắn.', huongDanCham: 'Nêu đúng chất liệu chậu nhựa (0,5 điểm)\nNêu đúng chất liệu chậu xi măng (0,5 điểm)' }),
      taoCau({ cau: '8', hinhThuc: 'TL', dang: 'TLN', diem: 1, deBai: 'Kể tên ba dụng cụ trồng hoa, cây cảnh và công dụng của bình tưới.', luaChon: [], dapAn: 'Xẻng nhỏ, bình tưới, găng tay; bình tưới dùng để tưới nước.', huongDanCham: 'Kể đủ 3 dụng cụ (0,5 điểm)\nNêu đúng công dụng bình tưới (0,5 điểm)' }),
      taoCau({ cau: '9', hinhThuc: 'TL', dang: 'TLN', diem: 1, deBai: 'Bạn Nam đã chuẩn bị đủ vật liệu, dụng cụ để trồng cây vào chậu. Em hãy trình bày các bước trồng cây hoa vào chậu.', luaChon: [], dapAn: 'Cho giá thể vào chậu, đặt cây, lấp giá thể và ấn nhẹ, tưới nước.', huongDanCham: 'Chuẩn bị vật liệu, dụng cụ (0,5 điểm)\nĐặt cây, lấp đất và tưới nước (0,5 điểm)' }),
      taoCau({ cau: '10', hinhThuc: 'TL', dang: 'TLN', diem: 1, deBai: 'Hãy nêu một biện pháp chăm sóc cây cảnh phù hợp sau khi trồng.', luaChon: [], dapAn: 'Tưới nước đủ ẩm vào sáng sớm hoặc chiều mát.', huongDanCham: 'Tưới nước đủ ẩm hoặc đặt nơi râm mát; hoặc đưa cây ra nắng gắt giữa trưa (1 điểm)' }),
    ],
  };
}

describe('Quy định 2 trang và phân bổ dòng trả lời', () => {
  it('áp dụng giới hạn 2 trang cho Khoa học, Lịch sử và Địa lí, Công nghệ', () => {
    expect(GIOI_HAN_TRANG.KHOA_HOC).toBe(2);
    expect(GIOI_HAN_TRANG.LS_DL).toBe(2);
    expect(GIOI_HAN_TRANG.CONG_NGHE).toBe(2);
    expect(GIOI_HAN_TRANG.TOAN).toBe(3);
  });

  it('phân bổ ít dòng cho câu nêu một biện pháp và nhiều dòng hơn cho câu trình bày quy trình', () => {
    const cau10 = taoCau({ cau: '10', hinhThuc: 'TL', dang: 'TLN', diem: 1, deBai: 'Hãy nêu một biện pháp chăm sóc cây cảnh phù hợp.' });
    const cau9 = taoCau({ cau: '9', hinhThuc: 'TL', dang: 'TLN', diem: 1, deBai: 'Trình bày quy trình các bước trồng cây hoa vào chậu.' });
    expect(soDongTraLoi(cau10, 'CONG_NGHE')).toBe(2);
    expect(soDongTraLoi(cau9, 'CONG_NGHE')).toBeGreaterThanOrEqual(4);
  });

  it('đề Công nghệ mẫu ước lượng vừa 2 trang A4 phần học sinh', () => {
    const kq = uocLuongDanTrangDe(taoDeCongNgheMau());
    expect(kq.gioiHanTrang).toBe(2);
    expect(kq.soTrangUocLuong).toBeLessThanOrEqual(2);
    expect(kq.vuotTrang).toBe(false);
  });
});

describe('Sửa lỗi biểu điểm và kiểm tra số học', () => {
  it('xuất Word trắc nghiệm 1 điểm/câu không bị ghi cứng 0,5 điểm', async () => {
    const doc = dungTaiLieuDe({ tenTruong: 'TRƯỜNG TH TRẦN VĂN ƠN', tieuDeKy: 'KIỂM TRA CUỐI HỌC KÌ I - NH 2026 - 2027', tenMon: 'CÔNG NGHỆ', thoiGianPhut: 35, lop: 4 }, taoDeCongNgheMau());
    const buf = new Uint8Array(await Packer.toBuffer(doc));
    const xml = new TextDecoder().decode((await docTepTrongZip(buf.buffer, 'word/document.xml')) ?? new Uint8Array());
    expect(xml).toContain('Mỗi câu khoanh đúng được 1 điểm');
    expect(xml).not.toContain('Mỗi câu khoanh đúng được 0,5 điểm');
    expect(xml).toContain('Đáp án và hướng dẫn chấm');
    expect(xml).toContain('Điểm tối đa');
    expect(xml).toContain('Học sinh diễn đạt tương đương mà đúng ý vẫn cho đủ điểm');
  });

  it('hiển thị điểm từng câu trắc nghiệm khi các câu khác điểm nhau', async () => {
    const de = taoDeCongNgheMau();
    de.cau[0].diem = 0.5;
    de.cau[1].diem = 1.5;
    const doc = dungTaiLieuDe({ tenTruong: 'TRƯỜNG TH TRẦN VĂN ƠN', tieuDeKy: 'KIỂM TRA CUỐI HỌC KÌ I', tenMon: 'CÔNG NGHỆ', thoiGianPhut: 35, lop: 4 }, de);
    const buf = new Uint8Array(await Packer.toBuffer(doc));
    const xml = new TextDecoder().decode((await docTepTrongZip(buf.buffer, 'word/document.xml')) ?? new Uint8Array());
    expect(xml).toContain('Điểm từng câu trắc nghiệm ghi theo bảng dưới đây');
    expect(xml).not.toContain('Mỗi câu khoanh đúng được');
  });

  it('tính đúng quy tắc nêu 2 trong 3 ý và phát hiện lệch biểu điểm', () => {
    expect(tongDiemHuongDanCham('Nêu hai trong ba ý sau:', 'Ý 1 (0,5 điểm)\nÝ 2 (0,5 điểm)\nÝ 3 (0,5 điểm)', 1)).toBe(1);
    const de = taoDeCongNgheMau();
    de.cau[5].huongDanCham = 'Ý 1 (0,5 điểm)';
    const loi = kiemTraBieuDiemDe(de);
    expect(loi.length).toBe(1);
    expect(loi[0]).toContain('Câu 6');
    expect(loi[0]).toContain('0,5 điểm');
    expect(loi[0]).toContain('1 điểm');
  });

  it('tính mức cao nhất cho các mức thay thế nhau (1; 0,5; 0,25 và 1; 0,5; 0) và không báo đỏ khi chưa rõ', () => {
    const kq8 = phanTichDiemHuongDan(
      'Kể tên ba dụng cụ trồng hoa.',
      'Kể đúng 3 dụng cụ (1 điểm)\nKể đúng 2 dụng cụ (0,5 điểm)\nKể đúng 1 dụng cụ (0,25 điểm)',
      1,
    );
    expect(kq8?.trangThai).toBe('HOP_LE');
    expect(kq8?.diemTinhDuoc).toBe(1);

    const kq10 = phanTichDiemHuongDan(
      'Nêu một biện pháp chăm sóc.',
      'Nêu đúng và phù hợp (1 điểm)\nNêu đúng nhưng chưa rõ (0,5 điểm)\nKhông trả lời (0 điểm)',
      1,
    );
    expect(kq10?.trangThai).toBe('HOP_LE');
    expect(kq10?.diemTinhDuoc).toBe(1);

    const canhBao: string[] = [];
    const de = taoDeCongNgheMau();
    de.cau[7].huongDanCham = 'Mục A (0,5 điểm)\nMục B (0,5 điểm)\nMục C (0,5 điểm)';
    const loi = kiemTraBieuDiemDe(de, canhBao);
    expect(loi).toEqual([]);
    expect(canhBao.some((x) => x.includes('Câu 8') && x.includes('Cần xác nhận cách tính điểm'))).toBe(true);
  });

  it('xử lý đúng trọng số 0,4 + 0,4 + 0,2 (có mức một phần 0,2), tình huống câu 10 và lệch điểm thật', () => {
    // 1. Ví dụ kiểm thử Câu 7: 3 ý độc lập 0,4 + 0,4 + 0,2 = 1 điểm; mức 0,2 một phần của ý 0,4 không làm đổi tổng
    const kq7 = phanTichDiemHuongDan(
      'So sánh đặc điểm hai loại chậu.',
      'Độ nặng nhẹ: chậu nhựa nhẹ, chậu xi măng nặng hơn (0,4 điểm; nêu đúng một vế: 0,2 điểm)\nĐáy chậu có lỗ thoát nước (0,4 điểm; nêu chưa rõ: 0,2 điểm)\nMàu sắc, kiểu dáng đa dạng (0,2 điểm)',
      1,
    );
    expect(kq7?.trangThai).toBe('HOP_LE');
    expect(kq7?.diemTinhDuoc).toBe(1);

    // 2. Tình huống Câu 10 ("dùng bình tưới", "tưới nhẹ", "tưới đều") có mức 0,25 hoặc thiếu điểm: không vừa báo đỏ vừa báo vàng
    const de10 = taoDeCongNgheMau();
    de10.cau[9].deBai = 'Hãy nêu cách tưới nước cho cây hoa mới trồng.';
    de10.cau[9].huongDanCham = 'Ý 1: dùng bình tưới phù hợp (0,25 điểm)\nÝ 2: tưới nhẹ vào gốc\nÝ 3: tưới đều đủ ẩm giá thể (0,5 điểm)';
    const cb10: string[] = [];
    const loi10 = kiemTraBieuDiemDe(de10, cb10);
    expect(loi10).toEqual([]); // Không báo đỏ vì 0,25 khi chưa rõ điểm gốc của ý 2
    expect(cb10.filter((x) => x.includes('Câu 10'))).toHaveLength(1);

    // 3. Dữ liệu thực sự cộng lệch (0,2 + 0,2 = 0,4 / 1 điểm) -> báo lỗi đỏ kèm phép tính
    const deLech = taoDeCongNgheMau();
    deLech.cau[7].huongDanCham = 'Cặp 1 (0,2 điểm)\nCặp 2 (0,2 điểm)';
    const loiLech = kiemTraBieuDiemDe(deLech);
    expect(loiLech).toHaveLength(1);
    expect(loiLech[0]).toContain('0,4 điểm (0,2 + 0,2)');

    // 4. Không đọc nhầm "1 đáp án" / "2 đoạn" / "2 điều" thành "1 + 2 = 3 điểm" ở Câu 9
    const kq9 = phanTichDiemHuongDan(
      'Trình bày các bước gieo hạt.',
      'Có 1 đáp án đúng hoàn chỉnh, 2 điều kiện cần nhớ (1 điểm)',
      1,
    );
    expect(kq9?.trangThai).toBe('HOP_LE');
    expect(kq9?.diemTinhDuoc).toBe(1);

    // 5. Dãy mức tăng dần (0 -> 0,5 -> 1) cho Câu 7 / Câu 10 -> lấy mức tối đa 1 điểm
    const kqTang = phanTichDiemHuongDan(
      'Nêu biện pháp chăm sóc ánh sáng.',
      'Trả lời sai: 0 điểm; đúng một phần: 0,5 điểm; đúng hoàn toàn: 1 điểm',
      1,
    );
    expect(kqTang?.trangThai).toBe('HOP_LE');
    expect(kqTang?.diemTinhDuoc).toBe(1);
  });

  it('đối chiếu nội dung XML xuất Word khớp cùng phiên bản đề và phát hiện mẫu sai 0,5đ', async () => {
    const de = taoDeCongNgheMau();
    const doc = dungTaiLieuDe({ tenTruong: 'TRƯỜNG TH TRẦN VĂN ƠN', tieuDeKy: 'KIỂM TRA CUỐI HỌC KÌ I', tenMon: 'CÔNG NGHỆ', thoiGianPhut: 35, lop: 4 }, de);
    const buf = new Uint8Array(await Packer.toBuffer(doc));
    const xml = new TextDecoder().decode((await docTepTrongZip(buf.buffer, 'word/document.xml')) ?? new Uint8Array());
    expect(doiChieuNoiDungXuatWord(de, xml)).toEqual([]);
    const loiGia = doiChieuNoiDungXuatWord(de, xml.replace('Mỗi câu khoanh đúng được 1 điểm', 'Mỗi câu khoanh đúng được 0,5 điểm'));
    expect(loiGia.length).toBeGreaterThan(0);

    // Giáo viên sửa điểm câu 1 -> 0,5 và câu 2 -> 1,5 rồi xuất lại
    de.cau[0].diem = 0.5;
    de.cau[1].diem = 1.5;
    const doc2 = dungTaiLieuDe({ tenTruong: 'TRƯỜNG TH TRẦN VĂN ƠN', tieuDeKy: 'KIỂM TRA CUỐI HỌC KÌ I', tenMon: 'CÔNG NGHỆ', thoiGianPhut: 35, lop: 4 }, de);
    const buf2 = new Uint8Array(await Packer.toBuffer(doc2));
    const xml2 = new TextDecoder().decode((await docTepTrongZip(buf2.buffer, 'word/document.xml')) ?? new Uint8Array());
    expect(doiChieuNoiDungXuatWord(de, xml2)).toEqual([]);
  });
});

describe('Rà soát chất lượng câu hỏi và đáp án trên toàn đề', () => {
  it('phát hiện đủ các lỗi chuyên môn, không cảnh báo câu 9 chỉ vì trùng từ "chậu"', () => {
    const cb = kiemTraChatLuongToanDe(taoDeCongNgheMau());
    const loai = new Set(cb.map((x) => x.loai));
    expect(loai.has('LO_TRONG_CAU_DAN')).toBe(true);
    expect(loai.has('MAU_THUAN_GIA_THIET')).toBe(true);
    expect(loai.has('BIEN_PHAP_KHONG_PHU_HOP')).toBe(true);
    expect(loai.has('LO_DAP_AN_CHEO')).toBe(true);
    expect(cb.some((x) => x.cauLienQuan.includes('Câu 1') && x.cauLienQuan.includes('Câu 6') && !!x.trichDoanNguon && !!x.trichDoanDich)).toBe(true);
    expect(cb.some((x) => x.cauLienQuan.includes('Câu 3') && x.cauLienQuan.includes('Câu 8'))).toBe(true);
    expect(cb.filter((x) => x.loai === 'LO_DAP_AN_CHEO' && x.cau === 'Câu 9')).toEqual([]);
  });

  it('gộp ý trùng giữa đáp án và hướng dẫn chấm, chỉ trích câu liên quan và xét từng bước gieo hạt câu 9', () => {
    const de = taoDeCongNgheMau();
    // Câu 2 có thêm chi tiết màu sắc, kiểu dáng ở câu đầu, chỉ câu thứ hai nhắc lỗ thoát nước
    de.cau[1].deBai = 'Chậu hoa có màu đỏ, kiểu dáng tròn và nặng. Lỗ thoát nước ở đáy chậu giúp cây không bị úng rễ.';
    de.cau[8].deBai = 'Em hãy trình bày các bước gieo hạt hoa vào chậu.';
    de.cau[8].dapAn = 'Bước 1: Cho giá thể vào chậu.\nBước 2: Gieo hạt và lấp đất nhẹ.\nBước 3: Tưới nước giữ ẩm bằng bình tưới.';
    de.cau[8].huongDanCham = 'Cho giá thể vào chậu (0,25 điểm)\nGieo hạt và lấp đất nhẹ (0,5 điểm)\nTưới nước giữ ẩm (0,25 điểm)';
    const cb = kiemTraChatLuongToanDe(de);
    // Câu 9 chỉ nhắc chung "chậu", "giá thể", "bình tưới" chưa đủ để kết luận lộ quy trình gieo hạt
    expect(cb.filter((x) => x.loai === 'LO_DAP_AN_CHEO' && x.cau === 'Câu 9')).toEqual([]);
    // Các phát hiện dùng chiều Câu nguồn -> Câu đích
    const cheo = cb.filter((x) => x.loai === 'LO_DAP_AN_CHEO');
    expect(cheo.every((x) => x.cauLienQuan.length === 2)).toBe(true);

    // Câu 7 nhiều ý trên 1 dòng: nếu câu 2 chỉ nhắc lỗ thoát nước ở đáy thì không trích kèm màu sắc, kiểu dáng, độ nặng nhẹ
    const de2 = taoDeCongNgheMau();
    de2.cau[1].deBai = 'Lỗ thoát nước ở đáy chậu có tác dụng gì?';
    de2.cau[1].luaChon = ['Giúp thoát nước thừa, tránh ngập úng rễ cây', 'Giúp chậu nhẹ hơn', 'Trang trí chậu', 'Giữ bụi đất'];
    de2.cau[6].dapAn = 'Độ nặng nhẹ: chậu nhựa nhẹ, chậu xi măng nặng hơn. Đáy chậu: cả hai chậu đều có lỗ thoát nước ở đáy. Màu sắc, kiểu dáng: chậu có nhiều màu sắc, kiểu dáng khác nhau.';
    de2.cau[6].huongDanCham = '';
    const cb2 = kiemTraChatLuongToanDe(de2).filter((x) => x.loai === 'LO_DAP_AN_CHEO' && x.cau === 'Câu 7');
    expect(cb2.every((x) => !x.trichDoanDich?.includes('Màu sắc') && !x.trichDoanDich?.includes('Độ nặng nhẹ'))).toBe(true);

    // Không báo lộ đáp án cho dòng quy định "không cho điểm" ở Câu 10, và không ghép cụm giả "thể chậu"
    const de10 = taoDeCongNgheMau();
    de10.cau[9].huongDanCham = 'Ý 1: tưới đều, đủ ẩm toàn bộ đất (giá thể) trong chậu (0,5 điểm)\nÝ 2: tưới vào sáng sớm hoặc chiều mát (0,5 điểm)\nHọc sinh chỉ nêu chung chung "tưới nước cho cây" mà không có cách tưới thì không cho điểm.';
    const cb10 = kiemTraChatLuongToanDe(de10).filter((x) => x.loai === 'LO_DAP_AN_CHEO' && x.cau === 'Câu 10');
    expect(cb10.every((x) => !x.trichDoanDich?.includes('không cho điểm') && !x.tomTat.includes('thể chậu'))).toBe(true);

    // Chỉ trùng "hô hấp" và "con người" chưa đủ suy ra "cung cấp oxygen"; nhưng cặp dụng cụ + công dụng vẫn báo và gộp theo cặp câu
    const deGop = taoDeCongNgheMau();
    deGop.cau[0].deBai = 'Hô hấp của con người diễn ra như thế nào?';
    deGop.cau[0].luaChon = ['Hít thở đều', 'Chạy nhanh', 'Ngủ sâu', 'Ăn uống'];
    deGop.cau[5].huongDanCham = '(3) Cung cấp khí oxygen cho hoạt động hô hấp của con người (1 điểm)';
    deGop.cau[3].deBai = 'Bình tưới dùng để tưới nước quanh gốc cây và găng tay làm vườn giúp bảo vệ đôi tay khi trồng cây.';
    deGop.cau[7].huongDanCham = 'Tưới nước quanh gốc cây: bình tưới cây (0,5 điểm)\nBảo vệ đôi tay: găng tay làm vườn (0,5 điểm)';
    const cbGop = kiemTraChatLuongToanDe(deGop).filter((x) => x.loai === 'LO_DAP_AN_CHEO');
    expect(cbGop.some((x) => x.cau === 'Câu 6' && x.cauLienQuan[0] === 'Câu 1')).toBe(false);
    const cap48 = cbGop.filter((x) => x.cau === 'Câu 8' && x.cauLienQuan[0] === 'Câu 4');
    expect(cap48).toHaveLength(1); // Đã gộp 2 ý vào 1 mục cho cặp Câu 4 -> Câu 8
    expect(cap48[0].trichDoanNguon).toContain('Bình tưới dùng để tưới nước quanh gốc cây');

    // Không trích lời dành cho người chấm ("Học sinh chỉ nêu được...", "Ý sai... không có điểm") ở Câu 1 -> Câu 6
    const deCham = taoDeCongNgheMau();
    deCham.cau[5].huongDanCham = 'Làm sạch không khí, tạo không gian xanh mát (1 điểm)\nHọc sinh chỉ nêu được một lợi ích đúng thì được 0,5 điểm.\nÝ sai hoặc không nêu được thì không có điểm.';
    const cb16 = kiemTraChatLuongToanDe(deCham).filter((x) => x.loai === 'LO_DAP_AN_CHEO' && x.cau === 'Câu 6');
    expect(cb16.every((x) => !x.trichDoanDich?.includes('Học sinh chỉ nêu được') && !x.trichDoanDich?.includes('không có điểm'))).toBe(true);
  });

  it('không báo nhầm khi hai câu chỉ cùng chủ đề nhưng không lộ đáp án', () => {
    const de: DeKiemTra = {
      loai: 'DE',
      ma_mon: 'KHOA_HOC',
      ky_kiem_tra: 'CUOI_HK1',
      phien_ban_dac_ta: 1,
      cau: [
        taoCau({ cau: '1', diem: 5, deBai: 'Thực vật cần yếu tố nào để quang hợp?', luaChon: ['Ánh sáng mặt trời', 'Bóng tối', 'Nhựa', 'Sắt'], dapAn: 'A' }),
        taoCau({ cau: '2', hinhThuc: 'TL', dang: 'TLN', diem: 5, deBai: 'Nêu vai trò của rễ cây.', luaChon: [], dapAn: 'Hút nước và muối khoáng hòa tan trong đất, bám chặt giữ cây đứng vững.', huongDanCham: 'Hút nước và muối khoáng (2,5 điểm)\nGiữ cây đứng vững (2,5 điểm)' }),
      ],
    };
    expect(kiemTraChatLuongToanDe(de)).toEqual([]);
  });

  it('tương thích luồng ma trận -> đặc tả -> tạo đề -> kiểm định với môn Công nghệ', () => {
    const mtc = MAU_MA_TRAN_CHUNG.find((m) => m.ma_mon === 'CONG_NGHE')!;
    const lc: LuaChon = {};
    for (const nhom of cacNhomLuaChon(mtc)) lc[nhom.ma] = nhom.phuong_an[0].ma;
    const mtr = taoMaTranRiengRong(mtc);
    mtr.lua_chon_da_dung = lc;
    mtr.cau_hoi = danhSachCau(mtc, lc).map((c) => ({ khoa: c.khoa, yccd: c.dong.yccd[0] }));
    mtr.trang_thai = 'DA_XAC_NHAN';
    const dt = taoDacTa(mtc, mtr, 1, { tuanKiemTra: 17 });
    const de = taoDeTuDacTa(dt, 1);
    const kq = kiemDinhDe(dt, de);
    expect(kq.loi.length).toBeGreaterThan(0); // đề trống báo thiếu đề bài/đáp án
  });

  it('xuất bản Word mẫu khi có EXPORT_SAMPLE_DIR (Công nghệ, Khoa học, Lịch sử và Địa lí)', async () => {
    const outDir = process.env.EXPORT_SAMPLE_DIR;
    if (!outDir) return;
    const { writeFileSync, mkdirSync } = await import('node:fs');
    const path = await import('node:path');
    mkdirSync(outDir, { recursive: true });

    const mau = [
      { mon: 'CONG_NGHE', tenMon: 'CÔNG NGHỆ', de: taoDeCongNgheMau() },
      {
        mon: 'KHOA_HOC',
        tenMon: 'KHOA HỌC',
        de: { ...taoDeCongNgheMau(), ma_mon: 'KHOA_HOC' },
      },
      {
        mon: 'LS_DL',
        tenMon: 'LỊCH SỬ VÀ ĐỊA LÍ',
        de: { ...taoDeCongNgheMau(), ma_mon: 'LS_DL' },
      },
    ];
    for (const m of mau) {
      const doc = dungTaiLieuDe({ tenTruong: 'TRƯỜNG TH TRẦN VĂN ƠN', tieuDeKy: 'KIỂM TRA CUỐI HỌC KÌ I - NH 2026 - 2027', tenMon: m.tenMon, thoiGianPhut: 35, lop: 4 }, m.de);
      writeFileSync(path.join(outDir, `De-${m.mon}-CUOI_HK1.docx`), await Packer.toBuffer(doc));
    }
    const mtcCn = MAU_MA_TRAN_CHUNG.find((m) => m.ma_mon === 'CONG_NGHE')!;
    const lcCn: LuaChon = {};
    for (const nhom of cacNhomLuaChon(mtcCn)) lcCn[nhom.ma] = nhom.phuong_an[0].ma;
    const mtrCn = taoMaTranRiengRong(mtcCn);
    mtrCn.lua_chon_da_dung = lcCn;
    mtrCn.cau_hoi = danhSachCau(mtcCn, lcCn).map((c) => ({ khoa: c.khoa, yccd: c.dong.yccd[0] }));
    mtrCn.trang_thai = 'DA_XAC_NHAN';
    const dtCn = taoDacTa(mtcCn, mtrCn, 1, { tuanKiemTra: 17 });
    const docMt = dungMaTranDacTa({ tenTruong: 'TRƯỜNG TH TRẦN VĂN ƠN', tieuDeKy: 'KIỂM TRA CUỐI HỌC KÌ I - NH 2026 - 2027', tenMon: 'CÔNG NGHỆ', thoiGianPhut: 35, lop: 4 }, dtCn);
    writeFileSync(path.join(outDir, 'MaTran-DacTa-CONG_NGHE-CUOI_HK1.docx'), await Packer.toBuffer(docMt));
  });
});
