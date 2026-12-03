-- 002_storage.sql: Storage bucket'ları ve politikaları — 001_initial_schema.sql'den sonra çalışır.

-- ---------------------------------------------------------------------
-- 14. STORAGE (yalnızca Supabase ortamında; storage şeması yoksa atlanır)
-- ---------------------------------------------------------------------
do $storage$
begin
  if not exists (select 1 from pg_namespace where nspname = 'storage') then
    raise notice 'storage schema yok, storage politikaları atlandı';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('checkin-screenshots', 'checkin-screenshots', false, 5242880, array['image/jpeg','image/png','image/webp']),
         ('campaign-reports',    'campaign-reports',    false, 20971520, array['application/pdf']),
         ('retest-evidence',     'retest-evidence',     false, 5242880, array['image/jpeg','image/png','application/pdf'])
  on conflict (id) do nothing;

  -- Yol: {tester_id}/{assignment_id}/{day}.jpg
  execute $p$
    create policy "screenshots_tester_upload" on storage.objects for insert to authenticated
    with check (
      bucket_id = 'checkin-screenshots'
      and (storage.foldername(name))[1] = auth.uid()::text
      and exists (select 1 from public.campaign_assignments a
                   where a.id::text = (storage.foldername(name))[2]
                     and a.tester_id = auth.uid() and a.status = 'active')
    )$p$;

  execute $p$
    create policy "screenshots_read" on storage.objects for select to authenticated
    using (
      bucket_id = 'checkin-screenshots' and (
        (storage.foldername(name))[1] = auth.uid()::text
        or public.is_admin()
        or exists (select 1 from public.campaign_assignments a
                     join public.test_campaigns c on c.id = a.campaign_id
                    where a.id::text = (storage.foldername(name))[2]
                      and c.publisher_id = auth.uid())
      )
    )$p$;

  -- Yol: {campaign_id}/report.pdf — Edge Function (service_role) yazar
  execute $p$
    create policy "reports_read" on storage.objects for select to authenticated
    using (
      bucket_id = 'campaign-reports' and (
        public.is_admin()
        or exists (select 1 from public.test_campaigns c
                    where c.id::text = (storage.foldername(name))[1] and c.publisher_id = auth.uid())
      )
    )$p$;

  -- Yol: {publisher_id}/{campaign_id}/...
  execute $p$
    create policy "evidence_upload" on storage.objects for insert to authenticated
    with check (bucket_id = 'retest-evidence' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  execute $p$
    create policy "evidence_read" on storage.objects for select to authenticated
    using (bucket_id = 'retest-evidence'
           and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()))$p$;
end
$storage$;
