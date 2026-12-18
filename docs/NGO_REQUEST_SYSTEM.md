# FeastSave — Two-Way NGO Food Request & Donation Offer System

## Architecture
FeastSave supports both:
1. **Supply-Driven Donations (Sell-to-Donate):** Verified kitchens/festivals publish surplus listings and offer remaining safe meals to verified NGOs.
2. **Demand-Driven Donations (NGO Food Requests):** Verified NGOs publish `FoodRequest` requirements, eligible nearby sellers respond with `DonationOffer`s, and NGOs accept (full or partial) to atomically reserve inventory.

## Lifecycle & Concurrency Guarantees
- **Pending Offers:** `POST /api/v1/donation-offers` validates safety metadata, dietary compatibility, allergen restrictions, and live stock, **without** permanently deducting sellable inventory while `PENDING`.
- **Atomic Acceptance (`POST /api/v1/donation-offers/:id/accept`):** Inside `dbStore.runTransaction` (and DynamoDB `TransactWriteItems` semantics), revalidates safety deadlines, recalls, unreserved listing stock, and remaining NGO requirement (`remainingUncommittedQuantity`), then atomically deducts listing inventory, increments `committedMealQuantity`, transitions request to `PARTIALLY_COMMITTED` or `FULLY_COMMITTED`, and issues a single-use `PickupToken` (`NGO` QR/OTP).
- **Fulfillment Modes:**
  1. `NGO_SELF_PICKUP`
  2. `RESTAURANT_DELIVERY`
  3. `FEASTSAVE_DELIVERY_PARTNER` (creates `DeliveryJob` + `NGO_DELIVERY` Socket.IO chat + live GPS tracking)
- **Physical Verification (`POST /api/v1/donation-offers/:id/verify-collection`):** Only after single-use QR/OTP verification does the offer become `COLLECTED`/`DELIVERED`, `receivedMealQuantity` increments, the request becomes `FULFILLED`, and a deterministic `ImpactRecord` (`IMPACT#DONATION_OFFER#<offerId>`) is written once-only.
- **Safe Cancellation & Reconciliation:** Cancelling an accepted offer restores `remainingUncommittedQuantity` and restores listing inventory **only if** the food is not expired and not recalled.
