-- 1) First create the admin account in Supabase Dashboard > Authentication > Users.
-- 2) Replace the email below with the exact email used for that account.
-- 3) Run this query in Supabase SQL Editor.
insert into public.exam_admins (user_id)
select id from auth.users where lower(email) = lower('YOUR_ADMIN_EMAIL@example.com')
on conflict (user_id) do nothing;

-- To verify the admin was added:
select u.email, a.created_at
from public.exam_admins a
join auth.users u on u.id = a.user_id;
