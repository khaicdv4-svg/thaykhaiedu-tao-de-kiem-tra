export function moTaKhoa(raw: string, xoa: boolean) {
  const key = raw.trim();
  if (xoa) return { loi: false, text: 'Đã chọn xóa khóa. Chưa lưu thay đổi.' };
  if (!raw) return { loi: false, text: '' };
  if (key.length < 10 || /\s/.test(key)) return { loi: true, text: 'Khóa quá ngắn hoặc có khoảng trắng. Chưa lưu.' };
  return { loi: false, text: `Đã nhận khóa mới ••••${key.slice(-4)}. Chưa lưu.` };
}

export function xacNhanLuuKhoa(raw: string, xoa: boolean, c: { coKhoa: boolean; khoaDuoi?: string | null }) {
  if (raw.trim() && (!c.coKhoa || c.khoaDuoi !== raw.trim().slice(-4)) || xoa && c.coKhoa)
    throw new Error('Máy chủ chưa xác nhận thay đổi khóa. Hãy tải lại để đối chiếu.');
  return raw.trim() ? `Đã lưu khóa ••••${c.khoaDuoi} và cấu hình AI.` : xoa ? 'Đã xóa khóa API.' : 'Đã lưu cấu hình AI.';
}
