import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/de-kiem-tra/doi-chieu-sach/route';
import { danhGiaDoiChieu } from '@/core/de/ra-soat-truoc-xuat';
import { phamViDaHoc } from '@/core/de/trinh-do-lop';

const mock = vi.hoisted(() => ({ goi: vi.fn(), sach: vi.fn(), tiet: vi.fn() }));
vi.mock('@/lib/repositories/cai-dat-ai.repository', () => ({
  goiAITheoViec: mock.goi, trangThaiViecAI: async () => ({ daCauHinh: true }),
}));
vi.mock('@/lib/repositories/sach.repository', () => ({ nguCanhChoCau: mock.sach }));
vi.mock('@/lib/repositories/chuong-trinh.repository', () => ({ dsTietPpct: mock.tiet }));
vi.mock('@/lib/repositories/bo-nao.repository', () => ({ docBoNaoNeuCo: async () => ({ quyDinhRieng: 'Đọc lại đề.' }) }));
vi.mock('@/lib/khoi-lam-viec.server', () => ({ layKhoiLamViec: async () => 4 }));

const dat = { trongPhamVi: 'co', khopSach: 'co', dapAnDung: 'co', chepNguyenSach: 'khong',
  tungY: 'SĐSS', roNghia: 'co', dapAnTuGiai: 'B', minhChung: '12 + 9 = 21', mucThucTe: 1, lyDoMuc: 'Áp dụng trực tiếp phép cộng.', ngonNguDat: 'co' };
const dong = { dang: 'NLC', hinhThuc: 'TN', muc: 1, tuan: 2, tuanKiemTra: 9, yccd: 'Thực hiện phép cộng.' };
const cau = { deBai: '12 + 9 bằng bao nhiêu?', luaChon: ['20', '21', '22', '23'], dapAn: 'B', huongDanCham: 'Mã chấm bí mật' };
const goi = async (sua = {}) => {
  const req = new NextRequest('http://localhost/api/de-kiem-tra/doi-chieu-sach', {
    method: 'POST', body: JSON.stringify({ mon: 'TOAN', ky: 'GIUA_HK1', dong, cau, ...sua }),
  });
  const res = await POST(req);
  const j = await res.json();
  return { ...j, status: res.status, muc: j.ketQua && danhGiaDoiChieu(j.ketQua).mucDo };
};
const tra = (sua = {}) => mock.goi.mockResolvedValue({ traLoi: JSON.stringify({ ...dat, ...sua }) });
beforeEach(() => {
  vi.clearAllMocks();
  tra();
  mock.tiet.mockResolvedValue([{ tuan: 2, baiTen: 'Phép cộng' }]);
  mock.sach.mockResolvedValue({ sgk: 'Phép cộng', sgv: '', thieu: [], trangSgkCoChu: [5] });
});

