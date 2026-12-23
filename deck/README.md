# SawitPRO Deck (Smallholder + Plantation)

The page title, the cover and the PPTX file name follow what was analysed (e.g. "SawitPRO Deck · Farmer Acquisition").
One deck page for every analysis request: sales reviews, lead acquisition (CRM), stock forecasting and more. The
slides follow the files you upload: sales exports give the sales review, CRM exports the acquisition slides, and a
sales history with a price list adds the stock forecast. A farmer acquisition export (e.g. `farmer akusisi.csv`) makes it a
farmer acquisition review (Duta vs non-Duta).

An English deck in the SawitPRO template that turns weekly CRM and sales exports into a short, insight-led review.
It is an HTML page: upload any number of files, check the detected data type of each one, then click **Analyze**.
Parsing and analysis happen in the browser; data is not sent anywhere.

| Control | What it does |
|---|---|
| Upload files | Replaces the deck's data with one or many CSV, TSV, XLSX, XLS, ODS or JSON files (or drag and drop) and rebuilds the deck from them straight away. **+ Add files** in the data sources bar adds files to the current set instead |
| Data sources bar | Each file or lead-like sheet, with its row count, an include toggle, a data-type selector (CRM / Sales, auto-detected) and remove |
| Analyze | Rebuilds the deck after you change a data type, team, include toggle or the monthly target |
| Present | Full-screen slide mode (arrow keys, Esc) |
| Download PPTX | Editable 16:9 PowerPoint of the current deck. Bar charts are drawn from shapes and text boxes (no embedded chart workbooks), so they look the same in PowerPoint and Google Slides |
| Open in Google Slides | Uploads the PPTX to the viewer's Google Drive via the Google Drive connector (converted to Slides), with a manual-import fallback |

## Teams
Every file is assigned to a team, shown in the data sources bar and overridable per file:
an explicit choice, else the `pic_team` column (sales files with both teams are split row by row), else the CRM headers
(`Smallholders Team` vs `PIC (Plantation team)`), else the file name. With two teams the deck adds a combined executive
summary, a **Teams at a glance** comparison, a divider and full section per team, and merged next steps tagged by team.
With one team it is the single-team deck.

## Data types
- **CRM engagements**: one row per engagement (e.g. `Engagement ID`, `Smallholders Team`, `Engagement Type`, `Respon Pengguna`,
  `Alasan customer tidak tertarik`, `Detail Pembahasan`, `Sumber Lead`). Rows are classified by status: *Already order* = won;
  *Prospect* / *Mempertimbangkan* = still in play; *Cold - Tidak tertarik* = lost. Rejection and order exports can be
  separate files or one file.
- **Sales orders**: one row per order line (e.g. `main_order_no`, `pic_name`, `customer_phone`, `item_name`, `qty`, `gmv`,
  `customer_status`, `main_inv_status`). Lines are grouped into orders.
- CRM rows whose notes say "Closing …" count as wins even when the status was left at *Prospek* (flagged as a CRM clean-up).
- CRM wins are linked to sales orders by phone number (`08…` and `+62…` normalised), then an order number in the notes
  (`#B2C…`), then first name (spelling-tolerant: Muryanto = Muriyanto) + same PIC, then — for wins only — same PIC, value within 2% and
  order within 7 days. The success-story slide lists how each win was matched. Repeated engagement IDs are counted once.

## Slides (only the ones the data supports are shown)
Charts are drawn by `src/viz.js` once as geometry, rendered as SVG on the page and as plain shapes and text boxes in the
PPTX (no native charts, so Google Slides keeps every label). Chart types: column, line (Pareto), waffle, funnel,
100% stacked bars, heat matrix and horizontal bars. Categorical colours are checked for colour-blind separation.

