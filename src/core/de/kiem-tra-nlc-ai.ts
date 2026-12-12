import { chuCaiDapAnTN, nhanLuaChonTheoLop } from './de';

/** Chỉ chỉnh chỉ dẫn hệ thống, giữ nguyên văn bản sách và bài đọc. */
export function heThongTheoLop(mau: string, lop: number): string {
  return mau.replaceAll('4 phương án', `${nhanLuaChonTheoLop(lop).length} phương án`);
}

export function loiNlcAI(c: { luaChon: string[]; dapAn: string }, lop: number): string | null {
  const nhan = nhanLuaChonTheoLop(lop);
  const ds = c.luaChon.map((x) => x.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase());
  if (ds.length !== nhan.length || ds.includes('') || new Set(ds).size !== ds.length)
    return `Lớp ${lop} cần ${nhan.length} phương án khác nhau, đủ ${nhan.join(', ')}.`;
  const dapAn = chuCaiDapAnTN({ ...c, dang: 'NLC', hinhThuc: 'TN' });
  if (!dapAn || !nhan.includes(dapAn)) return `Đáp án chưa khớp với các phương án ${nhan.join(', ')}.`;
  return null;
}
