'use strict';

// A worked example belongs to a numbered lesson in the selected KNTT edition.
const cases={
  '10-1':[
    [4,'đổi số nguyên sang hệ nhị phân','nhập số 5','nhận dãy 101','nhận dãy 110'],
    [18,'đọc số bằng Python','nhập 7 rồi tính int(input()) + 1','in ra số 8','in ra xâu 71']],
  '10-2':[
    [20,'kiểm tra vòng lặp for','in từng giá trị trong range(1, 4)','in các số 1, 2, 3','in cả số 4'],
    [30,'kiểm thử chương trình tính trung bình','chạy với hai số 4 và 8','trả về 6','trả về 12']],
  '11-1':[
    [6,'chia sẻ tệp trong kho lưu trữ trực tuyến','mở liên kết bằng tài khoản chỉ có quyền xem','đọc được bản gốc','sửa được bản gốc'],
    [14,'lọc dữ liệu bằng SQL','lọc Diem >= 8 trên hai bản ghi có điểm 7 và 8','giữ bản ghi điểm 8','loại bản ghi điểm 8']],
  '11-2-ict':[
    [20,'kiểm tra khóa ngoài của bảng mượn sách','thêm lượt mượn với mã sách chưa có trong bảng sách khi ràng buộc đang bật','hệ quản trị từ chối bản ghi','bảng sách tự sinh một đầu sách'],
    [30,'biên tập đoạn phim giới thiệu lớp','tắt tiếng một đoạn rồi xuất phim','đoạn đó chỉ còn hình','đoạn đó giữ nguyên tiếng']],
  '11-2-cs':[
    [19,'tìm kiếm tuần tự trên mảng','tìm 7 trong dãy [3, 7, 9] từ trái sang phải','gặp 7 ở lần so sánh thứ hai','gặp 7 ở lần so sánh thứ ba'],
    [28,'thiết kế hàm tìm cực đại','gọi hàm với dãy [-2, -5]','trả về -2','trả về 0']],
  '12-1':[
    [7,'kiểm tra cấu trúc trang HTML','đặt Tin học trong thẻ title rồi tải lại trang','tên thẻ trình duyệt là Tin học','nội dung body tự có tiêu đề Tin học'],
    [10,'tạo liên kết trong trang web','mở liên kết href="#lich" khi trang có mục id="lich"','chuyển tới mục lịch trong trang','tải xuống tệp tên lich']],
  '12-2-ict':[
    [16,'kiểm tra kích thước khung CSS','đặt width:100px, padding:10px và không có viền với content-box','khung rộng 120px','khung rộng 100px'],
    [26,'kiểm tra thanh điều hướng','bấm liên kết tới lienhe.html nằm cùng thư mục với trang chủ','mở trang liên hệ','mở một thư mục tên lienhe']],
  '12-2-cs':[
    [16,'kiểm tra kích thước khung CSS','đặt width:100px, padding:10px và không có viền với content-box','khung rộng 120px','khung rộng 100px'],
    [29,'khảo sát mô phỏng chuyển động đều','tăng gấp đôi vận tốc trong khi giữ nguyên thời gian','quãng đường tăng gấp đôi','quãng đường giữ nguyên']]
};

