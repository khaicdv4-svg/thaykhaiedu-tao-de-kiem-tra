'use client';

/**
 * Danh sách ngân hàng câu hỏi của trường. Dùng ở trang Ngân hàng câu hỏi (quản lý)
 * và ở bước Tạo đề (chọn một câu để đưa vào chỗ đang soạn).
 */

import React, { useCallback, useEffect, useState, useRef } from 'react';
import { BadgeCheck, Loader2, Search, Trash2 } from 'lucide-react';
import { MON_KIEM_TRA, tenMon as tenMonKT } from '@/core/ho-so-de/mon-ky';
import type { NoiDungCau } from '@/core/de/de';
import { VietLaiCauAI } from './VietLaiCauAI';

import { DANH_SACH_KY } from '@/core/matrix/dung-tu-chuong-trinh';
import { useAuth } from '@/core/contexts/AuthContext';

const tenKy = (ky?: string) => DANH_SACH_KY.find(k => k.ma === ky)?.ten ?? 'Chưa ghi kì';
interface Cau {
  ky?: string; goc?: string;
  id: string; maMon: string; muc: number; hinhThuc: 'TN' | 'TL'; dang: string | null; yccd: string; chuDe: string;
  diemGoiY: number | null; noiDung: NoiDungCau; daKiemDinh: boolean; taoLuc: string; cuaToi: boolean;
}

const TEN_DANG: Record<string, string> = { NLC: 'Nhiều lựa chọn', DS: 'Đúng/Sai', TLN: 'Trả lời ngắn', NOI: 'Nối', DIEN: 'Điền', VIET: 'Viết' };
const o = 'rounded-lg border border-slate-300 px-2 py-1.5 text-sm bg-white';

interface Props {
  /** Cố định môn (ở bước Tạo đề); bỏ trống thì cho chọn. */
  mon?: string;
  muc?: number;
  hinhThuc?: string;
  dang?: string | null;
  /** Có hàm này thì mỗi câu có nút "Dùng câu này". */
  onChon?: (c: Cau) => void;
}

