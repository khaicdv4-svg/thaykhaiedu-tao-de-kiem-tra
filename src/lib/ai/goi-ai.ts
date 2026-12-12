/**
 * ThayKhaiEdu - Gọi model AI theo chuẩn Anthropic hoặc chuẩn OpenAI.
 * CHỈ dùng ở máy chủ. Khóa không bao giờ gửi về trình duyệt.
 */

import { choPhepDuPhong, ngayConLai, type ModelAI } from '@/core/services/ai/cau-hinh-ai';

export interface YeuCauAI {
  /** Giữ nguyên văn bản của đề và nguồn khi đối chiếu. */
  giuNguyenNoiDung?: boolean;
  choDuPhong?: boolean;
  heThong?: string;
  noiDung: string;
  toiDaToken?: number;
  /** Cho model tìm web (chỉ chuẩn Anthropic). Cổng không hỗ trợ thì tự gọi lại không tìm web. */
  timWeb?: boolean;
  /** Thời gian chờ tối đa (mili giây). */
  choToiDa?: number;
  /** Ảnh kèm theo (JPEG/PNG, base64 không có tiền tố) để model đọc chữ trên ảnh. */
  anh?: { loai: 'image/jpeg' | 'image/png'; base64: string }[];
}

export interface KetQuaAI {
  traLoi: string;
  daTimWeb: boolean;
  tokenVao?: number;
  tokenRa?: number;
  thoiGianMs: number;
  /** Lý do model dừng (chuẩn Anthropic): end_turn, max_tokens, pause_turn... Giúp biết vì sao câu trả lời cụt. */
  lyDoDung?: string;
  /** Số lần model đã tìm web. */
  soLanTim?: number;
}

type HamFetch = typeof fetch;

const CONG_CU_TIM_WEB = { type: 'web_search_20250305', name: 'web_search', max_uses: 8 };