// Câu hỏi quyết định hành động dùng cùng ví dụ đầu vào và kết quả của bài học.
const drills={
  NLa:[
    ['NB','Muốn tìm bản đã lưu hôm qua, thuộc tính nào hữu ích?','Thời điểm sửa tệp','Kiểu chữ mặc định','Độ sáng màn hình','Tên thiết bị nhập'],
    ['NB','Bản sao dự phòng của tệp thực hành dùng để làm gì?','Khôi phục dữ liệu','Đổi quyền truy cập','Đổi kiểu nội dung','Đo tốc độ xử lí'],
    ['NB','Lệnh nào giữ bản gốc khi cần thử thay đổi?','Lưu thành bản khác','Đóng tệp đang mở','Cập nhật vào bản gốc','Đổi tên thư mục cha'],
    ['NB','Sau khi tải học liệu, mục nào thường chứa bản vừa nhận?','Thư mục tải xuống','Danh bạ cá nhân','Lịch sử in giấy','Bảng cài đặt âm'],
    ['TH','Vì sao cần lưu cả tệp nguồn khi nộp ảnh kết quả?','Có thể mở và chỉnh sửa tiếp','Có thể tự tăng tốc thiết bị','Có thể tự bỏ quyền truy cập','Có thể thay người sở hữu'],
    ['TH','Một bạn chỉ thấy bản cũ sau khi đồng bộ. Nên kiểm tra gì trước?','Phiên bản và thời điểm lưu','Phông chữ và cỡ tiêu đề','Màu nền và độ tương phản','Tên máy và kiểu bàn phím'],
    ['TH','Vì sao mở thử bản sao trên máy khác?','Kiểm tra khả năng sử dụng','Thay quyền người tạo tệp','Tự giảm kích thước tệp','Đổi định dạng của bản gốc'],
    ['VD','Máy sắp hết dung lượng khi lưu sản phẩm. Cách nào bảo toàn công việc?','Lưu bản sao sang ổ còn chỗ','Xóa bản đang mở trên máy','Đóng ngay mà bỏ lần lưu','Đổi đuôi tệp rồi tắt máy'],
    ['VD','Cần quay về bản trước lần sửa sai. Em chọn thao tác nào?','Khôi phục từ lịch sử bản','Mở lại bản vừa ghi đè','Đổi phông của tệp hiện tại','Xóa bộ nhớ đệm bàn phím']],
  NLb:[
    ['NB','Ảnh chụp màn hình có tên đăng nhập và số điện thoại. Mục nào là dữ liệu cá nhân?','Số liên lạc của bạn','Kích thước cửa sổ','Độ phân giải ảnh','Chiều rộng lề trang'],
    ['NB','Khi trích ảnh hướng dẫn có giấy phép ghi công, cần lưu thông tin nào?','Tác giả và nguồn ảnh','Cỡ ảnh và màu nền','Tên máy và giờ mở','Tên nhóm và ca học'],
    ['NB','Ai có thể đồng ý cho nhóm đăng ảnh chân dung của một bạn lên diễn đàn?','Bạn xuất hiện trong ảnh','Người đặt tên tệp ảnh','Bạn in hình ra giấy','Người chuyển tiếp ảnh'],
    ['NB','Hành vi nào thể hiện tôn trọng tác giả của lời giải tham khảo?','Ghi nguồn khi trích dẫn','Đổi tên người viết bài','Xóa phần ghi công gốc','Nhận là lời giải riêng'],
    ['TH','Vì sao tệp xem được qua liên kết vẫn cần kiểm tra quyền tái sử dụng?','Quyền xem khác quyền đăng lại','Tên tệp quyết định bản quyền','Tệp nhỏ luôn được đăng lại','Đổi tên là có quyền sở hữu'],
    ['TH','Vì sao nên che tên tài khoản trong ảnh báo lỗi gửi lên diễn đàn mở?','Để hạn chế lộ danh tính','Để đổi tác giả bản gốc','Để giảm sai số phép thử','Để tăng quyền chỉnh sửa'],
    ['TH','Vì sao nên góp ý bằng cách chỉ ra thao tác gây sai?','Bạn có căn cứ sửa sản phẩm','Bạn sẽ mất quyền truy cập','Nhóm sẽ bỏ qua bước thử','Hệ thống tự đổi kết quả'],
    ['VD','Nhật kí thao tác vô tình ghi số điện thoại. Trước khi gửi nhờ hỗ trợ, em làm gì?','Ẩn số rồi gửi phần cần thiết','Đổi tên tệp rồi gửi tất cả','Đưa lên nhóm mở để hỏi','Gửi bản gốc cho mọi người'],
    ['VD','Tác giả chỉ cho dùng ảnh trong lớp. Nhóm muốn đăng bài công khai. Chọn phương án nào?','Xin phép cho phạm vi mới','Ghi nguồn rồi tự đăng lại','Cắt viền ảnh rồi đăng lại','Dùng tên tệp khác để đăng']],
  NLc:[
    ['NB','Trong phiếu kiểm thử, dữ liệu ban đầu được ghi vào mục nào?','Đầu vào của phép thử','Người duyệt báo cáo','Ngày chia sẻ bản ghi','Kiểu trình bày kết quả'],
    ['NB','Mục nào mô tả tiêu chí để kết luận phép thử đạt?','Kết quả cần thu được','Tài khoản chạy phép thử','Thời điểm lưu minh chứng','Số thành viên tham dự'],
    ['NB','Kết quả quan sát khác dự kiến được ghi nhận là gì?','Một sai lệch cần xét','Một lần chạy đạt chuẩn','Một quyền sửa mới cấp','Một bản lưu đã đồng bộ'],
    ['NB','Để người khác tái hiện lỗi, cần lưu mục nào?','Trình tự bước gây lỗi','Kiểu chữ của biên bản','Số người xem kết quả','Tên máy của giáo viên'],
    ['TH','Cặp nào tạo thành một ca thử hoàn chỉnh cho ví dụ trên?','Đầu vào và đầu ra dự kiến','Tên nhóm và giờ thực hành','Dung lượng và tên thư mục','Họ tên và quyền chủ tệp'],
    ['TH','Hai lần chạy thay cả đầu vào lẫn cấu hình. Vì sao khó tìm nguyên nhân sai?','Hai yếu tố cùng thay đổi','Hai người cùng ghi nhật kí','Hai tệp cùng một thư mục','Hai lần cùng mở một máy'],
    ['TH','Một lần thử đúng chưa đủ khẳng định sản phẩm luôn đúng vì sao?','Còn đầu vào chưa được thử','Còn tên tệp chưa được đổi','Còn trang bìa chưa được in','Còn bạn chưa được chia sẻ'],
    ['VD','Nếu quan sát thấy “{wrong}”, bước nào kiểm tra được sai lệch?','Lặp đúng đầu vào rồi đối chiếu','Thay cả dữ liệu và thiết lập','Chấp nhận ngay kết quả mới','Xóa kết quả rồi ghi là đạt'],
    ['VD','Sau khi sửa lỗi, em chọn cách nào để phát hiện tác dụng ngoài ý muốn?','Thử lại ca lỗi và ca từng đạt','Chỉ đổi tên bản vừa sửa xong','Chỉ xem thời điểm cập nhật','Chỉ yêu cầu bạn kí xác nhận']],
  NLd:[
    ['NB','Khi tự học thao tác trên, mục nào cho biết em đã tự làm được gì?','Nhật kí tiến bộ cá nhân','Danh sách các máy trống','Tên người tạo thư mục','Lịch phân công trực lớp'],
    ['NB','Tài liệu nào giúp tra cứu thao tác theo từng bước?','Hướng dẫn thực hành','Danh sách điểm danh','Lịch sử đăng nhập','Phiếu bàn giao máy'],
    ['NB','Để tự kiểm tra sau khi học, em cần xác định điều gì trước?','Mục tiêu cần đạt','Màu bìa báo cáo','Ngày tạo tài khoản','Số bạn ngồi cạnh'],
    ['NB','Khi tra lại một bước chưa hiểu trong video, nên ghi dấu gì?','Mốc thời gian của bước','Số lượt xem của video','Tên người bình luận','Màu ảnh đại diện kênh'],
    ['TH','Vì sao nên tự thực hiện lại ví dụ sau khi đóng tài liệu?','Nhận ra bước còn cần gợi ý','Tăng thời lượng đoạn hướng dẫn','Giảm dung lượng tệp bài học','Thay đổi thứ tự trang sách'],
    ['TH','Hai hướng dẫn mâu thuẫn. Cách học nào giúp em đánh giá chúng?','Đối chiếu SGK và thử ví dụ','Chọn bài có nhiều màu hơn','Chọn bài đăng muộn hơn','Đếm số ảnh trong mỗi bài'],
    ['TH','Vì sao ghi cả dự đoán trước khi xem kết quả mẫu?','Nhận ra chỗ mình hiểu sai','Giữ nguyên số lượt làm bài','Tăng kích thước của tệp','Tự bật lời giải chi tiết'],
    ['VD','Em dự đoán “{wrong}”. Sau khi đọc lời giải, bước nào tự kiểm tra hiểu biết?','Giải thích lỗi rồi thử ca mới','Chép lại kết quả để ghi nhớ','Xem lại ảnh cuối của ví dụ','Đánh dấu hoàn tất bài học'],
    ['VD','Em làm được khi xem mẫu nhưng quên bước lúc tự làm. Em nên ôn thế nào?','Tập riêng bước quên rồi tự thử','Xem nhiều lần phần giới thiệu','Chép lại tiêu đề của tài liệu','So số trang với bài trước']],
  NLe:[
    ['NB','Để bạn góp ý vào đúng bước của hướng dẫn chung, nên dùng chức năng nào?','Bình luận tại vị trí chọn','Đổi ảnh đại diện nhóm','Nén tệp thành bản nhỏ','Thay tên thư mục cha'],
    ['NB','Mục nào cho biết ai chịu trách nhiệm kiểm tra đầu ra?','Bảng phân công của nhóm','Lịch sử duyệt trang web','Thứ tự tệp theo tên','Danh sách máy đang bật'],
    ['NB','Khi hai bạn cùng sửa sản phẩm, công cụ nào ghi lại người thực hiện mỗi lần sửa?','Lịch sử phiên bản','Bộ đếm kí tự','Thước đo khoảng cách','Bảng mã màu nền'],
    ['NB','Để bạn chỉ nhận xét bản nháp, nên cấp quyền nào nếu công cụ hỗ trợ?','Quyền bình luận','Quyền sở hữu','Quyền xóa bản gốc','Quyền quản trị nhóm'],
    ['TH','Vì sao hai bạn cần thống nhất đầu vào trước khi so kết quả?','Để cùng xét một phép thử','Để cùng có quyền sở hữu','Để cùng dùng một mật khẩu','Để cùng đổi tên tài khoản'],
    ['TH','Một bạn gửi ảnh màn hình, bạn kia gửi tệp nguồn. Vì sao cần ghi rõ vai trò hai tệp?','Phân biệt minh chứng và bản sửa','Giảm số người được góp ý','Thay đổi tác giả của sản phẩm','Đổi quyền đọc của cả nhóm'],
    ['TH','Vì sao nên phản hồi trong cùng luồng bình luận khi đã sửa xong?','Nhóm theo dõi được việc đã xử lí','Mỗi bạn có thêm tài khoản mới','Tệp nguồn tự đổi thành bản sao','Tên người góp ý sẽ biến mất'],
    ['VD','Hai bạn lần lượt ghi “{right}” và “{wrong}”. Em tổ chức đối chiếu ra sao?','Cùng chạy ca mẫu và ghi bằng chứng','Lấy kết quả người nộp sớm hơn','Lấy kết quả người đặt tên tệp','Bỏ hai kết quả rồi biểu quyết'],
    ['VD','Một bạn đã sửa nội dung, bạn khác đã thêm minh chứng ở hai bản riêng. Nhóm nên làm gì?','So phiên bản rồi gộp thay đổi','Giữ riêng bản có tệp lớn hơn','Chọn ngẫu nhiên một bản nộp','Chỉ giữ bản được gửi sau']]
};

