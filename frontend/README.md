# savannah2

I'm building the staff-facing admin system for a core banking platform serving SACCOs and microfinance institutions in Kenya. The backend runs on Apache Fineract (Mifos X) for the core ledger — savings, share capital, loans, accounting — self-hosted on Hetzner behind Cloudflare. I've built a custom Go service that bridges Fineract to M-Pesa for B2C payouts (loan disbursements, withdrawals), since Fineract has no local Kenyan mobile money integration out of the box. The frontend never talks to Fineract directly — everything routes through my own Go API layer, which is also where authentication, role permissions, and maker-checker approval logic live. This is real software for a regulated financial institution, not a demo or a portfolio piece. Every design and interaction decision should reflect that.

What "looks like a million-dollar enterprise product" actually means

Don't reach for decoration — reach for restraint and precision. The things that make software read as expensive: generous, consistent whitespace using a real spacing scale (not random padding); one accent color (the deep forest green) used sparingly and intentionally, not splashed everywhere; a clear typographic hierarchy built from weight and scale, not just bold-vs-not-bold; perfectly consistent corner radii and shadow depth across every card and component, system-wide; real empty states, loading states, and error states designed on purpose for every screen, not skipped; consistent currency formatting (KES with thousand separators, consistent decimals) and consistent status-color meaning everywhere — red always means risk or failure, green always means healthy or complete, amber always means pending, with zero exceptions across the whole app. No stock illustrations, no mascots, no generic SaaS gradients, no emoji in the UI. One consistent icon set throughout (Lucide is fine). Tables handling real data density gracefully through alignment and hierarchy, not by shrinking everything to fit.

Visual Identity

Deep forest green (#0F3D2E-ish) as the primary brand color — active nav states, primary buttons, one dark "anchor" stat card per dashboard. Warm off-white/cream background (#F5F4F0). White cards, subtle shadow, 16–20px radius. Clean modern grotesk sans-serif (Inter), large bold figures for monetary values, small uppercase tracked labels for section headers. Soft green/red/amber badges for status. Fixed left sidebar: logo + collapse control, "MAIN MENU" section, divider, "OTHERS"/admin section. Top bar: welcome message with staff name + role badge, search, notifications, avatar.

Pages — Full Spec

1. Dashboard Welcome header: staff name + role badge (Teller / Loan Officer / Branch Manager / Admin) + institution name. Stat cards: Total Deposits, Active Loan Portfolio, Portfolio at Risk (PAR%, color-coded), Active Members (with monthly delta). Dark anchor card: Total Assets Under Management. Donut chart: loan portfolio by product. Bar chart: disbursements vs collections by period. Pending Approvals card/table: maker-checker queue with initiator, action, amount, Approve/Reject.

2. Members Table: name, member number, KYC status (Verified/Pending/Flagged), phone, share capital balance (separate from savings), linked accounts count, linked loans count, joined date. Detail view: full relationship — accounts, loans, guarantor commitments, next of kin, document status. New member onboarding flow with KYC capture.

3. Accounts Table with explicit type badge per row: Savings, Share Capital, Fixed Deposit, Junior/Target Savings. Balance, account number, member name, status, interest rate. New account opening flow tied to a member and product type.

4. Loans Pipeline stage indicator per loan: Applied → Committee Review → Approved (Pending Disbursement) → Disbursed → Active → Arrears → Closed. Principal, outstanding balance, days overdue (red highlight if applicable). Detail view: guarantors (member, pledged amount, status), repayment schedule, linked savings account used for eligibility. Multi-step application flow: applicant → product/amount → guarantors → review/submit.

5. Loan & Savings Products (admin configuration) List of products (e.g. Development Loan, Emergency Loan, School Fees Loan, Regular Savings, Fixed Deposit) each with interest rate, term, eligibility rules (e.g. borrow up to 3x savings), min/max amount. Create/edit product flow.

6. Transactions Table: date/time, description, account, category, amount, status pill (Completed/Failed/Pending), search + date range filter, export per row.

7. Disbursements & Payouts M-Pesa B2C status timeline per transaction: Initiated → Sent to M-Pesa → Confirmed/Failed, with retry indicator for failed payouts. Covers loan disbursements and member withdrawals.

8. Cards List of issued cards: masked card number, linked member, linked account, status (Active/Frozen/Blocked), expiry. Issue new (virtual) card flow linked to a member's account. Freeze/unfreeze/block actions per card. Recent card transaction feed per card.

9. Dividends Annual dividend declaration flow: set dividend rate on share capital and interest rebate on deposits, preview affected members and total payout, confirm and batch-post. History of past declarations.

10. Reports SASRA regulatory report exports, plus core financial statements: trial balance, balance sheet, income statement, by date range.

11. Pending Approvals (can be a full page, not just a dashboard widget) Full maker-checker queue: every action awaiting second sign-off, filterable by type/amount/initiator, with Approve/Reject and a reason field for rejections.

12. Audit Log Chronological table: timestamp, staff member, action, affected record. Filterable by staff and date range.

13. Settings — Roles & Permissions List of roles (Teller, Loan Officer, Branch Manager, Admin), each expandable to show granular permissions. Staff list showing role assignment, with ability to reassign.

14. Security Session management (active sessions, force logout), MFA status per staff account, login activity log.

Data Shapes (mock data, structured for a real backend swap-in later)

Member: { id, name, memberNo, kycStatus, phone, shareCapital, nextOfKin, accounts: [], loans: [] }
Account: { id, accountNo, memberName, type, balance, interestRate, status }
Loan: { id, accountNo, memberName, principal, outstanding, stage, daysOverdue, guarantors: [{member, amount, status}] }
Transaction: { id, date, description, account, category, amount, status }
Card: { id, maskedNumber, memberName, accountId, status, expiry }
ApprovalItem: { id, initiator, actionType, amount, relatedRecord, status }

Route everything through one internal API service module — no inline hardcoded data inside components — so the real Go backend can be swapped in later by editing one file.emphasis on the design y guy.i dont want it to look ai'ish but rather premium and aesthetic.also make it have framer like loading animations like how banking apps have.regards

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/68075477-b460-4292-b999-cfe07481db29).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
