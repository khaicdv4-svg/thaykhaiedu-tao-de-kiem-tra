/**
 * ThayKhaiEdu - Rà soát chất lượng câu hỏi và đáp án trên toàn đề (hàm thuần, không gọi AI).
 *
 * Nguyên tắc:
 * - Chỉ cảnh báo lộ đáp án khi chỉ ra được phần học sinh nhìn thấy ở câu nguồn có thể dùng để lấy điểm ở câu đích.
 * - Hiển thị hai trích đoạn nguyên văn (phần học sinh nhìn thấy & yêu cầu/ý chấm ở câu đích) và nêu rõ ý nào bị lộ.
 * - Không dùng danh sách từ cấm cố định; không cảnh báo chỉ vì trùng từ chủ đề chung (ví dụ "chậu", "cây").
 * - Gộp các phát hiện cùng một ý chấm để tránh lặp cảnh báo.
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
  /** Tóm tắt ngắn gọn để hiển thị 1 dòng trên giao diện: câu liên quan, bằng chứng, việc cần xem. */
  tomTat: string;
  /** Trích đoạn nguyên văn phần học sinh nhìn thấy ở câu nguồn. */
  trichDoanNguon?: string;
  /** Trích đoạn nguyên văn yêu cầu / ý chấm ở câu đích. */
  trichDoanDich?: string;
  /** Diễn giải chi tiết (hiển thị trong mục "Xem chi tiết"). */
  giaiThich: string;
  deXuatSua: string;
  doiMucDoHoacYccd?: string;
}

const chuanHoa = (s: string) =>
  s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

// Chỉ lọc hư từ ngữ pháp tiếng Việt; KHÔNG dùng danh sách từ cấm chủ đề cố định.
const HU_TU = new Set([
  'của', 'và', 'các', 'những', 'một', 'hai', 'ba', 'bốn', 'trong', 'ngoài', 'cho', 'với', 'được', 'làm', 'khi',
  'nào', 'gì', 'sao', 'như', 'thế', 'này', 'đó', 'sau', 'trước', 'để', 'về', 'từ', 'theo', 'hoặc', 'hay', 'nếu',
  'thì', 'mà', 'là', 'có', 'không', 'đúng', 'sai', 'em', 'hãy', 'nêu', 'kể', 'tên', 'trình', 'bày', 'giải', 'thích',
  'câu', 'ý', 'điểm', 'biện', 'pháp', 'cách', 'việc', 'bạn', 'học', 'sinh', 'phù', 'hợp', 'trên', 'dưới',
  'cùng', 'nhiều', 'ít', 'lớn', 'nhỏ', 'đủ', 'mỗi', 'rồi', 'nên', 'vào', 'ra', 'ở', 'tại', 'đến', 'bằng', 'gồm', 'bị',
]);

function tuNoiDung(s: string): string[] {
  return chuanHoa(s).split(' ').filter((w) => w.length >= 2 && !HU_TU.has(w));
}

/** Tạo cụm 2 từ liên tiếp thật sự trong chuỗi gốc (không bắc cầu qua hư từ bị xóa như "giá thể [trong] chậu"). */
function tachCumHaiTu(s: string): string[] {
  const tatCa = chuanHoa(s).split(' ').filter((w) => w.length >= 2);
  const kq: string[] = [];
  for (let i = 0; i < tatCa.length - 1; i++) {
    const a = tatCa[i];
    const b = tatCa[i + 1];
    if (!HU_TU.has(a) && !HU_TU.has(b)) kq.push(`${a} ${b}`);
  }
  return kq;
}

/**
 * Tách các ý chấm riêng lẻ từ đáp án & hướng dẫn chấm của câu đích.
 * Bỏ các dòng quy định không cho điểm / trừ điểm (0 điểm, không cho điểm).
 * Gộp các ý trùng ngữ nghĩa giữa đáp án và hướng dẫn chấm để tránh cảnh báo lặp.
 */
function tachYChamDich(c: CauDe): string[] {
  const tach = (s: string) =>
    s
      .split(/\n+|;\s*|(?<!\d)\.\s+|(?=\(\d+\)\s+)|(?=Bước\s+\d+[:.])/i)
      .map((x) => x.replace(/\(?\d+(?:[.,]\d+)?\s*(?:điểm|đ)(?![\p{L}\d])\)?/giu, '').trim())
      .filter((x) =>
        x.length >= 8
        && !/^(lưu ý|ghi chú|điểm tối đa|tổng|cách chấm|đáp án|chấp nhận cách nói|học sinh\s+chỉ|ý\s+sai|trả\s+lời\s+sai|nếu\s+học\s+sinh|mỗi\s+ý\s+đúng|nêu\s+đúng\s+\w+\s+trong\s+các)/i.test(x)
        && !/(không cho điểm|không có điểm|không được điểm|không tính điểm|bị trừ|0\s*điểm|bỏ trống)/i.test(x),
      );

  const hd = tach(c.huongDanCham);
  const da = tach(c.dapAn);
  const kq = [...hd];
  for (const yDa of da) {
    const tuDa = new Set(tuNoiDung(yDa));
    const daCo = kq.some((yHd) => {
      const tuHd = tuNoiDung(yHd);
      if (!tuHd.length || !tuDa.size) return false;
      const giao = tuHd.filter((w) => tuDa.has(w)).length;
      return giao / Math.min(tuHd.length, tuDa.size) >= 0.6;
    });
    if (!daCo) kq.push(yDa);
  }
  return kq;
}

