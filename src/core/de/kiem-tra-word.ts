import { strFromU8, unzipSync } from 'fflate';
import { doiChieuNoiDungXuatWord } from './xuat-word';
import type { DeKiemTra } from './de';

export type BanWord = 'hocsinh' | 'giaovien' | 'chung';

// Đọc lại chính tệp trả về sau khi ghép mẫu. Không giải nén dữ liệu ảnh.
export function kiemTraWord(tep: Uint8Array, de: DeKiemTra, ban: BanWord) {
  const ten = 'word/document.xml';
  const ds = unzipSync(tep, { filter: f => f.name === ten && f.originalSize <= 16 * 1024 * 1024 });
  const xml = ds[ten] && strFromU8(ds[ten]);
  if (!xml?.includes('<w:body>') || !xml.includes('</w:document>')) throw new Error('Tệp Word thiếu phần nội dung. Hãy xuất lại.');
  const chu = xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const tv = de.ma_mon === 'TIENG_VIET';
  const coCham = chu.includes(tv ? 'HƯỚNG DẪN CHẤM MÔN TIẾNG VIỆT' : 'HƯỚNG DẪN CHẤM VÀ ĐÁP ÁN');
  const loDapAn = ban === 'hocsinh' && xml.split('</w:p>').some(p =>
    /^(?:Câu\s+\d+[.:)]?\s*)?(?:Đáp án(?: đúng| tham khảo)?|Hướng dẫn chấm)\s*[:：]/iu.test(p.replace(/<[^>]+>/g, '').trim()));
  if (ban === 'hocsinh' && (coCham || loDapAn))
    throw new Error('Phát hiện dấu hiệu lộ đáp án trong bản học sinh. Kiểm tra đề bài và mẫu đầu trang.');
  if (ban !== 'hocsinh' && !coCham) throw new Error('Tệp Word thiếu hướng dẫn chấm.');
  if (ban !== 'giaovien' && !(tv ? chu.includes('Bài đọc thành tiếng') : chu.includes('HẾT')))
    throw new Error('Tệp Word thiếu phần cuối đề học sinh.');
  if (!tv && ban !== 'hocsinh') {
    const loi = doiChieuNoiDungXuatWord(de, xml);
    if (loi.length) throw new Error(loi.join(' '));
  }
}
