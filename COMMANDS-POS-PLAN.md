# Commands to Complete POS Plan

Run these in your project root (`e:\projects\cavo-next`) in order.

## 1. Apply database schema (Order.paidAt, paidByStaffId)

Create and apply the migration:

```bash
npx prisma migrate dev --name add_order_paid_fields
```

This creates the migration file and updates your database. It also runs `prisma generate` automatically.

---

## 2. If you only need to regenerate the client (e.g. after pulling schema changes)

If you already ran the migration elsewhere or only changed the schema without migrating:

```bash
npx prisma generate
```

---

## 3. Start the app (if not already running)

```bash
npm run dev
```

---

## Summary

| Step | Command |
|------|--------|
| Migrate DB + generate client | `npx prisma migrate dev --name add_order_paid_fields` |
| Regenerate client only | `npx prisma generate` |
| Run dev server | `npm run dev` |

**Minimum to run:** Step 1, then Step 3.
