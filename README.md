# Learning Quizz – Học tập và kiểm tra Tin học THPT

## 1. Tổng quan giới thiệu

Learning Quizz là website hỗ trợ học tập, tự luyện và tổ chức kiểm tra môn Tin học lớp 10–12 theo bộ sách **Kết nối tri thức với cuộc sống**, phục vụ quản trị viên, giáo viên và học sinh.

### 1.1. Nội dung học tập

Hệ thống có 117 bài riêng biệt trong năm cuốn sách:

| Khối | Định hướng | Số bài |
|---|---|---:|
| 10 | Chương trình chung | 34 |
| 11 | Tin học ứng dụng | 31 |
| 11 | Khoa học máy tính | 31 |
| 12 | Tin học ứng dụng | 28 |
| 12 | Khoa học máy tính | 30 |

Hai định hướng dùng chung 16 bài đầu lớp 11 và 21 bài đầu lớp 12. Học sinh chọn định hướng để xem đúng mục lục. Bản Vercel demo hỗ trợ ảnh trang SGK, video tóm tắt và bài luyện; bản cục bộ hỗ trợ chọn PDF trên máy để mở tại trang bài.

### 1.2. Chức năng nổi bật

- Quản lý tài khoản, lớp học, phân công giáo viên và học liệu theo lớp.
- Tự luyện theo bài hoặc chủ đề; mỗi lượt gồm 10 câu trắc nghiệm và 2 nhóm đúng/sai. Hỗ trợ lưu đáp án, làm tiếp, nộp và luyện lại.
- Theo dõi tiến độ, gợi ý ôn tập, biểu đồ và lịch sử. Bộ lọc bài áp dụng cho tiến độ, lượt nộp gần nhất, biểu đồ và lịch sử; luyện theo chủ đề có thống kê riêng.
- Tạo đề, nhập đề Word, phát hành đề, tổ chức phòng kiểm tra và công bố kết quả.
- Tổng hợp kết quả theo học kỳ, giữa kỳ hoặc cuối kỳ; báo cáo bảng điểm, phân bố, ma trận và bài làm từng học sinh. Năng lực chỉ có 1–2 câu hoặc ý được đánh dấu ít dữ liệu.

### 1.3. Công nghệ sử dụng

| Thành phần | Công nghệ |
|---|---|
| Giao diện | HTML, CSS, JavaScript |
| Máy chủ | Node.js 24.x |
| Cơ sở dữ liệu | PostgreSQL thông qua Supabase RPC |
| Triển khai | Vercel hoặc máy chủ Node.js |
| Xử lý tệp | adm-zip, fast-xml-parser |
| Kiểm thử | Node.js test runner, PGlite, Playwright Core |

## 2. Sơ đồ chức năng

```mermaid
flowchart TD
    A[Learning Quizz] --> B[Quản trị viên]
    A --> C[Giáo viên]
    A --> D[Học sinh]
    B --> B1[Quản lý tài khoản]
    B --> B2[Quản lý lớp học]
    B --> B3[Phân công giáo viên]
    C --> C1[Lớp phụ trách]
    C --> C2[Quản lý học liệu]
    C --> C3[Ngân hàng đề]
    C --> C4[Phòng kiểm tra]
    C --> C5[Theo dõi phòng]
    C --> C6[Báo cáo và công bố điểm]
    D --> D1[Học tập]
    D --> D2[Tự luyện tập]
    D --> D3[Tham gia kiểm tra]
    D --> D4[Kết quả học tập và kiểm tra]
```

| Vai trò | Quyền và nhiệm vụ |
|---|---|
| Quản trị viên | Tạo, nhập, khóa tài khoản, đặt lại mật khẩu; tạo và lưu trữ lớp; chuyển học sinh và phân công giáo viên. |
| Giáo viên | Xem lớp phụ trách, đăng học liệu, soạn và phát hành đề, tổ chức và giám sát kiểm tra, xuất báo cáo và công bố điểm. |
| Học sinh | Xem học liệu đúng lớp, đánh dấu đã học, tự luyện, tham gia kiểm tra và xem kết quả được công bố. |

### Luồng xử lý hệ thống

