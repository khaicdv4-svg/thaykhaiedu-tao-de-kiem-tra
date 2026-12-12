import { describe, it, expect, vi } from 'vitest';
import { chamThu, chonModelChoViec, kiemTraCauHinh, lamSachModels, lamSachPhanViec, ngayConLai, phiToken, tongHopPhi, type ModelAI } from '@/core/services/ai/cau-hinh-ai';
import { goiCoDuPhong } from '@/lib/ai/goi-ai';

const m: ModelAI = { id: 'm', ten: 'Chính', modelId: 'A', diaChiCong: 'https://example.test/v1', chuan: 'openai', giaVao: 2, giaRa: 8, duPhong: 'n' };
const n: ModelAI = { ...m, ten: 'Phụ', id: 'n', modelId: 'B', giaVao: 1, giaRa: 4, duPhong: undefined };
const y = { noiDung: 'Ví dụ' };
const ok = () => Response.json({ choices: [{ message: { content: 'OK' } }], usage: { prompt_tokens: 200, completion_tokens: 50 } });
const cong = (status: number, code = '') => vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ error: { code } }, { status })).mockImplementation(async () => ok());
describe('Chọn model và dự phòng', () => {
  it('cấu hình cũ kế thừa soạn đề và cho phép tách phản biện', () => {
    const c = { models: lamSachModels([m,n]), phanViec: lamSachPhanViec({ MAC_DINH: 'n', SOAN_DE: 'm' }) };
    expect(kiemTraCauHinh(c)).toEqual([]);
    expect(chonModelChoViec(c,'PHAN_BIEN')?.id).toBe('m');
    c.phanViec.PHAN_BIEN = 'n';
    expect(chonModelChoViec(c,'PHAN_BIEN')?.id).toBe('n');
  });
  it('tính ngày theo giờ Việt Nam', () => {
    const a = { ...m, ngungTu:'2027-01-01' };
    expect(ngayConLai(a, Date.parse('2026-12-31T16:59:59Z'))).toBe(1);
    expect(ngayConLai(a, Date.parse('2026-12-31T17:00:00Z'))).toBe(0);
  });
  it('từ chối ngày sai', () => {
    expect(kiemTraCauHinh({ models:[{...m, ngungTu:'2027-02-30'},n], phanViec:{ MAC_DINH:'m' } }).join()).toContain('ngày');
  });
  it('bỏ qua model hết hạn', async () => {
    const f = vi.fn<typeof fetch>(async () => ok());
    const k = await goiCoDuPhong({...m, ngungTu:'2000-01-01'},[n],'k',y,f);
    expect(k.model.id).toBe('n');
    expect(f).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(f.mock.calls[0][1]?.body)).model).toBe('B');
  });
  it.each([[400,'model_deprecated'],[404,'model_not_found'],[410,''],[429,''],[503,'']] as const)('chuyển một lần với %i %s', async (status, code) => {
    const f = cong(status,code);
    const k = await goiCoDuPhong(m,[m,n],'k',y,f);
    expect(f).toHaveBeenCalledTimes(2);
    expect(k.model.id).toBe('n');
    expect(k.bao).toContain('Phụ');
    expect(phiToken(k.model,k)).toBeCloseTo(0.0004,8);
  });
  it.each([[401,''],[403,''],[400,''],[404,''],[429,'insufficient_quota']] as const)('giữ nguyên khi %i %s', async (status,code) => {
    const f = cong(status,code);
    await expect(goiCoDuPhong(m,[m,n],'k',y,f)).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(1);
  });
  it.each([{diaChiCong:'https://other.test/v1'},{giaRa:9},{giaVao:undefined},{ngungTu:'2000-01-01'},{modelId:'A'},{chuan:'anthropic' as const}])('loại dự phòng không phù hợp %j', async thay => {
    const f = cong(503);
    await expect(goiCoDuPhong(m,[m,{...n,...thay}],'k',y,f)).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('không chuyển khi chưa cho phép', async () => {
    const f = cong(503);
    await expect(goiCoDuPhong({...m,duPhong:undefined},[n],'k',y,f)).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('không chuyển ảnh nếu chưa khai báo hỗ trợ', async () => {
    const f = cong(503);
    await expect(goiCoDuPhong(m,[n],'k',{...y,anh:[{loai:'image/png',base64:'AA=='}]},f)).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('không chuyển tiếp lần ba', async () => {
    const f = vi.fn<typeof fetch>(async () => new Response('',{status:503}));
    await expect(goiCoDuPhong(m,[m,{...n,duPhong:'m'}],'k',y,f)).rejects.toThrow('cũng không');
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('lỗi mạng không tự gửi lại', async () => {
    const f = vi.fn<typeof fetch>().mockRejectedValue(new Error('mất mạng'));
    await expect(goiCoDuPhong(m,[m,n],'k',y,f)).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('thiếu token không tính là miễn phí', () => {
    expect(phiToken(n,{})).toBeNull();
    expect(tongHopPhi([{ten:'A',usd:null,ms:10},{ten:'B',usd:0.05,ms:10}])).toMatchObject({so:2,usd:0.05,thieu:1});
  });
  it('chấm bài thử thống nhất', () => {
    expect(chamThu('[36,63,85,45]')).toBe(4);
    expect(chamThu('[36,63,85,42]')).toBe(3);
    expect(chamThu('OK')).toBe(0);
  });
});