describe('Phản biện từng câu qua API', () => {
  it('chọn độc lập, không gửi đáp án và thang điểm NLC', async () => {
    const r = await goi();
    expect(r.muc).toBe('DAT');
    expect(mock.goi).toHaveBeenCalledTimes(1);
    const y = mock.goi.mock.calls[0][1];
    expect(y.noiDung).not.toMatch(/Đáp án của giáo viên|Mã chấm bí mật/);
    expect(y.noiDung).toContain('12 + 9');
    expect(y.giuNguyenNoiDung).toBe(true);
    expect(r.nguon).toContain('PPCT đến tuần 9');
  });
  it('giữ đáp án gốc, phát hiện mâu thuẫn dù AI trả dapAnDung=co', async () => {
    const r = await goi({ cau: { ...cau, dapAn: 'A' } });
    expect(r.muc).toBe('CAN_SUA');
    expect(r.ketQua.goiY).toBeTruthy();
    expect(r.ketQua.nhanXet.join()).toContain('Đề ghi A');
  });
  it.each(['A,B', '', 'E', 'B hoặc C'])('không công nhận lựa chọn %s', async (dapAnTuGiai) => {
    tra({ dapAnTuGiai });
    expect((await goi()).muc).toBe('CHUA_DU_CAN_CU');
  });
  it.each([{ minhChung: '' }, { mucThucTe: 4 }, { lyDoMuc: '' }, { ngonNguDat: null }])('không đạt khi thiếu %j', async sua => {
    tra(sua);
    expect((await goi()).muc).toBe('CHUA_DU_CAN_CU');
  });
  it('nhắc mức thực tế khác mức đặc tả', async () => {
    expect((await goi({ dong: { ...dong, muc: 3 } })).muc).toBe('CAN_XEM');
  });
  it('cảnh báo ngôn ngữ', async () => {
    tra({ ngonNguDat: 'khong' });
    expect((await goi()).muc).toBe('CAN_XEM');
  });
  it('tuần tương lai ưu tiên hơn kết luận AI', async () => {
    const r = await goi({ dong: { ...dong, tuan: 11 } });
    expect(r.ketQua.trongPhamVi).toBe('khong');
    expect(r.muc).toBe('CAN_XEM');
  });
  it('quy định tổ không thay PPCT', async () => {
    mock.tiet.mockResolvedValue([]);
    expect((await goi()).muc).toBe('CHUA_DU_CAN_CU');
    mock.sach.mockResolvedValue({ sgk: '', sgv: '', thieu: [] });
    expect((await goi()).status).toBe(422);
    expect(mock.goi).toHaveBeenCalledTimes(1);
  });
  it('không có YCCĐ', async () => {
    expect((await goi({ dong: { ...dong, yccd: '' } })).muc).toBe('CHUA_DU_CAN_CU');
  });
  it('đọc hiểu dùng bài đọc riêng', async () => {
    const r = await goi({ mon: 'TIENG_VIET', baiDoc: { noiDung: 'Nội dung bài đọc' } });
    expect(mock.sach).not.toHaveBeenCalled();
    expect(r.nguon).toContain('Bài đọc của đề');
    expect(r.muc).toBe('DAT');
  });
  it('bài bị cắt phải xem lại', async () => {
    expect((await goi({ cau: { ...cau, deBai: 'a'.repeat(2501) } })).muc).toBe('CHUA_DU_CAN_CU');
  });
  it('chưa gửi ảnh thì không kết luận chính xác', async () => {
    expect((await goi({ cau: { ...cau, coHinh: true } })).muc).toBe('CHUA_DU_CAN_CU');
    expect(mock.goi.mock.calls[0][1].anh).toEqual([]);
  });
  it('chỉ chuyển ảnh đính kèm hợp lệ', async () => {
    const r = await goi({ cau: { ...cau, anh: ['https://example.invalid/a.png'] } });
    expect(r.status).toBe(400);
    expect(mock.goi).not.toHaveBeenCalled();
  });
  it('nhận phản biện hình và báo sai hình', async () => {
    tra({ hinhDat: 'khong' });
    const r = await goi({ cau: { ...cau, anh: ['data:image/png;base64,iVBORw0KGgo='] } });
    expect(mock.goi.mock.calls[0][1].anh[0].loai).toBe('image/png');
    expect(r.muc).toBe('CAN_XEM');
  });
  it('giữ hướng dẫn chấm khi phản biện tự luận', async () => {
    await goi({ dong: { ...dong, dang: null, hinhThuc: 'TL' } });
    expect(mock.goi.mock.calls[0][1].noiDung).toContain('Mã chấm bí mật');
  });
  it('bài dạy kéo dài không đồng thời là bài chưa học', () => {
    const pv = phamViDaHoc([8,9,10].map(tuan => ({ tuan, baiTen: 'Cùng một bài' })), 'GIUA_HK1', 9);
    expect(pv).not.toContain('CHƯA HỌC');
  });
});

it('tên bài khớp chính xác nhưng chỉ học sau tuần kiểm tra', async () => {
  mock.tiet.mockResolvedValue([{ tuan: 2, baiTen: 'Phép cộng' }, { tuan: 11, baiTen: 'Phép nhân (tr. 17)' }]);
  const r = await goi({ dong: { ...dong, baiHoc: 'Phép nhân' } });
  expect(r.ketQua.trongPhamVi).toBe('khong');
  expect(r.ketQua.canXem.join()).toContain('tuần 11');
});
it('không suy đoán mốc tuần khi chỉ trùng một phần tên bài', async () => {
  const r = await goi({ dong: { ...dong, baiHoc: 'Phép cộng và phép trừ', tuan: 5 } });
  expect(r.nguon.join()).not.toContain('trùng tên');
});

