/**
 * ThayKhaiEdu - Xuất đề kiểm tra và hướng dẫn chấm ra Word (.docx).
 *
 * Quy cách theo mẫu của tổ: A4, lề hẹp, Times New Roman cỡ 13, đen trắng, dãn dòng 1,3.
 * Đầu đề là khung viền (trường, họ tên, lớp, ngày kiểm tra | tên kì, môn, thời gian, giáo viên coi, số thứ tự),
 * kế đó là bảng Điểm / Nhận xét / GV chấm. Mỗi câu một hàng: điểm ở cột trái, nội dung ở cột phải,
 * ngăn cách bằng một đường kẻ dọc (không khung quanh điểm). Dòng chấm chạy hết bề rộng chữ.
 *
 * Hàm dựng tài liệu là hàm thuần; việc ghi ra tệp do nơi gọi làm (Packer.toBuffer).
 *
 * Giãn dòng dùng kiểu CỐ ĐỊNH (Exactly) để Word, LibreOffice, bản xem trước dàn trang như nhau và app ước
 * lượng được chiều cao từng câu. Nhờ vậy đề môn thường được lấp chỗ trống cuối trang (xem `phanBoChoTrong`):
 * thêm dòng kẻ rải đều cho các câu có chỗ viết, trang toàn trắc nghiệm thì giãn đều khoảng cách giữa các câu.
 */

import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  LeaderType,
  LineRuleType,
  Math as MathWord,
  MathFraction,
  MathRun,
  PageOrientation,
  type ISectionOptions,
  Paragraph,
  type ParagraphChild,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopType,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { TEN_KIEU_HINH } from '@/core/dac-ta/dac-ta';
import { nhanLuaChonTheoLop, NHAN_LUA_CHON, chiSoHinhChuaGan, chuCaiDapAnTN, dapAnHienThi, gomNhomTracNghiem, laBaiToanLoiVan, laDienChoCham, laPhanCauTach, moRongChoCham, nhanCau, soDongToiThieu, soDongTraLoi, tachDeBaiTheoKhung, tachYTrongDeBai, type CauDe, type DeKiemTra } from '@/core/de/de';
import type { DacTa } from '@/core/dac-ta/dac-ta';
import { chuanHoaPhanSo, tachPhanSo } from '@/core/de/phan-so';

export interface ThongTinDe {
  tenTruong: string;
  /** Ví dụ "KTĐK GIỮA HKI - NĂM HỌC 2026 - 2027". */
  tieuDeKy: string;
  /** Ví dụ "TIẾNG VIỆT (ĐỌC HIỂU)". */
  tenMon: string;
  thoiGianPhut: number;
  /** Khối lớp của đề (khối đang làm việc); thiếu thì in lớp 4 như trước */
  lop?: number;
}

const lopCua = (t: ThongTinDe) => t.lop ?? 4;
const tenTruongIn = (ten: string) => {
  const s = ten.trim().replace(/\bTRƯỜNG\s+TIỂU\s+HỌC\b/gi, 'TRƯỜNG TH');
  return s || 'TRƯỜNG TH TRẦN VĂN ƠN';
};

const FONT = 'Times New Roman';
const CO = 26; // 13 pt
/** Bài đọc hiểu, bài đọc thành tiếng: tổ ưu tiên cỡ 14 cho học sinh dễ đọc */
const CO_BAI_DOC = 28;
const DAN_DONG = 312; // 1,3 dòng
const DAN_CAU = 348; // 1,45 dòng cho nội dung câu hỏi: thoáng hơn để dễ đọc
/** Đổi giãn dòng kiểu bội số (240 = 1 dòng) sang khoảng cách cố định (twip) theo cỡ chữ: một dòng đơn Times New Roman ≈ 1,15 cỡ chữ. */
export const gianCoDinh = (dong: number, co = CO) => Math.round((dong / 240) * co * 11.5);
const coDinh = (dong: number, co = CO) => ({ line: gianCoDinh(dong, co), lineRule: LineRuleType.EXACT });
const LE = 1000; // ~1,76 cm (theo mẫu chuẩn)
const LE_TREN = 720; // ~1,27 cm
const LE_DUOI = 700; // ~1,23 cm
const RONG_TRANG = 11906 - LE * 2;
const RONG_DIEM = 1100;
const RONG_NOI_DUNG = RONG_TRANG - RONG_DIEM;
interface Vien { style: (typeof BorderStyle)[keyof typeof BorderStyle]; size: number; color: string }
interface CacVien { top: Vien; bottom: Vien; left: Vien; right: Vien }
const KHONG_VIEN: Vien = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const VIEN_DEN: Vien = { style: BorderStyle.SINGLE, size: 6, color: '000000' };
const CAC_VIEN_KHONG: CacVien = { top: KHONG_VIEN, bottom: KHONG_VIEN, left: KHONG_VIEN, right: KHONG_VIEN };

const fmtDiem = (x: number) => String(x).replace('.', ',');
type Manh = ParagraphChild;
type Run = Manh | Manh[];
const trChu = (text: string, o: { bold?: boolean; italics?: boolean; size?: number } = {}) => new TextRun({ text, font: FONT, size: o.size ?? CO, bold: o.bold, italics: o.italics });
/** Đoạn chữ; phân số dạng a/b được dựng thành công thức Word (tử trên, mẫu dưới). Không có phân số thì chỉ là một đoạn chữ. */
const tr = (text: string, o: { bold?: boolean; italics?: boolean; size?: number } = {}): Run => {
  const manh = tachPhanSo(chuanHoaPhanSo(text));
  if (!manh.some((m) => m.loai === 'ps')) return trChu(text, o);
  return manh.map((m): Manh => m.loai === 'chu'
    ? trChu(m.chu, o)
    : new MathWord({ children: [new MathFraction({ numerator: [new MathRun(m.tu)], denominator: [new MathRun(m.mau)] })] }));
};
const phang = (runs: Run[]): Manh[] => runs.flat();

function doan(runs: Run[] | string, o: { align?: (typeof AlignmentType)[keyof typeof AlignmentType]; truoc?: number; sau?: number; thut?: number; treo?: number; giuDong?: boolean; dong?: number; co?: number } = {}) {
  const con = typeof runs === 'string' ? phang([tr(runs)]) : phang(runs);
  // Đoạn có phân số (công thức) cao hơn dòng chữ thường: để Word tự tính chiều cao, không ép cố định
  const coCongThuc = con.some((x) => x instanceof MathWord);
  const dong = o.dong ?? DAN_DONG;
  return new Paragraph({
    children: con,
    alignment: o.align,
    spacing: { ...(coCongThuc ? { line: dong } : coDinh(dong, o.co)), before: o.truoc ?? 0, after: o.sau ?? 0 },
    indent: o.thut || o.treo ? { left: o.thut ?? 0, ...(o.treo ? { hanging: o.treo } : {}) } : undefined,
    keepLines: true,
    keepNext: o.giuDong,
  });
}

/** Dòng chấm chạy hết bề rộng cột nội dung. */
function dongCham(rong = RONG_NOI_DUNG - 200, dong = 360) {
  return new Paragraph({
    children: [new TextRun({ text: '\u00a0\t', font: FONT, size: CO })], // có kí tự trước tab để dòng giữ đúng chiều cao
    tabStops: [{ type: TabStopType.RIGHT, position: rong, leader: LeaderType.DOT }],
    spacing: { ...coDinh(dong), before: 0, after: 0 },
  });
}

const o2 = (cs: Paragraph[], rong: number, vien: CacVien = CAC_VIEN_KHONG, span = 1, rowSpan = 1, vAlign: typeof VerticalAlign.TOP | typeof VerticalAlign.CENTER | typeof VerticalAlign.BOTTOM = VerticalAlign.TOP) =>
  new TableCell({ children: cs, width: { size: rong, type: WidthType.DXA }, borders: vien, columnSpan: span, ...(rowSpan > 1 ? { rowSpan } : {}), verticalAlign: vAlign, margins: { top: 40, bottom: 40, left: 80, right: 80 } });

// ---------------------------------------------------------------------------
// Đầu đề
// ---------------------------------------------------------------------------

/** Khối đầu đề giãn dòng 1,0 (tổ trưởng duyệt 24/11/2026) */
const D1 = 240;

/** Nhãn có đường chấm nối trên cùng một dòng (tab phải leader chấm) để không bao giờ bị xuống dòng. */
function dongNhanCham(nhan: string, rongO: number) {
  return new Paragraph({
    children: [trChu(`${nhan} \t`)],
    tabStops: [{ type: TabStopType.RIGHT, position: rongO - 180, leader: LeaderType.DOT }],
    spacing: { ...coDinh(D1), before: 120, after: 0 },
    keepLines: true,
  });
}

function dauDe(t: ThongTinDe, tc: { tenMon?: string; phut?: number | null } = {}): (Table | Paragraph)[] {
  const tenMon = tc.tenMon ?? t.tenMon;
  const phut = tc.phut === undefined ? t.thoiGianPhut : tc.phut;
  const c1 = Math.round(RONG_TRANG * 0.455);
  const phaiTong = RONG_TRANG - c1;
  const c2 = Math.floor(phaiTong / 3);
  const c3 = Math.floor(phaiTong / 3);
  const c4 = phaiTong - c2 - c3;
  const khung = { top: VIEN_DEN, bottom: VIEN_DEN, left: VIEN_DEN, right: VIEN_DEN };
  const bang1 = new Table({
    width: { size: RONG_TRANG, type: WidthType.DXA },
    columnWidths: [c1, c2, c3, c4],
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          o2([
            doan([tr(tenTruongIn(t.tenTruong), { bold: true })], { align: AlignmentType.CENTER, dong: D1 }),
            dongNhanCham('HỌ TÊN HS:', c1),
            dongNhanCham('LỚP:', c1),
            dongNhanCham('NGÀY KIỂM TRA:', c1),
          ], c1, khung, 1, 2),
          o2([
            doan([tr(t.tieuDeKy, { bold: true })], { align: AlignmentType.CENTER, dong: D1 }),
            doan([tr(`MÔN ${tenMon} - Lớp ${lopCua(t)}`, { bold: true })], { align: AlignmentType.CENTER, dong: D1 }),
            ...(phut ? [doan(`Thời gian: ${phut} phút`, { align: AlignmentType.CENTER, dong: D1 })] : []),
          ], phaiTong, khung, 3),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          o2([doan([tr('GV coi KT1', { bold: true })], { align: AlignmentType.CENTER, dong: D1 })], c2, khung),
          o2([doan([tr('GV coi KT2', { bold: true })], { align: AlignmentType.CENTER, dong: D1 })], c3, khung),
          o2([doan([tr('Số thứ tự', { bold: true })], { align: AlignmentType.CENTER, dong: D1 })], c4, khung),
        ],
      }),
    ],
  });

  const w = [1500, 3400, 2500, 2506];
  const tong = w.reduce((a, b) => a + b, 0);
  w[1] += RONG_TRANG - tong;
  const bang2 = new Table({
    width: { size: RONG_TRANG, type: WidthType.DXA },
    columnWidths: w,
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: ['Điểm', 'Nhận xét', 'GV chấm KT1', 'GV chấm KT2'].map((h, i) =>
          o2([doan([tr(h, { bold: true })], { align: AlignmentType.CENTER, dong: D1 }), ...(i === 1 ? [dongCham(w[1] - 200), dongCham(w[1] - 200)] : [doan('', { dong: D1 })])], w[i], khung),
        ),
      }),
    ],
  });

  return [bang1, doan('', { sau: 40, dong: D1 }), bang2, doan([tr('PHẦN BÀI LÀM CỦA HỌC SINH', { bold: true })], { align: AlignmentType.CENTER, truoc: 120, sau: 60, dong: D1 })];
}

// ---------------------------------------------------------------------------
// Câu hỏi
// ---------------------------------------------------------------------------

