# CORTIS CITY RUN — Stitch UX + Supabase Auth (V4)

## Run locally (Windows)
1. Extract the zip into `D:\CORTISRUN` (back up the previous folder first).
2. Copy your working Supabase **Project URL** and **publishable key** into `js/supabase-config.js` (the release includes placeholders). **Never use secret/service_role keys in browser files.**
3. Keep your Supabase email-confirmation and URL configuration for `http://localhost:5500/auth.html` (Site URL/redirect allow-list as appropriate).
4. Use CMD: `cd /d D:\CORTISRUN` then `py -m http.server 5500`.
5. Open `http://localhost:5500` and test registration, email confirmation, login, username, Choose Runner, Play.

## Pages
- `index.html`: Home from Stitch aesthetic, links to real auth gate and useful pages.
- `auth.html`: sign up, login, email verification/resend, reset, onboarding username (Supabase Auth).
- `character.html`: five selectable chibi members; **verified account and profile required**.
- `game.html`: preserves existing Phaser 3 gameplay; verifies Supabase session again on direct visits.
- `how-to-play.html`, `profile.html`, `leaderboard.html`: player information and rankings.

## Important limits
- The existing gameplay is a prototype. It does NOT send scores to the leaderboard. Sending arbitrary client scores would make cheating trivial. The `high_scores` table is **read-only** from this release; to enable writing, develop a trusted server-side score validation endpoint and RLS policy.
- Weekly leaderboard needs verified weekly aggregates on the backend and currently shows an honest not-yet-available message.
- Profile totals show only verified sessions; if no RLS access exists, an informative message is shown.
- Browser navigation checks are a UX barrier, not proof of game integrity. All ranked writes must be server verified.
- Home uses the existing supplied hero art `assets/backgrounds/home-hero.png`. All original character and background assets are preserved.
- Stitch screens are prototypes, not live Supabase logic. V4 implements a matching look with functional auth while retaining the Phaser runner.
- If you have edited the old code locally since V3, merge changes carefully instead of blindly overwriting.

## V5: bg_game.webp + Gameplay HUD
- Gameplay now uses `assets/backgrounds/bg_game.webp` as one scrolling City → Desert → Night panorama. Older panoramas are retained for easy rollback.
- The illustration is resized proportionally to 540px height; character ground stays at y=467. No alpha blending between images.
- When the single illustration loops back to its beginning, a visible join may still be noticeable because the supplied image is not engineered to be perfectly seamless. For a fully invisible loop the panorama must be edited at both edges or provided as seamless source art.
- Basic dark score/coins/zone HUD and Pause/Resume modal added. Game Over scores remain local-only, **not submitted to Supabase**.
- Protect your working `js/supabase-config.js` when copying this release. Browser keys must be publishable only.
