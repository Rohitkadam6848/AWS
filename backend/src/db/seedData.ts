import { dbStore } from './localStore.js';
import { hashPassword } from '../modules/auth/crypto.js';
import { applyDynamicPricingToListing } from '../modules/pricing/pricing.service.js';
import {
  Coupon,
  DeliveryPartnerProfile,
  FestivalEvent,
  FoodBatch,
  FoodListing,
  NGOProfile,
  RegularMenuItem,
  Restaurant,
  User,
} from '../types/domain.js';

export const DEMO_PASSWORD = 'FeastSave@2026';

export function seedDatabase(forceReset = false) {
  const current = dbStore.getState();
  if (!forceReset && Object.keys(current.users).length > 0) {
    return;
  }

  const now = new Date();
  const isoNow = now.toISOString();
  const addHours = (h: number) => new Date(now.getTime() + h * 3600000).toISOString();
  const subHours = (h: number) => new Date(now.getTime() - h * 3600000).toISOString();
  const pwdHash = hashPassword(DEMO_PASSWORD);

  dbStore.runTransaction((draft) => {
    if (forceReset) {
      Object.keys(draft.users).forEach((k) => delete draft.users[k]);
      Object.keys(draft.restaurants).forEach((k) => delete draft.restaurants[k]);
      Object.keys(draft.menuItems).forEach((k) => delete draft.menuItems[k]);
      Object.keys(draft.batches).forEach((k) => delete draft.batches[k]);
      Object.keys(draft.listings).forEach((k) => delete draft.listings[k]);
      Object.keys(draft.festivals).forEach((k) => delete draft.festivals[k]);
      Object.keys(draft.orders).forEach((k) => delete draft.orders[k]);
      Object.keys(draft.pickupTokens).forEach((k) => delete draft.pickupTokens[k]);
      Object.keys(draft.deliveryPartners).forEach((k) => delete draft.deliveryPartners[k]);
      Object.keys(draft.deliveries).forEach((k) => delete draft.deliveries[k]);
      Object.keys(draft.ngos).forEach((k) => delete draft.ngos[k]);
      Object.keys(draft.donationClaims).forEach((k) => delete draft.donationClaims[k]);
      Object.keys(draft.payments).forEach((k) => delete draft.payments[k]);
      Object.keys(draft.coupons).forEach((k) => delete draft.coupons[k]);
      Object.keys(draft.impactRecords).forEach((k) => delete draft.impactRecords[k]);
      Object.keys(draft.notifications).forEach((k) => delete draft.notifications[k]);
      Object.keys(draft.deliveryLocations).forEach((k) => delete draft.deliveryLocations[k]);
      Object.keys(draft.conversations).forEach((k) => delete draft.conversations[k]);
      Object.keys(draft.messages).forEach((k) => delete draft.messages[k]);
      Object.keys(draft.wsConnections).forEach((k) => delete draft.wsConnections[k]);
      Object.keys(draft.supportTickets).forEach((k) => delete draft.supportTickets[k]);
      Object.keys(draft.supportMessages).forEach((k) => delete draft.supportMessages[k]);
      Object.keys(draft.complaintEvidence).forEach((k) => delete draft.complaintEvidence[k]);
      Object.keys(draft.refundRequests).forEach((k) => delete draft.refundRequests[k]);
      Object.keys(draft.assistantHistory).forEach((k) => delete draft.assistantHistory[k]);
      Object.keys(draft.complaints).forEach((k) => delete draft.complaints[k]);
      draft.auditLogs.length = 0;
    }

    const users: User[] = [
      {
        id: 'usr_customer_aarav',
        email: 'aarav@feastsave.in',
        name: 'Aarav Kulkarni',
        phone: '+91 98230 11001',
        role: 'CUSTOMER',
        passwordHash: pwdHash,
        verificationStatus: 'APPROVED',
        dietaryPreferences: ['VEG', 'NON_VEG'],
        notificationPreferences: { inApp: true, email: true, priceDrops: true, nearbySurplus: true },
        addresses: [
          {
            id: 'addr_kp',
            label: 'Home (Koregaon Park)',
            addressLine: 'Flat 402, Clover Park View, Lane 7, Koregaon Park',
            area: 'Koregaon Park',
            city: 'Pune',
            pincode: '411001',
            lat: 18.5362,
            lng: 73.894,
            isDefault: true,
          },
          {
            id: 'addr_baner',
            label: 'Work (Baner)',
            addressLine: 'Amar Tech Park, Balewadi High Street, Baner',
            area: 'Baner',
            city: 'Pune',
            pincode: '411045',
            lat: 18.559,
            lng: 73.7868,
            isDefault: false,
          },
        ],
        favorites: ['rest_spice_atelier', 'rest_boulangerie_pune'],
        loyaltyPoints: 240,
        isActive: true,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'usr_rest_meera',
        email: 'seller@feastsave.in',
        name: 'Chef Meera Deshmukh',
        phone: '+91 98230 22002',
        role: 'RESTAURANT_PARTNER',
        passwordHash: pwdHash,
        verificationStatus: 'APPROVED',
        dietaryPreferences: ['VEG'],
        notificationPreferences: { inApp: true, email: true, priceDrops: false, nearbySurplus: false },
        addresses: [],
        favorites: [],
        loyaltyPoints: 0,
        isActive: true,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'usr_fest_christmas',
        email: 'christmas@feastsave.in',
        name: 'Rohan Fernandes (Pune Christmas Gala)',
        phone: '+91 98230 33003',
        role: 'FESTIVAL_ORGANIZER',
        passwordHash: pwdHash,
        verificationStatus: 'APPROVED',
        dietaryPreferences: ['VEG', 'NON_VEG'],
        notificationPreferences: { inApp: true, email: true, priceDrops: false, nearbySurplus: false },
        addresses: [],
        favorites: [],
        loyaltyPoints: 0,
        isActive: true,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'usr_driver_vikram',
        email: 'driver@feastsave.in',
        name: 'Vikram Shinde',
        phone: '+91 98230 44004',
        role: 'DELIVERY_PARTNER',
        passwordHash: pwdHash,
        verificationStatus: 'APPROVED',
        dietaryPreferences: ['VEG'],
        notificationPreferences: { inApp: true, email: true, priceDrops: false, nearbySurplus: false },
        addresses: [],
        favorites: [],
        loyaltyPoints: 0,
        isActive: true,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'usr_ngo_hope',
        email: 'ngo@feastsave.in',
        name: 'Ananya Joshi (Hope Foundation Pune)',
        phone: '+91 98230 55005',
        role: 'NGO_PARTNER',
        passwordHash: pwdHash,
        verificationStatus: 'APPROVED',
        dietaryPreferences: ['VEG'],
        notificationPreferences: { inApp: true, email: true, priceDrops: false, nearbySurplus: true },
        addresses: [],
        favorites: [],
        loyaltyPoints: 0,
        isActive: true,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'usr_admin_root',
        email: 'admin@feastsave.in',
        name: 'FeastSave Safety & Ops Admin',
        phone: '+91 98230 99009',
        role: 'ADMIN',
        passwordHash: pwdHash,
        verificationStatus: 'APPROVED',
        dietaryPreferences: ['VEG'],
        notificationPreferences: { inApp: true, email: true, priceDrops: false, nearbySurplus: false },
        addresses: [],
        favorites: [],
        loyaltyPoints: 0,
        isActive: true,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
    ];
    for (const u of users) draft.users[u.id] = u;

    // Delivery Partner Profile
    const driverProfile: DeliveryPartnerProfile = {
      userId: 'usr_driver_vikram',
      name: 'Vikram Shinde',
      phone: '+91 98230 44004',
      vehicleType: 'SCOOTER',
      vehicleNumber: 'MH-12-FS-2026',
      verificationStatus: 'APPROVED',
      isOnline: true,
      currentLocation: { lat: 18.532, lng: 73.882, area: 'Bund Garden' },
      rating: 4.9,
      totalDeliveries: 38,
      totalEarningsInr: 4250,
      updatedAt: isoNow,
    };
    draft.deliveryPartners[driverProfile.userId] = driverProfile;

    // Verified NGOs
    const ngos: NGOProfile[] = [
      {
        id: 'ngo_hope_pune',
        ownerId: 'usr_ngo_hope',
        organizationName: 'Hope Foundation Pune',
        registrationNumber: 'MH/PUNE/NGO/2021/4892',
        description: 'Serving nutritious community meals across Shivajinagar, Yerwada & Pune Station shelters.',
        location: {
          area: 'Shivajinagar',
          city: 'Pune',
          addressLine: 'FC Road Annex, Shivajinagar, Pune',
          lat: 18.5308,
          lng: 73.8475,
        },
        beneficiaryCount: 350,
        storageCapacityMeals: 250,
        hasTransport: true,
        preferredCategories: ['Festival Meals', 'Main Course', 'Bakery', 'Veg Thali'],
        verificationStatus: 'APPROVED',
        emergencyNeedActive: true,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
    ];
    for (const n of ngos) draft.ngos[n.id] = n;

    // Restaurants
    const restaurants: Restaurant[] = [
      {
        id: 'rest_spice_atelier',
        ownerId: 'usr_rest_meera',
        name: 'Deccan Spice Atelier',
        description: 'Authentic Puneri & North Indian kitchen in Koregaon Park rescuing daily chef batches.',
        cuisines: ['North Indian', 'Maharashtrian', 'Biryani'],
        fssaiNumber: '11524036001294',
        imageUrl: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800',
        location: {
          area: 'Koregaon Park',
          city: 'Pune',
          addressLine: 'North Main Road, Koregaon Park, Pune',
          lat: 18.537,
          lng: 73.893,
        },
        phone: '+91 20 2615 4400',
        isOpen: true,
        verificationStatus: 'APPROVED',
        donationConsent: true,
        rating: 4.7,
        reviewCount: 312,
        avgPrepMinutes: 15,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'rest_boulangerie_pune',
        ownerId: 'usr_rest_meera',
        name: 'Artisan Boulangerie & Café',
        description: 'Fresh sourdough, croissants, and evening bakery rescue surprise boxes.',
        cuisines: ['Bakery', 'Continental', 'Desserts'],
        fssaiNumber: '11524036008811',
        imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800',
        location: {
          area: 'Viman Nagar',
          city: 'Pune',
          addressLine: 'Datta Mandir Chowk, Viman Nagar, Pune',
          lat: 18.5679,
          lng: 73.9143,
        },
        phone: '+91 20 2663 9900',
        isOpen: true,
        verificationStatus: 'APPROVED',
        donationConsent: true,
        rating: 4.8,
        reviewCount: 198,
        avgPrepMinutes: 10,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
    ];
    for (const r of restaurants) draft.restaurants[r.id] = r;

    // Regular Menu Items
    const menuItems: RegularMenuItem[] = [
      {
        id: 'menu_paneer_tikka',
        restaurantId: 'rest_spice_atelier',
        name: 'Smoked Paneer Tikka Masala Meal',
        description: 'Char-grilled cottage cheese in velvety tomato gravy with 2 butter naans & jeera rice.',
        category: 'Main Course',
        price: 320,
        dietaryType: 'VEG',
        prepMinutes: 18,
        imageUrl: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=700',
        portions: [
          { label: 'Regular Bowl', priceDelta: 0 },
          { label: 'Family Pack', priceDelta: 180 },
        ],
        addOns: [
          { label: 'Extra Butter Naan', price: 45 },
          { label: 'Mint Chaas', price: 50 },
        ],
        isAvailable: true,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'menu_puneri_thali',
        restaurantId: 'rest_spice_atelier',
        name: 'Royal Puneri Veg Thali',
        description: 'Pithla, Bharli Vangi, Dal Tadka, 3 Chapati, Indrayani Rice & Gulab Jamun.',
        category: 'Thali',
        price: 260,
        dietaryType: 'VEG',
        prepMinutes: 15,
        imageUrl: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=700',
        portions: [{ label: 'Standard Thali', priceDelta: 0 }],
        addOns: [{ label: 'Extra Gulab Jamun (2 pcs)', price: 60 }],
        isAvailable: true,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'menu_croissant_box',
        restaurantId: 'rest_boulangerie_pune',
        name: 'Fresh Butter Croissant & Latte Combo',
        description: 'Flaky French-butter croissant paired with artisanal Pune roast coffee.',
        category: 'Bakery',
        price: 240,
        dietaryType: 'VEG',
        prepMinutes: 10,
        imageUrl: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=700',
        portions: [{ label: 'Single Combo', priceDelta: 0 }],
        addOns: [{ label: 'Almond Topping', price: 35 }],
        isAvailable: true,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
    ];
    for (const m of menuItems) draft.menuItems[m.id] = m;

    // Festivals (Hackathon Christmas Demo + New Year)
    const festivals: FestivalEvent[] = [
      {
        id: 'fest_christmas_pune_2026',
        organizerId: 'usr_fest_christmas',
        name: 'Pune Christmas Eve Community Gala 2026',
        category: 'CHRISTMAS',
        description:
          'Annual Christmas charity & community banquet at Bishop Grounds, Koregaon Park. Safe unserved banquet meals redistributed via FeastSave.',
        eventDate: isoNow,
        location: {
          area: 'Koregaon Park',
          city: 'Pune',
          addressLine: 'Bishop Grounds Banquet Lawn, Koregaon Park, Pune',
          lat: 18.535,
          lng: 73.889,
        },
        catererName: 'Royal Heritage Caterers Pune',
        expectedGuestCount: 600,
        actualGuestCount: 495,
        preparedFoodMeals: 600,
        expectedConsumptionMeals: 510,
        actualConsumptionMeals: 500,
        surplusCalculatedMeals: 100,
        collectionPoint: 'Gate 2 — Insulated Food Rescue Bay',
        imageUrl: 'https://images.unsplash.com/photo-1543589077-47d81606c1bf?w=900',
        verificationStatus: 'APPROVED',
        status: 'SURPLUS_ACTIVE',
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'fest_newyear_baner_2026',
        organizerId: 'usr_fest_christmas',
        name: 'Baner New Year Countdown Feast',
        category: 'NEW_YEAR',
        description: 'Pre-registered New Year celebration partnering with FeastSave for zero-waste catering.',
        eventDate: addHours(12),
        location: {
          area: 'Baner',
          city: 'Pune',
          addressLine: 'Balewadi Stadium Plaza, Baner, Pune',
          lat: 18.572,
          lng: 73.771,
        },
        catererName: 'Sahyadri Gourmet Catering',
        expectedGuestCount: 450,
        actualGuestCount: 450,
        preparedFoodMeals: 460,
        expectedConsumptionMeals: 400,
        actualConsumptionMeals: 400,
        surplusCalculatedMeals: 60,
        collectionPoint: 'East Wing Hospitality Counter',
        imageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=900',
        verificationStatus: 'APPROVED',
        status: 'UPCOMING',
        createdAt: isoNow,
        updatedAt: isoNow,
      },
    ];
    for (const f of festivals) draft.festivals[f.id] = f;

    // Food Batches & Surplus Listings (Including exact Christmas 100-meal @ ₹300 demo!)
    const batches: FoodBatch[] = [
      {
        id: 'batch_xmas_100',
        sellerId: 'fest_christmas_pune_2026',
        sellerType: 'FESTIVAL',
        preparedAt: subHours(1),
        storageCondition: 'HOT_HOLD',
        temperatureC: 65,
        packagingInfo: 'Tamper-evident food-grade insulated bagasse boxes',
        ingredients: ['Basmati Rice', 'Spiced Paneer / Roast Herb Veg', 'Plum Cake Slice', 'Saffron'],
        allergens: ['Dairy', 'Gluten', 'Nuts (in Plum Cake)'],
        isUnservedOnly: true,
        status: 'ACTIVE',
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'batch_spice_thali',
        sellerId: 'rest_spice_atelier',
        sellerType: 'RESTAURANT',
        preparedAt: subHours(1),
        storageCondition: 'HOT_HOLD',
        temperatureC: 63,
        packagingInfo: 'Leak-proof 5-compartment eco meal tray',
        ingredients: ['Lentils', 'Wheat', 'Paneer', 'Seasonal Vegetables', 'Spices'],
        allergens: ['Dairy', 'Gluten'],
        isUnservedOnly: true,
        status: 'ACTIVE',
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'batch_bakery_box',
        sellerId: 'rest_boulangerie_pune',
        sellerType: 'RESTAURANT',
        preparedAt: subHours(2),
        storageCondition: 'AMBIENT',
        packagingInfo: 'Kraft breathable bakery rescue box',
        ingredients: ['Organic Flour', 'Cultured Butter', 'Belgian Chocolate', 'Sugar'],
        allergens: ['Gluten', 'Dairy'],
        isUnservedOnly: true,
        status: 'ACTIVE',
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'batch_student_bowl',
        sellerId: 'rest_spice_atelier',
        sellerType: 'RESTAURANT',
        preparedAt: subHours(1),
        storageCondition: 'HOT_HOLD',
        temperatureC: 64,
        packagingInfo: 'Recyclable kraft bowl with sealed lid',
        ingredients: ['Rajma', 'Jeera Rice', 'Onion Salad', 'Spices'],
        allergens: [],
        isUnservedOnly: true,
        status: 'ACTIVE',
        createdAt: isoNow,
        updatedAt: isoNow,
      },
    ];
    for (const b of batches) draft.batches[b.id] = b;

    const listings: FoodListing[] = [
      {
        id: 'lst_xmas_100_meals',
        sellerId: 'fest_christmas_pune_2026',
        ownerId: 'usr_fest_christmas',
        sellerName: 'Pune Christmas Eve Community Gala 2026',
        sellerType: 'FESTIVAL',
        festivalId: 'fest_christmas_pune_2026',
        batchId: 'batch_xmas_100',
        title: 'Christmas Gala Festive Meal Box + Plum Cake (100 Surplus Meals)',
        description:
          'Unserved festive banquet boxes featuring Herb Pulao, Paneer Makhani, Grilled Veggies & Artisan Plum Cake. Prepared 1 hr ago at 65°C.',
        category: 'Festival Meals',
        listingType: 'FESTIVAL_SURPLUS',
        dietaryType: 'VEG',
        imageUrl: 'https://images.unsplash.com/photo-1543589077-47d81606c1bf?w=800',
        originalPrice: 300,
        currentPrice: 300,
        minSellingPrice: 90,
        maxDiscountPercent: 75,
        totalQuantity: 100,
        availableQuantity: 100,
        reservedQuantity: 0,
        soldQuantity: 0,
        donatedQuantity: 0,
        prepMinutes: 8,
        packagingMinutes: 5,
        preparedAt: subHours(1),
        safeConsumptionDeadline: addHours(3.5),
        latestPickupTime: addHours(3),
        donationCutoffTime: addHours(1.5),
        deliveryEligible: true,
        takeawayEligible: true,
        donationConsent: true,
        storageCondition: 'HOT_HOLD',
        packagingInfo: 'Tamper-evident insulated bagasse meal box',
        ingredients: ['Basmati Rice', 'Paneer', 'Seasonal Vegetables', 'Plum Cake'],
        allergens: ['Dairy', 'Gluten', 'Nuts'],
        location: festivals[0].location,
        status: 'ACTIVE',
        priceHistory: [],
        version: 1,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'lst_spice_evening_thali',
        sellerId: 'rest_spice_atelier',
        ownerId: 'usr_rest_meera',
        sellerName: 'Deccan Spice Atelier',
        sellerType: 'RESTAURANT',
        batchId: 'batch_spice_thali',
        title: 'Chef Evening Surplus Puneri Thali',
        description: 'Freshly prepared surplus executive thali rescued before dinner shift close.',
        category: 'Thali',
        listingType: 'SURPLUS',
        dietaryType: 'VEG',
        imageUrl: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=800',
        originalPrice: 260,
        currentPrice: 260,
        minSellingPrice: 95,
        maxDiscountPercent: 70,
        totalQuantity: 18,
        availableQuantity: 18,
        reservedQuantity: 0,
        soldQuantity: 0,
        donatedQuantity: 0,
        prepMinutes: 10,
        packagingMinutes: 5,
        preparedAt: subHours(1),
        safeConsumptionDeadline: addHours(2.8),
        latestPickupTime: addHours(2.2),
        donationCutoffTime: addHours(1),
        deliveryEligible: true,
        takeawayEligible: true,
        donationConsent: true,
        storageCondition: 'HOT_HOLD',
        packagingInfo: '5-compartment sealed eco tray',
        ingredients: ['Lentils', 'Wheat', 'Paneer', 'Vegetables'],
        allergens: ['Dairy', 'Gluten'],
        location: restaurants[0].location,
        status: 'ACTIVE',
        priceHistory: [],
        version: 1,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'lst_bakery_surprise_box',
        sellerId: 'rest_boulangerie_pune',
        ownerId: 'usr_rest_meera',
        sellerName: 'Artisan Boulangerie & Café',
        sellerType: 'RESTAURANT',
        batchId: 'batch_bakery_box',
        title: 'Artisan Bakery Surprise Rescue Box (4 Assorted Pastries)',
        description: 'Curated surprise box of freshly baked croissants, pain au chocolat, and sourdough rolls.',
        category: 'Bakery',
        listingType: 'SURPRISE_BOX',
        dietaryType: 'VEG',
        imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800',
        originalPrice: 380,
        currentPrice: 380,
        minSellingPrice: 120,
        maxDiscountPercent: 75,
        totalQuantity: 12,
        availableQuantity: 12,
        reservedQuantity: 0,
        soldQuantity: 0,
        donatedQuantity: 0,
        prepMinutes: 5,
        packagingMinutes: 5,
        preparedAt: subHours(2),
        safeConsumptionDeadline: addHours(5),
        latestPickupTime: addHours(4.2),
        donationCutoffTime: addHours(2.5),
        deliveryEligible: true,
        takeawayEligible: true,
        donationConsent: true,
        storageCondition: 'AMBIENT',
        packagingInfo: 'Kraft breathable bakery rescue box',
        ingredients: ['Flour', 'Butter', 'Chocolate', 'Yeast'],
        allergens: ['Gluten', 'Dairy'],
        location: restaurants[1].location,
        status: 'ACTIVE',
        priceHistory: [],
        version: 1,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
      {
        id: 'lst_student_rajma_bowl',
        sellerId: 'rest_spice_atelier',
        ownerId: 'usr_rest_meera',
        sellerName: 'Deccan Spice Atelier',
        sellerType: 'RESTAURANT',
        batchId: 'batch_student_bowl',
        title: 'Student-Friendly Rajma Chawal Rescue Bowl',
        description: 'Hearty protein-rich Rajma Chawal meal bowl under ₹99 for Pune students & professionals.',
        category: 'Bowls',
        listingType: 'SURPLUS',
        dietaryType: 'VEGAN',
        imageUrl: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=800',
        originalPrice: 150,
        currentPrice: 150,
        minSellingPrice: 65,
        maxDiscountPercent: 60,
        totalQuantity: 25,
        availableQuantity: 25,
        reservedQuantity: 0,
        soldQuantity: 0,
        donatedQuantity: 0,
        prepMinutes: 8,
        packagingMinutes: 4,
        preparedAt: subHours(1),
        safeConsumptionDeadline: addHours(1.8),
        latestPickupTime: addHours(1.4),
        donationCutoffTime: addHours(0.5),
        deliveryEligible: true,
        takeawayEligible: true,
        donationConsent: true,
        storageCondition: 'HOT_HOLD',
        packagingInfo: 'Recyclable sealed kraft bowl',
        ingredients: ['Red Kidney Beans', 'Basmati Rice', 'Tomato', 'Cumin'],
        allergens: [],
        location: restaurants[0].location,
        status: 'ACTIVE',
        priceHistory: [],
        version: 1,
        createdAt: isoNow,
        updatedAt: isoNow,
      },
    ];

    for (const l of listings) {
      applyDynamicPricingToListing(l, 0.45, now);
      draft.listings[l.id] = l;
    }

    // Coupons
    const coupons: Coupon[] = [
      {
        code: 'WINTERSAVE20',
        description: '20% extra discount on Christmas & surplus rescue orders (up to ₹80)',
        discountType: 'PERCENT',
        value: 20,
        minOrderInr: 120,
        maxDiscountInr: 80,
        isActive: true,
        expiresAt: addHours(24 * 30),
      },
      {
        code: 'PUNERESCUE50',
        description: 'Flat ₹50 off on orders above ₹250',
        discountType: 'FLAT',
        value: 50,
        minOrderInr: 250,
        maxDiscountInr: 50,
        isActive: true,
        expiresAt: addHours(24 * 30),
      },
    ];
    for (const c of coupons) draft.coupons[c.code] = c;
  });
}
