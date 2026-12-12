import type { NoiDungCau } from './de';

type NoiDung = Pick<NoiDungCau, 'deBai' | 'luaChon'>;
export const gon = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

/** Bỏ thứ tự phương án khi so sánh. Không bỏ dấu phép tính, dấu thập phân hay từ phủ định. */
export function dauCauHoi(n: NoiDung) {
  return JSON.stringify([gon(n.deBai), n.luaChon.map(gon).filter(Boolean).sort()]);
}

export function coNoiDung(n: NoiDungCau) {
  return !!(n.deBai.trim() || n.luaChon.some(v => v.trim() && v.trim() !== '::') || n.dapAn.trim() || n.huongDanCham.trim()
    || n.ghiChuHinh?.trim() || n.hinh?.length || n.deLuaChon?.length);
}

export interface BanDuyet { de_id: string; ky_kiem_tra: string; duyet_luc: string; cau: unknown }
export function lichSuCau(n: NoiDung, ds: BanDuyet[]) {
  const dau = dauCauHoi(n);
  const de = new Set<string>();
  const kq: { ky: string; ngay: string }[] = [];
  for (const b of ds) {
    if (de.has(b.de_id) || !Array.isArray(b.cau)) continue;
    if (!b.cau.some(c => typeof c?.deBai === 'string' && Array.isArray(c.luaChon) && c.luaChon.every((v: unknown) => typeof v === 'string') && dauCauHoi(c) === dau)) continue;
    de.add(b.de_id);
    kq.push({ ky: b.ky_kiem_tra, ngay: b.duyet_luc });
  }
  return kq;
}

interface UngVien { id: string; maMon: string; muc: number; dang: string | null; yccd: string; noiDung: NoiDung }
export function ganGiong<T extends UngVien>(goc: T, ds: T[]) {
  const tu = (s: string) => new Set(gon(s).replace(/\d+/g, '#').split(/[^\p{L}#]+/u).filter(Boolean));
  const a = tu(goc.noiDung.deBai);
  const y = gon(goc.yccd);
  return ds.filter(c => c.id !== goc.id && c.maMon === goc.maMon).map(c => {
    const b = tu(c.noiDung.deBai);
    let giao = 0;
    for (const t of a) if (b.has(t)) giao++;
    const tyLe = giao / Math.max(1, a.size + b.size - giao);
    const khop = !!y && y === gon(c.yccd);
    const trung = dauCauHoi(goc.noiDung) === dauCauHoi(c.noiDung);
    return { c, trung, tyLe, diem: trung ? 10 : tyLe + (khop ? 0.5 : 0) + (c.dang === goc.dang ? 0.1 : 0), khop };
  }).filter(v => v.trung || v.khop || v.tyLe >= 0.45).sort((a,b) => b.diem - a.diem).slice(0,8);
}

export function docTrungY(chu: string, tong: number) {
  const m = chu.match(/\[[\s\S]*\]/);
  if (!m) return null;
  try {
    const ds = JSON.parse(m[0]);
    if (!Array.isArray(ds) || ds.some(v => !Number.isInteger(v) || v < 1 || v > tong)) return null;
    return [...new Set<number>(ds)];
  } catch { return null; }
}


export function khoaBanSua(n: NoiDungCau) {
  return JSON.stringify([gon(n.deBai), n.luaChon.map(gon), gon(n.dapAn), gon(n.huongDanCham)]);
}
