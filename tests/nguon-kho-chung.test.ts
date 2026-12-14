import { expect, it, vi } from 'vitest';
import { nguCanhChoCau } from '@/lib/repositories/sach.repository';
import { canCuSach } from '@/core/chuong-trinh/sach';

const stub = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({createServerSupabaseClient: async () => ({
  ...stub, auth: {getUser: async () => ({data:{user:{id:'gv'}}})}
})}));
vi.mock('@/lib/repositories/chuong-trinh.repository', () => ({dsMucLucSgk: async () => []}));
vi.mock('@/lib/repositories/quyen-nap', () => ({canQuyenSua: vi.fn()}));

it.each([['KHOA_HOC','kh'],['LS_DL','lsdl'],['CONG_NGHE','cn']])('đọc sách cả năm lớp 5 khi không có RPC %s',async (mon,ma) => {
  stub.rpc.mockResolvedValue({error:{message:'Could not find the function'}});
  const data:Record<string,unknown> = {
    profiles:{organization_id:'truong'}, sach:[],
    sgk_books:[{id:'s',volume:null,status:'DA_TACH'}],
    sgk_sections:[{book_id:'s',title:'Bài mẫu',printed_page_start:9,printed_page_end:11,text_content:'Nội dung bài mẫu'}],
  };
  const loc: string[] = [];
  stub.from.mockImplementation((table:string)=>{
    const q = {data:data[table],select:chain,eq:(k:string,v:unknown)=>{loc.push(k+'='+v);return q;},
      single:chain,neq:chain,order:chain,in:chain,not:chain,limit:chain,lte:chain,gte:chain};
    function chain(): typeof q {return q;}
    return q;
  });
  const k = await nguCanhChoCau(mon,5,{baiHoc:'Bài mẫu',tuan:24,trangSgk:'10'});
  expect(loc).toContain('subject_id=subj-'+ma+'5');
  expect(loc).not.toContain('volume=2');
  expect(k.sgk).toContain('Nội dung bài mẫu');
  expect(k.trangSgkCoChu).toEqual([]);
  expect(canCuSach(k).join()).toContain('Bài mẫu (tr. 9–11)');
});
