-- First create the person under Authentication > Users. Then change the email and role and run this.
-- role is 'editor' (can add) or 'reviewer' (can add and verify).
insert into public.members (user_id, role)
select id, 'reviewer' from auth.users where email = 'you@example.com'
on conflict (user_id) do update set role = excluded.role;
