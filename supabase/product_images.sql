-- Run once on existing deployments to enable admin product-image uploads.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins can upload product images" on storage.objects;
create policy "Admins can upload product images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admins can view product images" on storage.objects;
create policy "Admins can view product images" on storage.objects
  for select to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admins can replace product images" on storage.objects;
create policy "Admins can replace product images" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

create or replace function public.admin_set_shop_item_image(p_id uuid, p_image text)
returns void language plpgsql security definer
set search_path = public
as $$
begin
  if not is_admin() then raise exception 'Only admins can do this' using errcode = '42501'; end if;
  if p_id is null then raise exception 'Choose a cut first'; end if;
  if p_image is not null and length(btrim(p_image)) > 2048 then raise exception 'Image URL is too long'; end if;

  update shop_items
     set image = nullif(btrim(p_image), ''), updated_at = now()
   where id = p_id;
  if not found then raise exception 'That cut no longer exists'; end if;
end
$$;

revoke execute on function public.admin_set_shop_item_image(uuid, text) from public, anon;
grant execute on function public.admin_set_shop_item_image(uuid, text) to authenticated;
