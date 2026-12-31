# How the visitor choices name a plan

The box on `/pricing` asks "How many visitors a month?" and names a plan. One choice per plan limit, made from `PLAN_SETTINGS` (`VISITOR_CHOICES` in `lib/traffic-estimate.ts`). "Not sure" is Free: it counts the real views and emails before the banner stops.

## One banner view per visitor
Plans are sold by banner views, but people know their visitors. The assumption is `VIEWS_PER_VISITOR` = 1. Worked out in December 2026:

- A view counts when the banner is shown to someone who hasn't chosen yet.
- About 2 pages a visit: the middle of 901 US government domains on [analytics.usa.gov](https://analytics.usa.gov/data/).
- The banner shows on about half of page views. About half of visits are by people who came before ([Contentsquare](https://contentsquare.com/blog/digital-experience-benchmark-statistics-2026/): 53%), and in [a study of 80,000 visitors](https://arxiv.org/abs/1909.02638) 3% to 55% made a choice, depending on the banner. Half is a judgement, not a measurement.

That is 1 view a visit. People know their visitors, not their visits, so we count one visit per visitor. That is a judgement too: someone who comes back without having chosen sees the banner again, so a site with many regulars can need the next plan up. Someone who chose the first time adds nothing later.
