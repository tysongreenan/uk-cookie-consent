# Where the traffic check's numbers come from

The box on `/pricing` looks a domain up in our own copy of a public list and names a plan. For a site that isn't in it, it [asks for the visitors a month](#not-in-the-list). The list only says how busy a site is compared with others, in seven groups. This is how each group got a typical number of banner views. Worked out in December 2026. The numbers live in `TYPICAL_VIEWS` in `lib/traffic-estimate.ts`.

## The list
[Chrome UX Report](https://developer.chrome.com/docs/crux/methodology) by Google, CC BY 4.0: free to use, also commercially, with credit. The credit is at the bottom of `/pricing`. We take the [monthly copy](https://github.com/zakird/crux-top-lists) of the million busiest sites, ranked by page loads in Chrome. `scripts/update-busy-sites.mjs` turns it into hashes. Names that host other people's sites come from the [public suffix list](https://publicsuffix.org), a short list in the script, and every name with 20 or more listed addresses. So a shop on `name.myshopify.com` doesn't get Shopify's size.

## Page views in each group
Two sources publish real numbers for sites in every size. We matched each site to its group and took the middle one.

| Group | Wikimedia sites, November 2026 | US government sites, 30 days | US, corrected | Both together |
|---|---|---|---|---|
| 1,000 | 431 million (11 sites) | 154 million (5) | 123 million | 230 million |
| 5,000 | 46 million (10) | 79 million (11) | 63 million | 54 million |
| 10,000 | 21 million (8) | 19.5 million (11) | 15.6 million | 18 million |
| 50,000 | 5.3 million (23) | 11.7 million (39) | 9.3 million | 7.0 million |
| 100,000 | 3.9 million (15) | 5.6 million (53) | 4.5 million | 4.2 million |
| 500,000 | 0.85 million (38) | 1.0 million (221) | 0.81 million | 0.83 million |
| 1 million | not collected | 0.37 million (213) | 0.29 million | 0.29 million |

- [Wikimedia page views API](https://wikimedia.org/api/rest_v1/), people only, desktop and mobile web.
- [analytics.usa.gov](https://analytics.usa.gov/data/), the 10,000 busiest hosts.
- US correction: Chrome has 56% of page views in the US and 70% worldwide ([StatCounter](https://gs.statcounter.com/browser-market-share), November 2026). An American site with the same Chrome traffic therefore has more page views in total, so its number is multiplied by 0.8.
- Both together: the two multiplied, then the square root, because the sizes differ by multiples.

## From page views to banner views
A view counts when the banner is shown to someone who hasn't chosen yet. We use half of page views.

- US government sites have about 2 pages a visit (middle of 901 domains). About half of visits are by people who came before ([Contentsquare](https://contentsquare.com/blog/digital-experience-benchmark-statistics-2026/): 53%).
- In [a study of 80,000 visitors](https://arxiv.org/abs/1909.02638), 3% to 55% made a choice, depending on the banner. At 55%, a first visit shows the banner on 1.45 of 2 pages and a later visit on 0.9 of 2: 58% of page views. With fewer choosing, it's more.
- We go a little under that, to half. This last step is a judgement, not a measurement: some browsers block banners, and today's banners get more answers than the ones in that study from 2019.

| Group | Half | Used | Plan |
|---|---|---|---|
| 1,000 | 115 million | 115 million, shown as "over 6 million" | Business, 6 million |
| 5,000 | 27 million | 27 million, shown as "over 6 million" | Business, 6 million |
| 10,000 | 9 million | 9 million, shown as "over 6 million" | Business, 6 million |
| 50,000 | 3.5 million | 3.5 million | Business, 6 million |
| 100,000 | 2.1 million | 2 million | Business, 6 million |
| 500,000 | 415,000 | 400,000 | Business, 1 million |
| 1 million | 147,000 | 150,000 | Pro |

The plan is the smallest one that includes the number. The three busiest groups are over every plan, so they get the largest, and the box says "is the closest".

## Not in the list
Most sites aren't, and then we know nothing about them, not even that they exist. So the box says we have no numbers for that site and asks for the visitors a month. It asks the same when the check itself fails, and "Pick visitors" goes there straight away.

One choice per plan limit, made from `PLAN_SETTINGS` (`VISITOR_CHOICES` in `lib/traffic-estimate.ts`). "Not sure" is Free: it counts the real views and emails before the banner stops.

**The assumption: one banner view per visitor** (`VIEWS_PER_VISITOR`). About 2 pages a visit, with the banner on about half of them, both from the section above, is 1 view a visit. People know their visitors, not their visits, so we count one visit per visitor. That is a judgement: someone who comes back without having chosen sees the banner again, so a site with many regulars can need the next plan up. Someone who chose the first time adds nothing later.

## How often it is right
Checked against the same published numbers, so this flatters it a bit. "Right" means the smallest plan that includes half of the site's real page views.

| Group | Sites | Right | When wrong |
|---|---|---|---|
| 1,000 to 10,000 | 54 | 98% | |
| 50,000 | 60 | 92% | |
| 100,000 | 67 | 78% | mostly the smaller Business size |
| 500,000 | 271 | 47% | Pro and the larger Business size, about equally |
| 1 million | 209 | 64% | mostly Business |
