# Đợt 8 – Kiểm thử quy trình lớp 1–5

Theo [lộ trình](../Lo-trinh-2027-2036.md), tách bằng chứng về dữ liệu, kiểm thử kỹ thuật và nghiệm thu chuyên môn. Không thay đổi dữ liệu trường hoặc gọi mô hình tính phí.

## Nguồn năm học 2026–2027

Đọc số liệu tổng hợp trên Supabase tao-de-thu-nghiem ngày 14/12/2026. Đối chiếu theo khối, môn, phiên bản và số tiết giữa ppct_kho_chung_tiet và ppct_hub_dong_bo. Có 39 cặp, không có cặp lệch. Chưa xác minh nội dung từng tiết.

| Khối | Môn PPCT | Tiết | SGK chung đã tách | Mục SGK có chữ |
|---|---:|---:|---:|---:|
| 1 | 6 | 770 | 4 | 184 |
| 2 | 8 | 875 | 4 | 141 |
| 3 | 5 | 630 | 4 | 147 |
| 4 | 10 | 875 | 7 | 209 |
| 5 | 10 | 875 | 7 | 332 |

Kho riêng khối 4 có 7 SGK và 3 SGV nhưng chưa có trang chữ trong sach_trang. Không tìm thấy hàm tao_de_tim_bai_sgk_hub trong cơ sở dữ liệu này. Mã có đường đọc trực tiếp sgk_books và sgk_sections khi thiếu hàm. Cần thử bằng tài khoản giáo viên để xác minh quyền đọc. Không suy ra SGV đã sẵn sàng từ việc có tệp.

## Thử nghiệm có thể lặp lại

Tạo thư mục tạm, đặt THU_NAM_KHOI trỏ tới thư mục đó và chạy npx vitest run tests/quy-trinh-5-khoi.test.ts. Không đưa tệp mẫu vào kho đề.

- Ma trận Toán giả lập 10 câu mỗi lớp, kiểm tra điều kiện xác nhận ma trận trước đặc tả. Gọi các hàm xử lý API soạn, phản biện và xuất với nguồn, phiên người dùng, kho lưu trữ và AI mô phỏng. Kiểm tra lớp 1–3 có 3 lựa chọn và lớp 4–5 có 4. Chưa đánh giá chất lượng sư phạm của câu do AI thật sinh.
- 10 tệp mở được bằng LibreOffice. Mỗi bản học sinh 2 trang, bản giáo viên 1 trang trên bộ mẫu. Đây không phải giới hạn bắt buộc của đề Toán.
- Chromium cục bộ với bản dựng production và API mô phỏng, khối 4. Tại 390 và 1366 px không tràn ngang toàn trang. Tải hai bản và đối chiếu từng byte. Nút tải đầu tiên hiện sau 0,41 và 0,61 giây trong lần thử, không đại diện tốc độ mạng thật.
- Với giá giả định 1 USD đầu vào và 2 USD đầu ra trên một triệu token, 100 token vào và 50 token ra cho kết quả 0,0002 USD. JSON sai rồi thử lại thành công ghi đủ 0,0004 USD. Thiếu SGK ở câu Toán dừng trước khi gọi AI. Bộ kiểm thử chung gồm dự phòng mô hình và lỗi mạng.
- Tổng cộng 792 ca đạt trong 79 tệp. Kiểm tra kiểu và dựng bản phát hành đạt.

## Thay đổi và việc tiếp theo

Giữ nguyên văn nguồn khi soạn, tạo hàng loạt và viết lại. Truyền khối khi sao chép sang kỳ mới, để trống câu NLC sai số lựa chọn. Ẩn đáp án cả với câu TN cũ có lựa chọn nhưng thiếu mã dạng. Phân biệt SGV chưa có chữ với không tìm thấy bài. Không coi số trang của bài trích từ kho chung là số trang đã đọc được.

Ưu tiên kiểm tra quyền đọc SGK bằng phiên giáo viên, xử lý trang SGV thiếu chữ, sau đó thử một bộ đề đã ẩn danh trên mô hình thật và ghi nhận chi phí, độ trễ, sai lệch theo từng môn. Chưa nghiệm thu luồng đăng nhập, duyệt liên tài khoản hoặc Microsoft Word trên máy trường.