```mermaid
flowchart LR
    A[Trình duyệt] -->|POST /api| B[API Node.js]
    B --> C[Kiểm tra phiên và phân quyền]
    C --> D[Xử lý nghiệp vụ]
    D --> E[Supabase RPC / PostgreSQL]
    D --> F[Adapter dữ liệu demo cục bộ]
    E --> D
    F --> D
    D -->|JSON| A
```

Hai nhánh lưu trữ tương ứng với môi trường triển khai và demo cục bộ.

## 3. Sơ đồ thư mục

Cây thư mục dưới đây thể hiện các thành phần chính được xác định từ README, cấu hình và mã nguồn đã cung cấp; không phải danh sách đầy đủ mọi tệp trong dự án.

```text
Learning-Quizz/
├── api/
│   ├── index.js                 # API nghiệp vụ
│   └── textbook.js              # API ảnh SGK
├── lib/
│   ├── core/                    # Xử lý dùng chung
│   ├── management/              # Quản lý tài khoản và lớp
│   ├── learning/                # Nghiệp vụ học tập
│   └── db.js                    # Kết nối cơ sở dữ liệu
├── public/
│   ├── index.html               # Khung giao diện
│   ├── theory.json              # Dữ liệu lý thuyết
│   ├── common/                  # Thành phần giao diện chung
│   ├── management/              # Giao diện quản lý
│   ├── learning/                # Giao diện học tập
│   │   └── videos/              # Video bài học
│   ├── assessment/              # Giao diện và tài nguyên kiểm tra
│   │   └── templates/           # Mẫu đề Word
│   └── fonts/                   # Phông chữ
├── tests/
│   ├── final/                   # Kiểm thử tích hợp và trình duyệt
│   ├── unit.js                  # Kiểm thử đơn vị
│   ├── assessment.js            # Hồi quy thống kê
│   └── studio-demo.cjs          # Khởi động demo
├── scripts/                     # Công cụ DB và xử lý ảnh SGK
├── supabase/
│   └── functions/lq-textbook-pages/
├── docs/
│   ├── IMPLEMENTATION_GUIDE.md
│   ├── API_CONTRACT.md
│   └── SUPABASE.md
├── .local-demo/                 # Sinh khi chạy demo
├── .env.example                 # Mẫu biến môi trường
├── .gitignore
├── .nvmrc
├── .vercelignore
├── dev.js                       # Khởi động môi trường phát triển
├── server.js                    # Máy chủ HTTP
├── mo-local.cmd                 # Mở demo trên Windows
├── package.json
├── package-lock.json
├── vercel.json                  # Cấu hình triển khai Vercel
├── DESIGN.md
├── RELEASE_NOTES.md
└── README.md
```

## 4. Hướng dẫn sử dụng website

### 4.1. Chạy demo trên Windows

