'use strict';
// Use a locally installed Chrome, Chromium or Edge. No external service or fixture account is needed.
const {chromium}=require('playwright-core');
const {once}=require('node:events');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createServer}=require('../../server');
const {localDatabase,fixtures,password}=require('../demo-fixtures.cjs');
function executable() {
  const common=[process.env.LQ_BROWSER,'/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
  for (const base of [process.env.PROGRAMFILES,process.env['PROGRAMFILES(X86)'],process.env.LOCALAPPDATA].filter(Boolean))
    for (const relative of ['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe']) common.push(path.join(base,relative));
  const found=common.find(p=>p&&fs.existsSync(p));if (!found) throw Error('Đặt LQ_BROWSER bằng đường dẫn tới Chrome, Chromium hoặc Edge.');
  return found;
}
(async()=>{
  process.env.LOCAL_DEV='1';
  const server=createServer(localDatabase(fixtures()));
  server.listen(0,'127.0.0.1');await once(server,'listening');
  let browser;
  try {
    browser=await chromium.launch({headless:true,executablePath:executable(),args:process.platform==='linux'&&process.getuid?.()===0?['--no-sandbox']:[]});
    const base='http://127.0.0.1:'+server.address().port,errors=[];
    async function session(id,viewport={width:1280,height:840}) {
      const page=await browser.newPage({viewport});page.setDefaultTimeout(7000);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/api')&&!r.url().endsWith('/favicon.ico'))errors.push(r.status()+' '+r.url());});
      page.on('dialog',d=>d.accept());
      await page.goto(base);
      if(id==='hs10') {
        await page.getByRole('button',{name:'Hiện mật khẩu'}).click();
        assert.equal(await page.locator('#login-password').getAttribute('type'),'text');
        await page.getByRole('button',{name:'Ẩn mật khẩu'}).click();
        assert.equal(await page.locator('#login-password').getAttribute('type'),'password');
        await page.getByRole('button',{name:'Quên mật khẩu?'}).click();
        await page.locator('#login-help').waitFor();
      }
      await page.getByLabel('Tên đăng nhập').fill(id);await page.getByLabel('Mật khẩu',{exact:true}).fill(password);
      await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await page.locator('.app-frame').waitFor();
      return page;
    }
    async function route(page,name) {
      const link=page.getByRole('link',{name,exact:true});
      if (!(await link.isVisible())) await page.getByRole('button',{name:'Menu',exact:true}).click();
      await link.click();await page.getByRole('heading',{level:1,name,exact:true}).waitFor();
    }
    const grade10=await session('hs10',{width:390,height:844});
    await grade10.getByRole('heading',{name:'Tiến độ theo chủ đề'}).waitFor();
    async function assertNoRawPlaceholders(page) {
      const tokens=await page.locator('.page-body').evaluate(body=>Array.from(body.childNodes)
        .filter(node=>node.nodeType===3).map(node=>node.textContent.trim()).filter(Boolean));
      assert.deepEqual(tokens,[]);
    }
    await assertNoRawPlaceholders(grade10);
    await grade10.getByRole('button',{name:'Đổi giao diện'}).click();
    const choices=grade10.locator('dialog .theme-option');
    assert.equal(await choices.count(),8);
    for(const choice of await choices.all()) {
      await choice.click();
      assert.equal(await grade10.locator('html').getAttribute('data-theme'),await choice.getAttribute('data-palette'));
      assert.ok(await grade10.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await grade10.keyboard.press('Escape');
    await grade10.reload();
    await grade10.locator('html[data-theme=frost] .welcome').waitFor();
    await route(grade10,'Kết quả');
    assert.equal(await grade10.locator('main').evaluate(node=>node.inert),false);
    await grade10.getByRole('heading',{name:'Tiến độ theo bài học'}).waitFor();
    await assertNoRawPlaceholders(grade10);
    const chart=await grade10.evaluate(()=>{
      const {chartGroup}=window.LQ.assessment;
      const measured={correct:2,total:3,percent:66.67,lowSample:false};
      const group=chartGroup({competencies:{NLc:measured},matrix:{NLc:{NB:measured}}});
      const raw=element=>Array.from(element.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).filter(Boolean);
      const fallback=group.querySelector('.assessment-chart-pane');
      const missing=group.querySelector('.assessment-heat[data-band=missing]');
      return {fallback:raw(fallback.lastElementChild),missing:raw(missing),hasBars:!!fallback.querySelector('progress'),hasWarning:!!fallback.querySelector('.assessment-sample')};
    });
    assert.deepEqual(chart,{fallback:[],missing:[],hasBars:true,hasWarning:false});
    await grade10.close();
    const admin=await session('qtv-demo');
    await admin.getByRole('link',{name:'12A1',exact:true}).click();
    await admin.getByRole('cell',{name:'hs01',exact:true}).waitFor();
    assert.equal(await admin.getByLabel('Lọc theo lớp').inputValue(),'c12');
    await route(admin,'Lớp học');await admin.getByLabel('Tên lớp',{exact:true}).fill('12B3');
    await admin.getByRole('button',{name:'Tạo lớp',exact:true}).click();await admin.getByRole('cell',{name:'12B3'}).waitFor();
    await route(admin,'Phân công');const assignment=admin.getByRole('row').filter({hasText:'12B3'});
    await assignment.getByLabel('Giáo viên lớp 12B3',{exact:true}).selectOption('gv-demo');await assignment.getByRole('button',{name:'Lưu phân công'}).click();
    await admin.getByText('Đã lưu phân công lớp 12B3.').waitFor();
    await route(admin,'Tài khoản');await admin.getByLabel('Lớp nhận học sinh').selectOption({label:'12B3'});
    await admin.getByLabel('Hoặc dán danh sách').fill('Họ tên,Tài khoản\nHọc sinh thử,ht-demo');
    await admin.getByRole('button',{name:'Xem trước danh sách'}).click();
    await admin.getByRole('button',{name:'Nhập 1 học sinh'}).click();await admin.getByRole('dialog').getByText('ht-demo').waitFor();
    await admin.getByRole('button',{name:'Đóng',exact:true}).click();
    const teacher=await session('gv-demo');
    await route(teacher,'Học liệu');await teacher.getByLabel('Chọn lớp').selectOption('c12');
    await teacher.getByRole('button',{name:'Đăng học liệu',exact:true}).click();
    const dlg=teacher.getByRole('dialog');await dlg.getByLabel('Tiêu đề').fill('Học liệu kiểm tra giao diện');
    await dlg.getByLabel('Nội dung').fill('Xem lại mục tiêu của bài.');await dlg.getByRole('button',{name:'Đăng học liệu'}).click();
    await teacher.getByRole('cell',{name:'Học liệu kiểm tra giao diện'}).waitFor();
    await teacher.getByLabel('Chọn bài học cần chỉnh').selectOption('2');
    await teacher.getByRole('button',{name:'Chỉnh nội dung và video'}).click();
    await dlg.getByLabel('Tiêu đề bài giảng').fill('Bài giảng riêng của 12A1');
    await dlg.getByLabel('Mục tiêu của lớp').fill('Giải thích ví dụ trên lớp.');
    await dlg.getByLabel('Nội dung bài giảng').fill('So sánh hai ứng dụng nhóm đã dùng.');
    await dlg.getByLabel('Video bài học (YouTube hoặc Vimeo)').fill('https://www.youtube.com/watch?v=DWJt5krDHY8');
    await dlg.getByRole('button',{name:'Lưu bài giảng cho lớp'}).click();
    await dlg.waitFor({state:'hidden'});
    const student=await session('hs01',{width:390,height:844});
    await route(student,'Học tập');
    const lessonStatus=student.getByLabel('Trạng thái học');
    const lessonTopic=student.getByLabel('Lọc theo chủ đề');
    await lessonStatus.selectOption('read');
    await student.getByText('Chưa có bài đã học trong phạm vi này.',{exact:true}).waitFor();
    await lessonStatus.selectOption('unread');
    await lessonTopic.selectOption('A');
    assert.ok(await student.locator('.lesson-row').count()>0);
    assert.ok(await student.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await student.locator('.lesson-row').first().click();
    await student.getByText(/Sách giáo khoa/).waitFor();
    await student.getByRole('heading',{name:'Ghi nhớ',exact:true}).waitFor();
    await assertNoRawPlaceholders(student);
    const video=student.locator('video.lesson-video');
    await student.waitForFunction(()=>document.querySelector('video.lesson-video')?.readyState>=1);
    assert.ok(await video.evaluate(v=>v.duration>20));
    const videoRange=await student.request.get(base+'/learning/videos/1.mp4',{headers:{Range:'bytes=0-99'}});
    assert.equal(videoRange.status(),206);assert.equal((await videoRange.body()).length,100);
    await student.getByText('Học liệu kiểm tra giao diện').click();
    await student.getByText('Xem lại mục tiêu của bài.').waitFor();
    await student.getByRole('button',{name:'Đánh dấu đã học'}).click();
    await student.getByText('Đã học',{exact:true}).waitFor();
    await student.getByRole('button',{name:'Danh sách bài'}).click();
    assert.equal(await lessonStatus.inputValue(),'unread');
    assert.equal(await lessonTopic.inputValue(),'A');
    assert.equal(await student.locator('.lesson-row[data-lesson-id="1"]').count(),0);
    await lessonStatus.selectOption('read');
    assert.equal(await student.locator('.lesson-row').count(),1);
    await student.locator('.lesson-row').first().click();
    await student.getByRole('button',{name:'Luyện tập bài này'}).click();
    await student.getByRole('button',{name:'Bắt đầu luyện tập'}).click();await student.getByRole('radio').first().check();
    await student.getByText('Đã lưu.',{exact:true}).waitFor();await student.reload();
    await student.locator('.options').waitFor();assert.equal(await student.locator('input:checked').count(),1);
    await student.getByRole('button',{name:'Câu sau'}).click();await student.getByText(/^Câu 2 \//).waitFor();
    await student.getByRole('button',{name:'Nộp bài luyện'}).click();await student.getByRole('heading',{name:'Đã nộp bài luyện'}).waitFor();
    await student.getByRole('heading',{name:'Mức độ nhận thức'}).waitFor();
    await student.getByRole('heading',{name:'Năng lực được đánh giá trong bài'}).waitFor();
    assert.equal(await student.locator('.practice-score-dial').count(),1);
    assert.equal(await student.locator('canvas').count(),0);
    await student.getByRole('button',{name:'Xem câu sai',exact:true}).click();
    assert.ok(await student.getByLabel('Chỉ hiện câu sai hoặc bỏ trống').isChecked());
    await student.getByRole('button',{name:'Xem lịch sử'}).click();await student.getByRole('heading',{name:'Lịch sử bài tập'}).waitFor();
    await student.getByRole('heading',{name:'Tiến độ theo bài học'}).waitFor();
    await student.getByLabel('Lọc theo bài học').selectOption('1');
    await student.getByText('1/1',{exact:true}).waitFor();
    await route(teacher,'Lớp phụ trách');
    await teacher.getByLabel('Lớp phụ trách').selectOption('c12');
    await teacher.getByRole('heading',{name:'Danh sách học sinh'}).waitFor();
    const progress=await teacher.getByRole('row').filter({hasText:'hs01'}).getByRole('cell').allTextContents();
    assert.deepEqual(progress.slice(2,5),['1','1','1']);
    assert.equal(await teacher.locator('canvas').count(),0);
    await teacher.getByRole('button',{name:'Xem năng lực'}).click();
    await teacher.getByRole('dialog').getByRole('heading',{name:/Phân tích năng lực/}).waitFor();
    await teacher.getByRole('dialog').getByRole('button',{name:'Đóng',exact:true}).click();
    assert.ok(await student.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    let releaseResults;
    const resultsDelay=new Promise(resolve=>{releaseResults=resolve;});
    const delayOfficial=async route=>{
      if(route.request().postDataJSON()?.action==='getMyOfficialResults') await resultsDelay;
      await route.continue();
    };
    await student.route('**/api',delayOfficial);
    await student.getByRole('button',{name:'Kiểm tra chính thức',exact:true}).click();
    try {
      await student.getByText('Đang tải kết quả kiểm tra chính thức…',{exact:true}).waitFor();
      assert.equal(await student.getByRole('button',{name:'Kiểm tra chính thức',exact:true}).getAttribute('aria-pressed'),'true');
    } finally {releaseResults();}
    await student.getByRole('heading',{name:'Kết quả kiểm tra chính thức',exact:true}).waitFor();
    await student.unroute('**/api',delayOfficial);
    await student.getByRole('button',{name:'Tự luyện tập',exact:true}).click();
    await student.getByRole('heading',{name:'Kết quả tự luyện tập',exact:true}).waitFor();
    await route(teacher,'Học liệu');
    await teacher.getByLabel('Chọn lớp').selectOption('c12');
    await teacher.getByRole('button',{name:'Đăng học liệu',exact:true}).click();
    await dlg.getByLabel('Loại học liệu').selectOption('exercise');
    await dlg.getByLabel('Tiêu đề').fill('Bài tập mới do giáo viên giao');
    await dlg.getByRole('button',{name:'Thêm câu trắc nghiệm'}).click();
    const question=dlg.locator('.assessment-item');
    await question.getByLabel('Nội dung',{exact:true}).fill('Thiết bị nào dùng để nhập chữ?');
    for (const [i,option] of ['Bàn phím','Màn hình','Máy in','Loa'].entries())
      await question.getByLabel('Phương án '+'ABCD'[i]).fill(option);
    await question.getByLabel('Đáp án đúng').selectOption('0');
    await dlg.getByRole('button',{name:'Đăng học liệu',exact:true}).click();
    await teacher.getByRole('cell',{name:'Bài tập mới do giáo viên giao'}).waitFor();
    await route(student,'Luyện tập');
    const exercise=student.getByRole('row').filter({hasText:'Bài tập mới do giáo viên giao'});
    await exercise.getByRole('button',{name:'Mở bài'}).click();
    await student.getByRole('button',{name:'Bắt đầu làm bài'}).click();
    await student.getByRole('radio',{name:'Bàn phím'}).check();
    await student.getByText('Đã lưu.',{exact:true}).waitFor();
    await student.getByRole('button',{name:'Nộp bài luyện'}).click();
    await student.getByRole('heading',{name:'Đã nộp bài luyện'}).waitFor();
    assert.equal(await student.locator('.practice-score-dial strong').innerText(),'10,00');
    await route(teacher,'Ngân hàng đề');
    await teacher.getByLabel('Đề giữa kỳ và cuối kỳ').selectOption('12-cs-2-final');
    await teacher.getByRole('button',{name:'Mở đề mẫu'}).click();
    await teacher.locator('.assessment-editor .assessment-item').last().waitFor();
    assert.equal(await teacher.locator('.assessment-editor .assessment-item').count(),45);
    await teacher.getByRole('button',{name:'Đóng trình sửa'}).click();
    const template=await teacher.request.get(base+'/assessment/templates/exam-template.docx');
    assert.equal(template.status(),200);
    await teacher.getByLabel('Đề Word (.docx)').setInputFiles(path.join(__dirname,'../../public/assessment/templates/exam-template.docx'));
    await teacher.getByRole('button',{name:'Đọc đề Word'}).click();
    await teacher.getByLabel('Tên đề',{exact:true}).fill('Kiểm tra giữa kỳ I');
    await teacher.getByLabel(/^Khối/).selectOption('12');
    await teacher.getByRole('button',{name:'Xem trước đề',exact:true}).click();
    await dlg.getByRole('heading',{name:'Phần I · Trắc nghiệm'}).waitFor();
    await dlg.getByText('Đáp án đúng',{exact:true}).first().waitFor();
    await dlg.getByRole('button',{name:'Đóng',exact:true}).click();
    await teacher.getByRole('button',{name:'Lưu đề',exact:true}).click();
    await teacher.getByRole('row').filter({hasText:'Kiểm tra giữa kỳ I'}).getByRole('button',{name:'Xem đề',exact:true}).click();
    const download=teacher.waitForEvent('download');
    await dlg.getByRole('button',{name:'Tải đề Word',exact:true}).click();
    assert.match((await download).suggestedFilename(),/\.docx$/);
    await dlg.getByRole('button',{name:'Đóng',exact:true}).click();
    await teacher.getByRole('button',{name:'Phát hành',exact:true}).click();
    await route(teacher,'Phòng kiểm tra');
    const tzLocal=(ms)=>new Date(ms+7*3600000).toISOString().slice(0,16);
    await teacher.getByLabel('Giờ mở chờ (VN)').fill(tzLocal(Date.now()-120000));
    await teacher.getByLabel('Giờ bắt đầu (VN)').fill(tzLocal(Date.now()-60000));
    assert.deepEqual(await teacher.getByLabel('Lớp dự thi').locator('option').allTextContents(),['12A1','12B3']);
    await teacher.getByLabel('Lớp dự thi').selectOption('c12');
    await teacher.getByRole('button',{name:'Tạo phòng',exact:true}).click();
    const joinCode=await teacher.locator('.assessment-code').textContent();
    await teacher.getByRole('dialog').getByRole('button',{name:'Theo dõi phòng'}).click();
    await teacher.getByRole('button',{name:'Mở phòng chờ'}).click();
    await route(student,'Kiểm tra');
    await student.getByLabel('Mã phòng').fill(joinCode);
    await student.getByRole('button',{name:'Gửi yêu cầu vào phòng'}).click();
    await student.getByText('Đã gửi yêu cầu. Chờ giáo viên duyệt.').waitFor();
    await teacher.reload();
    await teacher.getByRole('row').filter({hasText:'Lê An'}).getByRole('button',{name:'Duyệt',exact:true}).click();
    await teacher.getByRole('button',{name:'Bắt đầu thi'}).click();
    await student.reload();
    await student.getByRole('button',{name:'Vào làm bài'}).click();
    assert.equal(await student.locator('.sidebar').isVisible(),false);
    await student.getByRole('radio').first().check();
    await student.getByText('Đã lưu.',{exact:true}).waitFor();
    await student.reload();
    await student.getByRole('radio').first().waitFor();
    assert.equal(await student.locator('input:checked').count(),1);
    // Keep the old page from sending the answer before reload.
    await student.getByRole('button',{name:'Câu sau',exact:true}).click();
    const offlineChoice=student.getByRole('radio').first();
    await student.context().setOffline(true);
    await offlineChoice.check();
    await student.getByText(/Chưa lưu được/).waitFor();
    let oldDocument=true;
    const holdSave=async route=>{
      if(oldDocument&&route.request().postDataJSON()?.action==='saveAnswer') await route.abort('internetdisconnected');
      else await route.continue();
    };
    await student.route('**/api',holdSave);
    await student.context().setOffline(false);
    await student.reload();
    oldDocument=false;
    await student.getByText('Đã lưu.',{exact:true}).waitFor();
    await student.getByRole('button',{name:'Câu sau',exact:true}).click();
    assert.equal(await offlineChoice.isChecked(),true);
    await student.unroute('**/api',holdSave);
    assert.ok(await student.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    let releaseSave, observeSave, submits=0;
    const held=new Promise(resolve=>{releaseSave=resolve;});
    const seen=new Promise(resolve=>{observeSave=resolve;});
    const slowSave=async route=>{
      const action=route.request().postDataJSON()?.action;
      if (action==='saveAnswer') {observeSave();await held;}
      if (action==='submitExam') submits++;
      await route.continue();
    };
    await student.route('**/api',slowSave);
    await student.getByRole('radio').nth(1).check();
    await seen;
    try {
      await student.getByRole('button',{name:'Nộp bài',exact:true}).click();
      const confirm=student.getByRole('dialog',{name:'Xác nhận nộp bài'});
      await confirm.waitFor({timeout:2500}).catch(async error=>{
        throw Error((await student.locator('#notices').innerText())||error.message);
      });
      await confirm.getByRole('button',{name:'Xác nhận nộp',exact:true}).click();
      await confirm.getByText('Đang chờ lưu đáp án…',{exact:true}).waitFor();
      assert.equal(submits,0);
    } finally {releaseSave();}
    await student.getByRole('heading',{name:'Đã nộp bài'}).waitFor();
    assert.equal(submits,1);
    await student.unroute('**/api',slowSave);
    await teacher.getByRole('button',{name:'Kết thúc ngay'}).click();
    await teacher.getByLabel('Lý do', {exact:true}).fill('Đã hết giờ.');
    await teacher.getByRole('dialog').getByRole('button',{name:'Kết thúc phòng'}).click();
    await teacher.getByRole('button',{name:'Mở bảng điểm'}).click();
    await teacher.getByRole('heading',{name:'Bảng điểm lớp 12A1'}).waitFor();
    await teacher.getByRole('columnheader',{name:'Điểm / 10',exact:true}).waitFor();
    const roomStatus=teacher.locator('.assessment-report-banner .assessment-status');
    assert.equal(await roomStatus.evaluate(el=>getComputedStyle(el).color),await teacher.locator('body').evaluate(el=>getComputedStyle(el).color));
    for (const name of ['Giữa kỳ / 10','Cuối kỳ / 10','Trung bình cộng / 10'])
      await teacher.getByRole('columnheader',{name,exact:true}).waitFor();
    await teacher.getByRole('cell',{name:/Thiếu điểm/}).first().waitFor();
    await teacher.getByRole('button',{name:'Tổng quan',exact:true}).click();
    await teacher.getByRole('heading',{name:'Phân bố điểm'}).waitFor();
    assert.equal(await teacher.locator('.assessment-histogram .histogram-column').count(),4);
    await teacher.getByRole('button',{name:'Phân tích đề',exact:true}).click();
    await teacher.getByRole('heading',{name:'Câu hỏi và nhận định cần xem lại'}).waitFor();
    await teacher.getByRole('button',{name:'Bảng điểm',exact:true}).click();
    assert.equal(await teacher.locator('canvas').count(),0);
    await teacher.getByLabel('Lọc trạng thái').selectOption('open');
    await teacher.getByRole('cell',{name:'Chưa làm',exact:true}).first().waitFor();
    await teacher.getByLabel('Lọc trạng thái').selectOption('done');
    await teacher.getByRole('button',{name:'Xem bài',exact:true}).click();
    await teacher.getByText('Ma trận kết quả chi tiết',{exact:true}).click();
    await teacher.getByText(/Ít dữ liệu ở/).waitFor();
    assert.equal(await teacher.getByRole('dialog').count(),0);
    await teacher.getByRole('button',{name:'Quay lại bảng điểm 12A1'}).click();
    assert.equal(await teacher.getByLabel('Lọc trạng thái').inputValue(),'done');
    await teacher.getByRole('button',{name:'Công bố điểm'}).click();
    await teacher.getByRole('button',{name:'Mở xem đáp án'}).click();
    await teacher.getByRole('button',{name:'Ẩn đáp án'}).waitFor();
    await teacher.getByRole('button',{name:'Quay lại danh sách báo cáo'}).click();
    await teacher.getByRole('heading',{name:'Danh sách kỳ kiểm tra'}).waitFor();
    await teacher.getByRole('button',{name:'Xem báo cáo chi tiết',exact:true}).click();
    await teacher.getByRole('heading',{name:'Phân bố điểm'}).waitFor();
    await student.getByRole('button',{name:'Về danh sách kiểm tra'}).click();
    await student.getByRole('button',{name:'Kết quả',exact:true}).click();
    await student.getByRole('button',{name:'Xem mọi kết quả'}).click();
    const average=student.getByRole('region',{name:'Điểm trung bình hai kỳ',exact:true});
    const waitForBoth='Có đủ hai điểm đã công bố mới tính được trung bình.';
    await average.getByText(waitForBoth,{exact:true}).waitFor();
    const mockTerm=(term,period,score)=>({id:term+period,roomId:term+period,term,period,score,
      semester:period.at(-1),className:'12A1',finishedAt:Date.now(),title:term+' '+period});
    const marks=[mockTerm('midterm','2025-1',10),mockTerm('final','2025-1',3.58),mockTerm('midterm','2025-2',0)];
    const unpublished=mockTerm('final','2025-2',undefined);
    const interceptMarks=async request=>{
      const {action,data}=request.request().postDataJSON()??{};
      if(action!=='getMyOfficialResults') return request.continue();
      const inPeriod=row=>!data.period||data.period===row.period;
      return request.fulfill({json:{results:marks.filter(inPeriod),pending:[unpublished].filter(inPeriod),
        assessment:{},years:['2025'],periods:['2025-1','2025-2'],selectedPeriod:data.period}});
    };
    await student.route('**/api',interceptMarks);
    await student.goto(base+'/#results?tab=official&period=2025-1');
    await average.getByText('(10,00 + 3,58) ÷ 2 = 6,79',{exact:true}).waitFor();
    await student.setViewportSize({width:1280,height:840});
    assert.deepEqual(await student.locator('.official-trend .mark').allTextContents(),['10,00','3,58']);
    assert.ok((await average.boundingBox()).x>(await student.locator('.official-trend').boundingBox()).x);
    await student.setViewportSize({width:390,height:844});
    assert.ok((await average.boundingBox()).y>(await student.locator('.official-trend').boundingBox()).y);
    await student.locator('select[name=period]').selectOption('2025-2');
    await average.getByText(waitForBoth,{exact:true}).waitFor();
    await average.getByText('Chưa công bố',{exact:true}).waitFor();
    await average.getByText('0,00 / 10',{exact:true}).waitFor();
    assert.equal(await average.locator('.official-average-result').count(),0);
    assert.deepEqual(await student.locator('.official-trend .mark').allTextContents(),['0,00']);
    assert.equal(await student.locator('.official-trend .trend-line').count(),0);
    await student.locator('select[name=period]').selectOption('all');
    await average.getByText('Chọn một học kỳ để tính điểm trung bình.',{exact:true}).waitFor();
    await student.unroute('**/api',interceptMarks);
    await student.goto(base+'/#results?tab=official');
    await average.getByText(waitForBoth,{exact:true}).waitFor();
    await student.getByRole('button',{name:'Giữa kỳ',exact:true}).click();
    await student.getByText('Phân tích kết quả học kỳ',{exact:true}).click();
    await student.getByRole('heading',{name:'Tỷ lệ đúng theo năng lực'}).waitFor();
    assert.equal(await student.locator('.official-aggregate progress').count(),5);
    assert.ok(await student.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await student.locator('canvas').count(),0);
    await student.getByRole('button',{name:'Xem bài',exact:true}).click();

    const officialReview=student.locator('.exam-review');
    await officialReview.getByRole('heading',{name:'Phần I · Trắc nghiệm'}).waitFor();
    await officialReview.getByRole('heading',{name:'Phần II · Đúng/Sai'}).waitFor();
    const actualOrder=await officialReview.locator('section').first().locator('article[data-result]')
      .evaluateAll(cards=>cards.map(card=>card.dataset.result));
    assert.deepEqual(actualOrder,[...actualOrder].sort((a,b)=>['wrong','blank','correct'].indexOf(a)-['wrong','blank','correct'].indexOf(b)));
    await student.evaluate(()=>{
      const units=Array.from({length:40},(_,i)=>({
        questionId:'mcq-'+i,type:'mcq',number:i+1,question:'Câu thử '+(i+1),
        options:['Một','Hai'],answer:0,selected:i%3===1&&i<36?1:0,correct:!(i%3===1&&i<36)
      }));
      units.push(...[
        {label:'a',selected:false,answer:false,correct:true},
        {label:'b',selected:true,answer:false,correct:false},
        {label:'c',selected:null,answer:true,correct:false},
        {label:'d',selected:true,answer:true,correct:true}
      ].map(part=>({...part,questionId:'tf-1',type:'tf',number:41,scenario:'Tình huống thử',statement:'Nhận định '+part.label})));
      const fixture=document.createElement('div');
      fixture.id='review-fixture';fixture.append(window.LQ.assessment.review(units));
      document.querySelector('.page-body').append(fixture);
    });
    const fixture=student.locator('#review-fixture');
    const multipleChoice=fixture.getByRole('region',{name:'Phần I · Trắc nghiệm'});
    const trueFalse=fixture.getByRole('region',{name:'Phần II · Đúng/Sai'});
    assert.equal(await multipleChoice.locator('article').first().getAttribute('data-number'),'2');
    assert.equal(await multipleChoice.locator('article').last().getAttribute('data-number'),'40');
    await multipleChoice.getByRole('button',{name:'Sai 12/40',exact:true}).click();
    assert.equal(await multipleChoice.locator('article:visible[data-result=wrong]').count(),12);
    assert.equal(await multipleChoice.locator('article:visible[data-result=correct]').count(),0);
    await multipleChoice.getByRole('button',{name:'Đúng 28/40',exact:true}).click();
    assert.equal(await multipleChoice.locator('article:visible[data-result=correct]').count(),28);
    await multipleChoice.getByRole('button',{name:'Bỏ trống 0/40',exact:true}).click();
    assert.equal(await multipleChoice.locator('article:visible').count(),0);
    await multipleChoice.getByText('Không có câu nào thuộc bộ lọc này.').waitFor();
    assert.equal(await trueFalse.getByRole('button').count(),0);
    assert.deepEqual(await trueFalse.locator('li .exam-review-status').allTextContents(),['Đúng','Sai','Bỏ trống','Đúng']);
    assert.equal(await trueFalse.locator('li').first().locator('[data-answer=chosen] dd').innerText(),'Sai');
    assert.ok(await student.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await route(student,'Học tập');
    await student.route('https://www.youtube-nocookie.com/**',url=>url.fulfill({body:'',contentType:'text/html'}));
    await student.locator('.lesson-row[data-lesson-id="2"]').click();
    await student.getByRole('heading',{name:'Bài 2 · Bài giảng riêng của 12A1'}).waitFor();
    await student.getByText('So sánh hai ứng dụng nhóm đã dùng.',{exact:true}).waitFor();
    await student.getByText('Xem lý thuyết và ghi nhớ mặc định',{exact:true}).waitFor();
    await assertNoRawPlaceholders(student);
    const embed=student.locator('iframe[src*="DWJt5krDHY8"]');
    assert.match(await embed.getAttribute('src'),/\?playsinline=1$/);
    assert.ok((await embed.boundingBox()).height>=200);
    const contentOrder=await student.locator('.page-body > section h2').allTextContents();
    assert.ok(contentOrder.indexOf('Video bài học của lớp')<contentOrder.indexOf('Sách giáo khoa'));
    assert.deepEqual(errors,[]);console.log('PASS · Desktop và mobile · phân tích bài luyện, bảng điểm lớp, học kỳ và công bố.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