/** Bốn phương án đều ngắn (số, vài chữ) thì xếp được trên một hàng khi đề cần nén */
function motHangPhuongAn(c: CauDe): boolean {
  const ds = c.luaChon.map((x) => x.trim());
  return ds.length === 4 && ds.every((x) => x && x.length <= 14);
}

/** Bốn phương án A–D xếp hai cột: A, B một hàng; C, D hàng kế. Phương án dài thì mỗi phương án một dòng. */
function phuongAn(c: CauDe, dan = DAN_CAU, gon = false): (Paragraph | Table)[] {
  const ds = NHAN_LUA_CHON.map((n, i) => ({ n, v: (c.luaChon[i] ?? '').trim() })).filter((x) => x.v);
  if (!ds.length) return [];
  if (gon && motHangPhuongAn(c)) {
    // Đề cần nén cho vừa số trang: 4 phương án ngắn xếp trên một hàng
    const r4 = Math.floor((RONG_NOI_DUNG - 300) / 4);
    const o4 = (x: { n: string; v: string }) => o2([doan([tr(`${x.n}. `), tr(x.v)], { dong: dan })], r4);
    return [new Table({
      width: { size: r4 * 4, type: WidthType.DXA },
      columnWidths: [r4, r4, r4, r4],
      layout: TableLayoutType.FIXED,
      indent: { size: 300, type: WidthType.DXA },
      rows: [new TableRow({ cantSplit: true, children: ds.map(o4) })],
    })];
  }
  const rong = Math.floor((RONG_NOI_DUNG - 300) / 2);
  const dai = ds.some((x) => x.v.length > 34);
  if (dai || ds.length < 4) return ds.map((x) => doan(`${x.n}. ${x.v}`, { thut: 560, treo: 260, dong: dan, truoc: 20 }));
  const o = (x: { n: string; v: string }) => o2([doan([tr(`${x.n}. `), tr(x.v)], { thut: 240, treo: 240, dong: dan })], rong);
  const hang = (a: { n: string; v: string }, b: { n: string; v: string }) => new TableRow({ cantSplit: true, children: [o(a), o(b)] });
  return [new Table({
    width: { size: rong * 2, type: WidthType.DXA },
    columnWidths: [rong, rong],
    layout: TableLayoutType.FIXED,
    indent: { size: 300, type: WidthType.DXA },
    rows: [hang(ds[0], ds[1]), hang(ds[2], ds[3])],
  })];
}

/** Hình đi kèm câu: xếp ngang, tối đa 4 hình một hàng, chú thích căn giữa dưới mỗi hình. */
function hinhCau(hinh: NonNullable<CauDe['hinh']>, caoToiDa = ANH_CAO, dan = DAN_CAU): Table[] {
  const kq: Table[] = [];
  const mot = Math.min(4, hinh.length);
  const rong = Math.floor((RONG_NOI_DUNG - 200) / mot);
  const toiDaPx = Math.floor((rong - 160) / 15); // 1 px = 15 twip
  for (let i = 0; i < hinh.length; i += mot) {
    const o = (h?: NonNullable<CauDe['hinh']>[number]) => {
      if (!h) return o2([doan('')], rong);
      const m = /^data:image\/(jpeg|png);base64,(.+)$/.exec(h.anh);
      if (!m) return o2([doan('')], rong);
      const tile = Math.min(1, toiDaPx / h.rong, caoToiDa / h.cao);
      const ps: Paragraph[] = [new Paragraph({
        alignment: AlignmentType.CENTER,
        keepNext: !!h.chuThich.trim(),
        spacing: { before: 40, after: 20 },
        children: [new ImageRun({ type: m[1] === 'png' ? 'png' : 'jpg', data: Buffer.from(m[2], 'base64'), transformation: { width: Math.max(1, Math.round(h.rong * tile)), height: Math.max(1, Math.round(h.cao * tile)) } })],
      })];
      if (h.chuThich.trim()) ps.push(doan([tr(h.chuThich.trim())], { align: AlignmentType.CENTER, dong: dan }));
      return o2(ps, rong);
    };
    const hang = hinh.slice(i, i + mot);
    kq.push(new Table({
      width: { size: rong * mot, type: WidthType.DXA },
      columnWidths: Array(mot).fill(rong),
      layout: TableLayoutType.FIXED,
      rows: [new TableRow({ cantSplit: true, children: Array.from({ length: mot }, (_, k) => o(hang[k])) })],
    }));
  }
  return kq;
}

/** Số dòng kẻ dưới mỗi ý của lưới (them âm khi phải nén đề cho vừa số trang) */
const soDongLuoi = (datTinh: boolean, them: number) => Math.max(datTinh ? 4 : 2, (datTinh ? 5 : 3) + them);

/** Số dòng kẻ in cho câu: số dòng gốc cộng phần thêm (âm khi nén), không ít hơn mức tối thiểu */
function soDongIn(c: CauDe, maMon: string, them: number): number {
  const n = soDongTraLoi(c, maMon);
  if (!n) return 0;
  return Math.max(soDongToiThieu(c, maMon), n + them);
}

/** Chiều cao tối đa của hình (px, 1 px = 15 twip): khoảng 5,8 cm */
const ANH_CAO = 220;

/** Các ý a), b), c), d) dàn hai cột. Đặt tính: chừa khoảng trắng để đặt tính; ý khác: mỗi ô vài dòng chấm. */
function luoiY(y: { nhan: string; nd: string }[], datTinh: boolean, them = 0, dan = DAN_CAU): Table {
  const rong = Math.floor((RONG_NOI_DUNG - 100) / 2);
  const o = (k?: { nhan: string; nd: string }) => o2(
    k ? [
      doan([tr(`${k.nhan}) `, { bold: true }), tr(k.nd)], { dong: dan }),
      // Đặt tính cũng có dòng kẻ chấm để học sinh đặt tính, tính thẳng hàng
      ...Array.from({ length: soDongLuoi(datTinh, them) }, () => dongCham(rong - 300, 400)),
    ] : [doan('')],
    rong,
  );
  const hang: TableRow[] = [];
  for (let i = 0; i < y.length; i += 2) hang.push(new TableRow({ cantSplit: true, children: [o(y[i]), o(y[i + 1])] }));
  return new Table({ width: { size: rong * 2, type: WidthType.DXA }, columnWidths: [rong, rong], layout: TableLayoutType.FIXED, rows: hang });
}

/** Đề bài bên trái, hình (và chú thích) bên phải; hai cột không viền, hình không đè lên chữ. */
function bangChuHinhPhai(trai: Paragraph[], h: NonNullable<CauDe['hinh']>[number], caoToiDa = ANH_CAO, dan = DAN_CAU): Table | null {
  const m = /^data:image\/(jpeg|png);base64,(.+)$/.exec(h.anh);
  if (!m) return null;
  const tong = RONG_NOI_DUNG - 200;
  const phai = Math.min(Math.floor(tong * 0.38), Math.round(h.rong * 15) + 320);
  const traiW = tong - phai;
  const tile = Math.min(1, Math.floor((phai - 160) / 15) / h.rong, caoToiDa / h.cao);
  const ps: Paragraph[] = [new Paragraph({
    alignment: AlignmentType.CENTER,
    keepNext: !!h.chuThich.trim(),
    spacing: { before: 40, after: 20 },
    children: [new ImageRun({ type: m[1] === 'png' ? 'png' : 'jpg', data: Buffer.from(m[2], 'base64'), transformation: { width: Math.max(1, Math.round(h.rong * tile)), height: Math.max(1, Math.round(h.cao * tile)) } })],
  })];
  if (h.chuThich.trim()) ps.push(doan([tr(h.chuThich.trim())], { align: AlignmentType.CENTER, dong: dan }));
  return new Table({
    width: { size: tong, type: WidthType.DXA },
    columnWidths: [traiW, phai],
    layout: TableLayoutType.FIXED,
    rows: [new TableRow({ cantSplit: true, children: [o2(trai, traiW), o2(ps, phai)] })],
  });
}

/** Nhãn in đầu câu: "Câu 8. ". Phần sau của câu chia ý (Câu 8 b, c, d nối tiếp Câu 8 a) không in lại nhãn. */
function nhanIn(c: CauDe, tiep: boolean): string {
  if (tiep) return '';
  return /^\d+$/.test(c.cau) ? `Câu ${c.cau}. ` : `${c.cau}: `;
}

/** Câu thứ i là phần nối tiếp của câu chia ý đứng ngay trước (cùng số câu). */
export function laPhanNoiTiep(cau: CauDe[], i: number): boolean {
  return i > 0 && cau[i - 1].cau === cau[i].cau && laPhanCauTach(cau[i]);
}

function noiDungCau(c: CauDe, inDam = false, maMon = '', them = 0, tiep = false, anhCao = ANH_CAO, dan = DAN_CAU, tnGon = false): (Paragraph | Table)[] {
  const kq: (Paragraph | Table)[] = [];
  const iPhai = (c.hinh ?? []).findIndex((h) => h.canh === 'PHAI' && h.anh && /^data:image\/(jpeg|png);base64,/.test(h.anh));
  // Câu điền chỗ chấm (đổi đơn vị đo…): giữ từng dòng như đề, kéo dài chỗ chấm, không thêm dòng kẻ bên dưới
  const dien = laDienChoCham(c);
  const deBaiIn = dien ? moRongChoCham(c.deBai) : c.deBai;
  const nhieuY = !dien && c.hinhThuc === 'TL' && c.dang !== 'DS' && c.dang !== 'VIET' ? tachYTrongDeBai(c.deBai) : null;
  const doanDau = tachDeBaiTheoKhung(nhieuY ? nhieuY.dau || (tiep || laPhanCauTach(c) ? '' : 'Thực hiện các yêu cầu sau:') : deBaiIn);
  const nhan = tr(nhanIn(c, tiep), { bold: true });
  let daNhan = false;
  const trai: Paragraph[] = [];
  const sauBang: Table[] = [];
  const dich = iPhai >= 0 ? trai : kq;
  for (const d of doanDau) {
    if (d.khung !== undefined) {
      if (iPhai >= 0 && d.khung - 1 === iPhai) {
        if (!daNhan) { dich.push(doan([nhan], { dong: dan })); daNhan = true; }
        continue;
      }
      if (!daNhan) { dich.push(doan([nhan], { dong: dan })); daNhan = true; }
      const h = (c.hinh ?? [])[d.khung - 1];
      if (h?.anh) (iPhai >= 0 ? sauBang : kq).push(...hinhCau([h], anhCao, dan));
      else dich.push(doan([tr(`[Hình ${d.khung}: chưa có ảnh]`, { italics: true })], { dong: dan }));
    } else {
      // Không đặt "giữ với đoạn sau" trong ô bảng: Word sẽ dính các hàng câu hỏi vào nhau, đẩy cả khối sang trang
      // và để lại khoảng trống lớn. Hàng câu hỏi đã không cắt ngang trang nên đề bài luôn đi liền phần làm bài.
      dich.push(doan(daNhan ? [tr(d.chu ?? '', { bold: inDam })] : [nhan, tr(d.chu ?? '', { bold: inDam })], { dong: dan }));
      daNhan = true;
    }
  }
  if (!daNhan && !tiep) dich.push(doan([nhan], { dong: dan }));
  if (iPhai >= 0) {
    const b = bangChuHinhPhai(trai, c.hinh![iPhai], anhCao, dan);
    if (b) { kq.push(b, ...sauBang); } else { kq.push(...trai, ...sauBang); }
  }
  const conLai = chiSoHinhChuaGan(c).filter((i) => i !== iPhai).map((i) => c.hinh![i]).filter((h) => h.anh);
  if (conLai.length) kq.push(...hinhCau(conLai, anhCao, dan));
  else if (!(c.hinh ?? []).length && c.ghiChuHinh.trim()) kq.push(doan([tr(`[${c.ghiChuHinh.trim()}]`, { italics: true })]));

  if (c.dang === 'DS') {
    (c.yNho ?? c.luaChon.map((_, i) => String.fromCharCode(97 + i))).forEach((y, i) => {
      kq.push(new Paragraph({
        children: phang([tr(`${y}) ${c.luaChon[i] ?? ''}`), tr('\tĐ  /  S')]),
        tabStops: [{ type: TabStopType.RIGHT, position: RONG_NOI_DUNG - 200 }],
        spacing: coDinh(DAN_DONG),
        indent: { left: 300 },
        keepLines: true,
      }));
    });
  } else if (c.dang === 'NOI') {
    const cap = c.luaChon.filter((x) => x.includes('::')).map((x) => x.split('::').map((v) => v.trim()));
    if (cap.length) {
      const rong2 = Math.floor((RONG_NOI_DUNG - 300) / 2);
      const rowsNo = [
        new TableRow({
          cantSplit: true,
          tableHeader: true,
          children: [
            o2([doan([tr('Cột A', { bold: true })], { align: AlignmentType.CENTER, dong: dan })], rong2, VIEN_DU),
            o2([doan([tr('Cột B', { bold: true })], { align: AlignmentType.CENTER, dong: dan })], rong2, VIEN_DU),
          ],
        }),
        ...cap.map(([a, b], idx) => new TableRow({
          cantSplit: true,
          children: [
            o2([doan([tr(`${idx + 1}. ${a ?? ''}`)], { dong: dan })], rong2, VIEN_DU),
            o2([doan([tr(`${String.fromCharCode(97 + idx)}) ${b ?? ''}`)], { dong: dan })], rong2, VIEN_DU),
          ],
        })),
      ];
      kq.push(new Table({ width: { size: rong2 * 2, type: WidthType.DXA }, columnWidths: [rong2, rong2], layout: TableLayoutType.FIXED, indent: { size: 300, type: WidthType.DXA }, rows: rowsNo }));
    }
  } else if (c.dang === 'SAP_XEP') {
    c.luaChon.filter((x) => x.trim()).forEach((buoc) => {
      kq.push(doan([tr('[   ]  '), tr(buoc.trim())], { thut: 300, dong: dan, truoc: 20 }));
    });
  } else if (c.hinhThuc === 'TN') {
    const coLuaChon = c.luaChon.some((x) => x.trim());
    if (coLuaChon) kq.push(...phuongAn(c, dan, tnGon));
    else if (c.dang !== 'NLC') kq.push(dongCham());
  } else if (nhieuY) {
    kq.push(luoiY(nhieuY.y, nhieuY.datTinh, them, dan));
  } else {
    if (laBaiToanLoiVan(c, maMon)) kq.push(doan([tr('Bài giải')], { align: AlignmentType.CENTER, dong: dan }));
    const dong = maMon === 'TOAN' ? 420 : 380;
    for (let i = 0; i < soDongIn(c, maMon, them); i++) kq.push(dongCham(RONG_NOI_DUNG - 200, dong));
  }
  return kq;
}