1. Cover, executive summary, teams at a glance
2. Per team:
   - Success story: how wins happened (channel, source, lead type as 100% bars) and the orders behind them
   - Success story · what the wins are worth: average order of CRM wins vs orders with no CRM record, product mix of
     wins vs other orders, share of GMV, days to order, biggest win, new vs repeat, potential GMV vs actual
   - Sales · vs the week before (shown when the uploaded sales data covers two weeks, in one file or two):
     GMV, orders, average order and customers with the change, GMV by day of week for both weeks (line), a customer
     bridge (lost, returning and new customers as a waterfall) and what moved GMV by product type (diverging bars).
     The notes explain an increase or a drop: order count vs order size, products, customers, the effect of the
     largest order, and the biggest PIC and region swings; the next steps add a win-back or repeat action
   - Sales trend (shown when the sales exports cover two or more full months, e.g. a Jul–Sep export): three slides.
     GMV by month split into accounts that stopped ordering vs everyone else, GMV by week; a customer bridge from the
     first to the last month and the change by PIC and product category; orders by size band per month, the accounts
     that stopped ordering (anonymised, with PIC, product, region and last order), retention and orders not yet completed
     Plus: volume vs price (tonnes sold from pack sizes, GMV per kg, and a waterfall splitting the change into more kg,
     a cheaper product mix and price cuts per product); month by month (PIC and category heat matrices, new vs repeat
     customers, top-5 customer share, month-end timing, channels and new regions); and who to win back first (lapsed
     customers and repeat buyers per PIC, reorder interval, and CRM contact when a CRM export is uploaded)
   - Sales · what sold: GMV by product type and by product category (columns), units anchor, basket, price gaps
   - Sales · who bought and how: region (or customer role), average order by channel and customer type, sales PIC,
     unpaid, open and CRM-less orders
   - Sales · order size and timing: GMV by day, customer concentration (Pareto line with 80% mark), orders by size band
   - Sales · where to grow: product × region heat matrix, what buyers of the most-bought product also buy
     (cross-sell gap), open orders by age, entry product for new customers, regional product skew
   - Rejection reasons: every reason by status, heat matrix against the dimensions that best predict the reason
   - Rejection reasons · who to call back: waffle of every lead that didn't order (can be won back vs closed for now),
     reasons by contact outcome, signals from the notes, and a call-back plan per reason (what to do, when)
   - What separates winners: rate by the deciding dimension (columns) and cohort profile
   - Team performance: CRM funnel and PIC scorecard
   - Recoverable demand: leads still in play
3. Next steps and closing

## DO pipeline (CRM DO export)
A CRM export of DO (FFB supplier) leads, with `DO Name`, `Potensial FFB (Ton)` and `Mills terdekat` columns, is read as
**DO pipeline** and sets the deck. Slides: where the leads stand (status HOT / WARM / COLD with potential FFB, progress
stage with area), who and where (PIC, regency, nearest mill, lead source, customer type, FFB by PIC), and the lead list
with each lead's age and missing fields. Owner names, DO names and phone numbers are never shown. When the lead IDs run
far past the number of rows (e.g. DOOP-022 in a 1-row file) the deck flags the export as partial.

Findings for `CRM DO smallholder status.csv` (18 Oct 2026, the sample): 1 lead (DOOP-022, Sazali Wandana, Asahan,
Gapoktan / Kelompok Tani via canvassing), 50 ha and 200 t potential FFB near PGS, COLD at first outreach for 13 days;
distance to mill, current buyer, detail and closing date are empty.

## Farmer acquisition (Duta vs non-Duta)
When the export also has `user_role`, `jumlah_farm`, `total_area_hectare`, `province` and `regency` (e.g. `Farmer register for
weekly farmer.csv`) three slides are added: farmers vs estate owners (estate owner = the ESTATE_OWNER role; every other role, farmer & agent
included, is a farmer; who added a farm; median farm size), where users are (province and regency of the first farm), and users
above 100 ha (one slide per week, with each user's name and contact: phone, else email; one row per farm with its farm name from `detail_hectare` and `location`, with a note that
hectares are as entered by the user and not yet validated). In the committed sample, names, phones and emails are hashed. All
wording follows the direction of the change (rise or drop). With `last_sale_order_date` the role slide also counts new
users who have ordered.

Findings for 19–25 Oct 2026 (sample, data to 28 Oct): 1,626 users, +1,026 (+171%) on 12–18 Oct; 1,625 farmers and
1 estate owner; 11 under a Duta (0 the week before); Organic +927 (90% of the rise), 923 registrations on Sun 25 Oct alone;
34% added a farm; Riau 162, Kalimantan 70 → 141; 22 users above 100 ha (12 the week before); 2 of 1,626 have ordered.

A file with `akuisisi_type` / `minggu_register` / `join_date_farmer` columns is read as **Acquisition** and sets the whole
deck (other files are left out). Last week = the latest full registration week; a week still in progress (its data stops
before the Sunday, e.g. the week of 12 Oct with data to 14 Oct) is left out and the slide says so. Slides:
- **Duta vs non-Duta:** last week vs the week before (count, change, change %, share). Internal-team Dutas
  (`is_test_duta` = 1) and external Dutas are both Duta; the farmers-by-Duta table shows each Duta's user name without
  "Test", type, last week, the week before and all weeks. Slides use plain labels, not raw field names.
