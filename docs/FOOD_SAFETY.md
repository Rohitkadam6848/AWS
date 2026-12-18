# FeastSave – Food Safety & Traceability Limitations & Controls

## Mandatory Food Safety Rules Enforced in Code
1. **Verified Seller Onboarding:** Only `RESTAURANT_PARTNER` and `FESTIVAL_ORGANIZER` accounts with `verificationStatus === 'APPROVED'` (including FSSAI registration metadata) can publish food listings.
2. **Traceable Food Batches:** Every surplus listing requires a `FoodBatch` record specifying `preparedAt`, `storageCondition` (`HOT_HOLD`, `REFRIGERATED`, `AMBIENT`, `FROZEN`), `ingredients`, `allergens`, and seller-established `safeConsumptionDeadline` & `latestPickupTime`.
3. **Strict Prohibitions:** Plate leftovers (`isUnservedOnly: false`), expired items (`now >= safeConsumptionDeadline`), and recalled batches (`status === 'RECALLED'`) are rejected at listing creation, quote, cart, checkout, delivery assignment, and NGO donation steps.
4. **AI Safety Boundary:** FeastSave's pricing, forecasting, and recommendation engines **never** extend food safety deadlines, never calculate universal safety deadlines from category alone, and never certify food as safe.
5. **Instant Recall Propagation:** Triggering `POST /api/v1/listings/:id/recall` sets both the batch and listing to `RECALLED`, blocks all pending/new purchases and donations immediately, and dispatches recall notifications to customers who ordered from that batch.

## Known Limitations (Hackathon / MVP)
- FSSAI license format and document upload are captured and admin-approved in the dashboard rather than verified via live government API integration.
- Temperature logs are seller-declared rather than IoT sensor-ingested.
- A commercial production launch in India requires formal FSSAI compliance review and standard operating procedures with partner kitchens and NGOs.
