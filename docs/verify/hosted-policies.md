# Hosted privacy policies

## What exists
- A saved and published policy shows at `/p/<name>/privacy-policy`, or `/p/<name>/politique-de-confidentialite` in French.
- Policies are HTML from our generator, which people can edit in the dashboard.
- `cleanPolicyHtml` in `lib/privacy-policy/clean-html.ts` (the sanitize-html package) keeps a fixed list of tags, attributes and styles. It runs when a policy is saved, when the dashboard loads one, and when the page is shown. So older policies are covered without changing the database.
- The structured data on the page goes through `jsonForScript`.
- Tests: `npx vitest run lib/privacy-policy app/p app/api/privacy-policy`

## How a user gets there
Dashboard, Privacy Policy, New, save, publish, open the hosted link.

## How to drive it
Use a local or fake database, never the live one.
1. Save and publish a policy in each language. The page has every heading, list, link and the cookie table, looking the same as in the dashboard.
2. Edit it, paste formatted text from a document, save. Bold, colours, lists and tables stay.
3. A policy with a tag that isn't on the list: the rest of the policy shows, without that tag.

## What usually lies
- When the generator gets a new tag, class or style, add it to `clean-html.ts` too. The test compares every law and language before and after cleaning, and fails if something is lost.
