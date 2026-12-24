# My Expenses

A simple offline-first expense manager (HTML, CSS, vanilla JavaScript). No backend:
data is stored on your device (localStorage) and works fully offline as an installable app (PWA).

Features
- Any number of accounts (default: Cash and Bank). Home, History and Summary show all accounts
  together or one selected account.
- Internal transfers (between your own accounts) move the balances but are never counted as
  income or expense. External transfers (to someone else) count as expense.
- Summary tabs: Overview, Income, Expense, External, Internal
- Tap an old transaction to turn it into an internal or external transfer
- Income / expense tracking with custom categories
- Monthly and date-range summaries with category breakdown
- Light / dark theme
- Backup and restore (JSON), month-end notifications
- Bank (BOC) SMS capture: messages wait in an inbox until you pick the account and category.
  Automatic with an iPhone shortcut and your own Google Apps Script (see BANK-SMS-SETUP.md),
  or paste messages by hand. Without a sync link nothing leaves your device.

- Six-month income / expense chart, searchable history grouped by day

Releasing: raise the version number in sw.js and the ?v= numbers in index.html together.

Files
- index.html  app shell
- styles.css  styles
- app.js      app logic
- core.js     helpers shared with the service worker
- sw.js       offline cache + notifications
- bank-inbox.gs  Google Apps Script inbox for bank SMS (optional)
