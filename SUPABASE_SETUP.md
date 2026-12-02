# Supabase Support API setup

The GitHub connection deploys this repository’s `supabase/` directory when changes are committed and pushed to `main`.

1. In Supabase Dashboard → Authentication → Providers, enable **Anonymous sign-ins**. Enable CAPTCHA before release.
2. In the GitHub integration settings, set **Working directory** to `.`.
3. Push the repository’s `main` branch.
4. Confirm the deployment run applies `20261202140000_support_threads.sql` and deploys `support-api`.

Never place the service-role key in the iOS app. It is already available only to the Edge Function at runtime.
