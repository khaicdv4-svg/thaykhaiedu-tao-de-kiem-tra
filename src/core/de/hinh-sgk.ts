/**
 * ThayKhaiEdu - Quy định của tổ về hình minh họa trong đề (hàm thuần).
 *
 * 1. Ưu tiên hình lấy từ sách giáo khoa; không có mới để AI vẽ.
 * 2. Bản đồ, lược đồ (lãnh thổ Việt Nam, các vùng, tỉnh) AI TUYỆT ĐỐI không vẽ: bản đồ quốc gia là vấn đề
 *    nhạy cảm, vẽ sai hình dáng hoặc thiếu quần đảo Hoàng Sa, Trường Sa là sai nghiêm trọng.
 *    Chỉ dùng lược đồ, bản đồ in trong SGK (thầy cắt từ trang sách) hoặc bản đồ chính thức thầy tự chèn.
 */

const BAN_DO = /bản\s*đồ|lược\s*đồ|ban\s*do|luoc\s*do/i;

/** Câu hoặc mô tả hình cần bản đồ, lược đồ (kiểu LUOC_DO hoặc nhắc tới bản đồ, lược đồ). */
export function laHinhBanDo(p: { kieu?: string | null; moTa?: string | null; deBai?: string | null }): boolean {
  if (p.kieu === 'LUOC_DO') return true;
  return BAN_DO.test(`${p.moTa ?? ''} ${(p.deBai ?? '').replace(/\[Hình\s*\d+\]/gi, '')}`);
}

export const LY_DO_KHONG_VE_BAN_DO =
  'Bản đồ, lược đồ không để AI vẽ (dễ sai hình dáng lãnh thổ, thiếu Hoàng Sa, Trường Sa). Sách không có lược đồ hợp với câu thì thầy cô bấm "Cắt hình từ SGK" hoặc đổi câu hỏi';

/** Hình do AI vẽ (svgSangHinh đặt tên "AI vẽ"). */
export function laHinhAIVe(h: { ten?: string; chuThich?: string }): boolean {
  return h.ten === 'AI vẽ';
}

/** Số trang SGK đầu tiên ghi trong ô "Trang SGK" của đặc tả: "tr. 45–47", "Trang 45, 46", "45" → 45. */
export function trangSgkDauTien(trangSgk: string | null | undefined): number | null {
  const m = (trangSgk ?? '').match(/\d+/);
  if (!m) return null;
  const n = Number(m[0]);
  return n > 0 && n < 1000 ? n : null;
}

/** Tập sách theo tuần (tuần 1–18 tập 1, sau đó tập 2), khi đặc tả không ghi tập. */
export function tapTheoTuan(tuan: number | null | undefined): 1 | 2 {
  return (tuan ?? 0) > 18 ? 2 : 1;
}

/** Trang PDF tương ứng trang sách: trang 1 của sách nằm ở trang PDF số trangDauPdf. */
export function trangPdfCuaTrangSach(trangSach: number, trangDauPdf: number | null | undefined): number {
  return trangSach + Math.max(1, trangDauPdf ?? 1) - 1;
}

// --- AI tìm hình trong trang SGK ---------------------------------------------------------------------------

