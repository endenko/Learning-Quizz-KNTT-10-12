-- The primary teacher keeps the existing write permissions. Additional
-- teaching staff may read progress and published reports for this class.
begin;
lock table ict12_private.documents in share row exclusive mode;

create table ict12_private.phan_cong_lop (
  ma_lop text references ict12_private.lop_hoc on delete cascade,
  ma_gv text references ict12_private.giao_vien,
  loai text not null check (loai in ('primary','report')),
  primary key(ma_lop,ma_gv)
);
create unique index phan_cong_lop_mot_gv_chinh on ict12_private.phan_cong_lop(ma_lop) where loai='primary';
create index phan_cong_lop_gv_idx on ict12_private.phan_cong_lop(ma_gv);
alter table ict12_private.phan_cong_lop enable row level security;
revoke all on ict12_private.phan_cong_lop from public,anon,authenticated;

create function ict12_private.sync_class_staff(p_class text,p_doc jsonb)
returns void language plpgsql set search_path='' as $$
begin
  delete from ict12_private.phan_cong_lop where ma_lop=p_class;
  insert into ict12_private.phan_cong_lop(ma_lop,ma_gv,loai)
  select p_class,g.ma_gv,case when g.ma_gv=p_doc->>'ownerId' then 'primary' else 'report' end
  from ict12_private.giao_vien g
  where g.ma_gv=p_doc->>'ownerId' or
    (jsonb_typeof(p_doc->'reportViewerIds')='array' and p_doc->'reportViewerIds' ? g.ma_gv);
end;
$$;
create function ict12_private.sync_class_staff_document()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform ict12_private.sync_class_staff(new.id,new.data);
  return new;
end;
$$;
revoke all on function ict12_private.sync_class_staff(text,jsonb),
  ict12_private.sync_class_staff_document() from public,anon,authenticated;

create trigger zz_sync_class_staff after insert or update of data on ict12_private.documents
for each row when (new.collection='classes')
execute function ict12_private.sync_class_staff_document();

do $$
declare row_class ict12_private.documents;
begin
  for row_class in select * from ict12_private.documents where collection='classes'
  loop
    perform ict12_private.sync_class_staff(row_class.id,row_class.data);
  end loop;
end;
$$;
commit;
