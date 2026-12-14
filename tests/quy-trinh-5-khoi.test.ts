import { beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { writeFileSync } from 'node:fs';
import { MAU_MA_TRAN_CHUNG } from '@/core/matrix/templates';
import { danhSachCau, kiemDinhMaTranChung, kiemDinhMaTranRieng, taoMaTranRiengRong } from '@/core/matrix/matrix-template';
import { taoDacTa, kiemDinhDacTa } from '@/core/dac-ta/dac-ta';
import { taoDeTuDacTa, kiemDinhDe, saoChepDeSangKyMoi } from '@/core/de/de';
import { POST as soan } from '@/app/api/de-kiem-tra/soan-cau/route';
import { POST as phanBien } from '@/app/api/de-kiem-tra/doi-chieu-sach/route';
import { GET as xuat } from '@/app/api/de-kiem-tra/xuat/route';
import { docChuTuDocx } from '@/core/utils/docx-text';

const m = vi.hoisted(() => ({ lop: 4, goi: vi.fn(), sach: vi.fn(), lay: vi.fn() }));
vi.mock('@/lib/khoi-lam-viec.server', () => ({ layKhoiLamViec: async () => m.lop }));
vi.mock('@/lib/repositories/cai-dat-ai.repository', () => ({ goiAITheoViec: m.goi, trangThaiViecAI: async () => ({ daCauHinh: true }) }));
vi.mock('@/lib/repositories/sach.repository', () => ({ nguCanhChoCau: m.sach }));
vi.mock('@/lib/repositories/chuong-trinh.repository', () => ({ dsTietPpct: async () => [{ tuan: 2, baiTen: 'Phép cộng' }] }));
vi.mock('@/lib/repositories/bo-nao.repository', () => ({ docBoNaoNeuCo: async () => null }));
vi.mock('@/lib/repositories/ma-tran-dac-ta.repository', () => ({ layDeTheoId: m.lay }));
vi.mock('@/lib/repositories/mau-de.repository', () => ({ fileMauDangDung: async () => null }));

const mon = 'TOAN', ky = 'CUOI_HK1';
const req = (body: object) => new NextRequest('http://localhost/api', { method: 'POST', body: JSON.stringify({ mon, ky, ...body }) });
const tra = (o: object) => ({ traLoi: JSON.stringify(o), tokenVao: 100, tokenRa: 50, thoiGianMs: 45, model: { ten: 'Giả lập', giaVao: 1, giaRa: 2 } });
beforeEach(() => {
  vi.resetAllMocks();
  m.sach.mockResolvedValue({ sgk: 'Lớp 4 có một tổ trực nhật.', sgv: 'Lời giải của giáo viên', thieu: [], trangSgkCoChu: [5] });
});

// Ma trận giả lập để kiểm tra kỹ thuật, không dùng làm đề chuyên môn.
function taoKhung(lop: number) {
  const mt = structuredClone(MAU_MA_TRAN_CHUNG.find(x => x.ma_mon === mon)!);
  mt.lop = 'Lớp ' + lop;
  const bai = mt.bai_kiem_tra[0];
  const phan = bai.phan[0];
  bai.phan = [phan];
  phan.dong = Array.from({length: 10}, (_, i) => ({
    mach: 'Số và phép tính', noi_dung: 'Phép cộng', yccd: ['Thực hiện phép cộng'],
    cau_hoi: [{ cau: String(i+1), y_nho: null, so_cau_tinh: 1, muc: 1, hinh_thuc: 'TN', dang: 'NLC', diem: 1 }],
  }));
  expect(kiemDinhMaTranChung(mt).loi).toEqual([]);
  const rieng = taoMaTranRiengRong(mt);
  rieng.cau_hoi = danhSachCau(mt).map(c => ({ khoa: c.khoa, yccd: c.dong.yccd[0] }));
  expect(kiemDinhMaTranRieng(mt, rieng).loi).toEqual([]);
  const dt = taoDacTa(mt, rieng, 1, { tuanKiemTra: 18 });
  dt.dong.forEach(d => Object.assign(d, { baiHoc: 'Phép cộng', tuan: 2, trangSgk: '5' }));
  expect(kiemDinhDacTa(mt, rieng, dt).hopLe).toBe(false);
  rieng.trang_thai = 'DA_XAC_NHAN';
  expect(kiemDinhDacTa(mt, rieng, dt).loi).toEqual([]);
  return dt;
}

it.each([1,2,3,4,5])('khối %i từ ma trận đến hai bản Word', async lop => {
  m.lop = lop;
  const dt = taoKhung(lop);
  const de = taoDeTuDacTa(dt, 1, {}, undefined, lop);
  const n = lop <= 3 ? 3 : 4;
  for (const [i, dong] of dt.dong.entries()) {
    const c = de.cau[i];
    expect(c.luaChon).toHaveLength(n);
    const luaChon = Array.from({length:n}, (_, k) => String(i+k));
    m.goi.mockResolvedValueOnce(tra({ deBai: `Kết quả của phép tính ${i} + 1 là bao nhiêu?`, luaChon, dapAn: 'B' }));
    const a = await (await soan(req({dong}))).json();
    expect(a.success, a.error).toBe(true);
    expect(a.luotAI[0].usd).toBeCloseTo(0.0002, 8);
    Object.assign(c, a.cau);
    m.goi.mockResolvedValueOnce(tra({ tungY: 'SĐSS'.slice(0,n), roNghia:'co', dapAnTuGiai:'B', minhChung: String(i+1), mucThucTe:1, lyDoMuc:'Cộng trực tiếp', ngonNguDat:'co', trongPhamVi:'co', khopSach:'co', chepNguyenSach:'khong' }));
    const pb = await (await phanBien(req({dong, cau:c}))).json();
    expect(pb.ketQua.dapAnDung).toBe('co');
    expect(pb.nguon).toContain('SGK');
    expect(pb.nguon).not.toContain('SGV');
  }
  expect(kiemDinhDe(dt, de, {lop}).loi).toEqual([]);
  expect(m.goi).toHaveBeenCalledTimes(20);
  m.lay.mockResolvedValue({maMon:mon, ky, duLieu:de});
  const dir = process.env.THU_NAM_KHOI;
  if (dir) writeFileSync(`${dir}/${lop}.json`, JSON.stringify({de,dt}));
  for (const goi of ['hocsinh','giaovien']) {
    const r = await xuat(new NextRequest(`http://localhost/api?id=de&goi=${goi}`));
    expect(r.status).toBe(200);
    const buf = await r.arrayBuffer();
    const chu = await docChuTuDocx(buf);
    expect(chu).toContain('Lớp '+lop);
    expect(chu.includes('HƯỚNG DẪN CHẤM')).toBe(goi === 'giaovien');
    if (goi === 'hocsinh') expect(chu.includes('D. 3')).toBe(n === 4);
    if (dir) writeFileSync(`${dir}/${lop}-${goi}.docx`, new Uint8Array(buf));
  }
  expect(m.goi.mock.calls[0][1].giuNguyenNoiDung).toBe(true);
  const chep = saoChepDeSangKyMoi(dt, 2, {...de,cau:[]}, lop);
  expect(chep.de.cau[0].luaChon).toHaveLength(n);
});

it('thiếu SGK thì dừng trước lượt tính phí', async () => {
  m.sach.mockResolvedValue({sgk:'',sgv:'',thieu:[]});
  expect((await soan(req({dong:taoKhung(4).dong[0]}))).status).toBe(422);
  expect(m.goi).not.toHaveBeenCalled();
});

it('câu TN từ ma trận cũ vẫn ẩn đáp án khi phản biện', async () => {
  const dong = { ...taoKhung(4).dong[0], dang: null };
  m.goi.mockResolvedValueOnce(tra({}));
  await phanBien(req({dong, cau: {deBai:'1 + 1 = ?',luaChon:['1','2','3','4'],dapAn:'B',huongDanCham:'Mã bí mật'}}));
  expect(m.goi.mock.calls[0][1].noiDung).not.toMatch(/Mã bí mật|Đáp án của giáo viên|Lời giải của giáo viên/);
});
it('không mang phương án thứ tư của câu cũ sang đề lớp 3', () => {
  const dt = taoKhung(3);
  const cu = taoDeTuDacTa(dt,1,{},undefined,4);
  const kq = saoChepDeSangKyMoi(dt,2,cu,3);
  expect(kq.daChep).toHaveLength(0);
  expect(kq.de.cau[0].luaChon).toHaveLength(3);
});
it('thử lại sau JSON lỗi, giữ chi phí cả hai lượt', async () => {
  m.lop = 4;
  m.goi.mockResolvedValueOnce({...tra({}),traLoi:'{'}).mockResolvedValueOnce(tra({deBai:'2 + 1 = ?',luaChon:['1','2','3','4'],dapAn:'C'}));
  const r = await (await soan(req({dong:taoKhung(4).dong[0]}))).json();
  expect(r.cau.dapAn).toBe('C');
  expect(r.luotAI).toHaveLength(2);
  expect(r.luotAI[0].usd + r.luotAI[1].usd).toBeCloseTo(0.0004,8);
});

it('dừng trước khi gọi AI khi bài chỉ được dạy sau tuần kiểm tra',async () => {
  const dong = {...taoKhung(4).dong[0], tuanKiemTra:1};
  const r = await soan(req({dong}));
  expect(r.status).toBe(422);
  expect((await r.json()).error).toContain('sau tuần kiểm tra');
  expect(m.goi).not.toHaveBeenCalled();
});