// ---------------------------------------------------------------------------
// Dàn trang: ước lượng chiều cao từng câu và lấp chỗ trống cuối trang
// ---------------------------------------------------------------------------

/** Phần thêm cho một câu khi lấp trang: số dòng kẻ thêm, khoảng cách thêm phía trên câu (twip) */
export interface ChoTrong { dongThem: number; cachTruoc: number; anhCao?: number; dan?: number; tnGon?: boolean }

const CAO_TRANG = 16838 - LE_TREN - LE_DUOI; // A4 trừ lề trên, dưới theo mẫu chuẩn
const CAO_DAU_DE = 3700; // khung đầu đề + bảng điểm + dòng PHẦN BÀI LÀM (giãn 1,0)
const CAO_HET_DE = 120 + gianCoDinh(DAN_DONG);
/** Chừa cuối mỗi trang (khoảng 1 cm) vì chiều cao chỉ là ước lượng; không để chữ sát mép */
const CHUA_CUOI_TRANG = 600;
/** Câu cao hơn mức này (khoảng 6 cm) được phép ngắt sang trang sau, giữa các dòng kẻ */
const CAO_CHO_PHEP_CAT = 3400;

/**
 * Câu được cắt sang trang sau giữa các dòng kẻ: câu tự luận chỉ có đề bài và dòng kẻ chấm (không hình, không lưới ý),
 * đủ dài. Đề bài giữ liền dòng kẻ đầu tiên nên không bị bỏ lại một mình cuối trang.
 */
function choPhepCat(c: CauDe, maMon: string, them: number): boolean {
  if (c.hinhThuc !== 'TL' || c.dang === 'DS' || laDienChoCham(c)) return false;
  if (c.dang !== 'VIET' && tachYTrongDeBai(c.deBai)) return false;
  // Đề có giới hạn trang (Toán 3 trang): câu có từ 3 dòng kẻ trở lên được chuyển phần dòng kẻ sang trang sau,
  // kể cả câu có hình (đề bài và hình luôn giữ liền 2 dòng kẻ đầu), để không để trống cuối trang.
  if (GIOI_HAN_TRANG[maMon]) return soDongIn(c, maMon, them) >= 3;
  if ((c.hinh ?? []).some((h) => h.anh)) return false;
  return uocLuongCaoCau(c, maMon, them) >= CAO_CHO_PHEP_CAT;
}

/** Chiều cao một dòng kẻ làm bài (twip) */
const caoDongKe = (maMon: string) => gianCoDinh(maMon === 'TOAN' ? 420 : 380);

/**
 * Các khối không tách được của một câu khi dàn trang: câu được cắt thì gồm khối đầu (đề bài, hình, 2 dòng kẻ đầu)
 * và mỗi dòng kẻ còn lại một khối; câu không cắt là một khối.
 */
function khoiCuaCau(c: CauDe, maMon: string, them: number, anhCao = ANH_CAO, dan = DAN_CAU, tnGon = false): number[] {
  const tong = uocLuongCaoCau(c, maMon, them, anhCao, dan, tnGon);
  if (!choPhepCat(c, maMon, them)) return [tong];
  const duoi = Math.max(0, soDongIn(c, maMon, them) - 2);
  const h = caoDongKe(maMon);
  return [tong - duoi * h, ...Array<number>(duoi).fill(h)];
}
const KI_TU_MOT_DONG = (rong: number) => Math.max(10, Math.floor(rong / 122)); // TNR 13: trung bình ~122 twip/kí tự

function soDongChu(chu: string, rong: number) {
  return chu.split(/\n+/).reduce((n, d) => n + Math.max(1, Math.ceil(d.trim().length / KI_TU_MOT_DONG(rong))), 0);
}

function caoAnh(h: NonNullable<CauDe['hinh']>[number], rongToiDa: number, caoToiDa = ANH_CAO, dan = DAN_CAU) {
  const tile = Math.min(1, Math.floor((rongToiDa - 160) / 15) / h.rong, caoToiDa / h.cao);
  return Math.round(h.cao * tile * 15) + 60 + (h.chuThich.trim() ? gianCoDinh(dan) : 0);
}

/** Chiều cao dòng kẻ thêm của câu (twip), 0 nếu câu không có chỗ viết để thêm */
function caoMotDongThem(c: CauDe, maMon: string): number {
  if (c.hinhThuc !== 'TL' || c.dang === 'DS' || laDienChoCham(c)) return 0;
  const nhieuY = c.dang !== 'VIET' ? tachYTrongDeBai(c.deBai) : null;
  if (nhieuY) return Math.ceil(nhieuY.y.length / 2) * gianCoDinh(400);
  return gianCoDinh(maMon === 'TOAN' ? 420 : 380);
}

/** Ước lượng chiều cao một hàng câu hỏi (twip), theo đúng cách `noiDungCau` dàn nội dung. */
export function uocLuongCaoCau(c: CauDe, maMon = '', them = 0, anhCao = ANH_CAO, dan = DAN_CAU, tnGon = false): number {
  const LC = gianCoDinh(dan);
  const rong = RONG_NOI_DUNG - 160;
  const hinh = (c.hinh ?? []).filter((h) => h.anh);
  const phai = hinh.find((h) => h.canh === 'PHAI');
  const nhieuY = !laDienChoCham(c) && c.hinhThuc === 'TL' && c.dang !== 'DS' && c.dang !== 'VIET' ? tachYTrongDeBai(c.deBai) : null;
  const chu = (nhieuY ? nhieuY.dau || 'Thực hiện các yêu cầu sau:' : laDienChoCham(c) ? moRongChoCham(c.deBai) : c.deBai).replace(/\[\s*Hình\s*\d+\s*\]/gi, '');
  let cao = soDongChu(`${nhanCau(c)}. ${chu}`, phai ? rong * 0.6 : rong) * LC;
  if (phai) cao = Math.max(cao, caoAnh(phai, Math.floor(rong * 0.38), anhCao, dan));
  const conLai = hinh.filter((h) => h !== phai);
  for (let i = 0; i < conLai.length; i += 4) {
    const hang = conLai.slice(i, i + 4);
    cao += Math.max(...hang.map((h) => caoAnh(h, Math.floor((rong - 40) / hang.length), anhCao, dan))) + 80;
  }
  if (c.dang === 'DS') cao += c.luaChon.length * gianCoDinh(DAN_DONG);
  else if (c.hinhThuc === 'TN') {
    const ds = c.luaChon.filter((x) => x.trim());
    if (ds.length) cao += tnGon && motHangPhuongAn(c) ? LC + 80 : ds.length < 4 || ds.some((x) => x.trim().length > 34) ? ds.length * (LC + 20) : 2 * (LC + 80);
    else if (c.dang !== 'NLC') cao += gianCoDinh(360);
  } else if (nhieuY) {
    const dongO = soDongLuoi(nhieuY.datTinh, them);
    cao += Math.ceil(nhieuY.y.length / 2) * (LC + dongO * gianCoDinh(400) + 80);
  } else {
    if (laBaiToanLoiVan(c, maMon)) cao += LC;
    cao += soDongIn(c, maMon, them) * gianCoDinh(maMon === 'TOAN' ? 420 : 380);
  }
  return Math.max(cao, gianCoDinh(DAN_DONG)) + 80; // + lề ô trên, dưới
}

/**
 * Lấp chỗ trống cuối trang cho đề môn thường. Mỗi câu không được cắt giữa hai trang nên câu dài bị đẩy
 * sang trang sau, để lại mảng trống. Ước lượng cách Word ngắt trang rồi với mỗi trang còn trống nhiều:
 * thêm từng dòng kẻ, rải đều cho các câu có chỗ viết trên trang; trang không có câu nào để viết
 * (toàn trắc nghiệm) thì chia đều khoảng trống thành khoảng cách phía trên các câu. Luôn chừa ~1 cm cuối trang.
 */
/** Chiều cao ước lượng của các đoạn chữ thường (giãn DAN_DONG) đặt trước bảng câu hỏi */
export function uocLuongCaoDoan(cacDoan: string[], rong = RONG_TRANG - 160) {
  return cacDoan.reduce((t, d) => t + soDongChu(d, rong) * gianCoDinh(DAN_DONG) + 80, 0);
}

/**
 * Số dòng kẻ cho tờ Viết để lấp vừa hai trang (đầu đề + đề bài + "Bài làm" + dòng kẻ), chừa ~1 cm cuối mỗi trang.
 * Hàng bài làm được phép sang trang nên chỉ cần tính tổng chiều cao.
 */
export function soDongTrangViet(deBai: string): number {
  const cao = gianCoDinh(360);
  const truoc = CAO_DAU_DE + soDongChu(`Đề bài: ${deBai}`, RONG_NOI_DUNG - 160) * gianCoDinh(DAN_DONG) + 60 + gianCoDinh(DAN_DONG) + 160;
  return Math.max(30, Math.floor((CAO_TRANG * 2 - truoc - CHUA_CUOI_TRANG) / cao));
}

/** Số trang tối đa của phần đề (không tính hướng dẫn chấm) theo quy định của trường */
export const GIOI_HAN_TRANG: Record<string, number> = {
  TOAN: 3,
  KHOA_HOC: 2,
  LS_DL: 2,
  CONG_NGHE: 2,
};

