import { describe, expect, it } from 'vitest';
import { chuanHoaDauBaiMau } from '../src/core/mau-de/ghep-mau';
import { phanTichDiemHuongDan } from '../src/core/de/de';

const r = (t: string, mau = '') => `<w:r><w:rPr><w:b/>${mau}</w:rPr><w:t xml:space="preserve">${t}</w:t></w:r>`;
const p = (...runs: string[]) => `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${runs.join('')}</w:p>`;
const bangTen = `<w:tbl><w:tr><w:tc><w:tcPr><w:tcW w:w="4800" w:type="dxa"/></w:tcPr>${[
  p(r('TRƯỜNG TH TRẦN VĂN ƠN', '<w:color w:val="2E74B5"/>')),
  p(r('HỌ TÊN HS: ……………………………………..')),
  p(r('……………………………………………………………')),
  p(r('LỚP: '), r('…………………………………………...')),
  p(r('NGÀY KIỂM TRA: …………………………')),
].join('')}</w:tc><w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/></w:tcPr>${p(r('GV coi KT1'))}</w:tc></w:tr></w:tbl>`;

const chu = (xml: string) => [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('|');

describe('Chuẩn hoá đầu bài mẫu khi xuất (02/12/2026)', () => {
  const ra = chuanHoaDauBaiMau(bangTen);
  it('bỏ màu chữ: tên trường in đen', () => {
    expect(ra).not.toMatch(/<w:color/);
    expect(ra).toContain('TRƯỜNG TH TRẦN VĂN ƠN');
  });
  it('nhãn + tab chấm vừa ô, không còn dấu chấm gõ tay, bỏ dòng chỉ toàn chấm', () => {
    expect(chu(ra)).toBe('TRƯỜNG TH TRẦN VĂN ƠN|HỌ TÊN HS: |LỚP: |NGÀY KIỂM TRA: |GV coi KT1');
    expect((ra.match(/w:leader="dot"/g) ?? []).length).toBe(3);
    expect(ra).toContain('w:pos="4540"');
    expect(ra).not.toContain('…');
  });
  it('ô khác giữ nguyên', () => {
    expect(ra).toContain('GV coi KT1');
    expect(ra.match(/<w:tc>/g)?.length).toBe(2);
  });
});

describe('Hướng dẫn chấm ghi "Mỗi … 0,5 điểm" (02/12/2026)', () => {
  it('Toán tổng – hiệu 1,5 điểm: mỗi lời giải và phép tính 0,5 điểm, đáp số 0,5 điểm là hợp lệ', () => {
    const kq = phanTichDiemHuongDan('Tìm hai số', 'Mỗi lời giải và phép tính đúng được 0,5 điểm. Đáp số đúng được 0,5 điểm.', 1.5);
    expect(kq?.trangThai).toBe('HOP_LE');
  });
  it('ghi từng bước một dòng vẫn cộng đúng', () => {
    const kq = phanTichDiemHuongDan('Tìm hai số', '- Tìm đúng số lớn: 0,5 điểm\n- Tìm đúng số bé: 0,5 điểm\n- Đáp số đúng: 0,5 điểm', 1.5);
    expect(kq?.trangThai).toBe('HOP_LE');
  });
  it('mỗi 1 điểm mà câu 1,5 điểm thì không chia hết: nhắc xác nhận, không báo lỗi', () => {
    const kq = phanTichDiemHuongDan('Tìm hai số', 'Mỗi bước đúng được 1 điểm.', 1.5);
    expect(kq?.trangThai).toBe('CHUA_RO');
  });
});
