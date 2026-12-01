# Database Setup (Supabase PostgreSQL)

1. Create a new project in [Supabase](https://supabase.com/).
2. Open the **SQL Editor** and run `database/schema.sql`.
3. Copy your project credentials into `backend/.env` (never commit `.env` or expose `SUPABASE_SERVICE_ROLE_KEY` in the website or mobile app):
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_JWT_SECRET`
4. Create an initial Admin user in **Authentication -> Users**, then insert a matching row into `public.users` with `role = 'admin'` and `can_register_signals = true`.
