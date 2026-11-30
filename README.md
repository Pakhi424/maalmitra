\# MaalMitra — Voice-First Procurement \& Reconciliation



\*\*India Runs on Voice | Scaler × Wispr Hackathon\*\*



MaalMitra is a voice-first procurement and supplier reconciliation assistant designed for Indian small businesses.



It allows shopkeepers to manage purchase orders, record deliveries, capture supplier invoices, and identify payment discrepancies through natural Hindi, Hinglish, and English voice conversations.



\## The Problem



Small businesses often manage procurement and supplier payments manually. Purchase orders, delivered quantities, damaged goods, and supplier invoices may not match.



These discrepancies can lead to incorrect payments, financial losses, and time-consuming manual reconciliation.



\## The Solution



MaalMitra turns everyday voice conversations into structured procurement records and actionable financial insights.



\### Key Features



\- \*\*Voice-based procurement:\*\* Create purchase orders through natural speech.

\- \*\*Multilingual interaction:\*\* Supports Hindi/Hinglish and English.

\- \*\*Delivery recording:\*\* Record received and damaged quantities.

\- \*\*Invoice recording:\*\* Capture supplier invoice numbers, quantities, and prices.

\- \*\*Automated reconciliation:\*\* Compare ordered, received, damaged, and billed quantities.

\- \*\*Discrepancy breakdown:\*\* Identify shortages, damaged goods, excess billing, and price differences.

\- \*\*WhatsApp dispute drafts:\*\* Generate a supplier-facing message explaining discrepancies.

\- \*\*Confirmation before recording:\*\* The assistant reads back transaction details and asks for confirmation before saving.

\- \*\*Business-scoped data:\*\* Keep business records separated through authenticated access.



\## Example Scenario



A shopkeeper orders 50 boxes of cooking oil at ₹800 per box.



\- Ordered: 50 boxes

\- Received: 46 boxes

\- Damaged: 2 boxes

\- Invoiced: 50 boxes at ₹800

\- Total invoice: ₹40,000

\- Expected payable for usable goods: ₹35,200

\- Disputed amount: ₹4,800



MaalMitra explains the discrepancy:



\- Shortage: ₹3,200

\- Damaged goods: ₹1,600



It can also prepare a WhatsApp message to help the shopkeeper communicate the issue to the supplier.



\## Technology Stack



\- Next.js

\- React

\- TypeScript

\- Node.js

\- PostgreSQL

\- Drizzle ORM

\- Docker

\- Browser Speech Recognition and Speech Synthesis APIs



\## Architecture



1\. \*\*Voice input:\*\* The shopkeeper speaks in Hindi, Hinglish, or English.

2\. \*\*Speech processing:\*\* Browser speech recognition converts speech into text.

3\. \*\*Conversation handling:\*\* The assistant identifies the intended procurement action and collects missing details.

4\. \*\*Confirmation:\*\* Transaction details are read back for user approval.

5\. \*\*Business APIs:\*\* Authenticated APIs validate and persist structured records.

6\. \*\*Reconciliation engine:\*\* Deterministic backend calculations compare purchase orders, deliveries, and invoices.

7\. \*\*Voice response:\*\* The assistant explains the result and presents actionable information.



Financial calculations are handled by backend logic rather than relying on generated conversational responses.



\## Running Locally



\### Prerequisites



\- Node.js

\- npm

\- Docker Desktop

\- PostgreSQL (or Docker)



\### Setup



Clone the repository:



```bash

git clone YOUR\_REPOSITORY\_URL

cd maalmitra

```



Install dependencies:



```bash

cd frontend

npm install

```



Configure environment variables in `frontend/.env.local` using the project's required database URL and authentication secret.



Start the PostgreSQL service from the project root:



```bash

docker compose up -d

```



Start the application:



```bash

cd frontend

npm run dev

```



Open:



```text

http://localhost:3000

```



\## Demo Flow



1\. Log in to the business dashboard.

2\. Create a purchase order using voice.

3\. Record a supplier delivery.

4\. Record the supplier invoice.

5\. Ask MaalMitra to reconcile the purchase order.

6\. Review the discrepancy breakdown.

7\. Generate and copy the WhatsApp dispute message.



\## Project Goal



MaalMitra aims to make procurement and supplier reconciliation simpler, more accessible, and more transparent for India's voice-first small businesses.

