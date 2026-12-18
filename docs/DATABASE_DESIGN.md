# FeastSave – Database Design & DynamoDB Access Patterns

FeastSave uses a **Single-Table + Entity-Prefixed Key Design** optimized for Amazon DynamoDB transactions (`TransactWriteItems`) and secondary indexes (`GSI1`, `GSI2`, `GSI3`). Every entity includes `PK`, `SK`, `entityType`, `createdAt`, `updatedAt`, and explicit `version` where optimistic concurrency applies.

---

## 1. Core Table & Global Secondary Indexes

- **Primary Key:** `PK` (Partition Key), `SK` (Sort Key)
- **GSI1 (`GSI1PK`, `GSI1SK`):** Role/Email lookups, Seller listings, Customer orders, NGO claims
- **GSI2 (`GSI2PK`, `GSI2SK`):** Geospatial city/area + Status + Deadline queries (active surplus listings, pending approvals, available deliveries)
- **GSI3 (`GSI3PK`, `GSI3SK`):** Batch ID traceability, Festival ID links, Idempotency keys

---

## 2. Entity Specifications & Access Patterns

| Entity | PK | SK | Key Attributes | Primary Access Patterns |
|---|---|---|---|---|
| **User** | `USER#<userId>` | `PROFILE` | `email`, `name`, `phone`, `role`, `passwordHash`, `verificationStatus`, `dietaryPreferences`, `isActive` | Get user by ID; Lookup by email via `GSI1` (`EMAIL#<email>`) |
| **Address** | `USER#<userId>` | `ADDR#<addressId>` | `label`, `line1`, `area`, `city`, `pincode`, `lat`, `lng`, `isDefault` | List customer saved addresses |
| **Restaurant** | `REST#<restaurantId>` | `METADATA` | `ownerId`, `name`, `fssaiNumber`, `fssaiDocUrl`, `cuisines`, `area`, `city`, `lat`, `lng`, `isOpen`, `verificationStatus`, `rating`, `donationConsent` | Get restaurant details; List by city/status via `GSI2` (`CITY#Pune#REST`) |
| **RegularMenuItem** | `REST#<restaurantId>` | `MENU#<itemId>` | `name`, `category`, `price`, `dietaryType`, `prepMinutes`, `customizations`, `isAvailable`, `imageUrl` | List restaurant regular menu (`begins_with(SK, 'MENU#')`) |
| **FoodBatch** | `BATCH#<batchId>` | `METADATA` | `sellerId`, `sellerType`, `preparedAt`, `storageCondition`, `temperatureC`, `ingredients`, `allergens`, `status` (`ACTIVE` \| `RECALLED`) | Traceability lookup; Instant recall check (`GSI3`) |
| **FoodListing** | `LISTING#<listingId>` | `METADATA` | `sellerId`, `sellerName`, `sellerType`, `festivalId?`, `batchId`, `title`, `listingType` (`SURPLUS` \| `FESTIVAL_SURPLUS` \| `SURPRISE_BOX` \| `GROCERY_SURPLUS`), `originalPrice`, `currentPrice`, `minSellingPrice`, `totalQuantity`, `availableQuantity`, `reservedQuantity`, `soldQuantity`, `donatedQuantity`, `safeConsumptionDeadline`, `latestPickupTime`, `donationCutoffTime`, `deliveryEligible`, `takeawayEligible`, `status`, `version` | Get listing; Atomic stock decrement (`availableQuantity >= :qty AND status = 'ACTIVE'`); Active listings by city via `GSI2` (`CITY#Pune#LISTING#ACTIVE`) |
| **PriceHistory** | `LISTING#<listingId>` | `PRICE#<timestamp>` | `oldPrice`, `newPrice`, `discountPercent`, `reason`, `remainingMinutes`, `remainingQty` | Audit dynamic pricing decisions per listing |
| **Festival** | `FEST#<festivalId>` | `METADATA` | `organizerId`, `name`, `category`, `eventDate`, `area`, `lat`, `lng`, `expectedGuests`, `actualGuests`, `preparedMeals`, `surplusMeals`, `status`, `verificationStatus` | List active/upcoming festivals; Organizer dashboard |
| **Reservation** | `RES#<reservationId>` | `METADATA` | `listingId`, `userId`, `quantity`, `lockedPrice`, `expiresAt`, `status` (`ACTIVE` \| `CONVERTED` \| `RELEASED` \| `EXPIRED`) | Prevent overselling during checkout; Release expired holds |
| **Order** | `ORDER#<orderId>` | `METADATA` | `customerId`, `sellerId`, `orderType`, `fulfillmentType`, `items[]`, `pricingBreakdown`, `lockedTotal`, `status`, `idempotencyKey`, `paymentStatus`, `paymentMethod`, `deliveryAddress?`, `deliveryFee`, `createdAt` | Customer orders via `GSI1` (`CUST#<customerId>`); Seller queue via `GSI2` (`SELLER#<sellerId>#ORDER`) |
| **PickupToken** | `TOKEN#<tokenCode>` | `METADATA` | `orderId` / `claimId`, `otpCode`, `sellerId`, `holderId`, `type` (`TAKEAWAY` \| `DELIVERY_PICKUP` \| `DELIVERY_DROP` \| `NGO_DONATION`), `used`, `usedAt`, `expiresAt` | Single-use verification (`ConditionExpression: used = :false`) |
| **Delivery** | `DELIVERY#<deliveryId>` | `METADATA` | `orderId`, `partnerId?`, `pickupLocation`, `dropLocation`, `status`, `estimatedArrival`, `pickupOtp`, `deliveryOtp`, `payoutAmount` | Available deliveries via `GSI2`; Partner active/history via `GSI1` |
| **NGO** | `NGO#<ngoId>` | `METADATA` | `ownerId`, `organizationName`, `registrationNo`, `area`, `lat`, `lng`, `beneficiaryCount`, `storageCapacityMeals`, `hasTransport`, `preferredCategories`, `verificationStatus` | Rank eligible verified NGOs for Sell-to-Donate |
| **DonationClaim** | `CLAIM#<claimId>` | `METADATA` | `listingId`, `ngoId`, `sellerId`, `quantity`, `status` (`CLAIMED` \| `COLLECTED` \| `CANCELLED`), `qrToken`, `otpCode`, `claimedAt`, `collectedAt` | Atomic claim alongside listing `availableQuantity` deduction |
| **Payment** | `PAY#<paymentId>` | `METADATA` | `orderId`, `amount`, `method`, `providerRef`, `status`, `webhookEventId?` | Idempotent payment & webhook deduplication |
| **ImpactRecord** | `IMPACT#<sourceType>#<sourceId>` | `METADATA` | `customerId?`, `sellerId`, `festivalId?`, `ngoId?`, `requestId?`, `mealsRescued`, `channel` (`SOLD` \| `DONATED`), `customerSavingsInr`, `sellerRecoveredInr`, `estimatedWasteKg`, `estimatedCo2eKg` | Guaranteed once-only impact accounting via deterministic PK |
| **FoodRequest** | `FREQ#<requestId>` | `METADATA` | `ngoId`, `createdBy`, `title`, `requestedMealQuantity`, `committedMealQuantity`, `receivedMealQuantity`, `remainingUncommittedQuantity`, `dietaryPreference`, `urgencyLevel`, `requiredBefore`, `status`, `version` | NGO requests via `GSI1` (`NGO#<ngoId>`); Open seller discovery via `GSI2` (`CITY#Pune#FREQ#OPEN`) |
| **DonationOffer** | `OFFER#<offerId>` | `METADATA` | `requestId`, `ngoId`, `sellerId`, `batchAllocations`, `offeredQuantity`, `acceptedQuantity`, `fulfilledQuantity`, `fulfillmentMethod`, `safeConsumptionDeadline`, `status`, `idempotencyKey`, `version` | Offers by request (`GSI1`) and by seller (`GSI2`); atomic acceptance updates listing + request + offer |
| **Notification** | `USER#<recipientUserId>` | `NOTIF#<timestamp>#<id>` | `recipientUserId`, `recipientRole`, `type`, `priority`, `isRead`, `deduplicationKey`, `actionUrl` | Strict per-user partition key preventing cross-user notification leakage |
| **SafetyComplaint** | `COMP#<complaintId>` | `METADATA` | `orderId?`, `listingId`, `batchId`, `reporterId`, `severity`, `description`, `status` | Admin food safety triage & recall trigger |
| **AuditLog** | `AUDIT#<date>` | `<timestamp>#<id>` | `actorId`, `actorRole`, `action`, `resourceType`, `resourceId`, `metadata` | Compliance & admin audit trail |

