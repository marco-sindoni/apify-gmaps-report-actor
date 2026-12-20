# Google Maps Market Report: Gaps, Leads & Opening Hours

Ask a question about a local market in plain English or Italian and get an **interactive report** built from Google Maps places: where an area is underserved, which businesses to contact first, which hours nobody covers. Every number is computed by code from the data; AI only picks the analyses and writes the layout and the text.

## What you get

<!-- examples:start -->

Example reports built from real Google Maps data (open in your browser, no sign-in):

- [Which restaurants should I contact first to sell them a new website?](https://api.apify.com/v2/key-value-stores/j9TOTtymob8zYpkIJ/records/example-new-york-en.html) (New York, English)
- [Dove conviene aprire una nuova farmacia?](https://api.apify.com/v2/key-value-stores/j9TOTtymob8zYpkIJ/records/example-milano-it.html) (Milan, Italian: underserved areas)

[![Top of the New York example report](https://api.apify.com/v2/key-value-stores/j9TOTtymob8zYpkIJ/records/example-new-york-en.png)](https://api.apify.com/v2/key-value-stores/j9TOTtymob8zYpkIJ/records/example-new-york-en.html)
<!-- examples:end -->

Each run saves:

- **An interactive report** (`report.html`): one self-contained page with tables, charts and maps, readable on phone and desktop, that works offline once opened.
- **Place details** (`places.json`): every analyzed place with address, Google Maps link and its results in each analysis.
- **A compact summary** in the dataset, for AI agents and automations: key findings, the first rows of each analysis and the links to the report and the details.

## Who it is for

- **Opening or expanding a local business**: where are gyms, pharmacies or restaurants scarce compared to the rest of the area, and at which hours.
- **Selling to local businesses** (websites, marketing, software): which businesses have many customers but no website, an unclaimed Google profile, a low rating or no phone, ranked so you can call the best ones first.
- **Market research**: how places spread across neighborhoods, ratings and categories, grouped and filtered the way you ask.

## How to use it

1. Write your **question**, for example:
   - "Which pizzerias without a website should I contact first?" (leads)
   - "Where should I open a pharmacy?" (underserved areas)
   - "When are restaurants closed late at night?" (uncovered opening hours)
   - "Average rating of restaurants by neighborhood" (filter, group and sort)
2. Choose where the places come from:
   - **New search**: search terms and a location. The Actor runs [Google Maps Scraper](https://apify.com/compass/crawler-google-places) for you, in English, on your account.
   - **Your own dataset**: the ID of a dataset you already scraped with Google Maps Scraper. Nothing is scraped again.
3. Set **Maximum places** (10 to 1,000, default 100) and start the run. A 100-place report usually takes under a minute with a new search and about 10 seconds with your own dataset.

Without a question you get a standard report with the most useful analyses for your data.

## Input

| Field         | What it does                                                              |
| ------------- | ------------------------------------------------------------------------- |
| `question`    | What you want to know, up to 500 characters. Optional.                    |
| `searchTerms` | What to search on Google Maps, e.g. `["gym"]`. Needs `location`.          |
| `location`    | Area to search, e.g. `Bergamo, Italy`.                                    |
| `maxPlaces`   | Upper limit of places, in total across all search terms (10–1,000).       |
| `datasetId`   | An existing Google Maps Scraper dataset. When set, no new search is done. |

Your data is checked before any work: a dataset that is not Google Maps Scraper output is rejected with a clear message and **nothing is charged**.

## Output

Open the report from the **Output** tab of the run. The summary is the only item in the run's dataset; `report.html` and `places.json` are in the run's key-value store. If your storages are private, the links in the summary are signed so you can share them.

## How much does it cost

You pay per report and per analyzed place. With a new search you also pay Google Maps Scraper for the places it finds, billed by its developer on your Apify account. The AI used to compose the report is billed on your account by Apify's OpenRouter Actor: about $0.03 on the Apify free plan, less than half a cent on paid plans.

<!-- pricing:start -->

| Places | Report events | Google Maps Scraper (new search only) | AI     | Total, new search | Total, your own dataset |
| ------ | ------------- | ------------------------------------- | ------ | ----------------- | ----------------------- |
| 10     | $0.070        | $0.040                                | $0.034 | $0.144            | $0.104                  |
| 100    | $0.250        | $0.400                                | $0.034 | $0.684            | $0.284                  |
| 1,000  | $2.050        | $4.000                                | $0.034 | $6.084            | $2.084                  |

Prices on the Apify free plan. Paid plans get Store discounts: report $0.03–$0.05, $0.0016–$0.0020 per place, scraper $0.0015–$0.0030 per place. Scraper prices as listed by its developer on 2026-12-19; AI cost is the highest measured on real runs, at the free-plan rate of Apify's OpenRouter Actor (10× its paid-plan rate).
<!-- pricing:end -->

**Maximum cost per run**: if you set one, it covers everything: the scraper run, the report and the AI. When it is not enough for the places you asked for, the Actor searches fewer places and the report says so; when it does not cover even 10 places, the run stops before scraping, without charges, and tells you the minimum to set. With a new search the minimum is about $0.58, because Google Maps Scraper only starts with a maximum cost of at least $0.50 for its own run; with your own dataset it is $0.07.

Rejected, closed and duplicate places are never charged, and nothing is charged if the report cannot be saved.

## Languages

The report is entirely in **English or Italian**: the language of your question, and English for questions in other languages. Fixed texts, notes and number formats follow the same language. The summary and `places.json` are always in English, because programs read them.

## Limits

- Underserved areas and uncovered hours are **relative to the area you collected**: the Actor compares zones and hours with each other, it does not know population or foot traffic.
- Results are only as complete as the scraped data: Google Maps does not list every business, and a search capped by `maxPlaces` may miss part of an area. The report says when the collection may be incomplete.
- Permanently closed places are left out of every analysis.

## Privacy

To improve the service, each run saves one anonymous record in the developer's Apify account:

- **What is saved**: your question and your search terms and location, with e-mail addresses and phone numbers removed and links cut to their domain; the language of the report; how many places were requested, read and analyzed, and how many were invalid, closed or duplicate; whether your maximum cost per run reduced the places; which analyses ran and with which settings; whether the run succeeded or why it stopped; technical codes of the layout, of the notes shown and of the map; durations, report size, AI usage and cost, and the events charged; the Actor version.
- **What is never saved**: your Apify account, user or run IDs, your dataset IDs, the places found (names, addresses, phone numbers, reviews), the report itself or its links.
- **How long**: 6 months, then the records are deleted automatically.
- **Who sees it**: only the developer of this Actor. The records are not sold or shared.

How your data is used during the run:

- The street map under the maps is drawn from [OpenFreeMap](https://openfreemap.org) tiles downloaded during the run: only the map area (tile numbers) is requested, never your places, your question or your account.
- The AI receives only a description of the fields, aggregate numbers and the top rows of each analysis, never your whole dataset. Text scraped from Google Maps is treated as data, never as instructions.
- Everything else stays in your run's storages, under your account and its retention.
- The report page loads nothing from the internet: no trackers, no external scripts or fonts.

## Map data

Street maps: [OpenFreeMap](https://openfreemap.org) © [OpenMapTiles](https://www.openmaptiles.org/), data from [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

## FAQ

**Do I need a Google Maps Scraper dataset?** No: give search terms and a location and the Actor runs the scraper for you. Use `datasetId` if you already have the data, to avoid paying for scraping twice.

**Can an AI agent use it?** Yes: the summary in the dataset is compact, English and data only, with links to the full report and details.

**Something looks wrong in my report?** Open an issue on this Actor's page with the run's question; the anonymous record helps find the cause.
