/**
 * ThayKhaiEdu - Rà soát chất lượng câu hỏi và đáp án trên toàn đề (hàm thuần, không gọi AI).
 *
 * Phân biệt việc nhiều câu cùng chủ đề với việc câu này tiết lộ trực tiếp đáp án câu khác,
 * lộ đáp án ngay trong câu dẫn, mâu thuẫn giả thiết đề bài, hoặc đáp án phản khoa học.
 * Tái sử dụng trong bước kiểm định hiện có để không tăng chi phí AI.
 */

import { nhanCau, type CauDe, type DeKiemTra } from '@/core/de/de';

export type LoaiVanDeChatLuong =
  | 'LO_DAP_AN_CHEO'
  | 'LO_TRONG_CAU_DAN'
  | 'MAU_THUAN_GIA_THIET'
  | 'BIEN_PHAP_KHONG_PHU_HOP';

export interface CanhBaoChatLuong {
  khoa: string;
  cau: string;
  cauLienQuan: string[];
  loai: LoaiVanDeChatLuong;
  giaiThich: string;
  deXuatSua: string;
  doiMucDoHoacYccd?: string;
}

const chuanHoa = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

const TU_DUNG = new Set([
  'của', 'và', 'các', 'những', 'một', 'hai', 'ba', 'bốn', 'trong', 'ngoài', 'cho', 'với', 'được', 'làm', 'khi',
  'nào', 'gì', 'sao', 'như', 'thế', 'này', 'đó', 'sau', 'trước', 'để', 'về', 'từ', 'theo', 'hoặc', 'hay', 'nếu',
  'thì', 'mà', 'là', 'có', 'không', 'đúng', 'sai', 'em', 'hãy', 'nêu', 'kể', 'tên', 'trình', 'bày', 'giải', 'thích',
  'câu', 'ý', 'điểm', 'biện', 'pháp', 'cách', 'việc', 'cây', 'cảnh', 'hoa', 'chậu', 'trồng', 'chăm', 'sóc', 'bạn',
  'học', 'sinh', 'phù', 'hợp', 'trên', 'dưới', 'cùng', 'nhiều', 'ít', 'lớn', 'nhỏ', 'đủ', 'mỗi', 'rồi', 'nên',
]);

function tachCumTuCoNghia(text: string): string[] {
  const tu = chuanHoa(text).split(' ').filter((w) => w.length >= 2 && !TU_DUNG.has(w));
  const cum: string[] = [];
  for (let i = 0; i < tu.length - 1; i++) {
    cum.push(`${tu[i]} ${tu[i + 1]}`);
  }
  return cum;
}

function tachDanhSachMuc(text: string): string[] {
  return text
    .split(/[\n,;•\-–]+/)
    .map((x) => chuanHoa(x.replace(/\(?\d+(?:[.,]\d+)?\s*(?:điểm|đ)\)?/gi, '')))
    .filter((x) => x.length >= 4);
}

/** 1. Lộ đáp án ngay trong câu dẫn (ví dụ hỏi chất liệu của "chậu nhựa" và "chậu xi măng"). */
function kiemTraLoTrongCauDan(c: CauDe): CanhBaoChatLuong | null {
  const de = chuanHoa(c.deBai);
  const da = chuanHoa(`${c.dapAn} ${c.huongDanCham}`);
  if (!de || !da) return null;

  // Hỏi chất liệu / làm bằng gì mà câu dẫn nêu sẵn "chậu nhựa", "chậu xi măng", "bằng gỗ", "bằng sứ"...
  const hoiChatLieu = /chất liệu|làm bằng|làm từ|vật liệu/.test(de);
  const mauChatLieu = /(chậu\s+(?:nhựa|xi măng|sứ|đất nung|gốm|gỗ)|bằng\s+(?:nhựa|xi măng|sứ|đất nung|gốm|gỗ|sắt|thủy tinh))/g;
  const khopDe = [...de.matchAll(mauChatLieu)].map((m) => m[1]);
  if (hoiChatLieu && khopDe.length > 0) {
    const trungDa = khopDe.filter((k) => {
      const chat = k.replace(/^(chậu|bằng)\s+/, '');
      return da.includes(chat);
    });
    if (trungDa.length > 0) {
      const ten = nhanCau(c);
      return {
        khoa: c.khoa,
        cau: ten,
        cauLienQuan: [ten],
        loai: 'LO_TRONG_CAU_DAN',
        giaiThich: `${ten} hỏi về chất liệu nhưng câu dẫn đã nêu sẵn "${trungDa.join('", "')}", học sinh có thể chép thẳng từ đề bài.`,
        deXuatSua: 'Đổi cách gọi trong câu dẫn (ví dụ: "loại chậu thứ nhất", "chậu A và chậu B" hoặc mô tả đặc điểm/hình ảnh) để không lộ tên chất liệu.',
        doiMucDoHoacYccd: 'Sửa câu dẫn cần giữ nguyên YCCĐ nhận biết/so sánh đặc điểm chậu trồng.',
      };
    }
  }
  return null;
}