export interface KetQuaDanTrangUocLuong {
  soTrangUocLuong: number;
  gioiHanTrang: number | null;
  vuotTrang: boolean;
  cauGayTran: string[];
  laUocLuong: true;
}

/** Ước lượng số trang phần học sinh và các câu bị tràn sang trang vượt giới hạn (nếu có). */
export function uocLuongDanTrangDe(deGoc: DeKiemTra): KetQuaDanTrangUocLuong {
  const xep = xepCauTheoSo(deGoc.cau);
  const nhomTN = gomNhomTracNghiem(xep.filter((c) => c.hinhThuc === 'TN'));
  const cauTN = nhomTN.flatMap(g => g.cau);
  const cauTL = xep.filter((c) => c.hinhThuc === 'TL');
  const cauSapXep = [...cauTN, ...cauTL];
  const diemTN = Math.round(cauTN.reduce((s, c) => s + c.diem, 0) * 100) / 100;
  const diemTL = Math.round(cauTL.reduce((s, c) => s + c.diem, 0) * 100) / 100;
  const cacDoanPhan: string[] = [];
  if (cauTN.length) {
    cacDoanPhan.push(`PHẦN I. TRẮC NGHIỆM (${fmtDiem(diemTN)} điểm)`);
    for (const g of nhomTN) cacDoanPhan.push(g.loiDan);
  }
  if (cauTL.length) {
    cacDoanPhan.push(`PHẦN II. TỰ LUẬN (${fmtDiem(diemTL)} điểm)`);
  }
  const caoDau = CAO_DAU_DE + uocLuongCaoDoan(cacDoanPhan);
  const cho = phanBoChoTrong(cauSapXep, deGoc.ma_mon, caoDau);
  const khoi = cauSapXep.map((c, i) => khoiCuaCau(c, deGoc.ma_mon, cho[i].dongThem, cho[i].anhCao, cho[i].dan, cho[i].tnGon));
  khoi.forEach((ds, i) => { ds[0] += cho[i].cachTruoc; });
  const cuoi = khoi[khoi.length - 1];
  if (cuoi) cuoi[cuoi.length - 1] += CAO_HET_DE;
  const { trang } = xepTrang(khoi, caoDau, 0);
  const gioiHan = GIOI_HAN_TRANG[deGoc.ma_mon] ?? null;
  const cauGayTran = gioiHan && trang.length > gioiHan
    ? [...new Set(trang.slice(gioiHan).flat().map((idx) => nhanCau(cauSapXep[idx])))]
    : [];
  return {
    soTrangUocLuong: trang.length,
    gioiHanTrang: gioiHan,
    vuotTrang: gioiHan !== null && trang.length > gioiHan,
    cauGayTran,
    laUocLuong: true,
  };
}
/** Chừa thêm mỗi trang khi so với giới hạn trang: Word dàn chữ có thể cao hơn ước lượng */
const AN_TOAN_TRANG = 500;
/** Giãn dòng nhỏ nhất của đề bài khi nén (1,2 dòng; thầy chấp nhận 1,2–1,5) */
const DAN_CAU_NEN = 288;
/**
 * Các mức nén lần lượt thử khi đề dài hơn giới hạn: [bớt dòng kẻ mỗi câu, chiều cao hình tối đa px, giãn dòng đề bài].
 * Giảm giãn dòng trước (giữ hình và chỗ viết), rồi mới bớt dòng kẻ, thu nhỏ hình.
 */
const MUC_NEN: [number, number, number, boolean][] = [
  [0, ANH_CAO, DAN_CAU, false], [0, ANH_CAO, 312, false], [0, ANH_CAO, DAN_CAU_NEN, false], [0, ANH_CAO, DAN_CAU_NEN, true],
  [1, ANH_CAO, DAN_CAU_NEN, true], [1, 190, DAN_CAU_NEN, true], [2, 190, DAN_CAU_NEN, true], [2, 165, DAN_CAU_NEN, true], [3, 165, DAN_CAU_NEN, true],
  [4, 150, DAN_CAU_NEN, true], [6, 140, DAN_CAU_NEN, true], [6, 125, DAN_CAU_NEN, true], [8, 115, DAN_CAU_NEN, true], [8, 100, DAN_CAU_NEN, true], [10, 95, DAN_CAU_NEN, true],
];

/**
 * Xếp các câu vào trang như Word: mỗi khối không cắt ngang trang (câu được cắt có nhiều khối).
 * Trả về các câu có phần đầu nằm ở từng trang và chiều cao đã dùng của từng trang.
 */
function xepTrang(khoi: number[][], caoDauTrang: number, chua: number): { trang: number[][]; daDung: number[] } {
  const trang: number[][] = [[]];
  const daDung = [caoDauTrang];
  let coKhoi = false;
  khoi.forEach((ds, i) => {
    ds.forEach((h, k) => {
      const t = trang.length - 1;
      if (daDung[t] + h > CAO_TRANG - chua && coKhoi) { trang.push([]); daDung.push(0); }
      if (k === 0) trang[trang.length - 1].push(i);
      daDung[daDung.length - 1] += h;
      coKhoi = true;
    });
  });
  return { trang, daDung };
}

export function phanBoChoTrong(cau: CauDe[], maMon = '', caoDauTrang = CAO_DAU_DE): ChoTrong[] {
  const gioiHan = GIOI_HAN_TRANG[maMon];
  // Đề có giới hạn trang: tìm mức nén nhẹ nhất (bớt dòng kẻ, thu nhỏ hình) để vừa số trang
  let bot = 0;
  let anhCao = ANH_CAO;
  let dan = DAN_CAU;
  let tnGon = false;
  if (gioiHan) {
    for (const [b, a, g, t] of MUC_NEN) {
      bot = b; anhCao = a; dan = g; tnGon = t;
      const khoi = cau.map((c) => khoiCuaCau(c, maMon, -b, a, g, t));
      const cuoi = khoi[khoi.length - 1];
      if (cuoi) cuoi[cuoi.length - 1] += CAO_HET_DE;
      if (xepTrang(khoi, caoDauTrang, AN_TOAN_TRANG).trang.length <= gioiHan) break;
    }
  }
  // Bớt dòng thật sự có tác dụng của từng câu (câu đã ở mức tối thiểu thì không bớt nữa), để phần lấp trang cộng lại đúng dòng
  const botThuc = (c: CauDe) => {
    if (laDienChoCham(c) || c.hinhThuc !== 'TL' || c.dang === 'DS') return 0;
    const nhieuY = c.dang !== 'VIET' ? tachYTrongDeBai(c.deBai) : null;
    if (nhieuY) return Math.min(bot, 1);
    return Math.min(bot, Math.max(0, soDongTraLoi(c, maMon) - soDongToiThieu(c, maMon)));
  };
  const kq: ChoTrong[] = cau.map((c) => ({ dongThem: botThuc(c) ? -botThuc(c) : 0, cachTruoc: 0, anhCao, dan, tnGon }));
  const khoi = cau.map((c, i) => khoiCuaCau(c, maMon, kq[i].dongThem, anhCao, dan, tnGon));
  // Xếp trang đúng như Word sẽ xếp (ước lượng khớp với bản in thử); phần chừa an toàn chỉ dùng khi chọn mức nén
  const { trang, daDung } = xepTrang(khoi, caoDauTrang, 0);
  // Lấp chỗ trống cuối trang: thêm dòng kẻ rải đều (tối đa 2 dòng mỗi câu so với số dòng đang in),
  // trang toàn trắc nghiệm thì giãn đều khoảng cách giữa các câu. Luôn chừa cuối trang vì chiều cao chỉ là ước lượng.
  trang.forEach((ds, k) => {
    const cuoi = k === trang.length - 1 ? CAO_HET_DE : 0;
    // Đề hai trang cần chừa chỗ cho sai số xuống dòng và dấu hết đề khi in.
    let trong = CAO_TRANG - cuoi - daDung[k] - CHUA_CUOI_TRANG - (gioiHan === 2 ? 1000 : 0);
    if (trong <= 0) return;
    const viet = ds.filter((i) => caoMotDongThem(cau[i], maMon) > 0);
    for (let vong = 0; vong < 2 && viet.length; vong++) {
      let them = false;
      for (const i of viet) {
        const h = caoMotDongThem(cau[i], maMon);
        if (h <= trong) { kq[i].dongThem += 1; trong -= h; them = true; }
      }
      if (!them) break;
    }
    if (trong > 300) {
      const moi = Math.min(gioiHan ? 200 : 400, Math.floor(trong / ds.length));
      if (moi >= 60) for (const i of ds) kq[i].cachTruoc = moi;
    }
  });
  return kq;
}

/** Mỗi câu một hàng: điểm bên trái, nội dung bên phải, một đường kẻ dọc giữa hai cột, hàng không bị cắt ngang trang. */
function bangCau(cau: CauDe[], inDam = false, maMon = '', choTrong?: ChoTrong[]): Table {
  const rows = cau.flatMap((c, i) => {
    const them = choTrong?.[i]?.dongThem ?? 0;
    const cach = choTrong?.[i]?.cachTruoc ?? 0;
    const dem = cach > 0 ? [new Paragraph({ children: [], spacing: { line: cach, lineRule: LineRuleType.EXACT, before: 0, after: 0 } })] : [];
    const nd = noiDungCau(c, inDam, maMon, them, laPhanNoiTiep(cau, i), choTrong?.[i]?.anhCao, choTrong?.[i]?.dan, choTrong?.[i]?.tnGon) as Paragraph[];
    const oDiem = o2([...dem, doan([tr(`…/${fmtDiem(c.diem)}đ`)], { align: AlignmentType.CENTER })], RONG_DIEM, { ...CAC_VIEN_KHONG, right: VIEN_DEN });
    if (!choPhepCat(c, maMon, them)) {
      // Câu ngắn: cả câu một hàng, không cắt ngang trang
      return [new TableRow({ cantSplit: true, children: [oDiem, o2([...dem, ...nd], RONG_NOI_DUNG)] })];
    }
    // Câu dài: hàng đầu gồm đề bài và 2 dòng kẻ đầu (không tách); mỗi dòng kẻ còn lại một hàng riêng,
    // nên trang được lấp kín và chỗ cắt trang luôn nằm giữa hai dòng kẻ
    const soDong = soDongIn(c, maMon, them);
    const cat = Math.max(0, nd.length - soDong + 2);
    const duoi = nd.slice(cat);
    const hangDuoi = duoi.map((p, k) => new TableRow({
      cantSplit: true,
      children: [
        new TableCell({ children: [doan('')], width: { size: RONG_DIEM, type: WidthType.DXA }, borders: { ...CAC_VIEN_KHONG, right: VIEN_DEN }, margins: { top: 0, bottom: 0, left: 80, right: 80 } }),
        new TableCell({ children: [p], width: { size: RONG_NOI_DUNG, type: WidthType.DXA }, borders: CAC_VIEN_KHONG, margins: { top: 0, bottom: k === duoi.length - 1 ? 40 : 0, left: 80, right: 80 } }),
      ],
    }));
    return [new TableRow({ cantSplit: true, children: [oDiem, new TableCell({ children: [...dem, ...nd.slice(0, cat)], width: { size: RONG_NOI_DUNG, type: WidthType.DXA }, borders: CAC_VIEN_KHONG, margins: { top: 40, bottom: 0, left: 80, right: 80 } })] }), ...hangDuoi];
  });
  return new Table({ width: { size: RONG_TRANG, type: WidthType.DXA }, columnWidths: [RONG_DIEM, RONG_NOI_DUNG], layout: TableLayoutType.FIXED, rows });
}

// ---------------------------------------------------------------------------
// Hướng dẫn chấm
// ---------------------------------------------------------------------------

const VIEN_DU: CacVien = { top: VIEN_DEN, bottom: VIEN_DEN, left: VIEN_DEN, right: VIEN_DEN };