- **What moved the total:** waterfall by channel (`utm_source`) and the largest campaign moves (`campaign_name`, falling back to `utm_source_name`; Identified Campaigns only).
- **Weekly trend:** farmers per week by channel, and farmers per day last week vs the week before.
- **Channels in detail:** channel table with the 4-week average, campaign table, farmers without a phone number.

Findings for the week of 5–11 Oct 2026 (sample): 376 farmers, −103 (−22%) on 28 Sep – 4 Oct; non-Duta 372 (−99), under
Duta 4 (−4) from 3 internal-team Dutas (Rudi 2, Satria K 1, Sazali Wandana 1); 7 of the 8 Dutas with farmers in 7 weeks
are internal team. Organic −95 explains 92%
of the drop ("organic" campaign 111 → 47); GADN +10 and App-Register-Campaign-DG +36 grew. 28% of farmers have no phone.

With `total_sales_register_date`, a slide checks whether farmers who joined through Toko Keliling, a Duta or Purchase Masker bought on
the day they joined (Rp0 = acquired but no sale that day); Purchase Masker is shown the same way. A one-hour batch of registrations with no campaign is
flagged as a likely bulk sign-up or import.

The registration review is kept short: (1) last week at a glance (users acquired, farmers vs estate owners, change on
the week before and on the average of every earlier complete week, the weekly chart with the running week left out, and
the "Channels last week" table: last week, share and change vs the week before); (2) which channels worked and who bought
(buyers within 7 days, H+7 sales and Topaz share, users by day of last order, buyers by channel, items bought; the note there analyses those buyers, while the channel growth note sits under "Channels last week" on the overview; campaign
names from `campaign_name` only for a campaign with 100+ users in a week, any utm source; the note names the channels that added the most users and grew fastest, new
channels and the largest drops); (3) campaigns that worked and why, with a "Why it works" table of reasons and evidence, then a separate "Other channel and social media" slide (only Google Ads / Identified Campaigns campaigns with 100+ farmers last week and their ad groups, else the top utm sources; next to them the social media posts of last week and Other channel users per day, post days darker; earlier rule: campaign names only for Google Ads and Identified Campaigns, Other channel and Meta as one row each; with 20+
users a week; ad groups (`stslc_ad_group_name`) for campaigns with 100+ users; farm %, buyers and sales H+7; the note
names the volume engine and the ad group that brought buyers, what grew, volume without buyers, and Other channel with
the social media posts); (3b) Topaz seed from new accounts (Topaz H+7 per registration week, per new account, by source
and variant); (3c) LTV from `Median LTV Farmer - B2C.csv` (the weekly script adds it as a second source; it is an
average per registered farmer, not a median) against last week's first-7-day sales per new account; (3d) the weekly
trend by channel; (4) who bought within 7 days of joining (`total_sales_h7`, `total_sales_benih_h7` =
Topaz seed, `items_h7`; one row per buyer with name, channel, join date, last order date as H+n, amounts and items; names
appear only in the private build); then farmers vs estate owners,
locations, users above 100 ha and next steps. Utm source Organic is shown as "Other channel" (likely social media
activity); Injected User is a bulk add, not acquisition; Purchasing Topaz = joined without an ad and bought Topaz on the join day, labelled "Purchasing Topaz (bought Topaz on join day)". No executive summary and no Duta vs non-Duta breakdown. Social
media: `deck/src/organic-content.json` (date, platform, account, views) is read from origin/main by the weekly script;
a trailing comma is tolerated. When it has posts dated last week, the campaigns slide shows the top 3 accounts by views (best
post each, with the `activity` column, e.g. KOL or Participant Petani Juara) next to farmers per day, and the note says
social media might boost acquisition but without a UTM the number can't be traced; otherwise the table is left out.

## Weekly registration refresh (every Tuesday, 10:00 WIB)
A scheduled routine refreshes the farmer-registration review from `Farmer register for weekly farmer.csv` on `main`:
1. `python3 deck/tools/weekly_registrations.py <scratch dir>` (reads the file from the remote branch it was last uploaded
   to; join dates with or without a time are accepted): checks the file covers last week (Monday-Sunday before
   today, WIB). Exit 3 = not yet (stale file, nothing rebuilt), exit 2 = file missing (the `clean-old-csv` workflow on
   `main` deletes CSVs older than 7 days, so upload the new export before Tuesday). Exit 0 = it writes the hashed sample
   and rebuilds `deck/index.html` (committed), builds `<scratch dir>/index.html` from the real rows (published privately,
   never committed) and prints the reference numbers the deck must match.