const statements={
  NLa:[
    ['Bản nguồn và ảnh chụp kết quả có thể được lưu thành hai tệp riêng.',true,'Ảnh chỉ ghi lại trạng thái hiển thị tại một thời điểm.'],
    ['Đổi tên bản nguồn cũng tạo một bản sao dự phòng độc lập.',false,'Đổi tên vẫn chỉ để lại một tệp.'],
    ['Để kiểm tra khả năng phục hồi, nhóm cần mở thử bản sao.',true,'Tệp có tên trong thư mục chưa đủ chứng minh nội dung đọc được.'],
    ['Ảnh chụp đầu ra thay thế được bản nguồn khi cần sửa thao tác.',false,'Muốn chỉnh sửa phải có dữ liệu hoặc cấu hình nguồn.']],
  NLb:[
    ['Tên tài khoản gắn với một người trong ảnh minh họa có thể nhận diện người đó.',true,'Thông tin nhận diện cần được xem xét trước khi chia sẻ.'],
    ['Được cấp quyền đọc một tệp đồng nghĩa được công bố toàn bộ nội dung.',false,'Quyền truy cập và quyền công bố có phạm vi khác nhau.'],
    ['Che tên trong ảnh vẫn chưa đủ nếu chú thích còn số điện thoại của bạn.',true,'Người đọc vẫn nhận diện được chủ thể qua chú thích.'],
    ['Xóa tên tác giả khỏi hình tham khảo giúp nhóm có quyền nhận hình là của mình.',false,'Quyền tác giả vẫn thuộc người tạo tác phẩm.']],
  NLc:[
    ['Trong ca thử đã cho, thao tác đầu vào là “{input}”.',true,'Đây là điều kiện đầu vào của phép thử.'],
    ['Đầu ra dự kiến của ca này là “{wrong}”.',false,'Kết quả dự kiến là “{right}”.'],
    ['Nếu ghi nhận “{wrong}”, cần so lại từng bước với đặc tả trước khi đánh dấu đạt.',true,'Kết quả ghi nhận khác với “{right}”.'],
    ['Thấy “{right}” trong ca thử này đủ kết luận mọi trường hợp khác cũng đúng.',false,'Một lần chạy chỉ kiểm tra một trường hợp cụ thể.']],
  NLd:[
    ['Dự đoán đầu ra trước khi xem mẫu là một cách tự kiểm tra.',true,'Dự đoán làm lộ cách hiểu trước khi có gợi ý.'],
    ['Số lần mở tài liệu là bằng chứng trực tiếp rằng em tự thực hiện được thao tác.',false,'Cần kiểm tra bằng một lần làm độc lập.'],
    ['Nếu dự đoán “{wrong}”, em nên dò lại bước tạo ra “{right}” rồi giải thích sự khác biệt.',true,'Tìm được bước hiểu sai giúp chọn nội dung cần ôn.'],
    ['Để tự đánh giá sau khi ôn, chỉ cần nhìn lại lời giải của đúng ví dụ vừa chép.',false,'Một ca tương tự làm độc lập kiểm tra được khả năng vận dụng.']],
  NLe:[
    ['Chú thích ngay tại bước cần sửa giúp người phụ trách tìm đúng vị trí.',true,'Nhận xét có vị trí làm rõ đối tượng cần góp ý.'],
    ['Tất cả thành viên phải dùng chung một tài khoản mới cộng tác được.',false,'Tài khoản riêng giúp phân quyền và truy vết đóng góp.'],
    ['Khi hai kết quả khác nhau, nhóm có thể thống nhất đầu vào rồi chia người chạy và đối chiếu.',true,'Chạy cùng điều kiện giúp nhóm xác minh khác biệt.'],
    ['Hai thành viên tải lên hai bản khác nhau thì bản có tên dài hơn phải được chọn.',false,'Nhóm cần so nội dung và thống nhất bản hợp nhất.']]
};

