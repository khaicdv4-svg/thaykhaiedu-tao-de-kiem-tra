-- ThayKhaiEdu - Cho phép mọi tài khoản đã đăng nhập đọc chữ SGK từ kho SGK chung (PPCT HUB)
-- Không mở khóa bảng gốc theo tổ chức khác ngoài hàm chỉ đọc đã lọc (tránh lộ dữ liệu riêng nếu có).

CREATE OR REPLACE FUNCTION public.tao_de_tim_bai_sgk_hub(
  p_subject_id TEXT,
  p_grade INT,
  p_volume INT DEFAULT NULL,
  p_tu INT DEFAULT NULL,
  p_den INT DEFAULT NULL
)
RETURNS TABLE (
  volume INT,
  kind TEXT,
  number_label TEXT,
  title TEXT,
  printed_page_start INT,
  printed_page_end INT,
  text_content TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    b.volume,
    s.kind::text,
    s.number_label::text,
    s.title::text,
    s.printed_page_start,
    s.printed_page_end,
    s.text_content
  FROM public.sgk_sections s
  JOIN public.sgk_books b ON b.id = s.book_id
  WHERE b.subject_id = p_subject_id
    AND b.grade = p_grade
    AND b.status <> 'NGUNG_DUNG'
    AND (p_volume IS NULL OR b.volume = p_volume)
    AND s.kind <> 'CHU_DE'
    AND s.text_content IS NOT NULL
    AND (
      p_tu IS NULL OR p_den IS NULL
      OR (s.printed_page_start <= p_den AND s.printed_page_end >= p_tu)
    )
  ORDER BY b.volume, s.order_index
  LIMIT 250;
$$;

GRANT EXECUTE ON FUNCTION public.tao_de_tim_bai_sgk_hub(TEXT, INT, INT, INT, INT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.tao_de_tim_bai_sgk_hub(TEXT, INT, INT, INT, INT) FROM anon, public;
