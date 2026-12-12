# Đợt 3 · Quản trị AI khi soạn và phản biện đề

Theo [lộ trình 2027–2036](../Lo-trinh-2027-2036.md), từ bản c24baf5. Giữ nguyên cấu hình đã lưu. Không đổi cấu trúc cơ sở dữ liệu.

## Cách dùng cho tổ trưởng

1. Mở Cài đặt AI. Kiểm tra địa chỉ cổng và nhập đơn giá USD trên một triệu token vào và ra. Điền ngày ngừng theo thông báo chính thức nếu có. Ứng dụng cảnh báo từ 30 ngày trước mốc 0 giờ Việt Nam. Chưa có đồng bộ lịch nhà cung cấp.
2. Bấm Thử 4 câu Toán cho từng model muốn so sánh. Mỗi lần bấm gửi một yêu cầu có thể tính phí, chỉ dùng bài mẫu cố định. So sánh số đáp án đúng định dạng JSON, thời gian và phí ước tính. Bài thử nhỏ này không đánh giá được đầy đủ năng lực sư phạm.
3. Chọn model soạn đề và model phản biện. Bỏ trống phần phản biện để kế thừa model soạn. Dự phòng mặc định tắt. Chọn model dự phòng trong từng thẻ, xác minh khả năng nhận ảnh và lưu. Chỉ chọn model đủ điều kiện nhận dữ liệu của trường, kể cả khi dùng chung cổng.
4. Trong Tạo đề, mở dòng Soạn và phản biện để xem số lượt, thời gian và chi phí theo model. Bảng tính theo người, khối, môn, kì và đặc tả trong thẻ trình duyệt. Xóa nháp trong trang này sẽ xóa thống kê tương ứng. Không lưu nội dung đề hay khóa API trong thống kê.

## Phạm vi và kiểm tra

- Hai API soạn câu và đối chiếu sách có thể chuyển một lần mỗi lượt gọi nếu đến ngày ngừng, nhà cung cấp báo model không còn khả dụng, lỗi giới hạn tạm thời hoặc lỗi máy chủ được hỗ trợ. Lỗi 404 chung không chứng minh model ngừng hoạt động. Không tự chuyển khi sai quyền, sai khóa, hết hạn mức được báo rõ, mất mạng hoặc hết thời gian.
- Điều kiện dự phòng gồm cùng địa chỉ cổng và chuẩn, ID model khác, có đủ giá, cả hai đơn giá không cao hơn, còn thời gian và chưa đến ngày ngừng. Yêu cầu kèm ảnh cần model dự phòng đã đánh dấu hỗ trợ ảnh. Không có dự phòng phù hợp thì báo lỗi để giáo viên xử lý.
- Mỗi phản hồi có số token được tính theo giá cấu hình, kể cả lượt phải soạn lại. Không tính phí tạo ảnh, công cụ khác hoặc hóa đơn thực tế của cổng. Giới hạn đơn giá không bảo đảm tổng phí mỗi đề. Chưa có báo cáo tập trung liên thiết bị.
- Khi giáo viên sửa câu trong lúc soạn hàng loạt, dừng nhận kết quả cũ. Nếu lưu nháp thất bại, giữ trang mở để lưu lại. Không bảo đảm khôi phục nội dung chưa lưu khi trình duyệt bị đóng đột ngột.
- Bộ thử tests/quan-tri-ai.test.ts sử dụng phản hồi giả lập. Trước khi bật dự phòng thật, thử bằng tài khoản tổ trưởng trên đề mẫu, xem kết quả phản biện, phí và trạng thái lưu nháp. Không dùng đề mật để thử.
