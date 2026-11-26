<p align="center">
  <img src="extension/icons/icon128.png" width="96" height="96" alt="X-Omni Radar logo">
</p>

<h1 align="center">X-Omni Radar — Viral Post Monitor</h1>

<p align="center">
  <strong>A free Chrome extension that finds rising posts on X / Twitter. Compare hourly post activity, jump to the original post and keep useful ideas for later.</strong><br>
  Built by <a href="https://founderomni.com/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=x-omni-radar">FounderOmni</a>, the growth hub for founders.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/egjbkppkfeobhbdbpkdkjbgknpdlafop"><img alt="Chrome Web Store" src="https://img.shields.io/chrome-web-store/v/egjbkppkfeobhbdbpkdkjbgknpdlafop?label=Chrome%20Web%20Store&amp;logo=googlechrome&amp;logoColor=white&amp;color=1f6f43"></a>
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-1f6f43">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-1f6f43"></a>
  <img alt="10 languages" src="https://img.shields.io/badge/languages-10-1f6f43">
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/egjbkppkfeobhbdbpkdkjbgknpdlafop"><strong>Add to Chrome — it's free</strong></a>
  ·
  <a href="https://founderomni.com/extensions/x-omni-radar/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=x-omni-radar">Product page</a>
  ·
  <a href="https://founderomni.com/privacy/#x-omni-radar">Privacy</a>
</p>

![X-Omni Radar: find the posts worth your time](docs/images/banner.png)

## What it does

X-Omni Radar adds a compact floating panel to X. It ranks the posts already loaded on your page, so you can spot what is taking off, filter out noise and save ideas. Everything runs in your browser, and the core tools need no account.

**Find posts worth your attention**

- Rank loaded posts by average views per hour.
- Compare recent observed growth when repeated exact view counts are available.
- Scan Normal, Trending and Viral activity indicators.
- Click a ranking row to scroll to and highlight the original post. A separate arrow opens the post details.

**Filter your timeline**

- Start from editable discovery presets such as *Rising Now* and *Small Account Discovery*.
- Filter by keywords, post age, language, media and available author-follower data.
- Limit posts per author, mark posts as read and hide read items.
- Save up to 20 named filter presets.
- Find reply opportunities based on observed age, views and reply counts.

**Keep useful ideas**

- Save up to 300 posts with tags and notes. Search, export (CSV, Markdown, JSON), back up and restore your library.
- Saved content stays in this Chrome profile and does not sync to the cloud.

**Watch topics as you browse**

- Create account or keyword rules and review matches in a local alert inbox.
- Desktop notifications are optional and off by default.

**A flexible workspace**

- Move, resize, collapse or hide the panel. Light and dark themes.
- Ten interface languages: English, Simplified Chinese, Traditional Chinese, Spanish, Brazilian Portuguese, French, German, Japanese, Korean and Italian.

## Screenshots

| Hourly ranking | Filters and presets |
| --- | --- |
| ![Hourly ranking](docs/images/01-hourly-ranking.png) | ![Filters and presets](docs/images/02-filters-and-presets.png) |
| **Saved ideas** | **Watch rules and alerts** |
| ![Saved ideas](docs/images/03-saved-ideas.png) | ![Watch rules and alert inbox](docs/images/04-watchlist-alerts.png) |
| **Dark theme** | |
| ![Dark theme with Founder Spotlight](docs/images/05-spotlight-dark.png) | |

Screenshots use illustrative sample posts and accounts.

## Install

**From the Chrome Web Store (recommended)**

