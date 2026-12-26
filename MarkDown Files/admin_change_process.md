# How to add, remove and change admins

Admins are managed only in the Supabase dashboard. The website has no sign-up or "add admin" button, so nobody can make themselves an admin from the website.

An admin needs **two things**:

1. **A login:** an email and password in Supabase Authentication.
2. **A row in the `admins` table:** this gives the login permission to change the website.

A login without that row is refused.

> Supabase sometimes renames its menus. If a button looks different, look for the closest match.

## One-time setup

This has already been done for the current project. Use these steps only to set up a new one.

### 1. Create the project
1. Sign in at [supabase.com](https://supabase.com), preferably with a club email.
2. Create a new project. Save the database password somewhere safe.

### 2. Create the tables
1. Open **SQL Editor** and start a new query.
2. Paste everything from `admin-page/supabase/schema.sql` and click **Run**.
3. Open **Table Editor** and check that `admins`, `site_settings`, `questions` and `quizzes` exist.

When `schema.sql` changes, run the whole file again the same way. It is safe to repeat and keeps existing data.

### 3. Turn off public sign-up
1. Open **Authentication**, then **Sign In / Providers**.
2. Turn off **Allow new users to sign up** and save.

You can still add users yourself from the dashboard.

### 4. Connect the website
1. In the project's API settings, copy the **Project URL** and the **publishable** key (starts with `sb_publishable_`).
2. In the top folder (the one containing `main-website` and `admin-page`), create a file named `.env.local`. Both projects read it:

   ```text
   VITE_SUPABASE_URL=your project URL
   VITE_SUPABASE_PUBLISHABLE_KEY=your publishable key
   VITE_MAIN_SITE_URL=http://127.0.0.1:4208/
   ```

3. Restart the website and admin page if they are running.

**Never put the secret key (`sb_secret_...`) or `service_role` key here.** Those keys bypass all protection. Git already ignores `.env.local`, so it will not be uploaded.

When the site is hosted, add the same settings to the hosting service for both projects. Set `VITE_MAIN_SITE_URL` to the real website address; the admin page uses it for its "View main website" link.

## Add an admin

### Step 1: create the login
1. Open **Authentication**, then **Users**.
2. Click **Add user**, then **Create new user**.
3. Enter the person's email and a strong password.
4. Tick **Auto Confirm User** and create the user.

### Step 2: give admin access
Open **SQL Editor**, change the name and email, then click **Run**:

```sql
insert into public.admins (user_id, name)
select id, 'Full Name'
from auth.users
where email = lower('person@example.com')
returning user_id, name;
```

One row should appear in the result. **If no row appears, the email does not match**; check Step 1.

A "duplicate key" error means the person is already an admin.

### Step 3: check it
Send the person the secret page address and password privately, using separate messages. Ask them to log in.

## See all admins

```sql
select a.name, u.email, a.created_at
from public.admins a
join auth.users u on u.id = a.user_id
order by a.created_at;
```

## Remove an admin

```sql
delete from public.admins
where user_id = (
  select id from auth.users where email = lower('person@example.com')
)
returning name;
```

They immediately lose permission to make changes, even if the page is still open. If they no longer need the login, also delete them under **Authentication**, then **Users**.

Before removing someone, make sure another admin or dashboard owner still has access.

## Replace an admin

1. Add the new admin and confirm that they can log in.
2. Remove the old admin.
3. If the old admin could open the Supabase dashboard, remove them from the Supabase organisation too. **Dashboard access is more powerful than website admin access.**

## Change a password

Phase 1 has no "Forgot password" button. To set a new password, run this in the SQL Editor:

```sql
update auth.users
set encrypted_password = extensions.crypt('NEW-STRONG-PASSWORD', extensions.gen_salt('bf'))
where email = lower('person@example.com')
returning email;
```

One row should appear. Then clear the query so the password does not stay in the editor.

## Problems

| Message | What to check |
| --- | --- |
| "Email or password is incorrect." | Check the spelling, and that the user exists and is confirmed under Authentication. |
| "This account does not have admin access." | Step 2 is missing. Add the person to `admins`. |
| "Supabase is not set up yet" | Check `.env.local`, then restart the website. |
| Connection error | The free project may be paused. Open the Supabase dashboard and resume it. |