2. `node deck/tools/export_pptx.js <scratch dir>/index.html <out.pptx>` (with `PW` and `LIBS` set) renders the deck,
   fails on page errors and saves the PPTX.
   The private build uses `DECK_MODE=registrations`: the published artifact is named "SawitPRO Farmer Acquisition Deck"
   (the sales review has its own artifact, "SawitPRO Sales Deck") and shows registrations only. It
   ignores files saved in the browser and turns away any upload that is not the farmer-register export.
3. The private build is published to the SawitPRO Deck artifact and the PPTX is sent to the user with a short summary.

## Stock forecast (sales history + price list)
Upload a sales history (e.g. `history sales Jan - Oct 2026 per 14 Oct.csv`) together with a price list (e.g.
`Price per 14 Oct 2026.csv`, detected as **Price list**; a title row above the headers is skipped). A **Monthly target
(Rp)** field appears in the data sources bar (Rp4B by default). With a price list the deck is a forecast deck: cover,
forecast executive summary, the slides below, forecast next steps and closing (no sales review or CRM slides):
- **Forecast · RpX a month**: GMV by month against the target, fertilizer tonnes by month with the plan, orders a
  month the target needs, method, price moves and data notes.
- **Forecast · stock plan by month and area**: Month | Area (province) | Stock required (MT, top 3 SKUs) | Target
  sales (IDR) | Description, for the 3 months after the data ends.
- **Forecast · stock plan by SKU**: MT per SKU and month, bags, average price per bag and main areas.

Method: only items sold by the kg; the target is split by each area's share of fertilizer GMV (Riau, Sumatera Utara,
Sumatera Selatan incl. Lampung, Jambi, Bengkulu), reduced by the non-fertilizer and shipping shares, and turned into kg
at today's price for each SKU and price tier (product_cat Pupuk = Reguler, Pupuk Grosir = Grosir, Toling = Toko
Keliling, Khusus Petani). The SKU mix comes from the same month last season when the history has it (Jan uses Jan–Feb),
else the last 4 months. Lines with no province take the customer's province from other orders, else the PIC's.
A long history is reviewed on its last 3 full months in the trend slides.

Findings for Rp4B a month (history to 13 Oct 2026, prices of 14 Oct): Nov 600 MT, Dec 600 MT, Jan 469 MT
(Riau 474 / 474 / 389, Sumatera Utara 112 / 112 / 63, Sumatera Selatan 15 / 15 / 17). Largest lines: KCL Canada Cap
Mahkota 447 MT and RP Mahkota Egypt 364 MT over 3 months. The best month so far is 394 t (Sep), so the plan is about
1.4–1.5× that; at the Jul–Oct average order (Rp27.8M) Rp4B needs about 138 fertilizer orders a month against 73 now.

## Comparing weeks
Upload the week-before sales export (same columns as `sales from last week.csv`) next to last week's, or one export
covering both weeks. Sales lines are grouped into Monday–Sunday weeks by order date: the latest week is analysed as
"last week" and the one before is the comparison. The same order line in two files counts once. Without a second week
the comparison slide is skipped and the upload bar suggests adding it.

## Two kinds of review
- **Weekly review** (default): the sales data ends part-way through a month, e.g. the last two weeks. The deck covers
  last week, compares it with the week before and, when a longer export is also uploaded, adds the trend slides.
- **Sales trend / decline review**: the sales data ends on a full month and covers two or more full months, e.g. a
  Jul–Sep export. The cover becomes “Sales Decline Review · <Team> Sales Jul–Sep” (or “Sales Trend Review” when GMV
  rose), the executive summary and next steps are about the change across the months, and the sales slides cover the
  whole period (“Sales Jul–Sep · …”). CRM exports are analysed on their own and labelled with their own dates
  (“CRM 5–9 Oct · …”), since they rarely cover the same months; their engagements are matched to buyers by phone to
  show whether the team is calling the customers it lost.

Months the data covers in full form the trend; a partial month is left out. The same order line in two files counts once.

## Files
- `index.html`: built deck, ready to open
- `src/deck.html`: page shell and styles; `src/analysis.js`: detection, cleaning, linking and analysis;
  `src/slides.js`: narrative and HTML slides; `src/app.js`: upload, Analyze flow, present mode;
  `src/export-pptx.js`: PPTX builder and Google Drive upload
- **Slide order in each team section is fixed:** sales vs the week before (then the other sales slides), success
  stories, rejection reasons (incl. customers chasing orders), then the rest (winners, team performance, recoverable
  demand). `teamSpecs` in `src/slides.js` sorts by kicker; new slides fall into place by their kicker prefix.
