# Pocket Health Support API

This repository contains the Supabase database migration and Edge Function for anonymous support threads and nested replies. GitHub integration deploys the contents of `supabase/` from the `main` branch.

The iOS app uses Supabase anonymous accounts for ownership controls. The Edge Function returns only `isOwner` and `isOP`; it never exposes author IDs.

Before launching a public community, enable anonymous sign-ins and CAPTCHA in Supabase Auth, and add moderation/reporting and rate limits.
