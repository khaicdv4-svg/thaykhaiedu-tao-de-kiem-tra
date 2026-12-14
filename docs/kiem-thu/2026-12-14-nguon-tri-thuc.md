# Đợt 9 – Căn cứ từng câu và OCR

Theo [lộ trình](../Lo-trinh-2027-2036.md), phân biệt nguồn dự kiến trong đặc tả và nguồn thực sự đưa vào yêu cầu AI.

## Dữ liệu đã kiểm tra

Ngày 14/12/2026, ba PDF SGV khối 4 trên Drive khớp tên, môn, tập và số trang của kho thử nghiệm tao-de-thu-nghiem. Đã dùng Tesseract tiếng Việt đọc ảnh và chỉ bổ sung vào các dòng có nội dung rỗng, cùng tổ chức và sách. Đọc lại sau khi lưu xác nhận nguồn AI_DOC.

| Môn | Trang có chữ OCR | Tổng trang |
|---|---:|---:|
| Toán | 290 | 290 |
| Tiếng Việt tập hai | 246 | 246 |
| Khoa học | 154 | 154 |

Số trang có chữ không đo độ chính xác. Có lỗi dấu, đặc biệt trong sách Khoa học, bảng và hình có thể bị nhận dạng sai. Không đưa văn bản sách hoặc PDF vào Git. Không thay đổi chính sách phân quyền, không cấp quyền đọc chéo trường.

## Hành vi đã kiểm tra

- SGK lớp 5 không ghi tập có 9 mục Công nghệ, 30 mục Khoa học và 28 mục Lịch sử và Địa lí có chữ và khoảng trang. Dùng đường đọc trực tiếp theo quyền đăng nhập khi thiếu RPC. Kiểm thử giả lập sách cả năm và trường hợp thiếu hàm.
- Hiển thị bài, tuần, YCCĐ, trang theo đặc tả và căn cứ phản biện trong phiên. Đoạn trích theo bài không chứng minh đã đọc từng trang. Nguồn OCR cần được xem lại. Không dùng SGV trong giải độc lập.
- Kiểm tra bài trùng tên chỉ có sau tuần kiểm tra trước khi gọi AI soạn. Kho sách bỏ qua trang đã có chữ khi OCR lại và không thay văn bản có sẵn bằng kết quả trống.
- Kiểm tra kiểu, 808 ca trong 80 tệp và bản dựng đạt. Chromium cục bộ với API mô phỏng, mở bảng nguồn 10 câu và tải đúng hai bản Word ở 390 và 1366 px.

## Cần kiểm chứng tiếp

Xác minh quyền đọc bằng tài khoản giáo viên trên môi trường sử dụng. Đối chiếu ảnh gốc theo mẫu trước khi dùng số liệu và biểu thức. Bổ sung quy trình duyệt bản OCR theo trang và lưu lịch sử căn cứ qua các phiên. Không mặc định dữ liệu thử nghiệm là dữ liệu đang phục vụ mọi tài khoản.