/** 2. Mâu thuẫn giả thiết đề bài với đáp án/hướng dẫn chấm (đề đã nói chuẩn bị đủ mà vẫn cho điểm bước chuẩn bị). */
function kiemTraMauThuanGiaThiet(c: CauDe): CanhBaoChatLuong | null {
  const de = chuanHoa(c.deBai);
  const hd = chuanHoa(`${c.dapAn}\n${c.huongDanCham}`);
  if (!de || !hd) return null;

  const daChuanBi = /(đã|chuẩn bị)\s+(đủ|sẵn|xong)?\s*(vật liệu|dụng cụ|nguyên liệu)/.test(de)
    && /đã\s+chuẩn\s+bị|có\s+sẵn|chuẩn\s+bị\s+đủ/.test(de);
  const chamBuocChuanBi = /chuẩn bị\s+(vật liệu|dụng cụ|vật liệu dụng cụ|nguyên liệu)/.test(hd);

  if (daChuanBi && chamBuocChuanBi) {
    const ten = nhanCau(c);
    return {
      khoa: c.khoa,
      cau: ten,
      cauLienQuan: [ten],
      loai: 'MAU_THUAN_GIA_THIET',
      giaiThich: `${ten}: đề bài cho biết đã chuẩn bị đủ vật liệu, dụng cụ nhưng đáp án/hướng dẫn chấm vẫn dành điểm cho bước chuẩn bị.`,
      deXuatSua: 'Bỏ phần cho điểm bước chuẩn bị vật liệu, dụng cụ và phân bổ điểm đó sang các bước thực hành/trồng cây chính.',
    };
  }
  return null;
}

/** 3. Đáp án / hướng dẫn chấm chứa biện pháp phản khoa học hoặc trái yêu cầu phù hợp. */
const BIEN_PHAP_CAM: { re: RegExp; lyDo: string }[] = [
  { re: /(đưa|mang|đặt|để)\s+cây\s+(ra|ngoài)\s+nắng\s+gắt(\s+giữa\s+trưa)?/, lyDo: 'đưa cây ra nắng gắt giữa trưa dễ làm héo, cháy lá cây' },
  { re: /tưới\s+(quá\s+nhiều|ngập\s+úng|liên\s+tục\s+cả\s+ngày)/, lyDo: 'tưới quá nhiều gây úng rễ, chết cây' },
  { re: /không\s+cần\s+tưới\s+nước|bỏ\s+mặc\s+không\s+chăm/, lyDo: 'không tưới nước khiến cây khô héo' },
];

function kiemTraBienPhapKhongPhuHop(c: CauDe): CanhBaoChatLuong | null {
  const hd = chuanHoa(`${c.dapAn}\n${c.huongDanCham}`);
  if (!hd) return null;
  for (const bp of BIEN_PHAP_CAM) {
    if (bp.re.test(hd)) {
      const ten = nhanCau(c);
      return {
        khoa: c.khoa,
        cau: ten,
        cauLienQuan: [ten],
        loai: 'BIEN_PHAP_KHONG_PHU_HOP',
        giaiThich: `${ten}: hướng dẫn chấm/đáp án chấp nhận biện pháp không phù hợp (${bp.lyDo}).`,
        deXuatSua: 'Loại bỏ biện pháp sai khỏi đáp án/hướng dẫn chấm và thay bằng cách chăm sóc đúng kĩ thuật (đặt nơi râm mát/ánh sáng dịu, tưới đủ ẩm vào sáng sớm hoặc chiều mát).',
      };
    }
  }
  return null;
}