---

## 3. Critical Atomic Transactions

1. **Order Creation & Inventory Deduction:**
   - Check `idempotencyKey` does not already exist.
   - Verify `listing.status === 'ACTIVE'`, `batch.status !== 'RECALLED'`, `now < listing.safeConsumptionDeadline`, `now < listing.latestPickupTime`, and `listing.availableQuantity >= qty`.
   - Atomically decrement `availableQuantity`, increment `reservedQuantity`/`soldQuantity`, write `Order`, write `PickupToken` (for Takeaway) or `Delivery` (for Delivery), and record `IdempotencyKey`.
2. **NGO Donation Claim:**
   - Verify `ngo.verificationStatus === 'APPROVED'`, `listing.donationConsent === true`, `batch.status !== 'RECALLED'`, `now < listing.safeConsumptionDeadline`.
   - Atomically decrement `listing.availableQuantity`, increment `donatedQuantity`, create `DonationClaim`, and generate single-use `PickupToken`.
3. **Takeaway / Donation QR Verification:**
   - Atomically check `token.used === false` and `now <= token.expiresAt`, set `token.used = true`, transition `Order` to `COLLECTED` (or `DonationClaim` to `COLLECTED`), and write deterministic `ImpactRecord`.
4. **Order Cancellation:**
   - Verify transition to `CANCELLED` is valid (`CONFIRMED` / `ACCEPTED` / `PENDING_PAYMENT`), atomically restore `availableQuantity`, decrement `soldQuantity`/`reservedQuantity`, and initiate simulated refund if paid.