function bangDapAn(cau: CauDe[]): Table {
  const w = [1300, RONG_TRANG - 1300 - 1300, 1300];
  const hang = (a: string, b: Paragraph[], d: string, dam = false, canGiua = false) => new TableRow({
    cantSplit: true,
    children: [
      o2([doan([tr(a, { bold: dam })], { align: canGiua ? AlignmentType.CENTER : AlignmentType.LEFT })], w[0], VIEN_DU, 1, 1, VerticalAlign.CENTER),
      o2(b, w[1], VIEN_DU, 1, 1, VerticalAlign.CENTER),
      o2([doan([tr(d, { bold: dam })], { align: canGiua ? AlignmentType.CENTER : AlignmentType.LEFT })], w[2], VIEN_DU, 1, 1, VerticalAlign.CENTER),
    ],
  });
  const rows = [hang('Câu', [doan([tr('Đáp án, hướng dẫn chấm', { bold: true })], { align: AlignmentType.CENTER })], 'Điểm', true, true)];
  for (const c of cau) {
    const ps: Paragraph[] = [];
    const dapAn = dapAnHienThi(c).trim();
    const lamRo = c.hinhThuc === 'TL' && c.dang !== 'VIET';
    const dongCham = c.hinhThuc === 'TL' ? c.huongDanCham.split(/\n+/).filter((x) => x.trim()) : [];
    if (dapAn) ps.push(doan([tr(lamRo ? 'Đáp án: ' : '', { bold: true }), tr(dapAn, { bold: lamRo })], { dong: DAN_CAU }));
    if (lamRo && dongCham.length) ps.push(doan([tr('Cách chấm:', { bold: true })], { dong: DAN_CAU, truoc: 40 }));
    for (const d of dongCham) ps.push(doan(d, { dong: DAN_CAU, thut: lamRo ? 200 : 0 }));
    if (!ps.length) ps.push(doan(''));
    rows.push(hang(nhanCau(c).replace(/^Câu /, ''), ps, fmtDiem(c.diem)));
  }
  const tong = Math.round(cau.reduce((s, c) => s + c.diem, 0) * 100) / 100;
  rows.push(hang('', [doan([tr('Tổng', { bold: true })], { align: AlignmentType.RIGHT })], fmtDiem(tong), true, false));
  return new Table({ width: { size: RONG_TRANG, type: WidthType.DXA }, columnWidths: w, layout: TableLayoutType.FIXED, rows });
}

function bangDapAnTN(cauTN: CauDe[], hienDiem = false): Table {
  const c0 = 1400;
  const conLai = RONG_TRANG - c0;
  const n = cauTN.length;
  const cCau = Math.floor(conLai / n);
  const w = [c0, ...Array.from({ length: n }, (_, i) => (i === n - 1 ? conLai - cCau * (n - 1) : cCau))];
  const oDapAn = (chu: string, rong: number, bold = false) =>
    o2([doan([tr(chu, { bold })], { align: AlignmentType.CENTER })], rong, VIEN_DU, 1, 1, VerticalAlign.CENTER);
  const hangCau = new TableRow({
    cantSplit: true,
    tableHeader: true,
    children: [
      oDapAn('Câu', w[0], true),
      ...cauTN.map((c, i) => oDapAn(nhanCau(c).replace(/^Câu /, ''), w[i + 1], true)),
    ],
  });
  const hangDapAn = new TableRow({
    cantSplit: true,
    children: [
      oDapAn('Đáp án', w[0], true),
      ...cauTN.map((c, i) => oDapAn(chuCaiDapAnTN(c) ?? dapAnHienThi(c).trim(), w[i + 1])),
    ],
  });
  const rows = [hangCau, hangDapAn];
  if (hienDiem) {
    rows.push(new TableRow({
      cantSplit: true,
      children: [
        oDapAn('Điểm', w[0], true),
        ...cauTN.map((c, i) => oDapAn(`${fmtDiem(c.diem)}đ`, w[i + 1])),
      ],
    }));
  }
  return new Table({ width: { size: RONG_TRANG, type: WidthType.DXA }, columnWidths: w, layout: TableLayoutType.FIXED, rows });
}

function bangDapAnTL(cauTL: CauDe[]): Table {
  const w = [800, RONG_TRANG - 800 - 1100, 1100];
  const hang = (a: string, b: Paragraph[], d: Paragraph[], o: { dam?: boolean; canGiua?: boolean; tieuDe?: boolean } = {}) => new TableRow({
    cantSplit: true,
    ...(o.tieuDe ? { tableHeader: true } : {}),
    children: [
      o2([doan([tr(a, { bold: o.dam })], { align: o.canGiua ? AlignmentType.CENTER : AlignmentType.CENTER, giuDong: o.tieuDe })], w[0], VIEN_DU, 1, 1, VerticalAlign.TOP),
      o2(b, w[1], VIEN_DU, 1, 1, VerticalAlign.TOP),
      o2(d, w[2], VIEN_DU, 1, 1, VerticalAlign.TOP),
    ],
  });
  const rows: TableRow[] = [
    hang(
      'Câu',
      [doan([tr('Đáp án và hướng dẫn chấm', { bold: true })], { align: AlignmentType.CENTER, giuDong: true })],
      [doan([tr('Điểm tối đa', { bold: true })], { align: AlignmentType.CENTER, giuDong: true })],
      { dam: true, canGiua: true, tieuDe: true },
    ),
  ];
  for (const c of cauTL) {
    const ps: Paragraph[] = [];
    const da = dapAnHienThi(c).trim();
    const hd = c.huongDanCham.split(/\n+/).map((x) => x.trim()).filter(Boolean);
    const laTuLuanMo = c.dang !== 'VIET';
    if (da) {
      ps.push(doan([tr(laTuLuanMo ? 'Đáp án tham khảo: ' : 'Đáp án: ', { bold: true })], { dong: DAN_CAU }));
      for (const dongDa of da.split(/\n+/).map((x) => x.trim()).filter(Boolean)) {
        ps.push(doan([tr(dongDa)], { dong: DAN_CAU, thut: 160 }));
      }
    }
    if (hd.length) {
      ps.push(doan([tr('Hướng dẫn chấm:', { bold: true })], { dong: DAN_CAU, truoc: da ? 40 : 0 }));
      for (const dongHd of hd) {
        ps.push(doan([tr(dongHd)], { dong: DAN_CAU, thut: 160 }));
      }
    }
    if (!ps.length) ps.push(doan(''));
    rows.push(hang(nhanCau(c).replace(/^Câu /, ''), ps, [doan([tr(`${fmtDiem(c.diem)}đ`)], { align: AlignmentType.CENTER, dong: DAN_CAU })]));
  }
  return new Table({ width: { size: RONG_TRANG, type: WidthType.DXA }, columnWidths: w, layout: TableLayoutType.FIXED, rows });
}

function chuKyCuoiDe(): Table {
  const trai = Math.floor(RONG_TRANG / 2);
  const phai = RONG_TRANG - trai;
  return new Table({
    width: { size: RONG_TRANG, type: WidthType.DXA },
    columnWidths: [trai, phai],
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          o2([doan([tr('DUYỆT CỦA BAN GIÁM HIỆU', { bold: true })], { align: AlignmentType.CENTER })], trai),
          o2([
            doan([tr('……, ngày … tháng … năm ……', { italics: true })], { align: AlignmentType.CENTER }),
            doan([tr('GIÁO VIÊN RA ĐỀ', { bold: true })], { align: AlignmentType.CENTER }),
          ], phai),
        ],
      }),
    ],
  });
}

function huongDanCham(t: ThongTinDe, de: DeKiemTra): (Table | Paragraph)[] {
  const cauTN = de.cau.filter((c) => c.hinhThuc === 'TN');
  const cauTL = de.cau.filter((c) => c.hinhThuc === 'TL');
  const diemTN = Math.round(cauTN.reduce((s, c) => s + c.diem, 0) * 100) / 100;
  const diemTL = Math.round(cauTL.reduce((s, c) => s + c.diem, 0) * 100) / 100;
  const cacMucDiemTN = [...new Set(cauTN.map((c) => Math.round(c.diem * 100) / 100))];
  const bangDiemTN = cacMucDiemTN.length === 1;
  const kq: (Table | Paragraph)[] = [
    doan([tr('HƯỚNG DẪN CHẤM VÀ ĐÁP ÁN', { bold: true })], { align: AlignmentType.CENTER }),
    doan([tr(t.tieuDeKy, { bold: true })], { align: AlignmentType.CENTER }),
    doan([tr(`Môn ${t.tenMon} – Lớp ${lopCua(t)}`, { bold: true })], { align: AlignmentType.CENTER, sau: 120 }),
  ];
  if (cauTN.length) {
    kq.push(doan([tr(`PHẦN I. TRẮC NGHIỆM (${fmtDiem(diemTN)} điểm)`, { bold: true })], { truoc: 60, giuDong: true }));
    kq.push(doan(
      cauTN.some(c => c.dang && c.dang !== 'NLC')
        ? 'Đối chiếu đáp án và điểm của từng câu trong bảng dưới đây.'
        : bangDiemTN
        ? `Mỗi câu khoanh đúng được ${fmtDiem(cacMucDiemTN[0])} điểm. Khoanh từ hai chữ trở lên trong một câu: không cho điểm câu đó.`
        : 'Điểm từng câu trắc nghiệm ghi theo bảng dưới đây. Khoanh từ hai chữ trở lên trong một câu: không cho điểm câu đó.',
      { sau: 60, giuDong: true },
    ));
    // Giữ đủ chiều rộng cho các đáp án nhiều ý, không dồn toàn bộ đề vào một hàng.
    for (let i = 0; i < cauTN.length;) {
      let j = i;
      let daDung = 0;
      while (j < cauTN.length) {
        const c = cauTN[j];
        const rong = chuCaiDapAnTN(c) ? 1 : Math.min(10, Math.ceil(dapAnHienThi(c).length / 5) || 1);
        if (daDung + rong > 10) break;
        daDung += rong;
        j++;
      }
      if (i) kq.push(doan('', { dong: 80, giuDong: true }));
      kq.push(bangDapAnTN(cauTN.slice(i, j), !bangDiemTN || cauTN.some(c => c.dang && c.dang !== 'NLC')));
      i = j;
    }
  }
  if (cauTL.length) {
    kq.push(doan([tr(`PHẦN II. TỰ LUẬN (${fmtDiem(diemTL)} điểm)`, { bold: true })], { truoc: 100, giuDong: true }));
    kq.push(doan('Học sinh diễn đạt tương đương mà đúng ý vẫn cho đủ điểm. Điểm toàn bài là tổng điểm các câu, làm tròn thành số nguyên theo quy định (không cho điểm thập phân).', { sau: 60, giuDong: true }));
    kq.push(bangDapAnTL(cauTL));
  }
  kq.push(doan('', { sau: 160 }));
  kq.push(chuKyCuoiDe());
  return kq;
}

// ---------------------------------------------------------------------------
// Tài liệu
// ---------------------------------------------------------------------------

/** Xếp câu theo số thứ tự (Câu 1, 2, 3…), các câu không đánh số (Viết) để cuối; giữ nguyên thứ tự gốc khi bằng nhau. */
export function xepCauTheoSo(cau: CauDe[]): CauDe[] {
  const so = (c: CauDe) => (/^\d+$/.test(c.cau) ? Number(c.cau) : Number.POSITIVE_INFINITY);
  return cau.map((c, i) => ({ c, i })).sort((a, b) => so(a.c) - so(b.c) || a.i - b.i).map((x) => x.c);
}

const TAI_LIEU = { creator: 'ThayKhaiEdu', styles: { default: { document: { run: { font: FONT, size: CO } } } } } as const;