/** 4. Phát hiện câu này tiết lộ trực tiếp đáp án của câu khác (phân biệt cùng chủ đề với lộ đáp án). */
function kiemTraLoDapAnCheo(cau: CauDe[]): CanhBaoChatLuong[] {
  const kq: CanhBaoChatLuong[] = [];
  const daBao = new Set<string>();

  for (const tl of cau) {
    if (tl.hinhThuc !== 'TL') continue;
    const mucDapAn = tachDanhSachMuc(`${tl.dapAn}\n${tl.huongDanCham}`);
    const cumDapAn = new Set(tachCumTuCoNghia(`${tl.dapAn} ${tl.huongDanCham}`));
    if (!mucDapAn.length && cumDapAn.size === 0) continue;

    for (const nguon of cau) {
      if (nguon.khoa === tl.khoa) continue;
      // Chỉ xét câu đứng trước hoặc câu trắc nghiệm tiết lộ cho câu tự luận
      const chuNguon = chuanHoa(`${nguon.deBai} ${nguon.luaChon.join(' ')}`);
      if (!chuNguon) continue;

      const cumNguon = new Set(tachCumTuCoNghia(chuNguon));
      const cumTrung = [...cumDapAn].filter((x) => cumNguon.has(x));

      // Đếm số mục trong đáp án TL xuất hiện nguyên vẹn trong câu nguồn
      const mucTrung = mucDapAn.filter((m) => chuNguon.includes(m));

      // Hoặc câu TN liệt kê nhiều cụm từ trùng với đáp án TL (>= 2 cụm 2 từ có nghĩa, hoặc >= 1 mục đáp án đầy đủ >= 10 ký tự)
      const loRo = mucTrung.some((m) => m.length >= 10) || cumTrung.length >= 2;
      if (!loRo) continue;

      const khoaCap = `${nguon.khoa}->${tl.khoa}`;
      if (daBao.has(khoaCap)) continue;
      daBao.add(khoaCap);

      const tenNguon = nhanCau(nguon);
      const tenTl = nhanCau(tl);
      const mauLo = (mucTrung[0] ?? cumTrung.slice(0, 2).join(', ')).trim();
      kq.push({
        khoa: tl.khoa,
        cau: tenTl,
        cauLienQuan: [tenNguon, tenTl],
        loai: 'LO_DAP_AN_CHEO',
        giaiThich: `${tenNguon} có nội dung trùng trực tiếp với đáp án của ${tenTl} ("${mauLo}"), có thể làm lộ đáp án cho học sinh.`,
        deXuatSua: `Điều chỉnh ${tenNguon} (đổi ví dụ/ngữ liệu) hoặc đổi nội dung hỏi của ${tenTl} để hai câu không gợi ý đáp án cho nhau.`,
        doiMucDoHoacYccd: `Khi đổi nội dung ${tenNguon} hoặc ${tenTl}, cần kiểm tra lại để giữ đúng YCCĐ và mức độ trong ma trận.`,
      });
    }
  }
  return kq;
}

/** Rà toàn bộ đề kiểm tra và trả danh sách cảnh báo chất lượng. */
export function kiemTraChatLuongToanDe(de: Pick<DeKiemTra, 'cau'>): CanhBaoChatLuong[] {
  const ds: CanhBaoChatLuong[] = [];
  for (const c of de.cau) {
    const a = kiemTraLoTrongCauDan(c);
    if (a) ds.push(a);
    const b = kiemTraMauThuanGiaThiet(c);
    if (b) ds.push(b);
    const d = kiemTraBienPhapKhongPhuHop(c);
    if (d) ds.push(d);
  }
  ds.push(...kiemTraLoDapAnCheo(de.cau));
  return ds;
}