- **Price tiers** (`priceTiers` in `src/analysis.js`): sales by product_cat tier, cheapest to most expensive (Khusus Petani,
  Toling, Grosir, Retail), the same product's average price in each tier with a check when the order is inverted, and
  farmers who paid the Retail price. Slide "Sales last week · price tiers".
- **Rejection notes** (`reasonNotes`): per reason, what the "Detail Pembahasan" notes show (asked the price, price sent
  and no reply, template "catalogue sent" notes, HKP, shop buyers, waiting for Toling, shipping, pick-up, stock,
  documents, will decide later, TikTok comment, unreachable), products and quantities named, and a next step. Slide
  "Rejection reasons · what the notes say". "Belum ketertarikan yang jelas" is labelled "Still inquiring, no clear
  interest to buy now".
- `tools/make_sample.js`: rebuilds `src/sample-data.json` from CSV exports with the deck's own column detection,
  anonymising names and phones (`node deck/tools/make_sample.js file1.csv file2.csv ...`). `--real --out <file>` keeps
  them for the private published deck (`SAMPLE=<file> python3 deck/build.py`); that file is never committed.
- **Weekly sales routine:** every Monday 13:00 WIB a scheduled Claude session reads the six weekly exports on `main`
  (sales last two weeks, success story and rejection reasons, both teams), rebuilds the sample, updates the findings
  here, pushes to `claude/deck-slide-data-upload-c45lkx` and republishes "SawitPRO Sales Deck"
  (https://claude.ai/artifact/WFkx8cUiCoSgwT3Y5ooSEn), built with `TITLE="SawitPRO Sales Deck"`. The registration
  review keeps its own artifact ("SawitPRO Deck") and Tuesday routine.
- `src/sample-data.json`: the six weekly exports for 19–25 Oct (sales and CRM, both teams), with phone numbers and names replaced by anonymous tokens
- Built PPTX files, `audit.csv` and `DECISIONS.md` for the forecast, acquisition, DO pipeline and Jul–Sep reviews are on branch `claude/pensive-ritchie-9d38qh` under `deck/output/`
- `build.py`: run `python3 deck/build.py` to regenerate `index.html`

## Reading the CRM honestly
- **What a “win” is.** Rows marked as ordered are split into leads that were worked, sales logged at checkout (mobile
  shop or walk-in: “toko keliling”, “beli pupuk …”) and after-sales calls on orders already placed. Only worked leads
  count in the funnel, the PIC conversion note and “what separates winners”.
- **Order follow-ups.** Engagements where the customer asks about an existing order (“Menanyakan Status Pesanan”) are
  taken out of the rejection reasons and shown on a customer-service slide with the orders named, the issue read from
  the notes (past SLA, queue, delivery, documents, damaged goods) and first purchases.
- **Templated logging.** A PIC whose engagements all share one status, one reason and one location (or exactly the
  same count every day) with no notes is flagged; those rows are left out of the driver analysis and the call-back
  list, and the rejection slide says the real reasons are unknown.
- **Potential loss.** Leads who didn't order are valued from what they said they needed: the potential GMV logged in
  the CRM, a rupiah amount in the notes, sacks or tonnes in the notes, or the fertilizer need in kg, priced at this
  week's selling price per product (50 kg sacks). Leads who ordered this week (by phone) are left out. The value is
  grouped by reason, with stock-outs, slow delivery, price and payment terms marked as on our side, and shown on a
  “Rejection reasons · potential loss” slide with the biggest leads at stake and any competitor price in the notes.
- **Overdue prospects.** Prospects whose estimated closing date has passed by the end of the week become an action.

## Week of 19–25 Oct 2026 (sample data)
The sample is the six weekly exports for 19–25 Oct (sales last two weeks, rejection reasons and success stories for
both teams). Slides say "sales", never "GMV".
- Smallholder sales Rp515M (+37%), but one wholesale KCL order is 52% of it; without each week's largest order, −7%.
- Success stories: all 5 Smallholder stories are in sales (Rp82.2M, mobile-shop sales logged at checkout); 6 orders
  (Rp432M) have no CRM record. Plantation: 1 of 5 matched, PSEN-2153 is on the CRM but sales are not reflected yet,
  3 are prospects. Two identical Rp47.5M Topaz orders are flagged as a possible duplicate.
- Rejections: 218 of 284 Smallholder entries are TikTok live viewers (account name, no phone) and are left out. Of 58
  real leads, 2 logged Rp111M of potential sales and 5 stated ~35.5 t of need plus 300 Topaz seeds; the table shows
  the value or need exactly as logged. All 96 Plantation entries are one template with no potential or need.

## Findings for the week of 12–18 Oct 2026 (earlier sample)
The sample is the six exports in the repo for this week: Smallholder and Plantation sales (last two weeks), and the
rejection-reason and success-story CRM exports for both teams.

Smallholder
- Rp376M from 25 orders, up 77% from Rp212M: more orders (11 → 25); KCL / MOP +Rp123M, NPK +Rp107M. The largest order
  (Rp110M, a group purchase of NPK and urea in Bungo) is 29% of GMV; without each week's largest order GMV is still +49%.
- 19 “wins” in the CRM, but 14 are mobile-shop sales logged at checkout and 3 are after-sales calls; only 2 came from
  working a lead. Of 62 reached leads that showed interest, 2 ordered. TikTok: 38 leads, 0 orders, mostly price questions.
- Potential loss: Rp277M of named demand from 8 leads didn't convert; Rp230M of it on our side. Payment terms Rp119M
  (3 leads asked to pay in instalments, incl. 10 t of NPK Pak Tani) and stock-outs Rp111M (NPK Mahkota 13-6-27 10 t,
  AC Powder AKP, KCL Sasco). Price is not the blocker: one lead paid Rp450k a sack of KCL Mahkota elsewhere vs our
  Rp419k. 72 of 80 leads have no quantity logged, and 3 leads in the not-ordered export ordered anyway (Rp145M).
- 10 engagements were customers chasing 8 orders; 6 mention the SLA or a queue (Topaz seeds 30–40 days).
- Joko Prestiwo and Muhammad Abdul Wahab closed 4 orders (Rp59.8M) with no CRM entry; Rp67.7M is still unpaid.

Plantation
- Rp39.1M from 5 orders, up 50% from Rp26M on bigger orders (rock phosphate Rp17.2M).
- 76 of 78 “not interested” entries are templated (Devi Mariana Naibaho, exactly 10 ads leads a day, and Naya
  Huwaidah): one status, one reason, one location and no notes, so the ads and event results can't be judged.
- The 2 real wins are leaf and soil tests from Khoirul Huda's field visits in Jambi; 2 prospects (drone mapping
  Rp9.6M, leaf test Rp3.2M) are past their closing date. Eko Prastyo's 2 orders (Rp15.5M) have no CRM entry.