async function guiJson(f: HamFetch, url: string, headers: Record<string, string>, body: unknown, choToiDa: number) {
  const ctl = new AbortController();
  const hen = setTimeout(() => ctl.abort(), choToiDa);
  try {
    const r = await f(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    const chu = await r.text();
    let json: any = null;
    try {
      json = chu ? JSON.parse(chu) : null;
    } catch {
      /* cổng trả về không phải JSON */
    }
    return { ok: r.ok, status: r.status, json, chu };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error(`Model không trả lời trong ${Math.round(choToiDa / 1000)} giây.`);
    throw new Error(`Không kết nối được tới cổng AI: ${(e as Error).message}`);
  } finally {
    clearTimeout(hen);
  }
}

function moTaLoi(status: number, json: any, chu: string): string {
  const tin = json?.error?.message || json?.message || (typeof json?.error === 'string' ? json.error : '') || chu.slice(0, 200);
  if (status === 401 || status === 403) return `Khóa API không đúng hoặc không có quyền dùng model này (${status}). ${tin}`.trim();
  if (status === 404) return `Không tìm thấy model hoặc địa chỉ cổng sai (404). Kiểm tra ID model và địa chỉ cổng. ${tin}`.trim();
  if (status === 429) return `Cổng AI báo gọi quá nhiều hoặc hết hạn mức (429). ${tin}`.trim();
  return `Cổng AI báo lỗi ${status}. ${tin}`.trim();
}

async function goiAnthropic(f: HamFetch, m: ModelAI, khoa: string, y: YeuCauAI, timWeb: boolean, tiepTuc: unknown[] = [], choToiDa = y.choToiDa ?? 120_000) {
  const body: Record<string, unknown> = {
    model: m.modelId,
    max_tokens: y.toiDaToken ?? 4000,
    messages: [{
      role: 'user',
      content: y.anh?.length
        ? [...y.anh.map((a) => ({ type: 'image', source: { type: 'base64', media_type: a.loai, data: a.base64 } })), { type: 'text', text: y.noiDung }]
        : y.noiDung,
    }, ...tiepTuc],
  };
  if (y.heThong) body.system = y.heThong;
  if (timWeb) body.tools = [CONG_CU_TIM_WEB];
  return guiJson(
    f,
    `${m.diaChiCong.replace(/\/+$/, '')}/v1/messages`,
    { 'x-api-key': khoa, 'anthropic-version': '2023-06-01' },
    body,
    choToiDa,
  );
}

async function goiOpenAI(f: HamFetch, m: ModelAI, khoa: string, y: YeuCauAI) {
  const messages = [] as { role: string; content: unknown }[];
  if (y.heThong) messages.push({ role: 'system', content: y.heThong });
  messages.push({
    role: 'user',
    content: y.anh?.length
      ? [...y.anh.map((a) => ({ type: 'image_url', image_url: { url: `data:${a.loai};base64,${a.base64}` } })), { type: 'text', text: y.noiDung }]
      : y.noiDung,
  });
  return guiJson(
    f,
    `${m.diaChiCong.replace(/\/+$/, '')}/chat/completions`,
    { authorization: `Bearer ${khoa}` },
    { model: m.modelId, max_tokens: y.toiDaToken ?? 4000, messages },
    y.choToiDa ?? 120_000,
  );
}

/** Lỗi do cổng không nhận công cụ tìm web (để gọi lại không tìm web). */
function loiDoTimWeb(status: number, json: any, chu: string): boolean {
  if (status !== 400 && status !== 422) return false;
  const t = `${json?.error?.message ?? ''} ${chu}`.toLowerCase();
  return t.includes('web_search') || t.includes('tool');
}

export async function goiModel(m: ModelAI, khoa: string, y: YeuCauAI, f: HamFetch = fetch): Promise<KetQuaAI> {
  const batDau = Date.now();
  if (m.chuan === 'openai') {
    const r = await goiOpenAI(f, m, khoa, y);
    if (!r.ok) throw loiCong(r);
    const traLoi = r.json?.choices?.[0]?.message?.content;
    if (typeof traLoi !== 'string') throw new Error('Cổng AI trả về dữ liệu lạ (không có choices[0].message.content).');
    return { traLoi, daTimWeb: false, tokenVao: r.json?.usage?.prompt_tokens, tokenRa: r.json?.usage?.completion_tokens, thoiGianMs: Date.now() - batDau };
  }

  let daTimWeb = !!y.timWeb;
  let r = await goiAnthropic(f, m, khoa, y, daTimWeb);
  if (!r.ok && daTimWeb && loiDoTimWeb(r.status, r.json, r.chu)) {
    daTimWeb = false;
    r = await goiAnthropic(f, m, khoa, y, false);
  }
  if (!r.ok) throw loiCong(r);

  // Tìm web lâu thì cổng dừng giữa chừng (pause_turn): gửi lại phần đã có để model làm tiếp, tối đa 4 lần
  const khoiTruoc: any[] = [];
  let vong = 0;
  while (daTimWeb && r.json?.stop_reason === 'pause_turn' && vong < 4) {
    const conLai = (y.choToiDa ?? 120_000) - (Date.now() - batDau);
    if (conLai < 10_000) break;
    khoiTruoc.push(...(Array.isArray(r.json?.content) ? r.json.content : []));
    vong++;
    r = await goiAnthropic(f, m, khoa, y, true, [{ role: 'assistant', content: khoiTruoc }], conLai);
    if (!r.ok) throw loiCong(r);
  }

  const khoi = [...khoiTruoc, ...(Array.isArray(r.json?.content) ? r.json.content : [])];
  const traLoi = khoi.filter((k: any) => k?.type === 'text').map((k: any) => k.text).join('');
  if (!traLoi) throw new Error('Model không trả lời chữ nào.');
  const coTimThat = khoi.some((k: any) => k?.type === 'web_search_tool_result' || k?.type === 'server_tool_use');
  return {
    traLoi,
    daTimWeb: daTimWeb && coTimThat,
    tokenVao: r.json?.usage?.input_tokens,
    tokenRa: r.json?.usage?.output_tokens,
    thoiGianMs: Date.now() - batDau,
    lyDoDung: typeof r.json?.stop_reason === 'string' ? r.json.stop_reason : undefined,
    soLanTim: khoi.filter((k: any) => k?.type === 'server_tool_use').length,
  };
}

/** Gửi một câu ngắn để thử khóa + model. */
export async function thuModel(m: ModelAI, khoa: string, f: HamFetch = fetch): Promise<KetQuaAI> {
  return goiModel(m, khoa, { noiDung: 'Trả lời đúng một chữ: OK', toiDaToken: 20, choToiDa: 30_000 }, f);
}


class LoiCong extends Error {
  constructor(message: string, readonly lyDo: string | null) { super(message); }
}

function loiCong(r: Awaited<ReturnType<typeof guiJson>>) {
  const ma = r.json?.error?.code ?? r.json?.error?.type;
  const ngung = ['model_deprecated', 'model_retired', 'model_decommissioned'].includes(ma);
  const mat = ma === 'model_not_found' || (r.status === 404 && /model.*not found/i.test(r.json?.error?.message ?? ''));
  const lyDo = [401, 403, 402].includes(r.status) || ma === 'insufficient_quota' ? null :
    ngung ? 'nhà cung cấp báo model đã ngừng' : mat ? 'không tìm thấy model hoặc thiếu quyền truy cập' :
    r.status === 410 ? 'tài nguyên không còn khả dụng' :
    [429, 500, 502, 503, 504, 529].includes(r.status) ? `cổng tạm lỗi (${r.status})` : null;
  return new LoiCong(ngung ? 'Nhà cung cấp báo model đã ngừng. Kiểm tra Cài đặt AI.' : moTaLoi(r.status, r.json, r.chu), lyDo);
}

/** Một lần chuyển tối đa, dùng chung hạn chờ. Không thử lại khi chưa rõ yêu cầu đã bị tính phí hay chưa. */
export async function goiCoDuPhong(m: ModelAI, ds: ModelAI[], khoa: string, y: YeuCauAI, f: HamFetch = fetch) {
  const start = Date.now();
  const han = Math.min(105000, y.choToiDa ?? 105000);
  const ngay = ngayConLai(m, start);
  let lyDo = 'đã đến ngày ngừng do quản trị viên khai báo';
  if (ngay > 0) {
    try {
      const k = await goiModel(m, khoa, { ...y, choToiDa: han }, f);
      return { ...k, model: m, bao: ngay <= 30 ? `${m.ten} dự kiến ngừng từ ${m.ngungTu}.` : undefined };
    } catch (e) {
      if (!(e instanceof LoiCong) || !e.lyDo) throw e;
      lyDo = e.lyDo;
    }
  }
  const n = ds.find(v => v.id === m.duPhong);
  const con = han - (Date.now() - start);
  if (!n || !choPhepDuPhong(m, n) || ngayConLai(n) <= 0 || (y.anh?.length && !n.docAnh) || con < 5000)
    throw new Error(`${m.ten}: ${lyDo}. Không có dự phòng phù hợp hoặc không đủ thời gian. Kiểm tra Cài đặt AI.`);
  try {
    const k = await goiModel(n, khoa, { ...y, choToiDa: con }, f);
    return { ...k, model: n, bao: `${m.ten}: ${lyDo}. Đã dùng ${n.ten}.` };
  } catch {
    throw new Error(`${m.ten}: ${lyDo}. Dự phòng ${n.ten} cũng không trả kết quả. Kiểm tra Cài đặt AI.`);
  }
}
