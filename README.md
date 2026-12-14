# Thai order

One group order from Pie-Nong-Thai, decided on your phone.

1. **In?** Someone starts an order with a cut-off time. Everyone says in or pass.
2. **Food.** Pick by menu number. Every dish shows its number, English name and Thai name.
3. **Order.** See who ordered what and what each person owes. When the order closes, one person
   claims the call and gets a phone script: numbers first, with the Thai names and Dutch protein
   words the restaurant uses.

## Run it

```bash
npm install
cp .env.example .env.local   # set DATABASE_URL
npm run db:push
npm run dev
```

Upgrading a database from the old SvelteKit app: run `npm run db:drop-legacy` (dry run), then
`npm run db:drop-legacy -- --yes`, then `npm run db:push`. Users and sessions are kept, so existing
accounts still sign in; the venue, event, attendance and food-order tables are dropped.

See CLAUDE.md for architecture, local Postgres setup and conventions.