/** Tách từng câu văn / phương án nhỏ mà học sinh nhìn thấy ở câu nguồn để chỉ trích đúng vế liên quan. */
function cacDoanHocSinhThay(c: CauDe): string[] {
  const cauDan = c.deBai
    .split(/(?<=[.?!])\s+|\n+/)
    .map((x) => x.trim())
    .filter((x) => x.length >= 6);
  const pa = c.luaChon.map((x) => x.trim()).filter((x) => x.length >= 6);
  return [...cauDan, ...pa];
}

/** 1. Lộ đáp án ngay trong câu dẫn (ví dụ hỏi chất liệu của "chậu nhựa" và "chậu xi măng"). */
function kiemTraLoTrongCauDan(c: CauDe): CanhBaoChatLuong | null {
  const de = chuanHoa(c.deBai);
  const da = chuanHoa(`${c.dapAn} ${c.huongDanCham}`);
  if (!de || !da) return null;

  const hoiChatLieu = /chất liệu|làm bằng|làm từ|vật liệu/.test(de);
  const mauChatLieu = /(chậu\s+(?:nhựa|xi măng|sứ|đất nung|gốm|gỗ)|bằng\s+(?:nhựa|xi măng|sứ|đất nung|gốm|gỗ|sắt|thủy tinh))/g;
  const khopDe = [...de.matchAll(mauChatLieu)].map((m) => m[1]);
  if (hoiChatLieu && khopDe.length > 0) {
    const trungDa = khopDe.filter((k) => da.includes(k.replace(/^(chậu|bằng)\s+/, '')));
    if (trungDa.length > 0) {
      const ten = nhanCau(c);
      return {
        khoa: c.khoa,
        cau: ten,
        cauLienQuan: [ten],
        loai: 'LO_TRONG_CAU_DAN',
        tomTat: `Câu dẫn nêu sẵn "${trungDa.join('", "')}" đúng với đáp án cần hỏi — cần ẩn tên chất liệu và kèm dữ kiện nhận biết.`,
        trichDoanNguon: c.deBai.trim(),
        trichDoanDich: c.dapAn.trim(),
        giaiThich: `${ten} hỏi về chất liệu nhưng câu dẫn đã nêu sẵn "${trungDa.join('", "')}", học sinh có thể chép thẳng từ đề bài để lấy điểm.`,
        deXuatSua: 'Đổi tên gọi trong câu dẫn (ví dụ: "chậu A và chậu B") đồng thời bổ sung hình ảnh hoặc dữ kiện mô tả đặc điểm nhận biết để học sinh có căn cứ xác định chất liệu.',
        doiMucDoHoacYccd: 'Khi đổi sang "chậu A, chậu B", cần giữ đúng YCCĐ nhận biết/so sánh đặc điểm chậu và bổ sung hình hoặc dữ kiện nhận biết.',
      };
    }
  }
  return null;
}

/** 2. Mâu thuẫn giả thiết đề bài với đáp án/hướng dẫn chấm. */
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
      tomTat: 'Đề cho biết đã chuẩn bị đủ vật liệu, dụng cụ nhưng hướng dẫn chấm vẫn cho điểm bước chuẩn bị.',
      trichDoanNguon: c.deBai.trim(),
      trichDoanDich: c.huongDanCham.trim(),
      giaiThich: `${ten}: đề bài nêu đã chuẩn bị đủ vật liệu, dụng cụ nhưng đáp án/hướng dẫn chấm vẫn dành điểm cho bước chuẩn bị.`,
      deXuatSua: 'Bỏ phần cho điểm bước chuẩn bị vật liệu, dụng cụ và chuyển điểm đó sang các bước thực hành chính.',
    };
  }
  return null;
}

/** 3. Đáp án / hướng dẫn chấm chứa biện pháp không phù hợp. */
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
        tomTat: `Hướng dẫn chấm chấp nhận biện pháp không phù hợp (${bp.lyDo}).`,
        trichDoanNguon: c.deBai.trim(),
        trichDoanDich: c.huongDanCham.trim() || c.dapAn.trim(),
        giaiThich: `${ten}: hướng dẫn chấm/đáp án chấp nhận biện pháp sai kĩ thuật (${bp.lyDo}).`,
        deXuatSua: 'Loại bỏ biện pháp sai khỏi đáp án/hướng dẫn chấm; chỉ giữ cách chăm sóc phù hợp (đặt nơi râm mát/ánh sáng dịu, tưới đủ ẩm vào sáng sớm hoặc chiều mát).',
      };
    }
  }
  return null;
}

