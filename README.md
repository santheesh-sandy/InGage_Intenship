# Internship: website and automatic job fetcher

Lists open internships and fresher jobs in India. Nothing needs to be run by hand.

1. Every Friday at about 9:00 AM IST, GitHub runs `fetch-jobs.mjs` and saves the new list here.
2. Vercel sees the change and updates the website.
3. The website also reads the Google Sheet each time it is opened, so edits there show up by themselves.

| File | What it does |
| --- | --- |
| `fetch-jobs.mjs` | Collects the openings |
| `companies.json` | The company job boards it reads |
| `.github/workflows/fetch-jobs.yml` | The Friday schedule |
| `site/` | The website |
| `site/openings.csv` | Every opening collected that is open now. Opens in Excel or Google Sheets |
| `site/data.js` | The same list, plus a backup of the Google Sheet, for the website |
| `update-log.csv` | What each run added and closed, and any source that failed |
| `preview.mjs`, `vercel.json` | Runs the site on a computer; tells Vercel where the site is |

## Run it now

On GitHub, open **Actions > Fetch jobs > Run workflow**. It takes about a minute.
To change the schedule, edit the `cron` line in `fetch-jobs.yml`. The time is in UTC, 5:30 behind India.

## What each run does

- Adds new openings. The same role, company and location is listed once.
- Removes an opening after its last date, or when the company takes it down.
- Keeps a source's openings for up to 30 days if it can't be read, and names it in `update-log.csv`.
- If most sources fail, changes nothing. GitHub emails the person who last changed the schedule.
- Notes in `update-log.csv` when the Ministry of External Affairs changes its internship notices.

## Sources

| Source | Collected? | Why |
| --- | --- | --- |
| Unstop | Internships, and jobs marked for freshers | Its robots file allows the public listing address. Its terms page could not be read, so check with Unstop before relying on it |
| Company job boards | Internships, and titles such as graduate, trainee or fresher | Published for this: Greenhouse, Lever, Ashby, SmartRecruiters |
| MEA | Notice changes only | It runs one programme, not a list of openings |
| AICTE | Link only | Listings load from an address its robots file blocks |
| Internshala | Link only | Its robots file blocks the internship detail and search pages |
| LinkedIn, Indeed | Link only | Both forbid automated collection without written permission |

Openings from the link-only sites can be added by hand to the Google Sheet.

## Adding a company

Open a job on its careers page and look at the link, then add the name to `companies.json`:

| Link contains | Add the name to |
| --- | --- |
| `greenhouse.io/<name>/jobs/` | `greenhouse` |
| `jobs.lever.co/<name>/` | `lever` |
| `jobs.ashbyhq.com/<name>/` | `ashby` |
| `jobs.smartrecruiters.com/<name>/` | `smartrecruiters` |

## Google Sheet

- The site shows the **Internships**, **Fresher Jobs** and **Make Feed** tabs. Keep the tab and column names.
- Keep the sheet shared as "Anyone with the link: Viewer".
- **Check before sharing** and **Where I found it** are shown to students, so keep the wording suitable.
- To see the collected list in the sheet too, add a tab called **Active Internships** and put this in cell A1:
  `=IMPORTDATA("https://ingageintenship.vercel.app/openings.csv")`

## Limits

- An opening was there at the last check. Nobody has checked the employer or the offer.
- Many companies don't publish pay. The field shown is guessed from the role title.

To see the site on this computer, run `node preview.mjs` and open http://localhost:5190.