/** Các phần (mỗi phần một trang mới) của đề và hướng dẫn chấm cho môn thường. */
export function cacPhanDe(t: ThongTinDe, deGoc: DeKiemTra): ISectionOptions[] {
  const xep = xepCauTheoSo(deGoc.cau);
  const cauTNGoc = xep.filter((c) => c.hinhThuc === 'TN');
  const nhomTN = gomNhomTracNghiem(cauTNGoc);
  const cauTN = nhomTN.flatMap((g) => g.cau);
  const cauTL = xep.filter((c) => c.hinhThuc === 'TL');
  const cauSapXep = [...cauTN, ...cauTL];
  const de = { ...deGoc, cau: cauSapXep };
  const diemTN = Math.round(cauTN.reduce((s, c) => s + c.diem, 0) * 100) / 100;
  const diemTL = Math.round(cauTL.reduce((s, c) => s + c.diem, 0) * 100) / 100;
  const cacDoanPhan: string[] = [];
  if (cauTN.length) {
    cacDoanPhan.push(`PHẦN I. TRẮC NGHIỆM (${fmtDiem(diemTN)} điểm)`);
    for (const g of nhomTN) cacDoanPhan.push(g.loiDan);
  }
  if (cauTL.length) {
    cacDoanPhan.push(`PHẦN II. TỰ LUẬN (${fmtDiem(diemTL)} điểm)`);
  }
  const choTrong = phanBoChoTrong(cauSapXep, de.ma_mon, CAO_DAU_DE + uocLuongCaoDoan(cacDoanPhan));
  const choTrongTN = choTrong.slice(0, cauTN.length);
  const choTrongTL = choTrong.slice(cauTN.length);
  const noiDungDe: (Table | Paragraph)[] = [...dauDe(t)];
  if (cauTN.length) {
    noiDungDe.push(doan([tr(`PHẦN I. TRẮC NGHIỆM (${fmtDiem(diemTN)} điểm)`, { bold: true })], { truoc: 80, giuDong: true }));
    let offset = 0;
    for (const g of nhomTN) {
      noiDungDe.push(doan(g.loiDan, { truoc: offset > 0 ? 60 : 0, sau: 40, giuDong: true }));
      noiDungDe.push(bangCau(g.cau, true, de.ma_mon, choTrongTN.slice(offset, offset + g.cau.length)));
      offset += g.cau.length;
    }
  }
  if (cauTL.length) {
    noiDungDe.push(doan([tr(`PHẦN II. TỰ LUẬN (${fmtDiem(diemTL)} điểm)`, { bold: true })], { truoc: 100, sau: 60, giuDong: true }));
    noiDungDe.push(bangCau(cauTL, true, de.ma_mon, choTrongTL));
  }
  noiDungDe.push(doan([tr('HẾT', { bold: true })], { align: AlignmentType.CENTER, truoc: 120 }));

  const trang = {
    page: {
      size: { width: 11906, height: 16838 },
      margin: { left: LE, right: LE, top: LE_TREN, bottom: LE_DUOI, header: 0, footer: 0 },
    },
  };
  return [
    { properties: trang, children: noiDungDe },
    { properties: trang, children: huongDanCham(t, de) },
  ];
}

export function dungTaiLieuDe(t: ThongTinDe, deGoc: DeKiemTra): Document {
  return new Document({ ...TAI_LIEU, title: `${t.tieuDeKy} - ${t.tenMon}`, sections: cacPhanDe(t, deGoc) });
}

/**
 * Đối chiếu nội dung XML thực tế của tệp Word vừa dựng với cùng phiên bản đề `de`:
 * kiểm tra tổng điểm từng phần và lời hướng dẫn chấm trắc nghiệm in ra.
 */
export function doiChieuNoiDungXuatWord(de: Pick<DeKiemTra, 'cau'>, xml: string): string[] {
  const loi: string[] = [];
  const chu = xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const cauTN = de.cau.filter((c) => c.hinhThuc === 'TN');
  const cauTL = de.cau.filter((c) => c.hinhThuc === 'TL');
  const diemTN = Math.round(cauTN.reduce((s, c) => s + c.diem, 0) * 100) / 100;
  const diemTL = Math.round(cauTL.reduce((s, c) => s + c.diem, 0) * 100) / 100;

  if (cauTN.length) {
    const tieuDeTN = `PHẦN I. TRẮC NGHIỆM (${fmtDiem(diemTN)} điểm)`;
    if (!chu.includes(tieuDeTN)) loi.push(`Bản Word thiếu hoặc sai tổng điểm phần trắc nghiệm: cần "${tieuDeTN}".`);
    const muc = [...new Set(cauTN.map((c) => Math.round(c.diem * 100) / 100))];
    if (muc.length === 1 && !cauTN.some(c => c.dang && c.dang !== 'NLC')) {
      const dongDung = `Mỗi câu khoanh đúng được ${fmtDiem(muc[0])} điểm`;
      if (!chu.includes(dongDung)) loi.push(`Bản Word sai lời hướng dẫn điểm trắc nghiệm: cần "${dongDung}".`);
    } else if (/Mỗi câu khoanh đúng được/i.test(chu)) {
      loi.push('Bản Word ghi "Mỗi câu khoanh đúng được..." dù các câu trắc nghiệm có điểm khác nhau.');
    }
  }
  if (cauTL.length) {
    const tieuDeTL = `PHẦN II. TỰ LUẬN (${fmtDiem(diemTL)} điểm)`;
    if (!chu.includes(tieuDeTL)) loi.push(`Bản Word thiếu hoặc sai tổng điểm phần tự luận: cần "${tieuDeTL}".`);
  }
  return loi;
}

// ---------------------------------------------------------------------------
// Bộ đề Tiếng Việt: một tệp gồm Đọc hiểu (tờ câu hỏi, tờ bài đọc) → Viết → Đọc thành tiếng (phiếu giáo viên,
// tờ bốn bài đọc) → Hướng dẫn chấm chung. Mỗi phần có đầu bài riêng và bắt đầu trang mới.
// ---------------------------------------------------------------------------

const TEN_KY_DAY: Record<string, string> = { GIUA_HK1: 'GIỮA HỌC KÌ I', CUOI_HK1: 'CUỐI HỌC KÌ I', GIUA_HK2: 'GIỮA HỌC KÌ II', CUOI_NAM: 'CUỐI NĂM HỌC' };

const BIEU_DIEM_VIET: { tieuChi: string; moTa: string; diem: number }[] = [
  { tieuChi: '1. Mở bài', moTa: 'Giới thiệu được câu chuyện/đối tượng cần kể, tả.', diem: 1 },
  { tieuChi: '2. Thân bài', moTa: 'Trình tự sự việc hợp lí (2 điểm); nội dung, chi tiết phù hợp (2 điểm); cảm xúc, suy nghĩ (1 điểm).', diem: 5 },
  { tieuChi: '3. Kết bài', moTa: 'Kết thúc hợp lí (0,5 điểm); nêu bài học, cảm nghĩ (0,5 điểm).', diem: 1 },
  { tieuChi: '4. Bố cục', moTa: 'Đủ ba phần, các đoạn liên kết chặt chẽ.', diem: 1 },
  { tieuChi: '5. Sáng tạo', moTa: 'Có ý riêng, cách diễn đạt sinh động.', diem: 1 },
  { tieuChi: '6. Chính tả, ngữ pháp, trình bày', moTa: 'Dùng từ, đặt câu đúng (0,5 điểm); viết đúng chính tả, trình bày sạch đẹp (0,5 điểm).', diem: 1 },
];

function dongTheoDoan(text: string): string[] {
  return text.split(/\n+/).map((x) => x.trim()).filter(Boolean);
}

/** "Theo X" → "(Theo X)"; đã có dấu ngoặc hoặc chữ "Theo" thì giữ nguyên. */
function dongTacGia(tacGia: string): string {
  const t = tacGia.trim();
  if (!t) return '';
  if (t.startsWith('(')) return t;
  return /^theo\b/i.test(t) ? `(${t})` : `(Theo ${t})`;
}

function khoiBaiDoc(b: { tieuDe: string; noiDung: string; tacGia: string; nguon: string }, co: number, o: { tieuDeTruoc?: string } = {}): Paragraph[] {
  const ps: Paragraph[] = [];
  ps.push(new Paragraph({
    children: [...(o.tieuDeTruoc ? [trChu(o.tieuDeTruoc, { bold: true, size: co })] : []), trChu(b.tieuDe.toUpperCase(), { bold: true, size: co })],
    alignment: AlignmentType.CENTER,
    spacing: { line: DAN_DONG, before: 60, after: 60 },
    keepNext: true,
  }));
  for (const d of dongTheoDoan(b.noiDung)) {
    ps.push(new Paragraph({ children: [trChu(d, { size: co })], alignment: AlignmentType.JUSTIFIED, indent: { firstLine: 480 }, spacing: { line: DAN_DONG, after: 0 } }));
  }
  const tg = dongTacGia(b.tacGia);
  if (tg) ps.push(new Paragraph({ children: [trChu(tg, { size: co })], alignment: AlignmentType.RIGHT, spacing: { line: DAN_DONG } }));
  if (b.nguon.trim()) ps.push(new Paragraph({ children: [trChu(b.nguon.trim(), { italics: true, size: 22 })], alignment: AlignmentType.RIGHT, spacing: { line: 276 } }));
  return ps;
}

function bangTieuChuanDoc(): Table {
  const vien = { top: VIEN_DEN, bottom: VIEN_DEN, left: VIEN_DEN, right: VIEN_DEN };
  const w = [RONG_TRANG - 2000, 2000];
  const hang = (a: string, b: string, dam = false) => new TableRow({
    cantSplit: true,
    children: [o2([doan([tr(a, { bold: dam })], { align: dam ? AlignmentType.CENTER : AlignmentType.LEFT })], w[0], vien), o2([doan([tr(b, { bold: dam })], { align: AlignmentType.CENTER })], w[1], vien)],
  });
  return new Table({
    width: { size: RONG_TRANG, type: WidthType.DXA },
    columnWidths: w,
    layout: TableLayoutType.FIXED,
    rows: [
      hang('Tiêu chuẩn cho điểm đọc', 'Điểm', true),
      hang('1. Đọc vừa đủ nghe, rõ từng tiếng; tốc độ đọc đạt yêu cầu; ngắt nghỉ hơi đúng ở các dấu câu, các cụm từ rõ nghĩa', '…/0,5đ'),
      hang('2. Đọc đúng nội dung (tiếng, từ) và diễn cảm (ngữ điệu, nhấn giọng,…)', '…/0,5đ'),
      hang('3. Trả lời đúng câu hỏi về nội dung đoạn đọc', '…/1đ'),
      hang('Cộng', '…/2đ', true),
    ],
  });
}

function bangBieuDiemViet(): Table {
  const vien = { top: VIEN_DEN, bottom: VIEN_DEN, left: VIEN_DEN, right: VIEN_DEN };
  const w = [2600, RONG_TRANG - 2600 - 1500, 1500];
  const hang = (a: string, b: string, c: string, dam = false) => new TableRow({
    cantSplit: true,
    children: [
      o2([doan([tr(a, { bold: dam })])], w[0], vien),
      o2([doan([tr(b, { bold: dam })], { align: dam ? AlignmentType.CENTER : AlignmentType.LEFT })], w[1], vien),
      o2([doan([tr(c, { bold: dam })], { align: AlignmentType.CENTER })], w[2], vien),
    ],
  });
  return new Table({
    width: { size: RONG_TRANG, type: WidthType.DXA },
    columnWidths: w,
    layout: TableLayoutType.FIXED,
    rows: [
      hang('Tiêu chí chấm điểm', 'Mô tả chi tiết', 'Điểm tối đa', true),
      ...BIEU_DIEM_VIET.map((b) => hang(b.tieuChi, b.moTa, fmtDiem(b.diem))),
      hang('Tổng', '', '10', true),
    ],
  });
}

function tenDoanDoc(c: CauDe): string {
  return nhanCau(c).replace(/^Câu /, '');
}

