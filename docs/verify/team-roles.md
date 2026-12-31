# Team roles

## What exists
- A workspace member is an owner, admin, editor or viewer. What each may do is `TEAM_PERMISSIONS` in `types/index.ts`: viewers view, editors also edit, admins and owners also delete.
- Your own banner is always yours to change, whatever your role in the workspace you have open.
- A teammate's banner: `getBannerForChange` in `lib/banner-access.ts` checks the role in the open workspace. It reads the role from the database, because a session can carry an old one.
- Saved privacy policies follow the same roles. Whoever made a policy can always change it.
- The developer API (`/api/v1/developer/*`) only reaches the key owner's own banners.
- The open workspace, role and plan in a session are read from the database on every request (`getSessionWorkspace` in `lib/team-permissions.ts`, called from the jwt callback in `lib/auth.ts`). Routes can use `session.user.currentTeamId` and `userRole` as they are. Someone who doesn't belong to the stored workspace works in their own.
- To look up a workspace outside a session, use `getWorkspace`: it answers for owners and current members only.
- Tests: `npx vitest run app/api/banners app/api/privacy-policy lib/workspace-session.test.ts`

## How a user gets there
Dashboard, workspace switcher, open a shared workspace. The banner list shows everyone's banners.

## How to drive it
Use a local or fake database, never the live one.
1. As a viewer: the banners show. Switching a teammate's banner off, saving it in the builder and deleting it each show a message about view-only access. The row doesn't change.
2. As an editor: switching and saving work. Deleting shows a message.
3. As an owner or admin: everything works.
4. As a viewer, on a banner you made: everything works.
5. Change the role in the database without signing in again: the next save follows the new role.
6. Change someone's membership in the database without signing in again: their next page follows it.

## What usually lies
- Some accounts have no `currentTeamId` in the database. Their session keeps the workspace they signed in to, so an empty value doesn't mean no workspace.
- If the database can't answer, people stay signed in but have no workspace until it can.
- The dashboard still shows the buttons to viewers. The server says no, and the page shows its message.
