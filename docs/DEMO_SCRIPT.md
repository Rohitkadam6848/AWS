# FeastSave – 3-Minute Hackathon Demo Video Script

**Title:** FeastSave – Save Food. Save Money. Celebrate Responsibly.  
**Focus:** AWS Winter Hacks Christmas Surplus Rescue Demonstration

---

### [0:00 – 0:30] The Problem & FeastSave Vision
- **Visual:** FeastSave Landing Page (`#15803D` Forest Green & `#F97316` Warm Orange UI) showing Pune locations and the Christmas Surplus Rescue Banner.
- **Narration:** "Every festive season in India, tons of freshly prepared, safe food from Christmas galas, weddings, and restaurants go to waste while millions struggle for affordable meals. Meet **FeastSave** — an AWS-powered intelligent food commerce, surplus rescue, and automated NGO redistribution ecosystem."

### [0:30 – 1:05] Act 1: Christmas Organizer Publishes 100 Surplus Meals & Dynamic Pricing
- **Visual:** Log in as **Festival Organizer** (`christmas@feastsave.in`). Create/inspect the *Pune Christmas Eve Gala — 100 Festive Plum Cake & Biryani Boxes* (Original Price: ₹300, Minimum Price: ₹90, Safe Deadline: +3 hours).
- **Narration:** "Our organizer lists 100 safe, unserved Christmas surplus meals with mandatory FSSAI batch traceability, storage conditions, and safety deadlines. FeastSave's **Intelligent Dynamic Pricing Engine** immediately calculates a ₹180 (40% off) price based on remaining time, high surplus quantity, and festival demand — while strictly respecting the seller's ₹90 floor and never extending safety deadlines."

### [1:05 – 1:45] Act 2: Customer Discovery, Delivery vs. Takeaway & Atomic Inventory
- **Visual:** Switch to **Customer** (`aarav@feastsave.in`). Filter Surplus & Festival Marketplace, check food safety batch details, add meals to cart. Show **Delivery** checkout (checked by the Deadline-Aware Delivery Feasibility Engine) and a second purchase choosing **Takeaway** — receiving a single-use **QR Code & 6-digit OTP**.
- **Narration:** "Customers discover verified surplus meals nearby. Behind the scenes, DynamoDB conditional transactions guarantee concurrency-safe inventory — even if two users race for the final meal, only one succeeds, and inventory never goes negative."

### [1:45 – 2:25] Act 3: Delivery Fulfillment, QR Verification & Automated Sell-to-Donate
- **Visual:**
  1. **Delivery Partner** (`driver@feastsave.in`) accepts the job, verifies Pickup OTP, and completes Delivery OTP.
  2. **Organizer/Seller** scans/enters the Takeaway OTP — marking the order `COLLECTED` and preventing duplicate QR reuse.
  3. Trigger **Sell-to-Donate Engine** as the donation cutoff approaches: remaining eligible meals are matched to **Hope Foundation Pune NGO** (`ngo@feastsave.in`), which claims and collects via QR.
- **Narration:** "Before safe food expires, FeastSave's Sell-to-Donate workflow automatically matches remaining unreserved inventory to verified NGOs by distance, storage capacity, and transport availability."

### [2:25 – 3:00] Act 4: Two-Way NGO Food Request (40 + 35 + 25 = 100), Safety Guardrails & Impact
- **Visual:**
  1. **NGO Partner** (`ngo@feastsave.in`) creates a 100-meal vegetarian Christmas request inside the dedicated **NGO Hub** layout.
  2. **Deccan Spice Atelier** (`seller@feastsave.in`, 40 meals), **Sahyadri Green Kitchen** (`seller2@feastsave.in`, 35 meals), and **Christmas Gala Organizer** (`christmas@feastsave.in`, 25 meals) receive personalized notifications and submit donation offers.
  3. NGO accepts all 3 atomically (`FULLY_COMMITTED`), verifies single-use QR/OTPs (`FULFILLED`), and opens the **Impact Dashboard** showing zero double-counting — while **Admin** verifies private notification isolation.
- **Narration:** "Whether customers buy surplus meals, chat live with riders, resolve issues via FeastSave Assist, or NGOs rally multiple kitchens to fulfill 100 community meals — FeastSave helps us *Save Food, Save Money, and Celebrate Responsibly.*"
