# Team roles

## What exists
- A workspace member is an owner, admin, editor or viewer. What each may do is `TEAM_PERMISSIONS` in `types/index.ts`: viewers view, editors also edit, admins and owners also delete.
- Your own banner is always yours to change, whatever your role in the workspace you have open.
- A teammate's banner: `getBannerForChange` in `lib/banner-access.ts` checks the role in the open workspace. It reads the role from the database, because a session can carry an old one.
- Saved privacy policies follow the same roles. Whoever made a policy can always change it.
- The developer API (`/api/v1/developer/*`) only reaches the key owner's own banners.
- Tests: `npx vitest run app/api/banners app/api/privacy-policy`

## How a user gets there
Dashboard, workspace switcher, open a shared workspace. The banner list shows everyone's banners.

## How to drive it
Use a local or fake database, never the live one.
1. As a viewer: the banners show. Switching a teammate's banner off, saving it in the builder and deleting it each show a message about view-only access. The row doesn't change.
2. As an editor: switching and saving work. Deleting shows a message.
3. As an owner or admin: everything works.
4. As a viewer, on a banner you made: everything works.
5. Change the role in the database without signing in again: the next save follows the new role.

## What usually lies
- The dashboard still shows the buttons to viewers. The server says no, and the page shows its message.