// Artefacts pupils actually exchange, redact and use for independent practice.
const evidence={
  4:['bảng trọng số 4, 2, 1','cột bit có trọng số 2','đổi ngược dãy bit sang số thập phân'],
  18:['bản ghi giá trị nhập và kiểu dữ liệu','bước chuyển xâu thành số nguyên','chạy lại biểu thức với một số nhập khác'],
  20:['bảng vết từng lượt thực hiện','giá trị cuối trước khi dừng','liệt kê giá trị của biến lặp bằng tay'],
  30:['bảng ca thử và đầu ra mong đợi','bước cộng rồi chia cho số phần tử','tính tay trung bình một bộ dữ liệu mới'],
  6:['bảng quyền của chủ tệp và người xem','quyền thực tế của tài khoản nhận liên kết','thử mở tệp bằng tài khoản chỉ được đọc'],
  14:['bảng bản ghi trước và sau truy vấn','điều kiện chọn giá trị bằng ngưỡng','thử thêm bản ghi ngay dưới ngưỡng'],
  19:['bảng chỉ số và giá trị phần tử','lần so sánh đầu tiên tìm thấy khóa','dò từng phần tử trên một dãy mới'],
  28:['bảng tham số và giá trị trả về','giá trị ban đầu dùng làm cực đại','thử hàm với một dãy chỉ có số âm'],
  7:['ảnh mã HTML và thẻ trình duyệt','vị trí title trong phần head','đổi title rồi tải lại trang'],
  10:['bảng đối chiếu href với id đích','kí tự thăng trước tên đích','tạo một đích mới rồi kiểm tra liên kết'],
  16:['sơ đồ vùng nội dung và vùng đệm','phần đệm ở hai phía của khung','đo lại khung sau khi thay đổi padding'],
  26:['sơ đồ thư mục và bảng liên kết','đường dẫn tương đối của trang đích','di chuyển trang con rồi thử lại liên kết'],
  29:['bảng vận tốc, thời gian và quãng đường','đại lượng thời gian cần giữ cố định','đổi một tham số rồi đối chiếu dự đoán']
};
function caseTasks(grade,number) {
  const [record,step,trial]=grade===11&&number===20
    ?['bảng khóa chính và giá trị khóa ngoài','mã sách được tham chiếu','chèn thử một mã sách đã tồn tại']
    :grade===11&&number===30
      ?['ảnh dòng thời gian và bản phim xuất','trạng thái âm thanh của đoạn đã chọn','so tiếng của hai đoạn trong bản xuất']
      :evidence[number];
  return {
    NLc:[
      ['TH','Một bạn thu được “{wrong}”. Chi tiết nào cần đối chiếu trực tiếp với ca mẫu?',step,'thời điểm nhóm chia sẻ biên bản','thứ tự tên thành viên của nhóm','vị trí tên tác giả ở trang đầu'],
      ['VD','Cần kiểm chứng giải thích của nhóm bằng một phép thử. Em chọn việc nào?',trial,'đổi tên tệp trước khi gửi cho nhóm','chép kết luận cũ vào một tệp mới','đăng ảnh minh họa lên trang của lớp']],
    NLd:[
      ['NB','Minh chứng nào giúp tự xem lại các bước của chính bài này?',record,'danh sách bạn đã tải bản hướng dẫn','lịch trực phòng máy của tổ thực hành','danh sách nhóm đã đăng kí báo cáo'],
      ['TH','Khi so bài tự làm với bài mẫu, em nên tự giải thích chi tiết nào?',step,'màu nền trang bìa của bản hướng dẫn','thời gian giáo viên đăng thông báo','thứ tự tên các nhóm trên danh sách'],
      ['VD','Em vừa ghi nhớ lời giải. Hoạt động nào tự kiểm tra khả năng áp dụng?',trial,'đọc lại dòng ghi điểm của ví dụ mẫu','đếm lượt phát lại của video hướng dẫn','đổi ảnh đại diện trên tài khoản học']],
    NLe:[
      ['NB','Để cả hai thành viên đối chiếu trên cùng minh chứng chuyên môn, nên chia sẻ gì?',record,'danh sách những thiết bị đang mượn','bảng điểm danh của lớp thực hành','phiếu xác nhận đã đến phòng máy'],
      ['VD','Bạn A tái hiện được lỗi, bạn B phụ trách kiểm tra. Việc nào B nên làm trước khi duyệt?',trial,'đổi tên tệp theo tên người bàn giao','gửi lại kết quả của A mà chưa thử','chọn bản có ngày tạo gần nhất']]
  };
}