1. Cài Node.js nếu máy chưa có. Khuyến nghị Node 24.x; demo đã được thử với Node 22, 24 và 26 theo README ban đầu.
2. Giải nén toàn bộ ZIP, mở thư mục chứa `package.json` trong VS Code.
3. Nhấp đúp `mo-local.cmd`. Lần đầu có thể cần Internet để tải thư viện.
4. Trình duyệt tự mở sau khi máy chủ khởi động. Có thể truy cập [http://127.0.0.1:38422](http://127.0.0.1:38422).
5. Giữ Terminal mở khi sử dụng; nhấn `Ctrl+C` để dừng.

Có thể chạy bằng Terminal:

```sh
npm ci
npm run demo
```

### 4.2. Tài khoản demo

Danh sách tài khoản có dữ liệu kiểm tra giữa kỳ (GK) và cuối kỳ (CK):

| Lớp | Giáo viên phụ trách | Học sinh đã có điểm GK và CK | Đạt 10/10 cả hai đề |
|---|---|---|---|
| 10A1 | `gv01` | `hs01`, `hs02`, `hs03` | `hs03` |
| 11A1 | `gv02` | `hs04`, `hs05`, `hs06` | `hs06` |
| 12A1 | `gv03` | `hs07`, `hs08`, `hs09` | `hs09` |

Tài khoản quản trị viên theo README ban đầu: `qtv-demo` (chưa xác nhận lại tên đăng nhập).

**Mật khẩu chung cho các tài khoản demo: `1234`.** Chỉ sử dụng mật khẩu này trong môi trường demo.

Giáo viên có thể đăng nhập tài khoản phụ trách lớp để xem báo cáo kiểm tra. Học sinh có thể vào **Kết quả → Kết quả kiểm tra** để xem điểm GK và CK đã công bố.

### 4.3. Quản trị viên

1. Đăng nhập Admin, vào **Lớp học**, tạo lớp `12B1`.
2. Vào **Phân công**, chọn `gv03` cho lớp mới và lưu.
3. Vào **Tài khoản → Học sinh**, chọn lớp 12B1 và dán danh sách CSV:

```csv
Họ tên,Tài khoản
Nguyễn Minh An,minhan12b1
```

4. Chọn **Xem trước danh sách → Nhập 1 học sinh** và ghi lại mật khẩu tạm.

### 4.4. Giáo viên – quản lý học liệu

1. Đăng nhập `gv03`, vào **Lớp phụ trách** để xem sĩ số.
2. Vào **Học liệu**, chọn lớp 12B1 và Bài 1.
3. Đăng học liệu để học sinh trong lớp truy cập.

### 4.5. Học sinh – học tập và tự luyện

1. Đăng nhập tài khoản học sinh vừa tạo hoặc tài khoản demo phù hợp.
2. Vào **Học tập**, chọn định hướng và bài học, mở học liệu và đánh dấu đã học.
3. Chọn **Luyện tập bài này**, trả lời câu hỏi và chờ thông báo **Đã lưu**. Có thể tải lại trang để tiếp tục.
4. Nộp bài, vào **Kết quả → Tự luyện tập** để xem điểm, lời giải, tiến độ và lịch sử.
5. Làm lại cùng một bài để kiểm tra các lượt vẫn được giữ trong lịch sử và báo cáo theo bài lấy lượt gần nhất.

### 4.6. Giáo viên – tổ chức kiểm tra chính thức

1. Vào **Ngân hàng đề**, tải mẫu Word hoặc dùng tệp trong `public/assessment/templates`. Nhập đề, chọn khối, xem lỗi, chỉnh sửa, lưu và phát hành.
2. Vào **Phòng kiểm tra**, chọn đề và lớp cùng khối (ví dụ 12A1), đặt giờ Việt Nam, tạo phòng và ghi mã.
3. Mở phòng chờ từ giờ đã đặt. Ví dụ với lớp 12A1, học sinh `hs07` và `hs08` đăng nhập trên các hồ sơ trình duyệt riêng, vào **Kiểm tra**, nhập mã và gửi yêu cầu.
4. Tại **Theo dõi phòng**, duyệt học sinh và mở đề. Giáo viên có thể bù giờ hoặc cho đổi máy có lý do.
5. Kết thúc phòng, vào **Báo cáo kiểm tra**, xem bảng điểm, ma trận, tải XLSX, công bố điểm và thiết lập quyền xem đáp án.
6. Học sinh vào **Kết quả → Kết quả kiểm tra** để xem điểm và năng lực sau khi công bố.

### 4.7. Đề mẫu Kết nối tri thức

Trong **Ngân hàng đề → Đề mẫu Kết nối tri thức**, mỗi cuốn sách có đề giữa kỳ và cuối kỳ của hai học kỳ.

| Dạng câu hỏi | Nhận biết (NB) | Thông hiểu (TH) | Vận dụng (VD) | Tổng |
|---|---:|---:|---:|---:|
| Trắc nghiệm | 20 | 12 | 8 | 40 câu |
| Đúng/sai | 10 | 6 | 4 | 20 mệnh đề (5 nhóm) |

Phạm vi gợi ý: nửa đầu học kỳ cho giữa kỳ, toàn bộ học kỳ cho cuối kỳ. Giáo viên có thể chỉnh sửa trước khi phát hành.

## 5. Kiểm thử

### 5.1. Các lệnh kiểm thử

```sh
npm ci
npm test
npm run test:assessment
npm run test:browser
```

| Lệnh | Mục đích |
|---|---|
| `npm test` | Kiểm tra 165 cấu hình đề gốc và các test tích hợp trong `tests/final`; migration dùng PostgreSQL nhúng PGlite trong bộ nhớ. |
| `npm run test:assessment` | Kiểm thử hồi quy thống kê. |
| `npm run test:browser` | Kiểm thử giao diện trên trình duyệt thật, gồm nhập Word, phòng thi và công bố. |
| `npm run test:p1` | Chạy riêng bộ test tích hợp trong `tests/final`. |
| `npm audit` | Kiểm tra cảnh báo bảo mật của thư viện. |

Trên Windows, kiểm thử trình duyệt tìm Chrome hoặc Edge; có thể đặt `LQ_BROWSER` bằng đường dẫn tệp thực thi trình duyệt.

### 5.2. Kết quả đã ghi nhận

Kết quả kiểm thử trên bản mã nguồn sau khi tối ưu, theo báo cáo kiểm thử được cung cấp:

| Hạng mục | Kết quả | Nội dung kiểm thử |
|---|---|---|
| Unit Test cơ bản | PASS | 165 cấu hình đề kiểm tra |
| Assessment Test | 18/18 PASS | Thuật toán chấm điểm và đánh giá |
| Performance Test | 7/7 PASS | Phân quyền, đăng nhập, gộp API, tải module và bảo vệ kết quả chưa công bố |
| Bộ kiểm thử cuối | 33/36 PASS | 3 ca còn lại bị chặn do thiếu `adm-zip` và PGlite trong môi trường kiểm thử |

Ba ca bị chặn chưa được xác nhận đạt hoặc không đạt về mặt nghiệp vụ. Cần cài đầy đủ thư viện bằng `npm ci` và chạy lại bộ kiểm thử để hoàn tất nghiệm thu. Các kết quả trên được ghi nhận từ báo cáo cung cấp, chưa được chạy lại trong lần cập nhật tài liệu này.

## 6. Cấu hình hệ thống

### 6.1. Yêu cầu môi trường

- Node.js 24.x (tệp `.nvmrc` chỉ định 24.22.3), npm.
- Chrome hoặc Edge để sử dụng và kiểm thử trình duyệt.
- Internet để cài thư viện lần đầu; kết nối Supabase khi triển khai trực tuyến.

### 6.2. Cấu hình biến môi trường

Sao chép `.env.example` thành `.env` (trên Command Prompt: `copy .env.example .env`) và điền thông tin của dự án Supabase:

```dotenv
SUPABASE_URL=
SUPABASE_KEY=
DB_SECRET=
PORT=3000
```

| Biến | Ý nghĩa |
|---|---|
| `SUPABASE_URL` | URL dự án Supabase |
| `SUPABASE_KEY` | Khóa kết nối Supabase theo hướng dẫn triển khai |
| `DB_SECRET` | Khóa bí mật dùng cho truy cập DB |
| `PORT` | Cổng máy chủ |
| `SUPABASE_RPC_PREFIX` | Tiền tố RPC; demo Vercel dùng `ict12_demo` |
| `TEXTBOOK_STORAGE_ENABLED` | Đặt `1` để bật bộ xem ảnh SGK |
| `LQ_BROWSER` | Đường dẫn trình duyệt phục vụ kiểm thử (tùy chọn) |

Không đưa `.env`, khóa bí mật hoặc dữ liệu thật lên kho mã nguồn công khai. Tài khoản demo không dùng cho môi trường thật.

### 6.3. Chạy môi trường phát triển

Sau khi cấu hình Supabase và migration phù hợp:

```sh
npm ci
npm run dev
```

Môi trường phát triển mặc định chạy tại `http://127.0.0.1:3000`. `npm start` chạy máy chủ trực tiếp và yêu cầu các biến môi trường đã được cấp cho tiến trình; cổng mặc định khi không đặt `PORT` là 10000. Không bật `LOCAL_DEV` trong môi trường production.

### 6.4. Kết nối Supabase và triển khai Vercel

Tham khảo [docs/SUPABASE.md](docs/SUPABASE.md) để chọn migration phù hợp cho DB mới, ICT12 v5 hoặc Learning Quizz Người 1 v6; tạo Admin test, cấu hình máy chủ, HTTPS và kiểm tra quyền từng vai trò.

- Triển khai thông thường sử dụng RPC `ict12_access` và `ict12_p1_write`.
- Vercel demo sử dụng `SUPABASE_RPC_PREFIX=ict12_demo`.
- `vercel.json` cấu hình thư mục đầu ra `public`, API, điều hướng và các header bảo mật.
- Ảnh WebP của SGK nằm trong bucket riêng tư `lq-textbook-pages`. Máy chủ kiểm tra phiên, khối, định hướng và khoảng trang trước khi trả ảnh.
- Khi cập nhật SGK, sử dụng `scripts/render-textbook-pages.py`, `scripts/upload-textbook-pages.cjs` và hàm `supabase/functions/lq-textbook-pages` theo cấu hình demo. PDF nguồn, ảnh đã tải và khóa kết nối nằm ngoài ZIP.

### 6.5. Dữ liệu demo cục bộ

Dữ liệu lưu trong `.local-demo/state-38422.json`. Khởi động lại cùng thư mục và cổng sẽ giữ tài khoản và bài làm. Muốn thử lại từ đầu, giải nén ZIP vào thư mục mới. Có thể mở demo riêng trên cổng khác bằng:

```cmd
mo-local.cmd 38423
```

### 6.6. Tài liệu kỹ thuật

- [Hướng dẫn triển khai và tích hợp](docs/IMPLEMENTATION_GUIDE.md)
- [Hợp đồng API](docs/API_CONTRACT.md)
- [Thiết kế và yêu cầu Người 1](DESIGN.md)
- [Hướng dẫn Supabase](docs/SUPABASE.md)
- [Release notes](RELEASE_NOTES.md)

## 7. Xử lí lỗi thường gặp

| Hiện tượng | Cách xử lí |
|---|---|
| Không tìm thấy Node.js | Cài Node.js 24.x, mở Command Prompt mới, chạy `where.exe node` và `node -v`. |
| Node.js quá cũ | Nâng cấp lên Node 24.x theo cấu hình dự án. |
| Thiếu file dự án hoặc lỗi `Cannot find module` | Giải nén toàn bộ ZIP, mở đúng thư mục chứa `package.json`, chạy `npm ci`. |
| PowerShell chặn `npm.ps1` | Dùng `npm.cmd ci` và `npm.cmd run demo`. |
| Không cài được thư viện | Kiểm tra Internet và npm đi kèm Node.js, sau đó chạy lại `npm ci`. |
| Cổng demo đã được sử dụng | Dừng tiến trình cũ hoặc chạy `mo-local.cmd 38423`, truy cập `http://127.0.0.1:38423`. |
| Không mở được website | Kiểm tra Terminal còn chạy, địa chỉ và cổng chính xác; xem thông báo lỗi khởi động. |
| Không đăng nhập được | Kiểm tra tài khoản, mật khẩu, đúng môi trường demo và trạng thái khóa tài khoản. |
| Không thấy học liệu | Kiểm tra phân công giáo viên, lớp học sinh, khối và bài được chọn khi đăng. |
| Không vào được phòng kiểm tra | Kiểm tra mã phòng, lớp, thời gian mở phòng và trạng thái duyệt của giáo viên. |
| Không thấy điểm kiểm tra | Kiểm tra giáo viên đã công bố điểm và bộ lọc học kỳ. |
| Nhập đề Word báo lỗi | Dùng đúng mẫu DOCX, xem lỗi theo câu và đoạn, chỉnh sửa trước khi phát hành. |
| Không xem được SGK | Với bản local, chọn đúng PDF; với Vercel, kiểm tra biến bật ảnh, bucket và quyền truy cập. |
| Lỗi kết nối Supabase | Kiểm tra biến môi trường, migration, tiền tố RPC và quyền DB theo tài liệu Supabase. |
| Kiểm thử bị chặn do thiếu `adm-zip` hoặc PGlite | Chạy `npm ci` trong thư mục chứa `package.json`, bảo đảm cài cả thư viện phát triển, sau đó chạy lại bộ kiểm thử. |
| Kiểm thử không tìm thấy trình duyệt | Cài Chrome/Edge hoặc đặt `LQ_BROWSER` đúng đường dẫn tệp thực thi. |
| Muốn đặt lại dữ liệu demo | Giải nén ZIP vào thư mục mới để không làm mất dữ liệu đang dùng. |

Khi lỗi vẫn xảy ra, lưu lại thông báo trong Terminal, phiên bản Node.js và các bước tái hiện lỗi để nhóm phát triển kiểm tra.
