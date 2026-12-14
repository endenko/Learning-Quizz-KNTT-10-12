# Learning Quizz · Học tập và kiểm tra Tin học THPT

Website học tập và kiểm tra Tin học lớp 10–12 cho quản trị viên, giáo viên và học sinh. Danh mục Kết nối tri thức với cuộc sống có 117 bài riêng biệt trong năm cuốn sách. Lớp 10 có 34 bài. Lớp 11 có 31 bài cho mỗi định hướng. Lớp 12 có 28 bài Tin học ứng dụng và 30 bài Khoa học máy tính. Hai định hướng dùng chung 16 bài đầu ở lớp 11 và 21 bài đầu ở lớp 12.

- Trong **Học tập**, chọn định hướng để xem đúng mục lục. Demo Vercel có ảnh trang SGK trong bài, video tóm tắt và bài luyện. Bản chạy cục bộ hỗ trợ chọn PDF trên máy để mở tại trang bài.
- Mỗi lượt luyện có 10 câu trắc nghiệm và 2 câu đúng/sai. **Tự luyện tập** đưa tiến độ và gợi ý ôn theo bài lên trước biểu đồ. Bộ lọc bài học áp dụng cho tiến độ, lượt nộp gần nhất, biểu đồ và lịch sử. Luyện theo chủ đề có thống kê riêng.
- **Kết quả kiểm tra** có tổng hợp theo học kỳ, lọc giữa kỳ hoặc cuối kỳ và chi tiết từng đề đã công bố. **Báo cáo kiểm tra** có bảng điểm, phân bố, ma trận của lớp và bài làm từng học sinh. Năng lực chỉ có 1–2 câu hoặc ý được đánh dấu ít dữ liệu.
- **Ngân hàng đề → Đề mẫu Kết nối tri thức** có giữa kỳ và cuối kỳ của hai học kỳ cho từng cuốn. Mỗi đề có 40 câu trắc nghiệm (20 NB, 12 TH, 8 VD) và 5 nhóm đúng/sai (10 mệnh đề NB, 6 TH, 4 VD). Phạm vi gợi ý lấy nửa đầu học kỳ cho GK và toàn bộ học kỳ cho CK. Giáo viên có thể sửa nội dung trước khi phát hành.

## Chạy bản demo trên Windows

1. Nếu máy đã có Node.js, bạn có thể mở ngay demo. Demo đã được thử với Node 22, 24 và 26. Nhóm dùng Node 24.x khi phát triển và chạy bộ kiểm thử.
2. Giải nén toàn bộ ZIP vào một thư mục. Mở thư mục có `package.json` trong VS Code.
3. Nhấp đúp `mo-local.cmd`. Lần đầu nút mở demo sẽ tải các thư viện cần chạy qua Internet. Nếu dùng Terminal, chạy `npm ci` rồi `npm run demo`. Nếu PowerShell chặn npm.ps1, dùng `npm.cmd ci` và `npm.cmd run demo`.
4. Khi nhấp đúp, demo mở trình duyệt sau khi máy chủ khởi động. Bạn cũng có thể tự mở <http://127.0.0.1:38422>. Giữ cửa sổ Terminal mở trong lúc sử dụng. Nhấn Ctrl+C để dừng.

Demo khởi động trực tiếp bằng Node. Dữ liệu mẫu và các thay đổi trong demo lưu ở `.local-demo/state-38422.json` trên máy. Khi khởi động lại cùng thư mục và cổng, tài khoản và bài làm đã tạo vẫn còn. Muốn thử lại từ đầu có thể giải nén ZIP sang thư mục mới. Để mở một demo riêng trên cổng khác, chạy `mo-local.cmd 38423`.

| Vai trò | Tên đăng nhập | Mật khẩu demo | Nơi nên mở đầu tiên |
|---|---|---|---|
| Admin | `qtv-demo` | `ICT12-Local-2026` | Phân công → xem giáo viên của từng lớp |
| Giáo viên | `gv-demo` | `ICT12-Local-2026` | Học liệu → chọn lớp 12A1 → Đăng học liệu |
| Học sinh | `hs01` | `ICT12-Local-2026` | Học tập → Bài 1 → xem học liệu vừa đăng |

Lần đầu chạy demo có 25 học sinh `hs01`–`hs25`, 9 giáo viên (`gv-demo`, `gv-hai`, `gv03`–`gv09`) và hai quản trị viên (`qtv-demo`, `qtv02`). Các tài khoản dùng cùng mật khẩu demo ở bảng trên. `hs10` và `hs11` cho phép thử khối 10 và 11. `hs25` thuộc 12A1 và chưa có bài nộp. Các tài khoản còn lại có lịch sử luyện khác nhau và bài GK/CK mẫu theo lớp. Toàn bộ dữ liệu minh họa được tạo trên máy khi khởi chạy demo.

## Thử trọn phần Người 1