/** Các phần của bộ đề Tiếng Việt (Đọc hiểu, bài đọc, Viết, Đọc thành tiếng, hướng dẫn chấm). */
export function cacPhanTiengViet(t: ThongTinDe, deGoc: DeKiemTra): ISectionOptions[] {
  const tv = deGoc.tiengViet;
  if (!tv) throw new Error('Đề Tiếng Việt chưa có bài đọc.');
  const cau = xepCauTheoSo(deGoc.cau);
  const cauDocHieu = cau.filter((c) => c.dang !== 'VIET');
  const cauViet = cau.find((c) => c.dang === 'VIET');
  const kyDay = TEN_KY_DAY[deGoc.ky_kiem_tra] ?? t.tieuDeKy;
  const namHoc = /(?:NĂM HỌC|NH)\s+(.+)$/.exec(t.tieuDeKy)?.[1] ?? '';
  const trang = { page: { size: { width: 11906, height: 16838 }, margin: { left: LE, right: LE, top: LE_TREN, bottom: LE_DUOI, header: 0, footer: 0 } } };
  const soTN = cauDocHieu.filter((c) => c.hinhThuc === 'TN').map((c) => tenDoanDoc(c));
  const dsTN = soTN.length > 1 ? `${soTN.slice(0, -1).join(', ')} và ${soTN[soTN.length - 1]}` : soTN.join('');
  const diemDocHieu = Math.round(cauDocHieu.reduce((s, c) => s + c.diem, 0) * 100) / 100;
  const kh = tv.baiDocThanhTieng;

  // 1. Đọc hiểu: tờ câu hỏi
  const loiDan = [
    `II. ĐỌC HIỂU: ${fmtDiem(diemDocHieu)} điểm`,
    `Em đọc bài “${tv.baiDocHieu.tieuDe}” rồi làm các bài tập sau:`,
    ...(dsTN ? [`Khoanh tròn vào chữ cái (${nhanLuaChonTheoLop(lopCua(t)).join(', ')}) trước ý trả lời đúng nhất cho từng câu hỏi ${dsTN} và làm các bài tập dưới đây:`] : []),
  ];
  const choTrongDocHieu = phanBoChoTrong(cauDocHieu, 'TIENG_VIET', CAO_DAU_DE + uocLuongCaoDoan(loiDan));
  const toCauHoi = [
    ...dauDe(t, { tenMon: 'TIẾNG VIỆT (ĐỌC HIỂU)', phut: 30 }),
    doan([tr(`II. ĐỌC HIỂU: ${fmtDiem(diemDocHieu)} điểm`, { bold: true })], { truoc: 80 }),
    doan([tr('Em đọc bài '), tr(`“${tv.baiDocHieu.tieuDe}”`, { italics: true }), tr(' rồi làm các bài tập sau:')], { thut: 300 }),
    ...(dsTN ? [doan(`Khoanh tròn vào chữ cái (${nhanLuaChonTheoLop(lopCua(t)).join(', ')}) trước ý trả lời đúng nhất cho từng câu hỏi ${dsTN} và làm các bài tập dưới đây:`, { sau: 40 })] : []),
    bangCau(cauDocHieu, true, 'TIENG_VIET', choTrongDocHieu),
    doan([tr('HẾT ĐỀ', { bold: true })], { align: AlignmentType.CENTER, truoc: 120 }),
  ];

  // 2. Tờ bài đọc hiểu (cỡ chữ 14)
  const toBaiDoc = [
    doan([tr(tenTruongIn(t.tenTruong), { bold: true })], { align: AlignmentType.CENTER }),
    doan([tr(`KIỂM TRA ${kyDay} - LỚP ${lopCua(t)}`, { bold: true })], { align: AlignmentType.CENTER }),
    doan([tr(`NĂM HỌC: ${namHoc}`, { bold: true })], { align: AlignmentType.CENTER, sau: 120 }),
    new Paragraph({ children: [new TextRun({ text: 'Bài đọc hiểu:', font: FONT, size: CO_BAI_DOC, bold: true, underline: {} })], spacing: { line: DAN_DONG, after: 60 } }),
    ...khoiBaiDoc(tv.baiDocHieu, CO_BAI_DOC),
  ];

  // 3. Viết
  const toViet = [
    ...dauDe(t, { tenMon: 'TIẾNG VIỆT (VIẾT)', phut: 40 }),
    new Table({
      width: { size: RONG_TRANG, type: WidthType.DXA },
      columnWidths: [RONG_DIEM, RONG_NOI_DUNG],
      layout: TableLayoutType.FIXED,
      rows: [new TableRow({
        children: [
          o2([doan([tr('…/10đ')])], RONG_DIEM, { ...CAC_VIEN_KHONG, right: VIEN_DEN }),
          o2([
            doan([tr('Đề bài: ', { bold: true }), tr(cauViet?.deBai.trim() ?? '')]),
            doan([tr('Bài làm', { bold: true })], { align: AlignmentType.CENTER, truoc: 60 }),
            ...Array.from({ length: soDongTrangViet(cauViet?.deBai.trim() ?? '') }, () => dongCham()),
          ], RONG_NOI_DUNG),
        ],
      })],
    }),
  ];

  // 4. Đọc thành tiếng: phiếu giáo viên
  const kyTocDo = deGoc.ky_kiem_tra === 'GIUA_HK1' ? '80 - 85' : '80 - 90';
  const phieuGV = [
    ...dauDe(t, { tenMon: 'TIẾNG VIỆT (Đọc thành tiếng)', phut: null }),
    doan([tr('I. ĐỌC THÀNH TIẾNG: 2 điểm', { bold: true }), tr(` (Thời gian đọc: khoảng ${kyTocDo} tiếng/1 phút)`)], { truoc: 100 }),
    doan('1. Giáo viên cho học sinh đọc một trong những bài đọc dưới đây:', { truoc: 60 }),
    ...kh.map((b, i) => doan(`☐  Bài đọc ${i + 1}: ${b.tieuDe.toUpperCase()}`, { thut: 700, truoc: 20 })),
    doan('2. Giáo viên nêu 1 câu hỏi (trong nội dung đoạn học sinh đọc) cho học sinh trả lời.', { truoc: 100, sau: 80 }),
    bangTieuChuanDoc(),
  ];

  // 5. Tờ bốn bài đọc thành tiếng
  const toBonBai = [
    doan([tr('Bài đọc thành tiếng', { bold: true })], { align: AlignmentType.CENTER }),
    doan([tr('Học sinh đọc một trong các bài sau và trả lời câu hỏi.', { italics: true })], { align: AlignmentType.CENTER, sau: 80 }),
    ...kh.flatMap((b, i) => [
      ...khoiBaiDoc(b, CO_BAI_DOC, { tieuDeTruoc: `☐  Bài đọc ${i + 1}:  ` }),
      doan([trChu('Câu hỏi: ', { bold: true, size: CO_BAI_DOC }), trChu(b.cauHoi, { size: CO_BAI_DOC })], { truoc: 40, sau: 80 }),
    ]),
  ];

  // 6. Hướng dẫn chấm chung
  const bangHDCDocHieu = bangDapAn(cauDocHieu);
  const hdc = [
    doan([tr(tenTruongIn(t.tenTruong), { bold: true })], { align: AlignmentType.CENTER }),
    doan([tr(`HƯỚNG DẪN CHẤM MÔN TIẾNG VIỆT - LỚP ${lopCua(t)}`, { bold: true })], { align: AlignmentType.CENTER }),
    doan([tr(`KTĐK ${kyDay} - NĂM HỌC ${namHoc}`, { bold: true })], { align: AlignmentType.CENTER, sau: 100 }),
    doan([tr('I. ĐỌC THÀNH TIẾNG: (2 điểm)', { bold: true })], { truoc: 60 }),
    doan(`* Học sinh đọc 1 đoạn văn ở 4 bài đọc đã cho từ ${kyTocDo.replace(' - ', ' – ')} tiếng.`),
    doan('* Giáo viên nêu 1 câu hỏi (trong nội dung đoạn học sinh đọc) cho học sinh trả lời. HS trả lời đúng 1 câu hỏi về nội dung trong đoạn học sinh vừa đọc đạt 1 điểm.'),
    ...kh.flatMap((b, i) => [
      doan([tr(`Bài đọc ${i + 1}: ${b.tieuDe.toUpperCase()}`, { bold: true })], { truoc: 40 }),
      doan([tr('Câu hỏi: ', { bold: true }), tr(b.cauHoi)], { thut: 300 }),
      doan([tr('Trả lời: ', { bold: true }), tr(b.traLoi)], { thut: 300 }),
    ]),
    doan([tr(`II. ĐỌC HIỂU: (${fmtDiem(diemDocHieu)} điểm)`, { bold: true })], { truoc: 100, sau: 40 }),
    bangHDCDocHieu,
    doan([tr('III. VIẾT: (10 điểm)', { bold: true })], { truoc: 100 }),
    doan([tr('Đề bài: ', { bold: true }), tr(cauViet?.deBai.trim() ?? '')]),
    ...(cauViet?.huongDanCham.trim() ? dongTheoDoan(cauViet.huongDanCham).map((d) => doan(d)) : []),
    doan('Biểu điểm:', { sau: 40 }),
    bangBieuDiemViet(),
  ];

  const phan = (children: (Paragraph | Table)[]): ISectionOptions => ({ properties: trang, children });
  return [phan(toCauHoi), phan(toBaiDoc), phan(toViet), phan(phieuGV), phan(toBonBai), phan(hdc)];
}

/** Phân tách trước khi đóng gói để không đưa các phần ẩn của giáo viên vào bản học sinh. */
export function dungBanRieng(t: ThongTinDe, de: DeKiemTra, ban: 'hocsinh' | 'giaovien'): Document {
  const hs = ban === 'hocsinh';
  let sections: ISectionOptions[];
  if (de.ma_mon === 'TIENG_VIET') {
    const [cauHoi, baiDoc, viet, phieuGV, docTieng, cham] = cacPhanTiengViet(t, de);
    sections = hs ? [cauHoi, baiDoc, viet, docTieng] : [phieuGV, cham];
  } else {
    const [cauHoi, cham] = cacPhanDe(t, de);
    sections = [hs ? cauHoi : cham];
  }
  return new Document({ ...TAI_LIEU, title: `${hs ? 'Đề học sinh' : 'Hướng dẫn chấm'} – ${t.tenMon}`, sections });
}

export function dungTaiLieuTiengViet(t: ThongTinDe, deGoc: DeKiemTra): Document {
  const kyDay = TEN_KY_DAY[deGoc.ky_kiem_tra] ?? t.tieuDeKy;
  return new Document({ ...TAI_LIEU, title: `Đề kiểm tra ${kyDay} - Tiếng Việt lớp ${lopCua(t)}`, sections: cacPhanTiengViet(t, deGoc) });
}

// ---------------------------------------------------------------------------
// Bộ hồ sơ: Ma trận → Bản đặc tả → Đề → Hướng dẫn chấm, trong một tệp.
// Ma trận và đặc tả được dựng từ chính bản đặc tả đã xác nhận mà đề kế thừa, nên luôn khớp với đề.
// ---------------------------------------------------------------------------

const RONG_NGANG = 16838 - LE * 2;
const TRANG_NGANG = { page: { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE }, margin: { left: LE, right: LE, top: 567, bottom: 567, header: 0, footer: 0 } } };

const ONHO = 22; // 11 pt cho bảng rộng
const trN = (text: string, o: { bold?: boolean } = {}) => tr(text, { bold: o.bold, size: ONHO });
const doanN = (text: string, o: { bold?: boolean; align?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}) => new Paragraph({ children: phang([trN(text, { bold: o.bold })]), alignment: o.align, spacing: { line: 252 } });
const VIEN_TAT_CA: CacVien = { top: VIEN_DEN, bottom: VIEN_DEN, left: VIEN_DEN, right: VIEN_DEN };
const oN = (text: string[], rong: number, o: { bold?: boolean; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; span?: number } = {}) =>
  o2(text.map((x) => doanN(x, o)), rong, VIEN_TAT_CA, o.span ?? 1);