function projectItems(grade,track,semester,term,scope) {
  const key=semester==='2'&&grade!==10?[grade,semester,track]:[grade,semester];
  const [number,project,input,right,wrong]=cases[key.join('-')][term==='midterm'?0:1];
  const lesson=scope.find(row=>row.number===number);
  if (!lesson) throw Error('Bài thực hành ngoài phạm vi: '+number);
  const context='Thực hành '+project+'. Ca mẫu: '+input+'. ';
  const expand=text=>text.replaceAll('{input}',input).replaceAll('{right}',right).replaceAll('{wrong}',wrong);
  const questions=[],groups=[];
  const applied=caseTasks(grade,number);
  for(const [index,[skill,rows]] of Object.entries(drills).entries()){
    const fields={lesson:lesson.id,topic:lesson.topic};
    const prefix=['kntt-case-v2',lesson.id,term,skill].join('-');
    for(const [i,[level,stem,...options]] of [...(applied[skill]??[]),...rows].entries()){
      const answer=(index+i+grade+(term==='final'?1:0))%4;
      questions.push({...fields,id:prefix+'-'+i,type:'mcq',level,competency:skill,score:.125,
        question:context+expand(stem),options:options.map((_,j)=>options[(j-answer+4)%4]),answer,
        explanation:expand(options[0])+'.'});
    }
    const levels=['NB','NB',index<3?'TH':'VD',index<3?'TH':'VD'];
    // Reverse pairs on alternate forms to vary the key without changing the cognitive blueprint.
    const order=(index+(term==='final'?1:0))%2?[1,0,3,2]:[0,1,2,3];
    groups.push({...fields,id:prefix+'-tf',type:'tf',score:1,scenario:context+[
      'Nhóm lưu bản nguồn và ảnh chụp để tiếp tục công việc ở phòng máy khác.',
      'Nhóm định đăng lời giải kèm ảnh màn hình và tài liệu tham khảo lên diễn đàn trường.',
      'Đặc tả yêu cầu kết quả “'+right+'”. Nhóm dùng ca mẫu để kiểm thử.',
      'Một học sinh ghi dự đoán trước khi mở ví dụ mẫu rồi tự làm lại.',
      'Hai bạn cùng viết hướng dẫn trực tuyến, một bạn chạy thử và một bạn rà kết quả.'
    ][index],statements:order.map((position,j)=>{
      const [text,answer,explanation]=statements[skill][position];
      return {label:'abcd'[j],level:levels[j],competency:skill,text:expand(text),answer,explanation:expand(explanation)};
    })});
  }
  return {questions,groups};
}
module.exports={projectItems};