export const HE_THONG_TIM_HINH_SGK = `Bạn là giáo viên tiểu học Việt Nam chọn hình minh họa cho MỘT câu của đề kiểm tra, lấy từ ảnh các trang sách giáo khoa được gửi kèm (mỗi ảnh ghi số trang).
Quy tắc:
- Tìm trong các trang một hình (tranh, ảnh, sơ đồ, lược đồ, bản đồ, bảng, biểu đồ) phù hợp để học sinh nhìn và trả lời câu hỏi. Không có hình phù hợp thì trả "coHinh": false, KHÔNG chọn bừa.
- "khung": vùng cắt [x0, y0, x1, y1] theo thang 0–1000 của ảnh trang đó (0,0 ở góc trên trái). Lấy TRỌN hình: đủ chú giải, tên hình, kí hiệu; bản đồ Việt Nam phải gồm cả ô quần đảo Hoàng Sa, Trường Sa. Không cắt ngang chữ, không lấy chữ bài học xung quanh. Thừa một chút lề trắng tốt hơn thiếu.
- "che": các vùng [x0, y0, x1, y1] (cùng thang, trên ảnh trang) cần che trắng vì chữ trên hình chính là đáp án (ví dụ câu hỏi "vùng A là vùng nào" thì che tên vùng đó). Không cần che thì [].
- "nhan": các nhãn cần ghi thêm {"x", "y", "chu"} (cùng thang) khi câu hỏi nói tới A, B, C, D mà hình trong sách chưa có, đặt đúng chỗ đối tượng được hỏi. Không cần thì [].
- Câu hỏi và phương án phải trả lời được từ hình sau khi cắt, che, ghi nhãn. Nếu không thể, trả "coHinh": false.
- Chỉ trả về MỘT khối JSON, không lời dẫn: {"coHinh": boolean, "trang": number, "khung": [number, number, number, number], "che": number[][], "nhan": [{"x": number, "y": number, "chu": string}], "lyDo": string}.`;

export interface KetQuaTimHinh { coHinh: boolean; trang: number; khung: [number, number, number, number]; che: [number, number, number, number][]; nhan: { x: number; y: number; chu: string }[]; lyDo: string }

const kep = (x: unknown) => Math.max(0, Math.min(1000, Number(x) || 0));
const hop = (k: unknown): [number, number, number, number] | null => {
  if (!Array.isArray(k) || k.length !== 4) return null;
  const [a, b, c, d] = k.map(kep);
  const x0 = Math.min(a, c), x1 = Math.max(a, c), y0 = Math.min(b, d), y1 = Math.max(b, d);
  return x1 - x0 >= 30 && y1 - y0 >= 30 ? [x0, y0, x1, y1] : null;
};

/** Đọc JSON AI trả về; khung sai, trang không thuộc các trang đã gửi thì coi như không có hình. */
export function docKetQuaTimHinh(traLoi: string, trangCo: number[]): KetQuaTimHinh | null {
  const s = traLoi.replace(/```[a-z]*\n?/gi, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  let j: Record<string, unknown>;
  try { j = JSON.parse(s.slice(a, b + 1)) as Record<string, unknown>; } catch { return null; }
  const lyDo = typeof j.lyDo === 'string' ? j.lyDo.slice(0, 300) : '';
  const khung = hop(j.khung);
  const trang = Number(j.trang);
  if (j.coHinh !== true || !khung || !trangCo.includes(trang)) return { coHinh: false, trang: 0, khung: [0, 0, 0, 0], che: [], nhan: [], lyDo };
  const che = (Array.isArray(j.che) ? j.che : []).map(hop).filter((x): x is [number, number, number, number] => !!x).slice(0, 12);
  const nhan = (Array.isArray(j.nhan) ? j.nhan : [])
    .map((n) => n as Record<string, unknown>)
    .filter((n) => typeof n.chu === 'string' && /^[A-H1-9]$/.test(String(n.chu).trim()))
    .map((n) => ({ x: kep(n.x), y: kep(n.y), chu: String(n.chu).trim() }))
    .slice(0, 8);
  return { coHinh: true, trang, khung, che, nhan, lyDo };
}

export function loiNhacTimHinh(p: { tenMon: string; deBai: string; luaChon: string[]; moTa: string; trangs: number[] }): string {
  const lc = p.luaChon.some((x) => x.trim()) ? `\nPhương án: ${p.luaChon.map((x, i) => `${'ABCD'[i] ?? i + 1}. ${x}`).join(' | ')}` : '';
  return `Môn ${p.tenMon} lớp 4. Ảnh gửi kèm lần lượt là SGK trang ${p.trangs.join(', ')}.
Câu hỏi (dòng [Hình 1] là chỗ đặt hình): ${p.deBai}${lc}
${p.moTa.trim() ? `Hình cần có: ${p.moTa.trim()}` : 'Tự xác định hình cần có từ câu hỏi.'}
Chọn hình trong sách cho câu này.`;
}