function tieuDeBangRong(t: ThongTinDe, dacTa: DacTa, tieuDe: string): Paragraph[] {
  return [
    doan([tr(tenTruongIn(t.tenTruong), { bold: true })], { align: AlignmentType.CENTER }),
    doan([tr(`${tieuDe} ${t.tieuDeKy.replace(/^KTĐK /, 'KIỂM TRA ĐỊNH KÌ ')}`, { bold: true })], { align: AlignmentType.CENTER }),
    doan([tr(`MÔN: ${t.tenMon.toUpperCase()} - LỚP ${lopCua(t)}`, { bold: true })], { align: AlignmentType.CENTER, sau: 100 }),
  ];
}

interface NhomMaTran { ten: string; mach: string; yccd: string[]; cau: string[]; m: Record<1 | 2 | 3, { tn: number; tl: number }>; diem: number }

/** Gom các dòng đặc tả theo (phần, mạch, nội dung) để dựng bảng ma trận. */
function gomMaTran(dacTa: DacTa): NhomMaTran[] {
  const ds = new Map<string, NhomMaTran & { dem: Record<1 | 2 | 3, { tn: Set<string>; tl: Set<string> }>; cauSet: Set<string> }>();
  for (const r of dacTa.dong) {
    const khoa = `${r.baiKiemTra}|${r.phan ?? ''}|${r.mach}|${r.noiDung ?? ''}`;
    let n = ds.get(khoa);
    if (!n) {
      n = {
        ten: [r.phan ?? r.baiKiemTra].join(''),
        mach: [r.mach, r.noiDung].filter(Boolean).join(' – '),
        yccd: [],
        cau: [],
        cauSet: new Set<string>(),
        m: { 1: { tn: 0, tl: 0 }, 2: { tn: 0, tl: 0 }, 3: { tn: 0, tl: 0 } },
        dem: { 1: { tn: new Set(), tl: new Set() }, 2: { tn: new Set(), tl: new Set() }, 3: { tn: new Set(), tl: new Set() } },
        diem: 0,
      };
      ds.set(khoa, n);
    }
    if (r.yccd && !n.yccd.includes(r.yccd)) n.yccd.push(r.yccd);
    const nhan = r.yNho?.length ? `${r.cau} (${r.yNho.join(', ')})` : r.cau;
    if (!n.cau.includes(nhan)) n.cau.push(nhan);
    n.cauSet.add(`${r.baiKiemTra}|${r.cau}`);
    n.dem[r.muc][r.hinhThuc === 'TN' ? 'tn' : 'tl'].add(`${r.baiKiemTra}|${r.cau}`);
    n.diem += r.diem;
  }
  return [...ds.values()].map(({ dem, cauSet: _cs, ...rest }) => ({
    ...rest,
    m: {
      1: { tn: dem[1].tn.size, tl: dem[1].tl.size },
      2: { tn: dem[2].tn.size, tl: dem[2].tl.size },
      3: { tn: dem[3].tn.size, tl: dem[3].tl.size },
    },
  }));
}

function bangMaTran(dacTa: DacTa): Table {
  const w = [3000, 4800, 1500, 700, 700, 700, 700, 700, 700, RONG_NGANG - 3000 - 4800 - 1500 - 700 * 6 - 900, 900];
  const hang = (cells: { t: string[]; w: number; b?: boolean; a?: (typeof AlignmentType)[keyof typeof AlignmentType]; span?: number }[]) =>
    new TableRow({ cantSplit: true, children: cells.map((c) => oN(c.t, c.w, { bold: c.b, align: c.a, span: c.span })) });
  const giua = AlignmentType.CENTER;
  const rows: TableRow[] = [
    hang([{ t: ['Mạch kiến thức, nội dung'], w: w[0], b: true, a: giua }, { t: ['Yêu cầu cần đạt'], w: w[1], b: true, a: giua }, { t: ['Câu số'], w: w[2], b: true, a: giua },
      { t: ['Mức 1 (TN | TL)'], w: w[3] + w[4], b: true, a: giua, span: 2 }, { t: ['Mức 2 (TN | TL)'], w: w[5] + w[6], b: true, a: giua, span: 2 }, { t: ['Mức 3 (TN | TL)'], w: w[7] + w[8], b: true, a: giua, span: 2 },
      { t: ['Số câu'], w: w[9], b: true, a: giua }, { t: ['Điểm'], w: w[10], b: true, a: giua }]),
  ];
  const so = (n: number) => (n ? String(n) : '');
  const tongCauSet = new Set<string>();
  const tongMucSet: Record<1 | 2 | 3, Set<string>> = { 1: new Set(), 2: new Set(), 3: new Set() };
  for (const r of dacTa.dong) {
    const id = `${r.baiKiemTra}|${r.cau}`;
    tongCauSet.add(id);
    tongMucSet[r.muc].add(id);
  }
  let tongDiem = 0;
  let phanHienTai = '';
  for (const n of gomMaTran(dacTa)) {
    if (n.ten !== phanHienTai) {
      phanHienTai = n.ten;
      rows.push(hang([{ t: [n.ten], w: RONG_NGANG, b: true, span: 11 }]));
    }
    const soCau = ([1, 2, 3] as const).reduce((a, k) => a + n.m[k].tn + n.m[k].tl, 0);
    tongDiem += n.diem;
    rows.push(hang([
      { t: [n.mach], w: w[0] }, { t: n.yccd, w: w[1] }, { t: [n.cau.join(', ')], w: w[2], a: giua },
      { t: [so(n.m[1].tn)], w: w[3], a: giua }, { t: [so(n.m[1].tl)], w: w[4], a: giua },
      { t: [so(n.m[2].tn)], w: w[5], a: giua }, { t: [so(n.m[2].tl)], w: w[6], a: giua },
      { t: [so(n.m[3].tn)], w: w[7], a: giua }, { t: [so(n.m[3].tl)], w: w[8], a: giua },
      { t: [so(soCau)], w: w[9], a: giua }, { t: [fmtDiem(Math.round(n.diem * 100) / 100)], w: w[10], a: giua },
    ]));
  }
  rows.push(hang([
    { t: ['Tổng số câu'], w: w[0] + w[1] + w[2], b: true, a: AlignmentType.RIGHT, span: 3 },
    { t: [String(tongMucSet[1].size)], w: w[3] + w[4], b: true, a: giua, span: 2 }, { t: [String(tongMucSet[2].size)], w: w[5] + w[6], b: true, a: giua, span: 2 }, { t: [String(tongMucSet[3].size)], w: w[7] + w[8], b: true, a: giua, span: 2 },
    { t: [String(tongCauSet.size)], w: w[9], b: true, a: giua }, { t: [fmtDiem(Math.round(tongDiem * 100) / 100)], w: w[10], b: true, a: giua },
  ]));
  return new Table({ width: { size: RONG_NGANG, type: WidthType.DXA }, columnWidths: w, layout: TableLayoutType.FIXED, rows });
}

function bangDacTa(dacTa: DacTa): Table {
  const w = [700, 2300, 3900, 600, 1000, 800, 800, 1700, 1100, RONG_NGANG - 700 - 2300 - 3900 - 600 - 1000 - 800 - 800 - 1700 - 1100];
  const dau = ['Câu', 'Mạch, nội dung', 'Yêu cầu cần đạt', 'Mức', 'Hình thức', 'Điểm', 'Tuần', 'Bài học (PPCT)', 'Trang SGK', 'Ghi chú'];
  const rows: TableRow[] = [new TableRow({ cantSplit: true, children: dau.map((h, i) => oN([h], w[i], { bold: true, align: AlignmentType.CENTER })) })];
  const xep = [...dacTa.dong].sort((a, b) => (Number(a.cau) || 1e9) - (Number(b.cau) || 1e9));
  for (const r of xep) {
    rows.push(new TableRow({
      cantSplit: true,
      children: [
        oN([`${r.cau}${r.yNho ? ` (${r.yNho.join(', ')})` : ''}`], w[0], { align: AlignmentType.CENTER }),
        oN([r.noiDung ?? r.mach], w[1]),
        oN([r.yccd], w[2]),
        oN([String(r.muc)], w[3], { align: AlignmentType.CENTER }),
        oN([`${r.hinhThuc}${r.dang ? ` (${r.dang})` : ''}`], w[4], { align: AlignmentType.CENTER }),
        oN([fmtDiem(r.diem)], w[5], { align: AlignmentType.CENTER }),
        oN([r.tuan == null ? '' : String(r.tuan)], w[6], { align: AlignmentType.CENTER }),
        oN([r.baiHoc], w[7]),
        oN([r.trangSgk], w[8]),
        oN([[r.dangBai?.trim() ? `Dạng bài: ${r.dangBai.trim()}` : '', r.ghiChu.trim(), r.hinhKem && r.hinhKem !== 'KHONG' ? `Có hình: ${TEN_KIEU_HINH[r.hinhKem].toLowerCase()}${r.moTaHinh?.trim() ? ` (${r.moTaHinh.trim()})` : ''}` : ''].filter(Boolean).join('. ')], w[9]),
      ],
    }));
  }
  return new Table({ width: { size: RONG_NGANG, type: WidthType.DXA }, columnWidths: w, layout: TableLayoutType.FIXED, rows });
}

function chuKyHieuTruong(): Table {
  const w = Math.floor(RONG_NGANG / 2);
  const o1 = (a: string, b: string) => o2([doan([tr(a, { bold: true })], { align: AlignmentType.CENTER }), doan([tr(b, { italics: true })], { align: AlignmentType.CENTER })], w);
  return new Table({
    width: { size: RONG_NGANG, type: WidthType.DXA },
    columnWidths: [w, RONG_NGANG - w],
    layout: TableLayoutType.FIXED,
    rows: [new TableRow({ cantSplit: true, children: [o1('HIỆU TRƯỞNG', '(Ký, ghi rõ họ tên)'), o1('TỔ TRƯỞNG', '(Ký, ghi rõ họ tên)')] })],
  });
}

/** Một tệp: Ma trận, Bản đặc tả, Đề, Hướng dẫn chấm. `dacTa` là bản đã xác nhận mà đề kế thừa. */
/** Tệp riêng gồm ma trận và bản đặc tả (khổ ngang), tách khỏi tệp đề + hướng dẫn chấm. */
export function dungMaTranDacTa(t: ThongTinDe, dacTa: DacTa): Document {
  const maTran: ISectionOptions = { properties: TRANG_NGANG, children: [...tieuDeBangRong(t, dacTa, 'MA TRẬN ĐỀ'), bangMaTran(dacTa), doan('', { sau: 120 }), chuKyHieuTruong()] };
  const dacTaPhan: ISectionOptions = { properties: TRANG_NGANG, children: [...tieuDeBangRong(t, dacTa, 'BẢN ĐẶC TẢ ĐỀ'), bangDacTa(dacTa)] };
  return new Document({ ...TAI_LIEU, title: `Ma trận và đặc tả đề kiểm tra - ${t.tenMon}`, sections: [maTran, dacTaPhan] });
}

export function dungHoSoDe(t: ThongTinDe, dacTa: DacTa, de: DeKiemTra): Document {
  const maTran: ISectionOptions = { properties: TRANG_NGANG, children: [...tieuDeBangRong(t, dacTa, 'MA TRẬN ĐỀ'), bangMaTran(dacTa), doan('', { sau: 120 }), chuKyHieuTruong()] };
  const dacTaPhan: ISectionOptions = { properties: TRANG_NGANG, children: [...tieuDeBangRong(t, dacTa, 'BẢN ĐẶC TẢ ĐỀ'), bangDacTa(dacTa)] };
  const phanDe = de.ma_mon === 'TIENG_VIET' && de.tiengViet ? cacPhanTiengViet(t, de) : cacPhanDe(t, de);
  return new Document({ ...TAI_LIEU, title: `Hồ sơ đề kiểm tra - ${t.tenMon}`, sections: [maTran, dacTaPhan, ...phanDe] });
}
