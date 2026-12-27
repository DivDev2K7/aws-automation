# How admin access works

People log in with **Google only**. There are no passwords. On every request the server looks the person up again:

| Role | Where it is kept | What they can do |
| --- | --- | --- |
| Admin | `role = 'admin'` in the club's `users` table | Everything |
| Editorial | The Studio's own `studio_editors` table | Blog only |
| Member | The club's `users` table | Cannot log in to the Studio |

Inactive or removed members are refused, whatever their role. The Studio only ever **reads** the club's table.

## Change a role

- **Editorial:** log in as an admin, open **Members**, and choose Editorial or Member next to the person.
- **Admin, or adding and removing members:** use the member page on the club site. It takes effect in the Studio at once.

## Set up

1. Copy `.env.example` to `.env.local` in the top folder.
2. `MEMBERS_DATABASE_URL`: the link to the club's main database. Ask the tech head. Reading `users` is enough.
3. `STUDIO_DATABASE_URL`: the link to the Studio's own Neon database. Run `admin-page/server/schema.sql` there once (and run it once more after updates, such as adding `site_traffic`).
4. `GOOGLE_CLIENT_ID`: in Google Cloud, make an OAuth client of type **Web application**. Under **Authorised JavaScript origins** add `http://localhost` and `http://localhost:4209`. The client secret is not needed.
5. `SESSION_SECRET`: at least 32 random characters. Changing it logs everyone out.
6. Run `npm run dev` in `admin-page/` and open `http://localhost:4209/studio-k7m4p9x2q8.html`. Use `localhost`, not `127.0.0.1`, or Google refuses the login.

When hosted on https, also set `STUDIO_HTTPS=1`, add the real address to the Google client, and rewrite `/journal-live/:path*`, `/gallery-live/:path*`, `/events-live/:path*`, and `/traffic-live/:path*` to the Studio's address.

**Database links contain passwords.** Never put them in chat, a screenshot or Git, and never give them a name starting with `VITE_`, which would send them to every visitor.

## Problems

| Message | What to check |
| --- | --- |
| "The Studio is not set up yet" | The settings it names are empty in `.env.local`. |
| "This account does not have access to the Studio" | The person is not an active admin or editorial member. |
| "Could not reach the database" | The internet connection, and that both database links are right. |
| "The database refused this" | The club database has not allowed reading `users`. |
| Google says the origin is not allowed | Step 4: the address must match exactly. New clients can take a few minutes. |
