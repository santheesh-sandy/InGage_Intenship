# Internship: website and weekly pipeline

A standalone project. It uses no code, login or server from any other project.

| Part | What it does |
| --- | --- |
| `Code.gs` | Runs in Google Sheets every Friday morning and fills the **Active Internships** tab |
| `site/` | The website. It reads the Google Sheet each time a page opens |

## Set up the weekly pipeline (once)

1. Open the Google Sheet and go to **Extensions > Apps Script**.
2. If there is already code there, keep it and add a new script file. Paste in everything from `Code.gs` and save.
3. Choose `fetchInternships` in the toolbar, click **Run**, and approve Google's permission prompt.
4. Check the new **Active Internships** and **Update Log** tabs. Your other tabs are not touched.
5. Choose `createFridayTrigger` and click **Run** once. It then runs every Friday at about 9:00 AM IST.
   Google can start it up to 15 minutes early or late.

If you ran the earlier version, you can delete its **Auto Internships** tab.

## What each run does

- Reads Unstop's public listings and the job boards of the companies in `COMPANIES`.
- Adds internships that are new. A repeat is skipped by its listing ID, and by role + company + location,
  so the same job from two sources is added once.
- Marks a row `Closed` after its last date, or when the company takes the listing down.
- Leaves rows alone if their source could not be read that week, and names it in **Update Log**.
- Writes a note in **Update Log** if the Ministry of External Affairs changes its internship notices.
- If every source fails, changes nothing and marks the run as failed.

You can add columns to the right of **Status**. Keep the first twelve in order, and don't edit **ID**.

## Sources

| Source | Collected? | Why |
| --- | --- | --- |
| Company job boards | Yes | Published for this: Greenhouse, Lever, Ashby, SmartRecruiters |
| Unstop | Yes | Its robots file allows the public listing address. Its terms page could not be read, so check with Unstop before relying on it |
| MEA | Notice changes only | It runs one programme, not a list of openings |
| AICTE | Link only | Listings load from an address its robots file blocks |
| Internshala | Link only | Its robots file blocks the internship detail and search pages |
| LinkedIn, Indeed | Link only | Both forbid automated collection without written permission |

You can still add openings from the link-only sites by hand to the **Internships** tab.

## Adding a company

Open a job on its careers page and look at the link, then add the name to `COMPANIES` in `Code.gs`:

| Link contains | Add the name to |
| --- | --- |
| `greenhouse.io/<name>/jobs/` | `greenhouse` |
| `jobs.lever.co/<name>/` | `lever` |
| `jobs.ashbyhq.com/<name>/` | `ashby` |
| `jobs.smartrecruiters.com/<name>/` | `smartrecruiters` |

## Limits

- `Open` means the listing was there at the last check. Nobody has checked the employer or the offer.
- Many companies don't publish a stipend, so that column can be blank.
- **Domain** is guessed from the role title.

## The website

- Shows the **Internships**, **Fresher Jobs** and **Active Internships** tabs, plus internships in **Make Feed**
  that aren't already listed.
- Hides an opening after its **Last date**.
- Shows students the **Check before sharing** and **Where I found it** columns, so keep the wording suitable.
- Needs the sheet to stay shared as "Anyone with the link: Viewer", with the same tab and column names.
- Shows `site/saved-copy.js` if the sheet can't be reached. Refresh it now and then with
  `node update-saved-copy.mjs`.

To see it on this computer, run `node preview.mjs` and open http://localhost:5190.
To change the name, edit the page titles and the header link in the `site` HTML files, and the title in `site/js/opening.js`.
To publish it, upload everything inside `site` to any web host.
