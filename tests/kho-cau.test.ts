import { describe, expect, it } from 'vitest';
import { coNoiDung, dauCauHoi, docTrungY, ganGiong, khoaBanSua, lichSuCau } from '@/core/de/kho-cau';
import { goiYTuNganHang, type CauNganHangGoiY } from '@/core/de/goi-y-ngan-hang';
import { NOI_DUNG_RONG, type CauDe } from '@/core/de/de';

const c: CauDe = { ...NOI_DUNG_RONG, khoa:'a', cau:'1', muc:1, diem:0.5, dang:'NLC', hinhThuc:'TN', yNho:null, yccd:'Tính tổng hai số' };
const noiDung = { ...NOI_DUNG_RONG, deBai:'Tổng của 12 và 15 là bao nhiêu?', luaChon:['25','26','27','28'], dapAn:'C' };
const b = { id:'1', maMon:'TOAN', ky:'CUOI_HK1', muc:1, dang:'NLC', hinhThuc:'TN' as const, yccd:c.yccd, daKiemDinh:true, diemGoiY:0.5, noiDung };
const loc = {lop:4,mon:'TOAN',ky:b.ky,trongPhan:()=>true,dangBai:()=>undefined};
describe('Gợi ý đã kiểm định', () => {
  it.each([1,2,3,4,5])('đủ phương án đúng khối %i', lop => {
    const n = lop < 4 ? 3 : 4;
    const ds = goiYTuNganHang([c],[{...b,noiDung:{...noiDung,luaChon:noiDung.luaChon.slice(0,n)}}],{...loc,lop});
    expect(ds).toHaveLength(1);
    expect(goiYTuNganHang([c],[b],{...loc,lop})).toHaveLength(n === 4 ? 1 : 0);
  });
  it.each<Partial<CauNganHangGoiY>>([{daKiemDinh:false},{muc:2},{diemGoiY:1},{maMon:'LS_DL'},{ky:'CUOI_NAM'},{yccd:'Tính hiệu hai số'},{dang:'DS'},{hinhThuc:'TL'},{noiDung:{...noiDung,dapAn:'E'}}])('loại câu khác điều kiện %j', sua => {
    expect(goiYTuNganHang([c],[{...b,...sua}],loc)).toHaveLength(0);
  });
  it('giữ đúng phạm vi', () => {
    expect(goiYTuNganHang([c],[b],{...loc,trongPhan:()=>false})).toHaveLength(0);
  });
  it('ưu tiên đúng kì thay vì bản cũ chưa ghi kì', () => {
    expect(goiYTuNganHang([c],[{...b,id:'cu',ky:undefined},b],loc)[0].cauNganHang.id).toBe(b.id);
  });
  it('không ghi đè nội dung nhập dở', () => {
    for (const p of [{dapAn:'B'},{deBai:'Đã nhập'},{luaChon:['1']},{huongDanCham:'Chấm theo ý'},{ghiChuHinh:'Hình số một'}]) {
      expect(goiYTuNganHang([{...c,...p}],[b],loc)).toHaveLength(0);
    }
    expect(coNoiDung({...c,luaChon:['::','::']})).toBe(false);
  });
  it('không dùng hai bản có đảo phương án', () => {
    const doi = {...noiDung,luaChon:[...noiDung.luaChon].reverse(),dapAn:'B'};
    expect(goiYTuNganHang([c,{...c,khoa:'b'}],[b,{...b,id:'2',noiDung:doi}],loc)).toHaveLength(1);
    expect(goiYTuNganHang([c,{...c,khoa:'b',...doi}],[b],loc)).toHaveLength(0);
  });
});
describe('Lịch sử và bản sửa', () => {
  it('không gộp phép tính khác nhau', () => {
    expect(dauCauHoi({...noiDung,deBai:'1+2'})).not.toBe(dauCauHoi({...noiDung,deBai:'1-2'}));
  });
  it('phân biệt sửa hướng dẫn chấm và sửa đáp án', () => {
    expect(khoaBanSua(noiDung)).not.toBe(khoaBanSua({...noiDung,dapAn:'B'}));
    expect(khoaBanSua(noiDung)).not.toBe(khoaBanSua({...noiDung,huongDanCham:'Mỗi ý 0,5 điểm'}));
  });
  it('đếm một lần mỗi đề, chọn ngày duyệt gần nhất có câu này', () => {
    const x={de_id:'A',ky_kiem_tra:'CUOI_HK1',duyet_luc:'2026-12-12',cau:[noiDung]};
    expect(lichSuCau(noiDung,[x,{...x,duyet_luc:'2026-11-01'},{...x,de_id:'B',cau:[{...noiDung,luaChon:[...noiDung.luaChon].reverse()}]},{...x,de_id:'C',cau:null}])).toEqual([{ky:'CUOI_HK1',ngay:'2026-12-12'},{ky:'CUOI_HK1',ngay:'2026-12-12'}]);
  });
  it('giới hạn so trùng trong môn và bỏ chính nó', () => {
    const ds = ganGiong(b,[b,{...b,id:'khac',maMon:'TIENG_VIET'},...Array.from({length:12},(_,i)=>({...b,id:'x'+i}))]);
    expect(ds).toHaveLength(8);
    expect(ds.every(v=>v.c.id.startsWith('x') && v.trung)).toBe(true);
  });
  it('không tin số thứ tự do AI bịa', () => {
    expect(docTrungY('[1,1,2]',2)).toEqual([1,2]);
    for (const s of ['[0]','[3]','["1"]','không rõ','[1.5]']) expect(docTrungY(s,2)).toBeNull();
  });
});
