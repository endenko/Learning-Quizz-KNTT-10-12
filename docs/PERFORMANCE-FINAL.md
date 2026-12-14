# Learning Quizz — Bản tối ưu hiệu năng cuối kỳ

## Nguồn và phạm vi

Bản này được tạo từ ZIP `Learning-Quizz-KNTT-10-12-main(2).zip` do nhóm cung cấp. Tích hợp các sửa đổi permissions, login response và boot đã hướng dẫn trước đó. Không truy cập hoặc sửa repository GitHub, Vercel hay Supabase thật. Không có thay đổi schema, dữ liệu, biến môi trường, quy tắc chấm điểm, radar, ma trận hoặc giới hạn yêu cầu. Không cần chạy migration SQL mới cho bản này. Không cần thêm thư viện.

## Các file sửa

| File | Thay đổi |
|---|---|
| `lib/core/permissions.js` | Đọc trực tiếp lớp theo ID; lọc lớp GV theo ownerId bằng RPC hiện có; giữ kiểm tra lớp lưu trữ, vai trò, chủ sở hữu. HS vẫn dùng list lớp vì RPC cũ không hỗ trợ lọc theo trường name. |
| `lib/core/http.js` | Trả modules trong login, đo thời gian API và số lượt gọi DB qua Server-Timing, giữ no-store và rate limit. |
| `lib/core/auth.js` | Sau giới hạn IP, chạy giới hạn tài khoản song song với đọc user và bộ đếm; phải vượt tất cả kiểm tra trước khi tạo phiên. |
| `lib/learning/catalog.js` | Tách lấy danh mục theo khối đã xác thực để dùng chung trong API trang chủ. |
| `lib/learning/practice.js` | getStudentHome gộp danh mục và tổng quan luyện tập; getTeacherOverview truy vấn theo nhóm lớp; không đổi thống kê trang chi tiết. Trang chủ HS chỉ trả 6 bài gần đây và các trường cần dùng. |
| `lib/assessment/exams.js` | Nạp bộ đọc/xuất Word khi thực sự dùng, không nạp lúc khởi động API thông thường. |
| `lib/assessment/rooms.js` | Đọc danh sách phòng và phạm vi lớp song song; cho phép tái sử dụng danh sách bài làm trong cùng request nội bộ. |
| `lib/assessment/reports.js` | Lịch thi HS dùng chung danh sách bài làm, chỉ lấy 5 kết quả đã công bố, không tính radar/ma trận thừa cho trang chủ. |
| `public/common/app.js` | Không gọi me lần nữa nếu login đã trả đủ dữ liệu; tải assessment assets theo vai trò và song song, giữ thứ tự thực thi JS, dùng lại asset đã tải. |
| `public/learning/student-home.js` | Gọi API trang chủ mới; lịch thi tải độc lập, fallback API cũ nếu action chưa tồn tại (404). |
| `public/management/teacher-overview.js` | Gọi API gộp cho GV; lịch thi tải độc lập và có nút thử lại; fallback 404. |
| `tests/final/performance.test.js` (mới) | 7 ca kiểm thử phân quyền, kết quả tương đương, số lượt RPC, đăng nhập/đăng xuất, asset, kết quả chưa công bố và API thực. |
| `docs/PERFORMANCE-FINAL.md` (mới) | Hướng dẫn cập nhật, kiểm thử và giới hạn. |

## Cập nhật GitHub một lần (khuyến nghị dùng GitHub Desktop)

1. Giữ nguyên repository hiện tại. Dùng GitHub Desktop → File → Clone repository nếu chưa có bản clone. Chọn đúng repository của nhóm và Pull origin để cập nhật bản mới nhất.
2. Tạo nhánh `fix/performance-final` từ nhánh main hiện tại. Nếu đã có nhánh đó, dùng nhánh hiện tại và kiểm tra commit mới nhất.
3. Giải nén **Learning-Quizz-Performance-Changes.zip**. Sao chép các thư mục `lib`, `public`, `tests`, `docs` vào thư mục gốc repository cục bộ; đồng ý Merge folders/Replace files. Không xóa hoặc ghi đè thư mục `.git`, `.env`, cấu hình riêng, thư mục dữ liệu. Không upload file ZIP vào repository.
4. Kiểm tra tab Changes của GitHub Desktop. Dự kiến tối đa 13 file trong bảng trên; nếu ba file login/permissions đã chỉnh thì bản mới tích hợp các thay đổi đó. Nếu có sửa đổi khác của thành viên sau ZIP main(2), đối chiếu và giữ lại phần code mới trước khi ghi đè/commit. Không ghi đè tùy tiện các thay đổi chưa được commit.
5. Trong terminal tại thư mục repository, dùng Node.js 24: `npm ci`, `npm test`, `npm run test:assessment`, `npm run test:browser` (cần Chrome/Edge). Chạy `npm run demo` theo README gốc để kiểm tra trên máy.
6. Commit `perf: optimize final learning and assessment loading`, Push origin / Publish branch, mở Pull Request. Nếu Vercel có preview, kiểm tra trên preview trước. Chỉ merge vào main khi kiểm tra cả ba vai trò, nhập/xuất Word, làm bài và báo cáo đạt. Giữ commit cũ để có thể revert.

