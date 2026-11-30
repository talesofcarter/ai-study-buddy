# Delete from apps/web/src
- components/generator/GeneratorDrawer.tsx   (replaced by GeneratorForm.tsx)
- components/generator/GeneratorIdle.tsx     (replaced by the form / LockedNotice)
- components/layout/StorageWarning.tsx       (replaced by SyncWarning.tsx)
- hooks/useUser.ts                           (replaced by context/SessionProvider + hooks/useSession)
- lib/id.ts                                  (ids are created by the server now)

# Replace / add: copy the files in this archive over apps/web/src, then
- add apps/api (new)
- add apps/web/.env.example -> .env.local
