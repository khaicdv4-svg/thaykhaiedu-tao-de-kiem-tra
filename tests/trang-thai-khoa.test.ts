import {expect,it} from 'vitest';
import {moTaKhoa,xacNhanLuuKhoa} from '../src/core/services/ai/trang-thai-khoa';
const key = '  khoa-gia-lap-1234  ';
it('chỉ hiện đuôi khi nhập và tách trạng thái lưu',()=>{
  expect(moTaKhoa(key,false).text).toBe('Đã nhận khóa mới ••••1234. Chưa lưu.');
  expect(xacNhanLuuKhoa(key,false,{coKhoa:true,khoaDuoi:'1234'})).toContain('Đã lưu khóa');
});
it('không hiện khóa ngắn hoặc có khoảng trắng',()=>{
  for(const k of ['abc','   ','khoa sai 123456']) expect(moTaKhoa(k,false).loi).toBe(true);
});
it('không báo thành công khi máy chủ trả khóa cũ',()=>{
  const cu={coKhoa:true,khoaDuoi:'0000'};
  expect(()=>xacNhanLuuKhoa(key,false,cu)).toThrow();
  expect(()=>xacNhanLuuKhoa('',true,cu)).toThrow();
  expect(xacNhanLuuKhoa('',true,{coKhoa:false})).toContain('Đã xóa');
});