Bản ZIP đầy đủ dùng cho chạy thử từ thư mục riêng hoặc đối chiếu. Không thay toàn bộ repository đang hoạt động bằng ZIP nếu đã có các thay đổi mới của nhóm.

## Kiểm thử đã chạy trong môi trường bàn giao

- Nguồn: main(2); môi trường Node.js 22.16.0, không phải Node.js 24 yêu cầu chính thức.
- `node tests/unit.js`: pass, 165 cấu hình đề được kiểm tra.
- `node --test tests/assessment.js`: 18/18 pass.
- `node --test tests/final/performance.test.js`: 7/7 pass, trong đó có HTTP server cục bộ và adapter demo; kiểm tra asset bằng VM mô phỏng DOM (không phải trình duyệt thật).
- `npm test`: unit pass; 33/36 bài/mục test pass, 3 mục bị chặn khi nạp thư viện `adm-zip` hoặc `@electric-sql/pglite`: `docx-parser.test.js`, `official-flow.test.js`, `postgres.test.js`. `npm ci` không thành công vì DNS registry.npmjs.org (EAI_AGAIN). Các bài test chưa chạy không được tính là pass. Chưa chạy browser smoke do môi trường thiếu playwright-core.
- Không đo tốc độ Vercel/Supabase, không có kiểm thử tải đồng thời 40 học sinh.

## Số lượt gọi DB — kiểm chứng bằng adapter demo

- HS trang chủ (không kể lịch thi): từ 2 API nghiệp vụ, 4 lượt đọc dữ liệu -> 1 API, 3 lượt đọc. Mỗi API vẫn xác thực session/user/rate; tính cả lớp xác thực hiện có là 10 -> 6 lượt gọi DB. Không khẳng định giảm 40% thời gian thực.
- GV phụ trách hai lớp (không kể lịch thi): từ API listClasses + 2 API getClassLearningProgress, tổng 9 lượt nghiệp vụ -> 4 lượt nghiệp vụ; tính cả 3 lượt xác thực mỗi API là 18 -> 7. Con số phụ thuộc số lớp và dữ liệu.
- Lịch thi HS: dùng chung một lần đọc attempts thay cho hai lần; giữ kiểm tra công bố và phạm vi lớp. Lịch tải độc lập với nội dung chính.
- Assessment assets: trước tải 9 file cho cả ba vai trò; nay Admin 0, GV 6, HS 5. Không tính tài nguyên chung của index.html.

## Nghiệm thu trên Vercel

- Xác nhận deployment đang dùng commit mới. Đăng nhập Admin/GV/HS, kiểm tra menu, reload, logout, tài khoản khóa và lớp không thuộc phạm vi.
- Kiểm tra giáo viên nhập Word đúng/sai, phát hành, chia sẻ, mở phòng, duyệt học sinh, bắt đầu; học sinh lưu đáp án, đổi máy, gia hạn, nộp, hết giờ; GV xem và công bố điểm; HS không thấy đáp án trước khi được phép.
- DevTools → Network → Fetch/XHR → chọn /api → Headers → Server-Timing. api là thời gian xử lý trong dispatcher; db là tổng thời gian chờ adapter (có thể lớn hơn api vì gọi song song), desc là số lượt gọi. So sánh nhiều lượt cùng tài khoản và cùng dữ liệu, phân biệt lần đầu/cold start với lần sau. Không gửi cookie, token hoặc mật khẩu khi chụp ảnh.
- Đo các trang khác và số liệu p50/p95 nếu có thể. Kiểm tra vùng Vercel gần Supabase; không di chuyển CSDL ngay trước ngày nộp.

## Chưa tối ưu sâu — tránh thay đổi production chưa kiểm thử

Mỗi API đã đăng nhập vẫn đọc session, user và rate để đảm bảo khóa tài khoản và thu hồi phiên có hiệu lực; chưa gộp chúng thành RPC mới. `attemptsFor` vẫn lọc theo classId vì SQL hiện tại chưa hỗ trợ roomId trong list_in. Không sửa mù những điểm đó hoặc tăng thời gian cache quyền/điểm. Sau khi có số liệu Server-Timing và cơ sở dữ liệu thử nghiệm, cân nhắc RPC xác thực gộp, lọc roomId, index phù hợp, phân trang lịch sử. Các cải thiện này đòi hỏi migration và test trên cả cấu hình production/demo.