[Install X-Omni Radar](https://chromewebstore.google.com/detail/egjbkppkfeobhbdbpkdkjbgknpdlafop). It updates automatically.

**From source**

1. Clone this repository: `git clone https://github.com/FounderOmni/x-omni-radar.git`
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the `extension/` folder.
4. Open [x.com](https://x.com). The Radar panel appears on your timeline.

Requires Chrome 120 or later.

## How the numbers work

- **Average views per hour** = total views ÷ hours since posting.
- **Recent growth** needs at least two exact view counts taken some time apart.
- These are observations of posts already loaded in your pages. They do not predict future reach, and missing data stays unknown.

## Permissions and why they are needed

| Permission | Why |
| --- | --- |
| Content scripts on `x.com` and `twitter.com` | Read public posts and engagement counts that X has already loaded, to rank, filter and locate them. Compose, messages and chat pages are excluded; login, settings and other private routes are skipped at runtime. |
| `storage` | Keep settings, filter presets, saved ideas, notes, watch rules and the alert inbox in this Chrome profile. |
| Optional `notifications` | Off by default. Shows desktop alerts for your watch rules only after you turn them on. |
| `https://api.founderomni.com/*` | Fetch approved public Founder Spotlight cards and send short-lived impression and click receipts. |

X-Omni Radar does not request history, cookies, `webRequest`, `scripting` or identity permissions. It never posts, likes, replies or follows on your behalf, and it makes no extra requests to X. A small page-context observer reads the timeline responses X already fetched for your page.

## Privacy

- Timeline processing, saved posts, notes, filters and watch rules stay on your device.
- Core discovery tools need no FounderOmni account.
- Founder Spotlight is an optional, hideable community placement. It retrieves public cards and sends limited event receipts. It never receives your X timeline, saved ideas, notes, watch rules, login or cookies.
- No remote code. All JavaScript and translations ship inside the extension.

Full details: [PRIVACY.md](PRIVACY.md) and the [FounderOmni privacy policy](https://founderomni.com/privacy/#x-omni-radar).

## Development

```sh
git clone https://github.com/FounderOmni/x-omni-radar.git
cd x-omni-radar
npm test          # 100+ unit tests, Node.js 20 or later, no dependencies to install
```

```
extension/          Manifest V3 extension (load this folder unpacked)
  content.js        floating panel on X pages
  network.js        passive page-context observer for timeline responses X already loaded
  core.js           ranking, growth and activity math
  discovery.js      filters, presets and reply opportunities
  workspace-*.js    saved ideas, notes and watch rules
  spotlight-*.js    Founder Spotlight cards
  _locales/         Chrome store strings in 10 languages
  demo/             local preview pages with sample data
tests/              Node test runner unit tests
docs/images/        screenshots
```

Bug reports and pull requests are welcome. X changes its pages often, so reports about broken features are especially helpful. For product support, email support@founderomni.com.

## About FounderOmni

<a href="https://founderomni.com/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=x-omni-radar"><img src="https://founderomni.com/assets/founderomni-beaver-corporate-v2-512.png" width="64" align="left" alt="FounderOmni logo"></a>

**[FounderOmni](https://founderomni.com/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) — one growth hub, built for founders.** From idea to launch, from launch to growth. Pay less, get more done.

<br clear="left">

X-Omni Radar helps you find what to post about. **[Omni Social](https://founderomni.com/social/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar)** helps you publish it: plan and schedule posts across 12 channels from one place. The rest of the workspace:

| Product | What it does |
| --- | --- |
| [Omni Web Analytics](https://founderomni.com/web-analytics/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) | Understand traffic and visitor journeys. |
| [Omni SEO & GEO](https://founderomni.com/seo-geo/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) | Track SEO and AI visibility. |
| [Omni Social](https://founderomni.com/social/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) | Plan and publish across 12 channels. |
| [Omni Email](https://founderomni.com/email/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) | Campaigns, subscribers and automations. |
| [Omni Forms](https://founderomni.com/forms/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) | Build forms and collect responses. |
| [Omni Schedule](https://founderomni.com/schedule/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) | Share availability and book meetings. |
| [Omni Sign](https://founderomni.com/sign/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) | Prepare, send and sign agreements. |
| [Omni Links](https://founderomni.com/links/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) | Create trackable links and QR codes. |
| [Omni Affiliates](https://founderomni.com/affiliates/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) | Run partner programs and commissions. |

**Free for founders:** [Founder Spotlight](https://founderomni.com/spotlight/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) (free promotion for founders and what they're building) · [Showcase](https://founderomni.com/showcase/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) · [110 free website tools](https://founderomni.com/tools/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) · [Resources](https://founderomni.com/resources/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) · [Blog](https://founderomni.com/blog/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar)

**Also from FounderOmni:** [Omni PageCheck](https://github.com/FounderOmni/omni-pagecheck), a free Chrome extension for SEO and GEO page audits.

👉 **[Try FounderOmni free](https://founderomni.com/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar)** · [Pricing](https://founderomni.com/pricing/?utm_source=github&utm_medium=referral&utm_campaign=x-omni-radar) · [X](https://x.com/FounderOmni) · [LinkedIn](https://www.linkedin.com/company/founderomni/) · [YouTube](https://www.youtube.com/@FounderOmni)

## License

The source code is released under the [MIT License](LICENSE).

The FounderOmni and X-Omni Radar names and logos are trademarks of FounderOmni and are not covered by the MIT License. The X letterform in the logo refers to the X platform the tool works with.

X-Omni Radar is an independent FounderOmni product. It is not affiliated with or endorsed by X Corp. Changes to the X website may affect feature availability.