describe('Giải độc lập và kiểm tra từng lựa chọn', () => {
  it.each([['ĐĐSS', 'nhiều đáp án'], ['SSSS', 'không có phương án']])('cảnh báo %s', async (tungY, lyDo) => {
    tra({ tungY });
    const r = await goi();
    expect(r.muc).toBe('CAN_XEM');
    expect(r.ketQua.canXem.join()).toContain(lyDo);
    expect(r.ketQua.dapAnDung).toBe('khong_du_can_cu');
    expect(r.ketQua.goiY).toBeTruthy();
  });
  it.each(['ĐSSS','SĐ?S','SĐS','',null])('không xác nhận khi AI thiếu hoặc mâu thuẫn %s', async tungY => {
    tra({ tungY });
    expect((await goi()).muc).toBe('CHUA_DU_CAN_CU');
  });
  it('xét đủ ba lựa chọn', async () => {
    tra({ tungY: 'SĐS' });
    expect((await goi({ cau: { ...cau, luaChon: cau.luaChon.slice(0,3) } })).muc).toBe('DAT');
  });
  it('không xác nhận câu mơ hồ', async () => {
    tra({ roNghia: 'khong' });
    const r = await goi();
    expect(r.muc).toBe('CAN_XEM');
    expect(r.ketQua.dapAnDung).toBe('khong_du_can_cu');
  });
  it('ẩn đáp án đúng sai và báo chính xác ý lệch', async () => {
    const r = await goi({ dong: { ...dong, dang: 'DS' }, cau: { ...cau, dapAn: 'SĐĐS' } });
    expect(mock.goi.mock.calls[0][1].noiDung).not.toMatch(/SĐĐS|Mã chấm bí mật/);
    expect(r.ketQua.canXem.join()).toContain('ý số 3');
    expect(r.muc).toBe('CAN_SUA');
    expect(mock.goi).toHaveBeenCalledTimes(1);
  });
  it('nhận đáp án đúng sai viết bằng chữ', async () => {
    expect((await goi({ dong: { ...dong, dang: 'DS' }, cau: { ...cau, dapAn: 'Sai, Đúng, Sai, Sai' } })).muc).toBe('DAT');
  });
  it('tự luận độc lập không gửi đáp án, không đánh dấu đúng thay giáo viên', async () => {
    const r = await goi({ giaiDocLap: true, dong: { ...dong, dang: null, hinhThuc: 'TL' }, cau: { ...cau, dapAn: 'Đáp án ẩn' } });
    expect(mock.goi.mock.calls[0][1].noiDung).not.toMatch(/Đáp án ẩn|Mã chấm bí mật/);
    expect(r.ketQua.nhanXet.join()).toContain('12 + 9 = 21');
    expect(r.muc).toBe('CHUA_DU_CAN_CU');
  });
});

it('loại lời giải trong SGV khỏi lượt độc lập và ghi nguồn đúng', async () => {
  mock.sach.mockResolvedValue({ sgk: 'Phép cộng', sgv: 'Lời giải riêng trong SGV', thieu: [], trangSgkCoChu: [5] });
  const r = await goi();
  expect(mock.goi.mock.calls[0][1].noiDung).not.toContain('Lời giải riêng trong SGV');
  expect(r.nguon).not.toContain('SGV');
  expect(r.ketQua.nhanXet.join()).toContain('B – phù hợp');
  await goi({ dong: { ...dong, dang: null, hinhThuc: 'TL' } });
  expect(mock.goi.mock.calls[1][1].noiDung).toContain('Lời giải riêng trong SGV');
});

it('nguồn chữ OCR chưa kiểm không được đánh dấu đạt', async () => {
  mock.sach.mockResolvedValue({ sgk: 'Phép cộng', sgkOcr: true, baiChung: ['Phép cộng (tr. 5–7)'], sgv: '', thieu: [], trangSgkCoChu: [] });
  const r = await goi();
  expect(r.muc).toBe('CAN_XEM');
  expect(r.nguon.join()).toContain('chưa xác minh từng trang');
});
it('không công nhận đủ nguồn khi sót trang', async () => {
  mock.sach.mockResolvedValue({ sgk: 'Phép cộng', khoang:{tu:5,den:7}, sgv:'', thieu:[], trangSgkCoChu:[5,7] });
  expect((await goi()).muc).toBe('CHUA_DU_CAN_CU');
});