export function NganHangCauHoi({ mon: monCoDinh, muc: mucMacDinh, hinhThuc: htMacDinh, dang: dangMacDinh, onChon }: Props) {
  const { khoiLamViec } = useAuth();
  const [sua, setSua] = useState<{ id: string; nd: NoiDungCau } | null>(null);
  const [tin, setTin] = useState('');
  const [ky, setKy] = useState('');
  const [ketQua, setKetQua] = useState<Record<string,string>>({});
  const lan = useRef(0);
  const xem = async (id: string, hanhDong: 'LICH_SU' | 'TRUNG_Y') => {
    const key = id + hanhDong;
    const ghi = (x: string) => setKetQua(cu => ({ ...cu, [key]: x }));
    ghi('Đang kiểm tra…');
    try {
      const r = await fetch('/api/ngan-hang', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, hanhDong }) });
      const j = await r.json();
      if (!r.ok) { ghi(j.error || 'Chưa kiểm tra được.'); return; }
      if (hanhDong === 'LICH_SU') {
        const ds: { ky: string; ngay: string }[] = j.lichSu;
        ghi(`Trong ${j.soBan} bản duyệt gần nhất có quyền xem, ${ds.length} đề có cùng lời và phương án. ` +
          ds.map(x => tenKy(x.ky) + ' · duyệt ' + new Date(x.ngay).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })).join(' | '));
      } else {
        const ds: { loai: string; de: string }[] = j.trung;
        ghi(`Đã so ${j.so} câu gần nhất về nội dung. ` + (ds.length ? ds.map(x => '\n• ' + x.loai + ' · ' + x.de).join('') : 'Chưa phát hiện trùng trong nhóm này.'));
      }
    } catch { ghi('Chưa kết nối được máy chủ.'); }
  };
  const [mon, setMon] = useState(monCoDinh ?? '');
  const [muc, setMuc] = useState(mucMacDinh ? String(mucMacDinh) : '');
  const [hinhThuc, setHinhThuc] = useState(htMacDinh ?? '');
  const [dang, setDang] = useState(dangMacDinh ?? '');
  const [q, setQ] = useState('');
  const [chiDuyet, setChiDuyet] = useState(false);
  const [ds, setDs] = useState<Cau[]>([]);
  const [duocDuyet, setDuocDuyet] = useState(false);
  const [dangTai, setDangTai] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [mo, setMo] = useState<string | null>(null);

  const tai = useCallback(async () => {
    const phien = ++lan.current;
    setDangTai(true);
    setDs([]); setMo(null);
    setLoi(null);
    const sp = new URLSearchParams();
    if (ky) sp.set('ky', ky);
    if (mon) sp.set('mon', mon);
    if (muc) sp.set('muc', muc);
    if (hinhThuc) sp.set('hinhThuc', hinhThuc);
    if (dang) sp.set('dang', dang);
    if (q.trim()) sp.set('q', q.trim());
    if (chiDuyet) sp.set('daKiemDinh', '1');
    try {
      const r = await fetch(`/api/ngan-hang?${sp}`);
      const j = await r.json();
      if (lan.current !== phien) return;
      if (!r.ok) { setLoi(j.error ?? 'Không đọc được ngân hàng câu hỏi.'); setDs([]); } else { setDs(j.cau ?? []); setDuocDuyet(!!j.duocDuyet); }
    } catch { if (lan.current !== phien) return; setLoi('Không kết nối được máy chủ.'); }
    setDangTai(false);
  }, [mon, muc, hinhThuc, dang, q, chiDuyet, ky, khoiLamViec]);

  useEffect(() => { void tai(); }, [tai]);

  const xoa = async (c: Cau) => {
    if (!window.confirm('Xóa câu này khỏi ngân hàng? Đề đã dùng câu này không bị ảnh hưởng.')) return;
    const r = await fetch(`/api/ngan-hang?id=${c.id}`, { method: 'DELETE' });
    if (!r.ok) setLoi((await r.json()).error ?? 'Không xóa được.'); else void tai();
  };
  const luuBanMoi = async (c: Cau, nd: NoiDungCau) => {
    const r = await fetch('/api/ngan-hang', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hanhDong: 'LUU', goc: c.id, ky: c.ky, mon: c.maMon, chuDe: c.chuDe, cau: { ...nd, muc: c.muc, hinhThuc: c.hinhThuc, dang: c.dang, yccd: c.yccd, diem: c.diemGoiY ?? 0.5 } }) });
    const j = await r.json();
    if (!r.ok || j.daCo) { setLoi(j.daCo ? 'Câu này đã có trong ngân hàng. Không lưu trùng.' : j.error ?? 'Không lưu được.'); return; }
    setSua(null);
    setTin('Đã lưu bản mới, giữ nguyên câu gốc. Bản mới cần được kiểm định riêng.');
    void tai();
  };
  const datKiemDinh = async (c: Cau) => {
    const r = await fetch('/api/ngan-hang', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hanhDong: 'KIEM_DINH', id: c.id, daKiemDinh: !c.daKiemDinh }) });
    if (!r.ok) setLoi((await r.json()).error ?? 'Không cập nhật được.'); else void tai();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2 text-sm">
        {!monCoDinh && (
          <select aria-label="Môn" className={o} value={mon} onChange={(e) => setMon(e.target.value)}>
            <option value="">Tất cả môn</option>
            {MON_KIEM_TRA.map((m) => <option key={m.ma} value={m.ma}>{m.ten}</option>)}
          </select>
        )}
        <select aria-label="Kì của câu gốc" className={o} value={ky} onChange={e => setKy(e.target.value)}>
          <option value="">Tất cả kì</option>
          {DANH_SACH_KY.map(k => <option key={k.ma} value={k.ma}>{k.ten}</option>)}
        </select>
        <select aria-label="Mức"  className={o} value={muc} onChange={(e) => setMuc(e.target.value)}>
          <option value="">Mọi mức</option><option value="1">Mức 1</option><option value="2">Mức 2</option><option value="3">Mức 3</option>
        </select>
        <select aria-label="Hình thức" className={o} value={hinhThuc} onChange={(e) => setHinhThuc(e.target.value)}>
          <option value="">Trắc nghiệm và tự luận</option><option value="TN">Trắc nghiệm</option><option value="TL">Tự luận</option>
        </select>
        <select aria-label="Dạng câu" className={o} value={dang} onChange={(e) => setDang(e.target.value)}>
          <option value="">Mọi dạng</option>
          {Object.entries(TEN_DANG).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="relative flex-1 min-w-48">
          <Search className="w-4 h-4 absolute left-2 top-2.5 text-slate-400" />
          <input aria-label="Tìm câu hỏi" className={`${o} w-full pl-8`} placeholder="Tìm theo chữ trong đề, YCCĐ, chủ đề" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label className="flex items-center gap-1.5 text-slate-700"><input type="checkbox" checked={chiDuyet} onChange={(e) => setChiDuyet(e.target.checked)} /> Chỉ câu đã kiểm định</label>
      </div>

      {tin && <p role="status" className="text-sm text-emerald-800">{tin}</p>}
      {loi && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{loi}</div>}
      {dangTai && <div className="text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Đang tải…</div>}
      {!dangTai && !loi && ds.length === 0 && <div className="text-sm text-slate-500">Chưa có câu nào phù hợp. Khi soạn đề, bấm "Lưu vào ngân hàng" ở câu muốn dùng lại.</div>}

      <ul className="divide-y divide-slate-100">
        {ds.map((c) => {
          const dangMo = mo === c.id;
          return (
            <li key={c.id} className="py-3 space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">{tenMonKT(c.maMon)}</span>
                <span>Mức {c.muc} · {c.hinhThuc === 'TN' ? 'Trắc nghiệm' : 'Tự luận'}{c.dang ? ` · ${TEN_DANG[c.dang] ?? c.dang}` : ''}{c.diemGoiY != null ? ` · ${String(c.diemGoiY).replace('.', ',')} điểm` : ''}</span>
                <span>Khối {khoiLamViec} · {tenKy(c.ky)}{c.goc ? ' · Bản phát triển từ câu gốc' : ''}</span>
                {c.daKiemDinh && <span className="inline-flex items-center gap-1 text-emerald-700"><BadgeCheck className="w-3.5 h-3.5" /> Đã kiểm định</span>}
                {(c.noiDung.hinh ?? []).some((h) => h.anh) && <span>Có hình</span>}
              </div>
              <div className="text-sm text-slate-900 whitespace-pre-line">{dangMo ? c.noiDung.deBai : c.noiDung.deBai.split('\n').slice(0, 3).join('\n')}</div>
              {dangMo && (
                <div className="text-sm text-slate-700 space-y-1 rounded-lg bg-slate-50 p-2">
                  {c.noiDung.luaChon.filter((x) => x.trim()).map((x, i) => <div key={i}>{c.hinhThuc === 'TN' && c.dang !== 'DS' ? `${'ABCD'[i]}. ` : ''}{x}</div>)}
                  <div><b>Đáp án:</b> {c.noiDung.dapAn || 'chưa có'}</div>
                  {c.noiDung.huongDanCham && <div className="whitespace-pre-line"><b>Cách chấm:</b> {c.noiDung.huongDanCham}</div>}
                  {sua?.id === c.id ? (
                    <div className="space-y-2 rounded-lg border bg-white p-3">
                      <label className="block">Đề bài<textarea className={o+' w-full'} value={sua.nd.deBai} onChange={e => setSua({id:c.id, nd:{...sua.nd, deBai:e.target.value}})} /></label>
                      {sua.nd.luaChon.map((x,i) => <label key={i} className="block">Phương án hoặc ý {i+1}<input className={o+' w-full'} value={x} onChange={e => setSua({id:c.id, nd:{...sua.nd, luaChon:sua.nd.luaChon.map((v,k) => k === i ? e.target.value : v)}})} /></label>)}
                      <label className="block">Đáp án<textarea className={o+' w-full'} value={sua.nd.dapAn} onChange={e => setSua({id:c.id, nd:{...sua.nd, dapAn:e.target.value}})} /></label>
                      <label className="block">Hướng dẫn chấm<textarea className={o+' w-full'} value={sua.nd.huongDanCham} onChange={e => setSua({id:c.id, nd:{...sua.nd, huongDanCham:e.target.value}})} /></label>
                      <button type="button" className="nut-tke text-xs" disabled={!sua.nd.deBai.trim()} onClick={() => void luuBanMoi(c, sua.nd)}>Lưu bản mới chờ kiểm định</button>
                      <button type="button" className={o} onClick={() => setSua(null)}>Hủy</button>
                    </div>
                  ) : <button type="button" className={o} onClick={() => {setTin(''); setSua({id:c.id, nd:c.noiDung});}}>Chỉnh sửa thành bản mới</button>}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={o} disabled={ketQua[c.id+'LICH_SU'] === 'Đang kiểm tra…'} onClick={() => void xem(c.id, 'LICH_SU')}>Lịch sử sử dụng</button>
                    <button type="button" className={o} disabled={ketQua[c.id+'TRUNG_Y'] === 'Đang kiểm tra…'} onClick={() => void xem(c.id, 'TRUNG_Y')}>So trùng ý bằng AI</button>
                  </div>
                  <p className="text-xs text-slate-500">So tối đa 8 câu tương tự trong 300 câu mới nhất cùng môn. AI chỉ nhận văn bản, có thể phát sinh phí. Giáo viên quyết định.</p>
                  {['LICH_SU','TRUNG_Y'].map(v => ketQua[c.id+v] && <p key={v} className="whitespace-pre-line" role="status">{ketQua[c.id+v]}</p>)}
                  {c.yccd && <div className="text-xs text-slate-500">YCCĐ: {c.yccd}</div>}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <VietLaiCauAI mon={c.maMon} meta={{ diem: c.diemGoiY ?? undefined, ky: c.ky, muc: c.muc, hinhThuc: c.hinhThuc, dang: c.dang, yccd: c.yccd }} noiDung={c.noiDung} nhanDung="Lưu thành câu mới (giữ câu cũ)" onDung={(nd) => luuBanMoi(c, nd)} />
                <button type="button" className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50" onClick={() => setMo(dangMo ? null : c.id)}>{dangMo ? 'Thu gọn' : 'Xem đủ'}</button>
                {onChon && <button type="button" className="nut-tke text-xs" onClick={() => onChon(c)}>Dùng câu này</button>}
                {duocDuyet && <button type="button" className="rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-emerald-800" onClick={() => void datKiemDinh(c)}>{c.daKiemDinh ? 'Bỏ đánh dấu kiểm định' : 'Đánh dấu đã kiểm định'}</button>}
                {(c.cuaToi || duocDuyet) && <button type="button" className="ml-auto inline-flex items-center gap-1 text-red-700" onClick={() => void xoa(c)}><Trash2 className="w-3 h-3" /> Xóa</button>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
