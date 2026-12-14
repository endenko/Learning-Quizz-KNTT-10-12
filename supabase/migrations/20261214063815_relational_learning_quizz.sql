
-- v8. Keep the v7 write gates and CAS while moving operational reads to
-- typed relations. The existing document rows remain a transactional
-- compatibility copy for the older release and for rollback.
begin;
lock table ict12_private.documents in share row exclusive mode;

create table ict12_private.vai_tro (
  id text primary key,
  ten_vai_tro text not null
);
insert into ict12_private.vai_tro values ('student','Học sinh'),('teacher','Giáo viên'),('admin','Quản trị viên');

create table ict12_private.tai_khoan (
  id text primary key,
  ten_dang_nhap text,
  ma_vai_tro text not null references ict12_private.vai_tro,
  ho_ten text,
  mat_khau_hash text,
  bi_khoa boolean,
  phien_ban_phien text,
  ten_lop text,
  tao_ms bigint,
  truong_hien_dien text[] not null,
  bo_sung jsonb not null,
  phien_ban integer not null check (phien_ban > 0),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create unique index tai_khoan_ten_dang_nhap_uq on ict12_private.tai_khoan (lower(ten_dang_nhap)) where ten_dang_nhap is not null;

create table ict12_private.giao_vien (
  ma_gv text primary key references ict12_private.tai_khoan on delete cascade,
  ma_vai_tro text not null default 'teacher' references ict12_private.vai_tro check (ma_vai_tro = 'teacher'),
  ho_ten text
);
create table ict12_private.quan_tri_vien (
  ma_qtv text primary key references ict12_private.tai_khoan on delete cascade,
  ma_vai_tro text not null default 'admin' references ict12_private.vai_tro check (ma_vai_tro = 'admin'),
  ho_ten text
);
create table ict12_private.lop_hoc (
  id text primary key,
  ten_lop text unique,
  ma_gv_phu_trach text references ict12_private.giao_vien deferrable initially deferred,
  da_luu_tru boolean,
  tao_ms bigint,
  nam_hoc text,
  truong_hien_dien text[] not null,
  bo_sung jsonb not null,
  phien_ban integer not null check (phien_ban > 0),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table ict12_private.hoc_sinh (
  ma_hs text primary key references ict12_private.tai_khoan on delete cascade,
  ma_lop text references ict12_private.lop_hoc deferrable initially deferred,
  ma_vai_tro text not null default 'student' references ict12_private.vai_tro check (ma_vai_tro = 'student'),
  ho_ten text
);
create table ict12_private.phien_dang_nhap (
  id text primary key,
  ma_tk text references ict12_private.tai_khoan deferrable initially deferred,
  phien_ban_phien text,
  het_han_ms bigint,
  da_thu_hoi boolean,
  truong_hien_dien text[] not null,
  bo_sung jsonb not null,
  phien_ban integer not null check (phien_ban > 0),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table ict12_private.gioi_han_truy_cap (
  id text primary key,
  so_lan integer,
  het_han_ms bigint,
  truong_hien_dien text[] not null,
  bo_sung jsonb not null,
  phien_ban integer not null check (phien_ban > 0),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table ict12_private.hoc_lieu (
  id text primary key,
  ma_lop_chinh text references ict12_private.lop_hoc deferrable initially deferred,
  ten_lop text,
  ma_gv text references ict12_private.tai_khoan deferrable initially deferred,
  ma_bai_nguon integer,
  so_bai_cu integer,
  tieu_de text,
  noi_dung text,
  url text,
  youtube_url text,
  loai text,
  da_bat boolean,
  da_xoa boolean,
  tao_ms bigint,
  cap_nhat_ms bigint,
  truong_hien_dien text[] not null,
  bo_sung jsonb not null,
  phien_ban integer not null check (phien_ban > 0),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table ict12_private.tien_do_hoc (
  id text primary key,
  ma_hs text references ict12_private.hoc_sinh deferrable initially deferred,
  ten_lop_khi_hoc text,
  ma_bai_nguon integer,
  ma_bai_khac integer,
  doc_ms bigint,
  phan_tram_doc numeric,
  che_do text,
  truong_hien_dien text[] not null,
  bo_sung jsonb not null,
  phien_ban integer not null check (phien_ban > 0),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table ict12_private.de_thi (
  id text primary key,
  ma_gv text references ict12_private.tai_khoan deferrable initially deferred,
  tieu_de text,
  khoi integer,
  loai_de text,
  trang_thai text,
  so_phien_ban integer,
  tao_ms bigint,
  cap_nhat_ms bigint,
  cong_bo_ms bigint,
  hoc_ky text,
  ky_kiem_tra text,
  truong_hien_dien text[] not null,
  bo_sung jsonb not null,
  phien_ban integer not null check (phien_ban > 0),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table ict12_private.phong_thi (
  id text primary key,
  ma_de text references ict12_private.de_thi deferrable initially deferred,
  ma_lop text references ict12_private.lop_hoc deferrable initially deferred,
  ten_lop text,
  ma_gv_to_chuc text references ict12_private.tai_khoan deferrable initially deferred,
  tieu_de text,
  trang_thai text,
  ma_vao_phong_hash text,
  so_phien_ban_de integer,
  cho_ms bigint,
  bat_dau_ms bigint,
  ket_thuc_ms bigint,
  mo_ms bigint,
  kich_hoat_ms bigint,
  hoan_tat_ms bigint,
  dung_ms bigint,
  cong_bo_ms bigint,
  tao_ms bigint,
  thoi_luong_phut integer,
  hien_dap_an boolean,
  dao_dap_an boolean,
  dao_cau_hoi boolean,
  truong_hien_dien text[] not null,
  bo_sung jsonb not null,
  phien_ban integer not null check (phien_ban > 0),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table ict12_private.luot_lam (
  id text primary key,
  ma_hs text references ict12_private.hoc_sinh deferrable initially deferred,
  ma_lop text references ict12_private.lop_hoc deferrable initially deferred,
  ten_lop_khi_lam text,
  ma_phong text references ict12_private.phong_thi deferrable initially deferred,
  ma_de_nguon text,
  so_phien_ban_de integer,
  che_do text,
  trang_thai text,
  tieu_de text,
  ly_do_nop text,
  khoi integer,
  ma_bai_nguon integer,
  ma_chu_de_nguon text,
  ma_hoc_lieu text references ict12_private.hoc_lieu deferrable initially deferred,
  bat_dau_ms bigint,
  han_nop_ms bigint,
  ket_thuc_ms bigint,
  truong_hien_dien text[] not null,
  bo_sung jsonb not null,
  phien_ban integer not null check (phien_ban > 0),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table ict12_private.chu_de (
  id text primary key, khoi smallint not null check (khoi in (10,11,12)),
  dinh_huong text not null, ky_hieu text not null, ten_chu_de text not null,
  unique(khoi,dinh_huong,ky_hieu)
);
create table ict12_private.bai_hoc (
  id integer primary key,
  ma_chu_de text not null references ict12_private.chu_de,
  ma_gv text references ict12_private.giao_vien,
  so_bai smallint not null, ten_bai text not null,
  trang_sgk text, video_url text
);

alter table ict12_private.lop_hoc add column khoi smallint
  generated always as (case when ten_lop ~* '^(lớp\s*)?(10|11|12)([^0-9]|$)'
    then substring(ten_lop from '(10|11|12)')::smallint else null end) stored;
alter table ict12_private.hoc_lieu add column ma_bai integer references ict12_private.bai_hoc,
  add column video_xem_url text;
alter table ict12_private.tien_do_hoc add column ma_bai integer references ict12_private.bai_hoc;
alter table ict12_private.tien_do_hoc add column ma_lop_khi_hoc text references ict12_private.lop_hoc;
alter table ict12_private.phong_thi add column nam_hoc text, add column hoc_ky text;
alter table ict12_private.luot_lam add column cau_tra_loi_da_tach boolean not null default false,
  add column nhom_dung_sai_rong text[] not null default '{}',
  add column diem numeric, add column diem_tho numeric,
  add column diem_tho_toi_da numeric, add column ma_bai integer references ict12_private.bai_hoc;
create table ict12_private.hoc_lieu_lop (
  ma_hoc_lieu text references ict12_private.hoc_lieu on delete cascade,
  ma_lop text references ict12_private.lop_hoc,
  primary key(ma_hoc_lieu,ma_lop)
);
create table ict12_private.phien_ban_de (
  ma_de text references ict12_private.de_thi on delete cascade,
  so_phien_ban integer check (so_phien_ban > 0),
  tieu_de_luu text, khoi smallint, hoc_ky text, ky_kiem_tra text, tao_ms bigint,
  primary key(ma_de,so_phien_ban)
);
create table ict12_private.cau_hoi_de (
  ma_de text, so_phien_ban integer, thu_tu integer, ma_cau text not null,
  loai text, noi_dung text, diem numeric, muc_do text, nang_luc text,
  phuong_an jsonb, dap_an_trac_nghiem integer,
  primary key(ma_de,so_phien_ban,thu_tu),
  foreign key(ma_de,so_phien_ban) references ict12_private.phien_ban_de on delete cascade
);
create table ict12_private.menh_de_dung_sai (
  ma_de text, so_phien_ban integer, thu_tu integer, nhan text,
  noi_dung text, dap_an boolean, muc_do text, nang_luc text,
  primary key(ma_de,so_phien_ban,thu_tu,nhan),
  foreign key(ma_de,so_phien_ban,thu_tu) references ict12_private.cau_hoi_de on delete cascade
);
create table ict12_private.chia_se_de (
  ma_de text references ict12_private.de_thi on delete cascade,
  ma_gv text references ict12_private.giao_vien,
  primary key(ma_de,ma_gv)
);
alter table ict12_private.phong_thi add constraint phong_thi_phien_ban_de_fk
  foreign key(ma_de,so_phien_ban_de) references ict12_private.phien_ban_de deferrable initially deferred;
create table ict12_private.tham_gia_phong (
  ma_phong text references ict12_private.phong_thi on delete cascade,
  ma_hs text references ict12_private.hoc_sinh,
  trang_thai text not null check (trang_thai in ('pending','approved','not_requested')),
  bu_gio_ms bigint not null,
  primary key(ma_phong,ma_hs)
);
create table ict12_private.tra_loi_trac_nghiem (
  ma_luot text references ict12_private.luot_lam on delete cascade,
  ma_cau text, ma_pa integer, dap_an_dung boolean, luu_ms bigint,
  primary key(ma_luot,ma_cau)
);
create table ict12_private.tra_loi_dung_sai (
  ma_luot text references ict12_private.luot_lam on delete cascade,
  ma_cau text, nhan text, gia_tri boolean, luu_ms bigint,
  primary key(ma_luot,ma_cau,nhan)
);
create table ict12_private.ket_qua (
  ma_luot text references ict12_private.luot_lam on delete cascade,
  ma_cau text, nhan text default '', thu_tu integer not null, dung boolean, muc_do text, nang_luc text,
  nhan_xet text, noi_dung text, luu_ms bigint,
  primary key(ma_luot,ma_cau,nhan)
);
create table ict12_private.nhat_ky_phong (
  ma_phong text references ict12_private.phong_thi on delete cascade,
  thu_tu integer, ma_nguoi_thuc_hien text references ict12_private.tai_khoan,
  ma_hs text references ict12_private.hoc_sinh,
  loai_su_kien text, thoi_diem_ms bigint, ly_do text, hien_dap_an boolean,
  primary key(ma_phong,thu_tu)
);
create table ict12_private.su_co_luot_lam (
  ma_luot text references ict12_private.luot_lam on delete cascade,
  thu_tu integer, ma_nguoi_thuc_hien text references ict12_private.tai_khoan,
  loai_su_co text, thoi_diem_ms bigint, so_phut integer, ly_do text,
  primary key(ma_luot,thu_tu)
);

create index tai_khoan_lop_idx on ict12_private.tai_khoan(ten_lop);
create index lop_hoc_giao_vien_idx on ict12_private.lop_hoc(ma_gv_phu_trach);
create index phien_dang_nhap_tai_khoan_idx on ict12_private.phien_dang_nhap(ma_tk);
create index hoc_lieu_giao_vien_idx on ict12_private.hoc_lieu(ma_gv);
create index tien_do_hoc_hoc_sinh_idx on ict12_private.tien_do_hoc(ma_hs);
create index tien_do_hoc_lop_idx on ict12_private.tien_do_hoc(ten_lop_khi_hoc);
create index phong_thi_giao_vien_idx on ict12_private.phong_thi(ma_gv_to_chuc);
create index phong_thi_lop_idx on ict12_private.phong_thi(ma_lop,ten_lop);
create index luot_lam_hoc_sinh_idx on ict12_private.luot_lam(ma_hs);
create index luot_lam_lop_idx on ict12_private.luot_lam(ma_lop,ten_lop_khi_lam);
create index luot_lam_phong_idx on ict12_private.luot_lam(ma_phong);
create index hoc_sinh_lop_idx on ict12_private.hoc_sinh(ma_lop);

-- Map only stable fields into typed columns. Historical values with a
-- different JSON type and sparsely populated optional fields round-trip.
create function ict12_private.relational_mapping()
returns table(collection text, relation_name text, fields jsonb)
language sql immutable set search_path='' as $$
  values
    ('users','tai_khoan','{"username":["ten_dang_nhap","string"],"role":["ma_vai_tro","string"],"name":["ho_ten","string"],"password":["mat_khau_hash","string"],"locked":["bi_khoa","boolean"],"sessionVersion":["phien_ban_phien","string"],"className":["ten_lop","string"],"createdAt":["tao_ms","number"]}'::jsonb),
    ('classes','lop_hoc','{"name":["ten_lop","string"],"ownerId":["ma_gv_phu_trach","string"],"disabled":["da_luu_tru","boolean"],"createdAt":["tao_ms","number"],"schoolYear":["nam_hoc","string"]}'::jsonb),
    ('sessions','phien_dang_nhap','{"userId":["ma_tk","string"],"sessionVersion":["phien_ban_phien","string"],"expires":["het_han_ms","number"],"revoked":["da_thu_hoi","boolean"]}'::jsonb),
    ('rate','gioi_han_truy_cap','{"count":["so_lan","number"],"until":["het_han_ms","number"]}'::jsonb),
    ('materials','hoc_lieu','{"classId":["ma_lop_chinh","string"],"className":["ten_lop","string"],"ownerId":["ma_gv","string"],"lessonId":["ma_bai_nguon","number"],"lesson":["so_bai_cu","number"],"title":["tieu_de","string"],"body":["noi_dung","string"],"url":["url","string"],"videoUrl":["youtube_url","string"],"kind":["loai","string"],"enabled":["da_bat","boolean"],"deleted":["da_xoa","boolean"],"createdAt":["tao_ms","number"],"updatedAt":["cap_nhat_ms","number"]}'::jsonb),
    ('progress','tien_do_hoc','{"userId":["ma_hs","string"],"className":["ten_lop_khi_hoc","string"],"lesson":["ma_bai_nguon","number"],"lessonId":["ma_bai_khac","number"],"readAt":["doc_ms","number"],"readPct":["phan_tram_doc","number"],"mode":["che_do","string"]}'::jsonb),
    ('exams','de_thi','{"ownerId":["ma_gv","string"],"title":["tieu_de","string"],"grade":["khoi","number"],"kind":["loai_de","string"],"status":["trang_thai","string"],"examVersion":["so_phien_ban","number"],"createdAt":["tao_ms","number"],"updatedAt":["cap_nhat_ms","number"],"publishedAt":["cong_bo_ms","number"],"semester":["hoc_ky","string"],"term":["ky_kiem_tra","string"]}'::jsonb),
    ('assignments','phong_thi','{"examId":["ma_de","string"],"classId":["ma_lop","string"],"className":["ten_lop","string"],"ownerId":["ma_gv_to_chuc","string"],"title":["tieu_de","string"],"status":["trang_thai","string"],"joinCodeHash":["ma_vao_phong_hash","string"],"examVersion":["so_phien_ban_de","number"],"waitingAt":["cho_ms","number"],"startsAt":["bat_dau_ms","number"],"endsAt":["ket_thuc_ms","number"],"openedAt":["mo_ms","number"],"activatedAt":["kich_hoat_ms","number"],"finishedAt":["hoan_tat_ms","number"],"stoppedAt":["dung_ms","number"],"publishedAt":["cong_bo_ms","number"],"createdAt":["tao_ms","number"],"durationMinutes":["thoi_luong_phut","number"],"answersVisible":["hien_dap_an","boolean"],"shuffleOptions":["dao_dap_an","boolean"],"shuffleQuestions":["dao_cau_hoi","boolean"]}'::jsonb),
    ('attempts','luot_lam','{"userId":["ma_hs","string"],"classId":["ma_lop","string"],"className":["ten_lop_khi_lam","string"],"roomId":["ma_phong","string"],"examId":["ma_de_nguon","string"],"examVersion":["so_phien_ban_de","number"],"mode":["che_do","string"],"status":["trang_thai","string"],"title":["tieu_de","string"],"reason":["ly_do_nop","string"],"grade":["khoi","number"],"lessonId":["ma_bai_nguon","number"],"topic":["ma_chu_de_nguon","string"],"materialId":["ma_hoc_lieu","string"],"startedAt":["bat_dau_ms","number"],"deadlineAt":["han_nop_ms","number"],"finishedAt":["ket_thuc_ms","number"]}'::jsonb)
$$;

create function ict12_private.store_relational_row(p_collection text,p_id text,p_doc jsonb,
  p_version integer,p_created timestamptz,p_updated timestamptz)
returns void language plpgsql set search_path='' as $$
declare target record; typed jsonb; write_columns text; updates text; typed_keys text[];
begin
  select * into target from ict12_private.relational_mapping() where collection=p_collection;
  if not found then return; end if;
  select coalesce(jsonb_object_agg(f.val->>0,p_doc->f.key),'{}'),
    coalesce(array_agg(f.key),'{}')
  into typed,typed_keys
  from jsonb_each(target.fields) f(key,val)
  where p_doc ? f.key and jsonb_typeof(p_doc->f.key) in (f.val->>1,'null');

  select string_agg(format('%I',part),','),string_agg(format('%1$I=excluded.%1$I',part),',')
    into write_columns,updates
  from (select val->>0 as part from jsonb_each(target.fields) m(key,val)
    union all select unnest(array['id','truong_hien_dien','bo_sung','phien_ban','created_at','updated_at'])) cols;
  execute format('insert into ict12_private.%1$I (%2$s) select %2$s
    from jsonb_populate_record(null::ict12_private.%1$I,$1) on conflict(id) do update set %3$s',
    target.relation_name,write_columns,updates)
  using typed || jsonb_build_object('id',p_id,'truong_hien_dien',to_jsonb(typed_keys),
    'bo_sung',p_doc-typed_keys,'phien_ban',p_version,'created_at',p_created,'updated_at',p_updated);
end;
$$;

-- Each released exam version is recorded from the current exam or the
-- immutable copy already held by a room. A legacy room keeps its own copy.
create function ict12_private.store_exam_version(p_exam text,p_version integer,p_copy jsonb,p_at bigint)
returns void language plpgsql set search_path='' as $$
begin
  if p_version is null or p_version<1 or p_exam is null then return; end if;
  insert into ict12_private.phien_ban_de
    (ma_de,so_phien_ban,tieu_de_luu,khoi,hoc_ky,ky_kiem_tra,tao_ms)
  values(p_exam,p_version,p_copy->>'title',nullif(p_copy->>'grade','')::smallint,
    p_copy->>'semester',p_copy->>'term',p_at)
  on conflict do nothing;
  if not found then return; end if;

  insert into ict12_private.cau_hoi_de
    (ma_de,so_phien_ban,thu_tu,ma_cau,loai,noi_dung,diem,muc_do,nang_luc,phuong_an,dap_an_trac_nghiem)
  select p_exam,p_version,q.ord,coalesce(q.doc->>'id',q.ord::text),q.doc->>'type',
    coalesce(q.doc->>'question',q.doc->>'scenario'),(q.doc->>'score')::numeric,
    q.doc->>'level',q.doc->>'competency',q.doc->'options',
    case when jsonb_typeof(q.doc->'answer')='number' then (q.doc->>'answer')::integer end
  from jsonb_array_elements(coalesce(p_copy->'questions','[]')) with ordinality q(doc,ord);

  insert into ict12_private.menh_de_dung_sai
    (ma_de,so_phien_ban,thu_tu,nhan,noi_dung,dap_an,muc_do,nang_luc)
  select p_exam,p_version,q.ord,s.doc->>'label',s.doc->>'text',(s.doc->>'answer')::boolean,
    s.doc->>'level',s.doc->>'competency'
  from jsonb_array_elements(coalesce(p_copy->'questions','[]')) with ordinality q(doc,ord)
  cross join lateral jsonb_array_elements(coalesce(q.doc->'statements','[]')) s(doc)
  where s.doc->>'label' is not null;
end;
$$;

-- Run after the v7 BEFORE guards in the same transaction as each write.
create function ict12_private.sync_relational_row(source ict12_private.documents)
returns void language plpgsql set search_path='' as $$
declare doc jsonb:=source.data; doc_class text; doc_lesson integer;
  result_doc jsonb:=doc->'result'; exam_number integer; answer_map jsonb;
begin
  perform ict12_private.store_relational_row(source.collection,source.id,doc,source.version,source.created_at,source.updated_at);
  case source.collection
    when 'users' then
      case doc->>'role'
        when 'teacher' then
          insert into ict12_private.giao_vien(ma_gv,ho_ten) values (source.id,doc->>'name')
          on conflict (ma_gv) do update set ho_ten=excluded.ho_ten;
        when 'admin' then
          insert into ict12_private.quan_tri_vien(ma_qtv,ho_ten) values (source.id,doc->>'name')
          on conflict (ma_qtv) do update set ho_ten=excluded.ho_ten;
        when 'student' then
          select id into doc_class from ict12_private.lop_hoc where ten_lop=doc->>'className';
          insert into ict12_private.hoc_sinh(ma_hs,ma_lop,ho_ten) values (source.id,doc_class,doc->>'name')
          on conflict (ma_hs) do update set ma_lop=excluded.ma_lop,ho_ten=excluded.ho_ten;
        else null;
      end case;
    when 'classes' then
      update ict12_private.hoc_sinh h set ma_lop=source.id from ict12_private.tai_khoan t
        where h.ma_hs=t.id and t.ten_lop=doc->>'name' and h.ma_lop is distinct from source.id;
    when 'materials' then
      select id into doc_lesson from ict12_private.bai_hoc where id=
        coalesce(doc->>'lessonId',doc->>'lesson')::integer;
      update ict12_private.hoc_lieu set ma_bai=doc_lesson,
        video_xem_url=coalesce(doc->>'videoUrl',doc->'video'->>'url','https://www.youtube.com/watch?v='||nullif(doc->'video'->>'id',''))
        where id=source.id;
      delete from ict12_private.hoc_lieu_lop where ma_hoc_lieu=source.id;
      insert into ict12_private.hoc_lieu_lop
      select source.id,l.id from ict12_private.lop_hoc l
      where l.id=doc->>'classId' or l.ten_lop=doc->>'className'
        or coalesce(doc->'classNames','[]') ? l.ten_lop;
    when 'progress' then
      select id into doc_lesson from ict12_private.bai_hoc where id=coalesce(doc->>'lessonId',doc->>'lesson')::integer;
      select id into doc_class from ict12_private.lop_hoc where ten_lop=doc->>'className';
      update ict12_private.tien_do_hoc set ma_bai=doc_lesson,ma_lop_khi_hoc=doc_class where id=source.id;
    when 'exams' then
      exam_number:=(doc->>'examVersion')::integer;
      if jsonb_typeof(doc->'questions')='array' then
        perform ict12_private.store_exam_version(source.id,exam_number,doc,
          case when jsonb_typeof(doc->'updatedAt')='number' then (doc->>'updatedAt')::bigint
            else (extract(epoch from source.updated_at)*1000)::bigint end);
      end if;
      delete from ict12_private.chia_se_de where ma_de=source.id;
      insert into ict12_private.chia_se_de select source.id,g.ma_gv from ict12_private.giao_vien g
        where coalesce(doc->'sharedTeacherIds','[]') ? g.ma_gv;
    when 'assignments' then
      if jsonb_typeof(doc->'examSnapshot')='object' then
        perform ict12_private.store_exam_version(doc->>'examId',(doc->>'examVersion')::integer,
          doc->'examSnapshot',(doc->>'createdAt')::bigint);
      end if;
      update ict12_private.phong_thi set nam_hoc=doc->'academic'->>'schoolYear',
        hoc_ky=coalesce(doc->'academic'->>'semester',doc->'examSnapshot'->>'semester')
      where id=source.id;
      delete from ict12_private.tham_gia_phong where ma_phong=source.id;
      insert into ict12_private.tham_gia_phong
      select source.id,h.ma_hs,
        case when doc->'approvedUserIds' ? h.ma_hs then 'approved'
          when doc->'pendingUserIds' ? h.ma_hs then 'pending' else 'not_requested' end,
        coalesce((doc->'extensions'->>h.ma_hs)::bigint,0)
      from ict12_private.hoc_sinh h where doc->'approvedUserIds' ? h.ma_hs
        or doc->'pendingUserIds' ? h.ma_hs or doc->'extensions' ? h.ma_hs;
      delete from ict12_private.nhat_ky_phong where ma_phong=source.id;
      insert into ict12_private.nhat_ky_phong
      select source.id,x.ord,t.id,h.ma_hs,x.event->>'type',(x.event->>'at')::bigint,
        x.event->>'reason',(x.event->>'visible')::boolean
      from jsonb_array_elements(coalesce(doc->'events','[]')) with ordinality x(event,ord)
      left join ict12_private.tai_khoan t on t.id=x.event->>'actorId'
      left join ict12_private.hoc_sinh h on h.ma_hs=x.event->>'userId';
    when 'attempts' then
      select id into doc_lesson from ict12_private.bai_hoc where id=(doc->>'lessonId')::integer;
      update ict12_private.luot_lam set ma_bai=doc_lesson,diem=(result_doc->>'score')::numeric,
        diem_tho=(result_doc->>'raw')::numeric,diem_tho_toi_da=(result_doc->>'max')::numeric where id=source.id;
      answer_map:=case when jsonb_typeof(doc->'answers')='object' then doc->'answers' end;
      if answer_map is not null and not exists (
        select 1 from jsonb_each(answer_map) answer
        where jsonb_typeof(answer.value) not in ('number','null','object') or exists (
          select 1 from jsonb_each(case when jsonb_typeof(answer.value)='object' then answer.value else '{}' end) choice
          where jsonb_typeof(choice.value) not in ('boolean','null'))
      ) then
        update ict12_private.luot_lam set cau_tra_loi_da_tach=true,bo_sung=bo_sung-'answers',
          nhom_dung_sai_rong=array(select key from jsonb_each(answer_map) where value='{}'::jsonb)
        where id=source.id;
      else
        update ict12_private.luot_lam set cau_tra_loi_da_tach=false,nhom_dung_sai_rong='{}' where id=source.id;
      end if;
      delete from ict12_private.tra_loi_trac_nghiem where ma_luot=source.id;
      insert into ict12_private.tra_loi_trac_nghiem
      select source.id,a.key,(a.value#>>'{}')::integer,(r.unit->>'correct')::boolean,
        (extract(epoch from source.updated_at)*1000)::bigint
      from jsonb_each(case when jsonb_typeof(doc->'answers')='object' then doc->'answers' else '{}' end) a
      left join lateral (select u.unit from jsonb_array_elements(coalesce(result_doc->'units','[]')) u(unit)
        where u.unit->>'questionId'=a.key and u.unit->>'type'='mcq' limit 1) r on true
      where jsonb_typeof(a.value) in ('number','null');
      delete from ict12_private.tra_loi_dung_sai where ma_luot=source.id;
      insert into ict12_private.tra_loi_dung_sai
      select source.id,a.key,b.key,(b.value#>>'{}')::boolean,
        (extract(epoch from source.updated_at)*1000)::bigint
      from jsonb_each(case when jsonb_typeof(doc->'answers')='object' then doc->'answers' else '{}' end) a
      cross join lateral jsonb_each(case when jsonb_typeof(a.value)='object' then a.value else '{}' end) b
      where jsonb_typeof(b.value) in ('boolean','null');

      delete from ict12_private.ket_qua where ma_luot=source.id;
      insert into ict12_private.ket_qua
      select source.id,u.unit->>'questionId',coalesce(u.unit->>'label',''),u.ord,(u.unit->>'correct')::boolean,
        u.unit->>'level',u.unit->>'competency',u.unit->>'explanation',u.unit->>'question',
        (extract(epoch from source.updated_at)*1000)::bigint
      from jsonb_array_elements(coalesce(result_doc->'units','[]')) with ordinality u(unit,ord)
      where nullif(u.unit->>'questionId','') is not null;

      delete from ict12_private.su_co_luot_lam where ma_luot=source.id;
      insert into ict12_private.su_co_luot_lam
      select source.id,x.ord,t.id,x.incident->>'type',(x.incident->>'at')::bigint,
        (x.incident->>'minutes')::integer,x.incident->>'reason'
      from jsonb_array_elements(coalesce(doc->'incidents','[]')) with ordinality x(incident,ord)
      left join ict12_private.tai_khoan t on t.id=x.incident->>'actorId';
    else null;
  end case;
end;
$$;

create function ict12_private.sync_relational_document()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform ict12_private.sync_relational_row(new);
  return new;
end;
$$;

-- Relational reads use indexed columns. The JSON returned to Node
-- preserves the existing DTO and compare-and-set version contract.
create function ict12_private.read_attempt_detail(p_attempt ict12_private.luot_lam)
returns jsonb language sql stable set search_path='' as $$
  select case when p_attempt.cau_tra_loi_da_tach then jsonb_build_object('answers',
    coalesce((select jsonb_object_agg(ma_cau,ma_pa) from ict12_private.tra_loi_trac_nghiem
      where ma_luot=p_attempt.id),'{}') ||
    coalesce((select jsonb_object_agg(ma_cau,values_by_label) from (
      select ma_cau,jsonb_object_agg(nhan,gia_tri) as values_by_label from ict12_private.tra_loi_dung_sai
        where ma_luot=p_attempt.id group by ma_cau
      union all select unnest(p_attempt.nhom_dung_sai_rong),'{}'::jsonb
    ) tf),'{}')) else '{}' end ||
    case when jsonb_typeof(p_attempt.bo_sung->'result')='object' then
      jsonb_build_object('result',p_attempt.bo_sung->'result' ||
        coalesce((select jsonb_object_agg(score_key,score) from
          (values ('score',p_attempt.diem),('raw',p_attempt.diem_tho),('max',p_attempt.diem_tho_toi_da)) scores(score_key,score)
          where jsonb_typeof(p_attempt.bo_sung->'result'->score_key)='number'),'{}'))
      else '{}' end
$$;

create function ict12_private.read_relational_records(p_action text,p_collection text,p_id text,p_data jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare target record; filter_column text; extra_filter text; statement text; payload jsonb;
begin
  if p_action not in ('get','list','list_in') then raise exception 'Invalid operation'; end if;

  select * into target from ict12_private.relational_mapping() m where m.collection=p_collection;
  if not found then raise exception 'Collection is not relational'; end if;
  if p_action='get' then
    extra_filter := 'row_value.id=$2';
  elsif p_action='list' and p_id='' then
    extra_filter := 'true';
  else
    if p_action='list_in' and p_id not in ('userId','classId','className','ownerId','authorId') then
      raise exception 'Invalid operation';
    end if;
    filter_column := target.fields->(case when p_action='list' then 'userId' else p_id end)->>0;
    extra_filter := case when filter_column is not null then format('row_value.%I',filter_column)
      when p_action='list' then 'row_value.bo_sung->>''userId''' else 'row_value.bo_sung->>$2' end;
    extra_filter := extra_filter || case when p_action='list' then '=$2'
      else ' in (select jsonb_array_elements_text(coalesce($3->''values'',''[]'')))' end;
  end if;

  statement := format($query$
    select %1$s
    from (
      select row_value.bo_sung || jsonb_build_object('_version',row_value.phien_ban) ||
        coalesce((select jsonb_object_agg(k, to_jsonb(row_value)->($1->k->>0))
          from unnest(row_value.truong_hien_dien) k), '{}') %4$s as dto
      from ict12_private.%2$I row_value where %3$s
    ) rows$query$,case when p_action='get' then 'dto' else 'coalesce(jsonb_agg(dto),''[]'')' end,
    target.relation_name,extra_filter,
    case when p_collection='attempts' then '|| ict12_private.read_attempt_detail(row_value)' else '' end);
  execute statement into payload using target.fields,p_id,p_data;
  return payload;
end;
$$;

create function ict12_private.relational_read(p_secret text,p_action text,p_collection text,
  p_id text,p_data jsonb,p_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from ict12_private.config where secret_hash =
    pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_secret,'UTF8')),'hex')) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  if p_action not in ('get','list','list_in') then raise exception 'Invalid operation'; end if;
  if exists(select 1 from ict12_private.relational_mapping() where collection=p_collection) then
    return ict12_private.read_relational_records(p_action,p_collection,p_id,p_data);
  end if;
  return ict12_private.access(p_secret,p_action,p_collection,p_id,p_data,p_version);
end;
$$;

create function public.ict12_relational_read(p_secret text,p_action text,p_collection text,
  p_id text,p_data jsonb,p_version integer default null)
returns jsonb language sql security invoker set search_path='' as $$
  select ict12_private.relational_read(p_secret,p_action,p_collection,p_id,p_data,p_version)
$$;

do $$
declare table_name text;
begin
  for table_name in
    select t.tablename from pg_catalog.pg_tables t
    where t.schemaname='ict12_private' and t.tablename not in ('config','documents')
  loop
    execute format('alter table ict12_private.%I enable row level security',table_name);
    execute format('revoke all on ict12_private.%I from public,anon,authenticated',table_name);
  end loop;
end;
$$;

revoke all on function ict12_private.relational_mapping(),
  ict12_private.store_relational_row(text,text,jsonb,integer,timestamptz,timestamptz),
  ict12_private.store_exam_version(text,integer,jsonb,bigint),
  ict12_private.sync_relational_row(ict12_private.documents),
  ict12_private.sync_relational_document(),
  ict12_private.read_relational_records(text,text,text,jsonb),
  ict12_private.read_attempt_detail(ict12_private.luot_lam),
  ict12_private.relational_read(text,text,text,text,jsonb,integer),
  public.ict12_relational_read(text,text,text,text,jsonb,integer) from public,anon,authenticated;

grant execute on function ict12_private.relational_read(text,text,text,text,jsonb,integer),
  public.ict12_relational_read(text,text,text,text,jsonb,integer) to anon;

create trigger sync_relational_document after insert or update on ict12_private.documents
for each row execute function ict12_private.sync_relational_document();

insert into ict12_private.chu_de(id,khoi,dinh_huong,ky_hieu,ten_chu_de) values
  ('10-core-A',10,'core','A','Máy tính và xã hội tri thức'),
  ('10-core-B',10,'core','B','Mạng máy tính và Internet'),
  ('10-core-C',10,'core','C','Đạo đức, pháp luật và văn hóa số'),
  ('10-core-D',10,'core','D','Ứng dụng tin học và đồ họa'),
  ('10-core-E',10,'core','E','Giải quyết vấn đề bằng Python'),
  ('10-core-F',10,'core','F','Hướng nghiệp với tin học'),
  ('11-core-A',11,'core','A','Máy tính và xã hội tri thức'),
  ('11-core-B',11,'core','B','Lưu trữ, tìm kiếm và trao đổi thông tin'),
  ('11-core-C',11,'core','C','Giao tiếp an toàn trong môi trường số'),
  ('11-core-D',11,'core','D','Giới thiệu các hệ cơ sở dữ liệu'),
  ('11-core-E',11,'core','E','Hướng nghiệp với tin học'),
  ('11-ict-F',11,'ict','F','Thực hành tạo và khai thác cơ sở dữ liệu'),
  ('11-ict-G',11,'ict','G','Chỉnh sửa ảnh và làm video'),
  ('11-cs-H',11,'cs','H','Kĩ thuật lập trình'),
  ('12-core-A',12,'core','A','Máy tính và xã hội tri thức'),
  ('12-core-B',12,'core','B','Mạng máy tính và Internet'),
  ('12-core-C',12,'core','C','Đạo đức, pháp luật và văn hóa trong môi trường số'),
  ('12-core-D',12,'core','D','Giải quyết vấn đề với sự trợ giúp của máy tính'),
  ('12-core-E',12,'core','E','Hướng nghiệp với Tin học'),
  ('12-ict-F',12,'ict','F','Mạng và kết nối thiết bị'),
  ('12-ict-G',12,'ict','G','Phát triển web và khoa học dữ liệu'),
  ('12-cs-F',12,'cs','F','Mạng máy tính và Internet'),
  ('12-cs-G',12,'cs','G','Học máy, khoa học dữ liệu và mô phỏng');

insert into ict12_private.bai_hoc(id,ma_chu_de,so_bai,ten_bai,trang_sgk,video_url) values
  (1001,'10-core-A',1,'Thông tin và xử lí thông tin','6–10','https://www.youtube.com/watch?v=xT90L1RjMRY'),
  (1002,'10-core-A',2,'Vai trò của thiết bị thông minh và tin học đối với xã hội','11–15','https://www.youtube.com/watch?v=LDBk8xNaL0o'),
  (1003,'10-core-A',3,'Một số kiểu dữ liệu và dữ liệu văn bản','16–19','https://www.youtube.com/watch?v=mdd_9ByVzSc'),
  (1004,'10-core-A',4,'Hệ nhị phân và dữ liệu số nguyên','20–23','https://www.youtube.com/watch?v=YrkK4U6BSrk'),
  (1005,'10-core-A',5,'Dữ liệu lôgic','24–27','https://www.youtube.com/watch?v=gl3W2gwVhrU'),
  (1006,'10-core-A',6,'Dữ liệu âm thanh và hình ảnh','28–32','https://www.youtube.com/watch?v=HZmdGAt80Zw'),
  (1007,'10-core-A',7,'Thực hành sử dụng thiết bị số thông dụng','33–37','https://www.youtube.com/watch?v=fGqY1p3YuRY'),
  (1008,'10-core-B',8,'Mạng máy tính trong cuộc sống hiện đại','38–43','https://www.youtube.com/watch?v=GsA1umN2csw'),
  (1009,'10-core-B',9,'An toàn trên không gian mạng','44–49','https://www.youtube.com/watch?v=E5JO8dv0zVw'),
  (1010,'10-core-B',10,'Thực hành khai thác tài nguyên trên Internet','50–54','https://www.youtube.com/watch?v=xDkusYQlf2Q'),
  (1011,'10-core-C',11,'Ứng xử trên môi trường số. Nghĩa vụ tôn trọng bản quyền','55–62','https://www.youtube.com/watch?v=V-lUKTpZg1k'),
  (1012,'10-core-D',12,'Phần mềm thiết kế đồ họa','63–68','https://www.youtube.com/watch?v=rhqtylR1zjY'),
  (1013,'10-core-D',13,'Bổ sung các đối tượng đồ họa','69–74','https://www.youtube.com/watch?v=A3RGE9Ry4b4'),
  (1014,'10-core-D',14,'Làm việc với đối tượng đường và văn bản','75–81','https://www.youtube.com/watch?v=fO5A-Q1jl-w'),
  (1015,'10-core-D',15,'Hoàn thiện hình ảnh đồ họa','82–85','https://www.youtube.com/watch?v=LTz90sOH2kI'),
  (1016,'10-core-E',16,'Ngôn ngữ lập trình bậc cao và Python','86–90','https://www.youtube.com/watch?v=WAFMOxkTLqU'),
  (1017,'10-core-E',17,'Biến và lệnh gán','91–96','https://www.youtube.com/watch?v=fp_fQ8gNpNo'),
  (1018,'10-core-E',18,'Các lệnh vào ra đơn giản','97–100','https://www.youtube.com/watch?v=NyjwcV_at8Q'),
  (1019,'10-core-E',19,'Câu lệnh rẽ nhánh if','101–104','https://www.youtube.com/watch?v=_yXahOB6yU8'),
  (1020,'10-core-E',20,'Câu lệnh lặp for','105–107','https://www.youtube.com/watch?v=iIvizLSMIbQ'),
  (1021,'10-core-E',21,'Câu lệnh lặp while','108–110','https://www.youtube.com/watch?v=8Qaw9XNGroM'),
  (1022,'10-core-E',22,'Kiểu dữ liệu danh sách','111–114','https://www.youtube.com/watch?v=7OMZwM_7eps'),
  (1023,'10-core-E',23,'Một số lệnh làm việc với dữ liệu danh sách','115–118','https://www.youtube.com/watch?v=fPjvxxRBKUg'),
  (1024,'10-core-E',24,'Xâu kí tự','119–122','https://www.youtube.com/watch?v=LVQwH0p7Df4'),
  (1025,'10-core-E',25,'Một số lệnh làm việc với xâu kí tự','123–126','https://www.youtube.com/watch?v=q8pik4BaNTM'),
  (1026,'10-core-E',26,'Hàm trong Python','127–130','https://www.youtube.com/watch?v=3Jm_pBRzN_8'),
  (1027,'10-core-E',27,'Tham số của hàm','131–135','https://www.youtube.com/watch?v=utPUELFJyvc'),
  (1028,'10-core-E',28,'Phạm vi của biến','136–140','https://www.youtube.com/watch?v=usTZcZL-KvU'),
  (1029,'10-core-E',29,'Nhận biết lỗi chương trình','141–144','https://www.youtube.com/watch?v=rmp1qMQZmtc'),
  (1030,'10-core-E',30,'Kiểm thử và gỡ lỗi chương trình','145–148','https://www.youtube.com/watch?v=donqdiNyAq0'),
  (1031,'10-core-E',31,'Thực hành viết chương trình đơn giản','149–152','https://www.youtube.com/watch?v=r9bKY5hHid0'),
  (1032,'10-core-E',32,'Ôn tập lập trình Python','153–155','https://www.youtube.com/watch?v=TFwAkHXUhm8'),
  (1033,'10-core-F',33,'Nghề thiết kế đồ họa máy tính','156–159','https://www.youtube.com/watch?v=MXxRXKD13Vs'),
  (1034,'10-core-F',34,'Nghề phát triển phần mềm','160–164','https://www.youtube.com/watch?v=y9iJhtknLsE'),
  (1101,'11-core-A',1,'Hệ điều hành','5–9','https://www.youtube.com/watch?v=3P-cYeTScr4'),
  (1102,'11-core-A',2,'Thực hành sử dụng hệ điều hành','10–14','https://www.youtube.com/watch?v=1aKgqqJw_yQ'),
  (1103,'11-core-A',3,'Phần mềm nguồn mở và phần mềm chạy trên Internet','15–20','https://www.youtube.com/watch?v=ZoLln6jv0ZI'),
  (1104,'11-core-A',4,'Bên trong máy tính','21–26','https://www.youtube.com/watch?v=LzbmLs7XG3g'),
  (1105,'11-core-A',5,'Kết nối máy tính với các thiết bị số','27–31','https://www.youtube.com/watch?v=-2AaRF3AjIk'),
  (1106,'11-core-B',6,'Lưu trữ và chia sẻ tệp tin trên Internet','32–35','https://www.youtube.com/watch?v=EUE_9H_3S2M'),
  (1107,'11-core-B',7,'Thực hành tìm kiếm thông tin trên Internet','36–38','https://www.youtube.com/watch?v=cHzjerj2iAo'),
  (1108,'11-core-B',8,'Thực hành nâng cao sử dụng thư điện tử và mạng xã hội','39–42','https://www.youtube.com/watch?v=G2GmCZrrgbw'),
  (1109,'11-core-C',9,'Giao tiếp an toàn trên Internet','43–48','https://www.youtube.com/watch?v=A7HEwPhWLqE'),
  (1110,'11-core-D',10,'Lưu trữ dữ liệu và khai thác thông tin phục vụ quản lí','49–52','https://www.youtube.com/watch?v=esjFcm0hjOQ'),
  (1111,'11-core-D',11,'Cơ sở dữ liệu','53–57','https://www.youtube.com/watch?v=ArE3hMDEl1c'),
  (1112,'11-core-D',12,'Hệ quản trị cơ sở dữ liệu và hệ cơ sở dữ liệu','58–63','https://www.youtube.com/watch?v=-Aub2iEwbio'),
  (1113,'11-core-D',13,'Cơ sở dữ liệu quan hệ','64–68','https://www.youtube.com/watch?v=sf8K84aFMP4'),
  (1114,'11-core-D',14,'SQL – Ngôn ngữ truy vấn có cấu trúc','69–72','https://www.youtube.com/watch?v=cYMDM4IDl8U'),
  (1115,'11-core-D',15,'Bảo mật và an toàn hệ cơ sở dữ liệu','73–76','https://www.youtube.com/watch?v=x8F0NNQA2sw'),
  (1116,'11-core-E',16,'Công việc quản trị cơ sở dữ liệu','77–80','https://www.youtube.com/watch?v=mOJrdaGs2QA'),
  (1117,'11-ict-F',17,'Quản trị cơ sở dữ liệu trên máy tính','81–85','https://www.youtube.com/watch?v=OICNS79D-OI'),
  (1118,'11-ict-F',18,'Thực hành xác định cấu trúc bảng và các trường khóa','86–90','https://www.youtube.com/watch?v=hx-MuSgIfak'),
  (1119,'11-ict-F',19,'Thực hành tạo lập cơ sở dữ liệu và các bảng','91–94','https://www.youtube.com/watch?v=yFb_LdEOoTs'),
  (1120,'11-ict-F',20,'Thực hành tạo lập các bảng có khóa ngoài','95–99','https://www.youtube.com/watch?v=06uU4WK87z0'),
  (1121,'11-ict-F',21,'Thực hành cập nhật và truy xuất dữ liệu các bảng','100–104','https://www.youtube.com/watch?v=aWHeIZM--tg'),
  (1122,'11-ict-F',22,'Thực hành cập nhật bảng dữ liệu có tham chiếu','105–108','https://www.youtube.com/watch?v=Y0_k9zV6Ods'),
  (1123,'11-ict-F',23,'Thực hành truy xuất dữ liệu qua liên kết các bảng','109–112','https://www.youtube.com/watch?v=boTNjrSTyLs'),
  (1124,'11-ict-F',24,'Thực hành sao lưu dữ liệu','113–115','https://www.youtube.com/watch?v=BHMIpXCNxz0'),
  (1125,'11-ict-G',25,'Phần mềm chỉnh sửa ảnh','116–121','https://www.youtube.com/watch?v=VwlqoLYVArY'),
  (1126,'11-ict-G',26,'Công cụ tinh chỉnh màu sắc và công cụ chọn','122–127','https://www.youtube.com/watch?v=JE7ttMAtyLs'),
  (1127,'11-ict-G',27,'Công cụ vẽ và một số ứng dụng','128–132','https://www.youtube.com/watch?v=i980NBKJH2g'),
  (1128,'11-ict-G',28,'Tạo ảnh động','133–136','https://www.youtube.com/watch?v=6MOti_kXyz0'),
  (1129,'11-ict-G',29,'Khám phá phần mềm làm phim','137–142','https://www.youtube.com/watch?v=cUzedg19270'),
  (1130,'11-ict-G',30,'Biên tập phim','143–147','https://www.youtube.com/watch?v=aYEZ3-CGgG0'),
  (1131,'11-ict-G',31,'Thực hành tạo phim hoạt hình','148–150','https://www.youtube.com/watch?v=LpF_rF1Wuks'),
  (2117,'11-cs-H',17,'Dữ liệu mảng một chiều và hai chiều','81–85','https://www.youtube.com/watch?v=_3mNSrVeH5Q'),
  (2118,'11-cs-H',18,'Thực hành dữ liệu mảng một chiều và hai chiều','86–88','https://www.youtube.com/watch?v=lbJujl6xzg0'),
  (2119,'11-cs-H',19,'Bài toán tìm kiếm','89–93','https://www.youtube.com/watch?v=HkWwVVHm5EQ'),
  (2120,'11-cs-H',20,'Thực hành bài toán tìm kiếm','94–98','https://www.youtube.com/watch?v=JGxnEgX9Uec'),
  (2121,'11-cs-H',21,'Các thuật toán sắp xếp đơn giản','99–103','https://www.youtube.com/watch?v=TfRVJTS5rv8'),
  (2122,'11-cs-H',22,'Thực hành bài toán sắp xếp','104–105','https://www.youtube.com/watch?v=NnPgbY66300'),
  (2123,'11-cs-H',23,'Kiểm thử và đánh giá chương trình','106–110','https://www.youtube.com/watch?v=tgUbdtrDKEg'),
  (2124,'11-cs-H',24,'Đánh giá độ phức tạp thời gian thuật toán','111–114','https://www.youtube.com/watch?v=I_LHGERHYHQ'),
  (2125,'11-cs-H',25,'Thực hành xác định độ phức tạp thời gian thuật toán','115–117','https://www.youtube.com/watch?v=bO3qZNB1hUo'),
  (2126,'11-cs-H',26,'Phương pháp làm mịn dần trong thiết kế chương trình','118–122','https://www.youtube.com/watch?v=7FiYfwIRk8U'),
  (2127,'11-cs-H',27,'Thực hành thiết kế chương trình theo phương pháp làm mịn dần','123–126','https://www.youtube.com/watch?v=GWyJ6qVkigk'),
  (2128,'11-cs-H',28,'Thiết kế chương trình theo mô đun','127–131','https://www.youtube.com/watch?v=lAQ96f7avFg'),
  (2129,'11-cs-H',29,'Thực hành thiết kế chương trình theo mô đun','132–136','https://www.youtube.com/watch?v=lnjgbQ2k5Ic'),
  (2130,'11-cs-H',30,'Thiết lập thư viện cho chương trình','137–142','https://www.youtube.com/watch?v=NQB9WnhNvUY'),
  (2131,'11-cs-H',31,'Thực hành thiết lập thư viện chương trình','143–145','https://www.youtube.com/watch?v=ZghwEslcvOM'),
  (1,'12-core-A',1,'Làm quen với trí tuệ nhân tạo','5–8','https://www.youtube.com/watch?v=W5sviVD_ALg'),
  (2,'12-core-A',2,'Trí tuệ nhân tạo trong khoa học và đời sống','9–13','https://www.youtube.com/watch?v=KCVS9hsRpx4'),
  (3,'12-core-B',3,'Một số thiết bị mạng thông dụng','14–20','https://www.youtube.com/watch?v=IOxQ2cdUlms'),
  (4,'12-core-B',4,'Giao thức mạng','21–25','https://www.youtube.com/watch?v=ksxk5JmgXDU'),
  (5,'12-core-B',5,'Thực hành chia sẻ tài nguyên trên mạng','26–33','https://www.youtube.com/watch?v=YuWoCc7_64c'),
  (6,'12-core-C',6,'Giao tiếp và ứng xử trong không gian mạng','34–38','https://www.youtube.com/watch?v=a0plZs4F9Y8'),
  (7,'12-core-D',7,'HTML và cấu trúc trang web','39–45','https://www.youtube.com/watch?v=HP26y1QL-Z8'),
  (8,'12-core-D',8,'Định dạng văn bản','46–51','https://www.youtube.com/watch?v=zQP4Ykr_vEE'),
  (9,'12-core-D',9,'Tạo danh sách, bảng','52–56','https://www.youtube.com/watch?v=dkJar4h-hhU'),
  (10,'12-core-D',10,'Tạo liên kết','57–61','https://www.youtube.com/watch?v=Mr0sFQnesA4'),
  (11,'12-core-D',11,'Chèn tệp đa phương tiện và khung nội tuyến vào trang web','62–66','https://www.youtube.com/watch?v=Im9uM6yDAB4'),
  (12,'12-core-D',12,'Tạo biểu mẫu','67–70','https://www.youtube.com/watch?v=i6RJLlpwwEM'),
  (13,'12-core-D',13,'Khái niệm, vai trò của CSS','71–75','https://www.youtube.com/watch?v=vCUtu7U0EKk'),
  (14,'12-core-D',14,'Định dạng văn bản bằng CSS','76–82','https://www.youtube.com/watch?v=J1OeaaB_DdY'),
  (15,'12-core-D',15,'Tạo màu cho chữ và nền','83–88','https://www.youtube.com/watch?v=zHPn0yDN_tY'),
  (16,'12-core-D',16,'Định dạng khung','89–95','https://www.youtube.com/watch?v=ZfdtSQ57Iqg'),
  (17,'12-core-D',17,'Các mức ưu tiên của bộ chọn','96–101','https://www.youtube.com/watch?v=pE5krdeyg_U'),
  (18,'12-core-D',18,'Thực hành tổng hợp thiết kế trang web','102–105','https://www.youtube.com/watch?v=3orOTbRSE3s'),
  (19,'12-core-E',19,'Dịch vụ sửa chữa và bảo trì máy tính','106–109','https://www.youtube.com/watch?v=QFGJ6qLaxxA'),
  (20,'12-core-E',20,'Nhóm nghề quản trị thuộc ngành Công nghệ thông tin','110–112','https://www.youtube.com/watch?v=V3rnG09XLU8'),
  (21,'12-core-E',21,'Hội thảo hướng nghiệp','113–117','https://www.youtube.com/watch?v=QRqgdl9hiYE'),
  (22,'12-ict-F',22,'Thực hành kết nối các thiết bị số','118–125','https://www.youtube.com/watch?v=Rcryg9CHnhM'),
  (23,'12-ict-G',23,'Chuẩn bị xây dựng trang web','126–133','https://www.youtube.com/watch?v=grNdxntaLEA'),
  (24,'12-ict-G',24,'Xây dựng phần đầu trang web','134–138','https://www.youtube.com/watch?v=zvwI35zYve4'),
  (25,'12-ict-G',25,'Xây dựng phần thân và chân trang web','139–143','https://www.youtube.com/watch?v=mhFFxI94CkQ'),
  (26,'12-ict-G',26,'Liên kết và thanh điều hướng','144–146','https://www.youtube.com/watch?v=wdBUE-oQu90'),
  (27,'12-ict-G',27,'Biểu mẫu trên trang web','147–150','https://www.youtube.com/watch?v=siKFHI-GE5c'),
  (28,'12-ict-G',28,'Thực hành tổng hợp','151–155','https://www.youtube.com/watch?v=SIID6aJeR6M'),
  (2222,'12-cs-F',22,'Tìm hiểu thiết bị mạng','118–122','https://www.youtube.com/watch?v=wceL1NgKHGg'),
  (2223,'12-cs-F',23,'Đường truyền mạng và ứng dụng','123–127','https://www.youtube.com/watch?v=FjRVVM_sNqM'),
  (2224,'12-cs-F',24,'Sơ bộ về thiết kế mạng','128–133','https://www.youtube.com/watch?v=eC78WYD8JiU'),
  (2225,'12-cs-G',25,'Làm quen với Học máy','134–139','https://www.youtube.com/watch?v=2QmHljtI9_s'),
  (2226,'12-cs-G',26,'Làm quen với Khoa học dữ liệu','140–144','https://www.youtube.com/watch?v=aNgtK0igps0'),
  (2227,'12-cs-G',27,'Máy tính và Khoa học dữ liệu','145–148','https://www.youtube.com/watch?v=5E0YIbGiHrU'),
  (2228,'12-cs-G',28,'Thực hành trải nghiệm trích rút thông tin và tri thức','149–154','https://www.youtube.com/watch?v=IVVMdX4kWR0'),
  (2229,'12-cs-G',29,'Mô phỏng trong giải quyết vấn đề','155–158','https://www.youtube.com/watch?v=Fs1GecPiQ2c'),
  (2230,'12-cs-G',30,'Ứng dụng mô phỏng trong giáo dục','159–163','https://www.youtube.com/watch?v=m3braVRt6Es');

-- Backfill without changing any version or writing to a legacy row. First
-- load identities, then classes, exam versions, rooms, and dependent rows.
do $$
declare source ict12_private.documents;
begin
  for source in
    select d.* from ict12_private.documents d
    join unnest(array['users','classes','exams','assignments','materials','progress','attempts','sessions','rate'])
      with ordinality ordering(collection,ord) on ordering.collection=d.collection order by ordering.ord,d.id
  loop
    perform ict12_private.sync_relational_row(source);
  end loop;

  if exists(
    select 1 from ict12_private.relational_mapping() m
    cross join lateral jsonb_array_elements(ict12_private.read_relational_records('list',m.collection,'','{}')) r(doc)
    full join ict12_private.documents d
      on d.collection=m.collection and d.id=r.doc->>'id'
    where (d.collection is null or d.collection in (select collection from ict12_private.relational_mapping()))
      and r.doc is distinct from (d.data || jsonb_build_object('_version',d.version))
  ) then
    raise exception 'Relational backfill differs from existing data';
  end if;
end;
$$;
notify pgrst,'reload schema';
commit;