/**
 * 4. Phát hiện câu này tiết lộ trực tiếp đáp án của câu khác.
 * - Chỉ cảnh báo khi một câu nguồn cung cấp đủ bằng chứng thực sự (>= 50% từ khóa nội dung của ý chấm
 *   HOẶC liệt kê >= 2 thành phần của ý chấm) chứ không chỉ trùng 2 từ đơn lẻ (như "hô hấp; con người").
 * - Gộp tất cả các ý bị lộ theo cùng cặp "Câu nguồn → Câu đích" thành một mục để giáo viên dễ đọc.
 */
function kiemTraLoDapAnCheo(cau: CauDe[]): CanhBaoChatLuong[] {
  const tanSuatCum = new Map<string, number>();
  for (const c of cau) {
    for (const cum of new Set(tachCumHaiTu(`${c.deBai} ${c.luaChon.join(' ')}`))) {
      tanSuatCum.set(cum, (tanSuatCum.get(cum) ?? 0) + 1);
    }
  }
  const cumChuDeChung = new Set([...tanSuatCum.entries()].filter(([, n]) => n >= 3).map(([k]) => k));

  // Gom theo cặp "khoaNguon -> khoaDich"
  const nhomTheoCap = new Map<string, {
    nguon: CauDe;
    dich: CauDe;
    mucLo: { yCham: string; trichDoanNguon: string }[];
  }>();

  for (const dich of cau) {
    if (dich.hinhThuc !== 'TL') continue;
    const cacY = tachYChamDich(dich);
    if (!cacY.length) continue;

    for (const yCham of cacY) {
      const yChuan = chuanHoa(yCham);
      const tuY = [...new Set(tuNoiDung(yCham))];
      const cumY = [...new Set(tachCumHaiTu(yCham))].filter((x) => !cumChuDeChung.has(x));
      if (tuY.length < 3) continue;

      for (const nguon of cau) {
        if (nguon.khoa === dich.khoa) continue;
        const doanThay = cacDoanHocSinhThay(nguon);
        let doanKhop: string | null = null;

        for (const doan of doanThay) {
          const doanChuan = chuanHoa(doan);
          const tuDoan = new Set(tuNoiDung(doan));
          const tuTrung = tuY.filter((w) => tuDoan.has(w));
          const tyLePhu = tuTrung.length / tuY.length;

          const cumDoan = new Set(tachCumHaiTu(doan).filter((x) => !cumChuDeChung.has(x)));
          const cumTrung = cumY.filter((x) => cumDoan.has(x));

          const thanhPhan = yCham
            .split(/[,;]+/)
            .map((p) => chuanHoa(p))
            .filter((p) => p.length >= 6 && tuNoiDung(p).length >= 2);
          const tpTrung = thanhPhan.filter((p) => doanChuan.includes(p));

          const loTrucTiep =
            (yChuan.length >= 16 && doanChuan.includes(yChuan)) ||
            tpTrung.length >= 2 ||
            (cumTrung.length >= 2 && tyLePhu >= 0.5) ||
            (cumTrung.length >= 1 && tyLePhu >= 0.65);

          if (loTrucTiep) {
            doanKhop = doan;
            break;
          }
        }

        if (!doanKhop) continue;
        const key = `${nguon.khoa}->${dich.khoa}`;
        const existing = nhomTheoCap.get(key);
        if (existing) {
          if (!existing.mucLo.some((m) => m.yCham === yCham)) {
            existing.mucLo.push({ yCham, trichDoanNguon: doanKhop });
          }
        } else {
          nhomTheoCap.set(key, { nguon, dich, mucLo: [{ yCham, trichDoanNguon: doanKhop }] });
        }
      }
    }
  }

  const kq: CanhBaoChatLuong[] = [];
  for (const g of nhomTheoCap.values()) {
    const tenNguon = nhanCau(g.nguon);
    const tenDich = nhanCau(g.dich);
    const dsY = g.mucLo.map((m) => `"${m.yCham}"`).join('; ');
    const trichNguon = [...new Set(g.mucLo.map((m) => `${tenNguon}: "${m.trichDoanNguon}"`))].join(' | ');
    kq.push({
      khoa: g.dich.khoa,
      cau: tenDich,
      cauLienQuan: [tenNguon, tenDich],
      loai: 'LO_DAP_AN_CHEO',
      tomTat: `Đoạn học sinh thấy ở ${tenNguon} gợi trực tiếp ý chấm ${dsY} của ${tenDich}.`,
      trichDoanNguon: trichNguon,
      trichDoanDich: `Ý chấm ${tenDich}: ${dsY}`,
      giaiThich: `Phần học sinh nhìn thấy ở ${tenNguon} cung cấp trực tiếp nội dung để trả lời ${g.mucLo.length} ý của ${tenDich}: ${dsY}.`,
      deXuatSua: `Điều chỉnh ${tenNguon} hoặc đổi ý hỏi của ${tenDich} để học sinh không lấy được đáp án từ câu trước.`,
      doiMucDoHoacYccd: `Khi sửa ${tenNguon} hoặc ${tenDich}, kiểm tra lại để giữ đúng YCCĐ và mức độ trong ma trận.`,
    });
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
