'use strict';

// Each task uses a digital product and an observable decision made while preparing it.
const projects={
  '10-1':['bảng phân loại dữ liệu từ thiết bị thông minh','chương trình nhập và hiển thị dữ liệu khảo sát'],
  '10-2':['chương trình đếm số giá trị thỏa điều kiện','hàm Python xử lí danh sách kết quả thử nghiệm'],
  '11-1':['bản hướng dẫn sử dụng hệ điều hành','bảng mô tả cấu trúc cơ sở dữ liệu thư viện'],
  '11-2-ict':['bản sao lưu cơ sở dữ liệu thư viện','đoạn phim hoạt hình giới thiệu thư viện'],
  '11-2-cs':['chương trình tìm kiếm trên mảng','thư viện hàm xử lí dãy số'],
  '12-1':['trang HTML giới thiệu một ứng dụng AI','trang giới thiệu lớp có định dạng CSS'],
  '12-2-ict':['trang trình bày thông tin hướng nghiệp','trang web tổng hợp sản phẩm học tập'],
  '12-2-cs':['sơ đồ kết nối mạng phòng máy','mô hình mô phỏng dùng trong học tập']
};

// Correct option comes first in the authoring bank; rotate it in the delivered exam.
const tasks={
  NLa:[
    ['NB','Khi lưu sản phẩm, thuộc tính nào cho biết tệp vừa được cập nhật?','Thời điểm sửa cuối','Tên thư mục cha','Loại tài khoản mở tệp','Kích thước màn hình'],
    ['TH','Vì sao nên thử khôi phục bản sao lưu trước khi xóa bản làm việc?','Để biết bản sao có dùng được','Để đổi chủ sở hữu của tệp','Để tăng dung lượng ổ đĩa','Để rút ngắn tên thư mục'],
    ['VD','Máy báo đầy ổ đĩa khi xuất bản mới. Bản gốc chỉ có trên máy này. Em xử lí thế nào?','Sao lưu rồi dọn tệp tạm','Xóa bản gốc rồi xuất lại','Tắt máy khi đang ghi tệp','Đổi phần mở rộng bản gốc']
  ],
  NLb:[
    ['NB','Trước khi chia sẻ ảnh chụp có số điện thoại của bạn, thông tin nào cần được bảo vệ?','Số liên lạc cá nhân','Kích thước khung hình','Kiểu chữ của tiêu đề','Màu nền của trang'],
    ['TH','Tác giả cho dùng hình minh họa với điều kiện ghi công. Việc nào đáp ứng điều kiện đó?','Ghi tên tác giả và nguồn','Đổi tên tệp hình minh họa','Cắt phần mép của hình','Nén hình trước khi chèn'],
    ['VD','Một bạn rút lại sự đồng ý dùng ảnh chân dung ngay trước khi đăng. Nhóm nên làm gì?','Thay ảnh rồi kiểm tra bản xuất','Giữ ảnh và thu nhỏ chú thích','Giữ ảnh và đổi tên tệp xuất','Đăng trước rồi hỏi lại sau']
  ],
  NLc:[
    ['NB','Để xác định một phép thử đạt yêu cầu, cần đối chiếu kết quả thực tế với gì?','Kết quả mong đợi','Số người tham gia','Tên người lưu tệp','Ngày tạo thư mục'],
    ['TH','Hai lần thử khác nhau ở cả dữ liệu lẫn thiết lập. Vì sao khó xác định nguyên nhân sai?','Hai yếu tố đã đổi cùng lúc','Hai lần đều dùng cùng máy','Tên bản thử còn quá ngắn','Nhóm lưu kết quả quá sớm'],
    ['VD','Bản trước chạy đúng, bản mới sai sau hai thay đổi. Em kiểm tra giả thuyết lỗi thế nào?','Thử riêng từng thay đổi','Lặp lại cả hai thay đổi','Thay cả dữ liệu và máy','So tên hai tệp kết quả']
  ],
  NLd:[
    ['NB','Trong nhật kí tự học, mục nào giúp em nhận ra thao tác mình chưa làm được?','Bước em cần trợ giúp','Mã phòng máy của lớp','Tên các bạn cùng bàn','Thời gian mở cửa lớp'],
    ['TH','Vì sao nên tự làm lại ví dụ sau khi đóng video hướng dẫn?','Để biết bước còn phụ thuộc mẫu','Để đo thời lượng của video','Để giảm số trang của tài liệu','Để kiểm tra tốc độ phát hình'],
    ['VD','Em làm được theo mẫu nhưng lúng túng khi đổi dữ liệu. Cách ôn nào kiểm tra được tiến bộ?','Tự thử dữ liệu mới rồi đối chiếu','Xem lại kết quả trên màn hình','Chép lại nguyên bản đã hoàn tất','Đếm số lượt đã xem hướng dẫn']
  ],
  NLe:[
    ['NB','Trên bản làm việc chung, công cụ nào gắn góp ý của bạn vào đúng vị trí cần sửa?','Bình luận tại vị trí chọn','Đổi hình nền của trang','Thay kích thước cửa sổ','Lọc danh sách tệp gần đây'],
    ['TH','Nhóm ghi người phụ trách và hạn bàn giao cho mỗi phần để làm gì?','Phối hợp tiến độ giữa các bạn','Thống nhất tên máy cá nhân','Đồng bộ cỡ chữ của tiêu đề','Giảm kích thước tệp khi gửi'],
    ['VD','Hai bạn gửi hai bản có phần sửa khác nhau. Nhóm cần giữ đóng góp của cả hai. Nên làm gì?','So thay đổi rồi hợp nhất bản','Chọn riêng bản gửi muộn hơn','Chọn riêng bản có cỡ lớn hơn','Lấy bản cũ rồi đổi tên tệp']
  ]
};

function projectItems(grade,track,semester,term,lesson) {
  const key=grade===11&&semester==='2'||grade===12&&semester==='2'?[grade,semester,track]:[grade,semester];
  const project=projects[key.join('-')][term==='midterm'?0:1];
  return Object.entries(tasks).flatMap(([competency,items],index)=>items.map(([level,stem,...choices],i)=>{
    const answer=(grade+index+i+(term==='final'?1:0))%4;
    return {id:['project',lesson.id,term,competency,level].join('-'),type:'mcq',lesson:lesson.id,topic:lesson.topic,
      competency,level,score:.125,question:'Nhóm đang chuẩn bị '+project+'. '+stem,
      options:choices.map((_,j)=>choices[(j-answer+4)%4]),answer,explanation:choices[0]+'.'};
  }));
}
module.exports={projectItems};
