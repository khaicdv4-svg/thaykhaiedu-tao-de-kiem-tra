'use client';

import React, { useState } from 'react';
import { NganHangCauHoi } from '@/components/de/NganHangCauHoi';
import { SoanHangLoatAI } from '@/components/de/SoanHangLoatAI';

export default function QuestionsPage() {
  const [lanTai, setLanTai] = useState(0);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Ngân hàng câu hỏi</h1>
        <p className="text-sm text-slate-600 mt-1">Chọn “Xem đủ” để xem lịch sử, so trùng ý hoặc lưu bản chỉnh sửa. Khi tạo đề, ứng dụng gợi ý câu đã kiểm định trước khi AI soạn câu mới.</p>
      </div>
      <SoanHangLoatAI onDaLuu={() => setLanTai((n) => n + 1)} />
      <div className="the-tke p-4"><NganHangCauHoi key={lanTai} /></div>
    </div>
  );
}
