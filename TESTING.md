# Testing

Run `npm test` for domain tests and `npm run build` for TypeScript and production compilation.

Current automated checks cover integer-paise totals, weighted-average costing, sale-time cost capture, insufficient-stock rejection, duplicate idempotency keys, the sample figures and linked return/restock calculations. The browser and hosted Supabase workflows still need end-to-end testing once a browser target and a test project are available.

After configuring a Supabase test project and applying both migrations, manually verify email sign-up and confirmation, sign-in, password reset, shop onboarding, cloud persistence after refresh, sign-out, and denied access when a second account tries another store ID. The repo currently has no automated Supabase integration test environment.

Manual acceptance checklist:

- Load the labelled sample store; verify 45 purchased units, ₹25,750 purchase spend, ₹1,700 revenue, ₹1,200 product cost, ₹500 gross profit and remaining counts 20/13/9.
- Clear the sample data and reload; verify the blank state persists.
- Add a product, record purchase, refresh, and verify stock and average cost persist.
- Record a sale, verify stock deduction and gross profit.
- Try selling more than available stock; verify no transaction or stock change is saved.
- Check mobile navigation, text fallback, speech-unavailable handling and the confirmation step.