## Findings for Jul–Sep 2026 (earlier sample: sales decline review)
That sample was the two Smallholder exports in the repo: sales Jul–Sep (371 order lines, 237 orders) and the CRM
engagement export for the same months (850 engagements; the one dated 30 Jun is left out, so 849).
- GMV Rp2.41B → Rp1.64B → Rp2.25B (−7% Jul to Sep), August the low point (52 orders from 36 customers).
- Three wholesale fertilizer accounts of one PIC (Rp1.06B in Jul, 44% of the month) stopped ordering after 25 Jul,
  7 Aug and 27 Aug. All other customers grew 67% (Rp1.35B → Rp2.25B); Khusus Petani +Rp655M.
- Orders of Rp100M+ fell from 6 to 1; Rp20–100M orders rose from 16 to 38. Only 24 of 67 July customers ordered again.
- Volume vs price: 322t → 394t of fertilizer (+22%), but GMV per kg fell 26% (Rp7,422 → Rp5,526). The extra
  volume added Rp534M; a cheaper mix (rock phosphate 28% → 51% of kg) took Rp582M and price cuts Rp165M
  (Urea Nitrea −28%).
- Less concentrated: the top 5 customers were 58% of GMV in July and 32% in September.
- 62 customers bought in Jul–Aug but not in September (Rp3.1B), 19 of them repeat buyers (Rp2.22B). Customers reorder
  every 14 days (median). Of 18 customers who bought in both July and September, 14 spent more.
- Rp569M of September GMV is not completed yet (Rp311M only partially paid).
- CRM Jul–Sep: 27 of the 62 lapsed customers were contacted, none of the 3 stopped accounts. 767 of 849 engagements
  reached the lead (a logged call result or an on-site visit), 590 showed interest and 2 ordered. Joko Prestiwo (195 of
  195) and Edi Sutarsan (36 of 37) logged the same status and reason on nearly every engagement.
- Next steps are marked [DRAFT] with owner and date left to agree; see `output/DECISIONS.md` for every default used.
  accounts were contacted, and the PIC of those accounts logged no engagements.