1. Vào Admin → **Lớp học**, tạo `12B1`. Vào **Phân công**, chọn `gv-demo` cho lớp mới và bấm **Lưu phân công**.
2. Vào **Tài khoản → Học sinh**, chọn lớp 12B1. Dán danh sách dưới đây, bấm **Xem trước danh sách** rồi **Nhập 1 học sinh**. Ghi lại mật khẩu tạm hiện trong hộp thoại.
3. Đăng nhập `gv-demo`, vào **Lớp phụ trách** để xem sĩ số. Trong **Học liệu**, chọn 12B1, đăng một học liệu cho Bài 1.
4. Đăng nhập học sinh vừa tạo, vào **Học tập → Bài 1**. Mở học liệu, đánh dấu đã học, chọn **Luyện tập bài này**. Chọn đáp án, chờ báo **Đã lưu**, thử tải lại trang rồi nộp bài.
5. Mở **Kết quả → Tự luyện tập** để xem điểm, lời giải và lịch sử. Làm lại cùng một bài để kiểm tra cả hai lượt vẫn có trong lịch sử và báo cáo chỉ lấy lượt gần nhất.

```csv
Họ tên,Tài khoản
Nguyễn Minh An,minhan12b1
```

## Thử phần kiểm tra chính thức

1. Đăng nhập `gv-demo`. Vào **Ngân hàng đề**, tải mẫu Word hoặc chọn tệp mẫu ở thư mục `public/assessment/templates`. Nhập tệp, chọn khối 10, 11 hoặc 12 theo nội dung đề, xem lỗi, chỉnh các câu rồi lưu và **Phát hành**.
2. Vào **Phòng kiểm tra**, chọn đề và lớp cùng khối, ví dụ 12A1, đặt giờ Việt Nam, tạo phòng và ghi mã. Mở phòng chờ từ giờ đã đặt. Đăng nhập `hs01` và `hs02` trên hai hồ sơ trình duyệt, vào **Kiểm tra**, nhập mã và gửi yêu cầu.
3. Tại **Theo dõi phòng**, duyệt học sinh và mở đề. Học sinh chọn đáp án, chờ xác nhận đã lưu, tải lại để tiếp tục. Giáo viên có thể bù giờ hoặc cho đổi máy có lý do.
4. Giáo viên kết thúc phòng và mở **Báo cáo kiểm tra** để xem ma trận, tải XLSX, công bố điểm và chọn quyền xem đáp án. Học sinh vào **Kết quả → Kết quả kiểm tra** để xem điểm và năng lực.

[Hướng dẫn triển khai](docs/IMPLEMENTATION_GUIDE.md) mô tả chỗ ghép mã nguồn. [Hợp đồng API](docs/API_CONTRACT.md) ghi dữ liệu truyền giữa các màn hình.

## Chạy kiểm thử

```sh
npm ci
npm test
npm run test:assessment
npm run test:browser
```

- `npm test` kiểm tra 165 cấu hình đề gốc, sau đó chạy test tích hợp hai phần trong `tests/final`. Bài test migration dùng PostgreSQL nhúng PGlite trong bộ nhớ, với các quyền DB của môi trường kiểm thử.
- `npm run test:assessment` chạy bộ hồi quy thống kê có sẵn từ ZIP.
- `npm run test:browser` tự mở một máy chủ tạm và trình duyệt cục bộ. Trên Windows, test tìm Chrome hoặc Edge. Có thể đặt biến `LQ_BROWSER` bằng đường dẫn đến file chạy trình duyệt. Bộ kiểm tra trình duyệt đi cả luồng nhập Word, phòng thi và công bố.
- [Thiết kế và yêu cầu Người 1](DESIGN.md) mô tả nghiệp vụ. [Release notes](RELEASE_NOTES.md) ghi kết quả đã kiểm tra và phần cần nghiệm thu khi ghép hai người.

## Kết nối Supabase

Xem [hướng dẫn cài và nghiệm thu Supabase](docs/SUPABASE.md) để chọn đúng migration cho DB mới, ICT12 v5 hoặc Learning Quizz Người 1 v6. Tài liệu có bước tạo Admin test, cấu hình máy chủ, triển khai HTTPS và kiểm tra ghi đọc theo từng vai trò...

Triển khai thông thường dùng RPC `ict12_access` và `ict12_p1_write`. Bản Vercel demo hiện có dùng `SUPABASE_RPC_PREFIX=ict12_demo` để truy cập đúng dữ liệu mẫu trong Supabase.

Demo dùng `TEXTBOOK_STORAGE_ENABLED=1` để bật bộ xem ảnh. Ảnh WebP nằm trong bucket riêng tư `lq-textbook-pages`. Máy chủ Vercel kiểm tra phiên, khối, định hướng và khoảng trang của bài trước khi trả ảnh. Tệp nguồn PDF, ảnh đã tải lên và khóa kết nối nằm ngoài gói ZIP. Khi cập nhật bộ sách, quản trị viên có thể chạy `scripts/render-textbook-pages.py` để tạo ảnh, rồi chạy `scripts/upload-textbook-pages.cjs` với cấu hình Supabase demo và hàm `supabase/functions/lq-textbook-pages`.