## Findings for the week of 5–11 Oct 2026 (earlier weekly sample)
That sample was the five exports for that week: Smallholder sales (last 2 weeks), Smallholder CRM rejection reasons and
success story, Plantation sales (last 2 weeks) and the Plantation CRM closing log (“success story + additional data”).

Smallholder
- Rp212M from 11 orders, down 69% from Rp682M: fewer orders (20 → 11) and smaller ones (Rp34.1M → Rp19.3M average).
  19 customers from the week before didn't reorder (Rp673M); 9 new customers brought Rp182M. Rock phosphate −Rp201M, NPK −Rp144M.
- 7 CRM wins, 6 confirmed in sales (Rp99M, 47% of GMV). Wins lean on KCL / MOP (50% of win GMV vs 1% elsewhere).
  One closing names order #B2C25867 (Rp33.2M), which is not in the sales export (refund and adjustment noted).
- Lead source: TikTok 3 of 3 ordered, database 1 of 23. 29 of 41 leads who didn't order can still be won back.
- Joko Prestiwo and Simon Sutrado Simanjuntak closed 4 orders (Rp85.2M) with no CRM entry.

Plantation
- Rp16.5M from 4 orders, down 69% from Rp53.1M: same number of orders, much smaller (last week's Rp40.8M seed order did not repeat).
- The CRM closing log has 6 closings this week worth Rp95.2M, but only Rp16.5M (3 closings, all 4 orders) is in the sales
  export. #B2C25597, #B2C25819, #B2B2539 and #B2C25986 (Rp78.8M, including Rp56.6M of urea) are missing from it.
- Regions for plantation orders come from the closing log: Riau 81% of GMV.

## Reading a closing log without a header row
Exports whose first row is already data (dates, order numbers, amounts, attachments) get column names inferred from
their content. A row with only an order number and amount continues the closing above it. A closing that names an order
is placed in that order's week; other closings use their own date. Rows from other weeks are left out and counted on
the success-story slide.

Every registration slide: the title is the takeaway in one sentence; the yellow box has at most 2-3 short points (why it happened, so what / what to do) about the charts and tables on that slide.

Every yellow box says whether a result is good or bad (labels Good / Bad / Watch), not only the numbers. LTV slide: LTV
in GMV turned into profit with `ACQ_ROI` (2% of GMV) and set against `ACQ_CAC` (Rp3,000 per acquired farmer), both
constants at the top of `acqLtvSpec` in `deck/src/slides.js`; 3x LTV / CAC is treated as healthy. "Ordered" counts any
last order date (sale, Topaz/benih, Toko Keliling, masker).
Users above 50 ha: a slide after "where users are" with the count per week, by province and regency (no names), total
hectares and a Good/Bad verdict against the week before and the average week.
Topaz slide: "When they bought Topaz" shows days from joining to the latest Topaz order (last_benih_order_date): join day, H+1, H+2 ...
Overview KPIs: last week, change on the week before, change on the MEDIAN of the earlier complete weeks, and users with
50 ha or more. The "users with 50+ ha" slide uses >= 50 ha. The channels-and-buyers slide shows last week's social media
posts (else the 100+ campaigns card).
Social media: when last week has no posts in organic-content.json, the deck shows the most recent earlier week of posts (labelled with its week) on the overview note, the channels-and-buyers slide and the Other channel slide.
Overview slide: a "Social media, last 2 weeks" card lists every post of the week before and last week as bullets (account, platform, views, activity), most views first.
Overview social card: only posts above 10k views in the last 2 weeks (else the top 3); the rest are named in the yellow box; views are as of the "last checked" date in organic-content.json. No Injected User analysis in the overview box.

`query_farmer_meeting.sql` (repository root) is the query behind `Farmer register for weekly farmer.csv`: it sets the
utm source in stages (Google Ads, Meta, Injected User, Identified Campaigns / Organic, then Purchasing Topaz = Benih
order on the register day, Topaz = viewed a Topaz product in the app before registering, and overrides for Injected
Topaz from Toko Sawit (phone list), HKP Auction and Duta from Mandiri Program (duta lists)). The "Topaz" slide counts
the three Topaz sources per week: Topaz (visited Toko Sawit and viewed Topaz first, then registered), Purchasing Topaz
(joined and bought Topaz in the same week) and Injected Topaz from Toko Sawit (bought Topaz, never registered, injected
as a user), with what each bought.

**Inputs from 16 Dec 2026: three files only.** The weekly deck now reads only `Farmer register for weekly farmer.csv`,
`query_farmer_meeting.sql` (its query, for reference) and `Target for weekly farmer.csv` (`total_farmer`, `target`,
`gap_to_target`, `weekly_new_farmer_needed`; detected as role `target`, loaded as the extra source by the weekly
script). The LTV file and `organic-content.json` are no longer used: the weekly script builds with `NO_ORGANIC=1`, so the
LTV slide and the social media tables drop out, and the Other channel slide shows only users per day, noting that
these users have no UTM and that social media might boost them.
Overview (first slide): two target tables side by side: "Weekly acquisition vs target" (last week, weekly target, achievement,
WoW = % change on the week before with the users added or lost) and "Total registered users vs target" (total registered users, 52-week target, achievement), the stacked "Users per week, by channel" chart and "Channels last
week". The yellow box is a sentence analysis of the whole data, not Good/Bad labels: the pace against the weekly need
(years at this pace, growth needed), why the week fell (the channel with the biggest gap against its recent weeks, e.g.
"since Google Ads brought only 18 farmers against about 300 a week, total acquisition dropped"), what carried the week and
how many weeks in a row it has fallen. The box does not discuss injected users or "real acquisition".

Overview from 16 Dec 2026 (later): one target table only, "Weekly acquisition vs target" (last week, weekly target,
achievement, WoW), with the note "Target = gap to the 52-week target divided by 52 weeks"; the total registered users
table is not shown. The yellow box is three short points: why it fell or rose (the channel furthest from its average of
the 4 weeks before, plus the next biggest mover on the week before), what it means against the weekly target, and what
to do (when Google Ads dropped).

Social media is back (16 Dec 2026, later): `organic-content.json` is read again (no `NO_ORGANIC` in the weekly script).
On the overview there is no room for a third table, so the yellow box names the top 3 accounts by views (best post per
account) of the last 2 weeks, else of the newest week with posts, says they might help Other channel / organic, and
says when none were posted in the last 2 weeks. `spec.notesH` (viz.js) fixes the yellow box height on a slide.
Overview social media line: "Social media that might help Other channel / organic, per <last checked date>", then one
bullet per activity from the JSON (e.g. KOL, Participant Petani Juara) with up to 4 accounts and their views.
Social media line format (user's standing format): "Some top accounts on social media that might help Other channel /
organic that have been posted / live in the last 2 weeks, per <last checked date>:" then "• KOL: @a (35.2K views), @b
(32.3K views)", one bullet per activity, views in K. When no post is in the last 2 weeks, the header says so and names
the week of the latest posts instead.

22 Dec 2026 run: new utm source "Topaz from TYE" (81 users created on 16 Dec by data-mesocarp, like the injected sources,
no farm or order; not yet defined in query_farmer_meeting.sql) is treated as a bulk add (`isBulk`) and as a fourth Topaz
source. "Channels last week" shows at most 5 sources and folds the rest into "N smaller sources". The Topaz seed slide has
its own wording when no new account bought Topaz. The overview "What to do" also asks for new social posts with a UTM
when organic-content.json has none in the last 2 weeks.
22 Dec 2026, second upload: the weekly script tolerates two upload slips. (1) When "Target for weekly farmer.csv" on main
holds a farmer register export, it is used as the register (when its data or upload is newer) and the target numbers
come from that file's last version that starts with `total_farmer`. (2) A missing comma between two posts in
organic-content.json is added when reading. The TYE batch may be named "Topaz from TYE" or "Injected Topaz from TYE".
The Other channel slide says "no lift" when users per day after the posts are below the days before.
Slide 3 (after the overview), "Channels breakdown and successful content format": the "Users per week, by channel" chart
(`acqWeeklyChart`, shared with the overview), "Channels last week", the social media posts of the last 2 weeks (else the
latest week) and "Which content format works": all posts in organic-content.json up to last week grouped by `activity`,
with posts, views, views per post and the best post; the yellow box names the leading channel and the format with the
most views per post.
Slide 3 now holds only "Users per week, by channel", "Channels last week" and the social media posts (last 2 weeks,
else the latest; date, account, activity, platform, views); the content-format table was removed at the user's request.
Yellow boxes are narrative (user request, 23 Dec): `acqNarr(Q,topic)` gives each acquisition slide the big picture
from `acqFacts` (weeks with Google Ads ≥100 users vs after: users, Other channel, buyers H+7, Topaz buyers, 50+ ha,
farm completion, social posts per week) instead of "X last week vs Y the week before" lines; a slide falls back to its
own notes when that pattern is not in the data.
