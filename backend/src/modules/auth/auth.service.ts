import { dbStore } from '../../db/localStore.js';
import { AppError, generateId, nowIso } from '../../shared/utils.js';
import { User, UserRole, VerificationStatus } from '../../types/domain.js';
import { hashPassword, signJwt, verifyPassword } from './crypto.js';

export function sanitizeUser(user: User) {
  const { passwordHash: _removed, ...safe } = user;
  return safe;
}

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
  phone: string;
  role?: UserRole;
  organizationName?: string;
  fssaiNumber?: string;
  registrationNumber?: string;
  area?: string;
  vehicleNumber?: string;
}

export function registerUser(input: RegisterInput) {
  const requestedRole = input.role || 'CUSTOMER';
  if (requestedRole === 'ADMIN') {
    throw new AppError(403, 'ROLE_FORBIDDEN', 'Administrative privileges cannot be self-assigned');
  }

  const normalizedEmail = input.email.trim().toLowerCase();

  return dbStore.runTransaction((draft) => {
    const exists = Object.values(draft.users).some((u) => u.email === normalizedEmail);
    if (exists) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
    }

    const now = nowIso();
    const userId = generateId('usr');
    const verificationStatus: VerificationStatus =
      requestedRole === 'CUSTOMER' ? 'APPROVED' : 'PENDING_VERIFICATION';

    const user: User = {
      id: userId,
      email: normalizedEmail,
      name: input.name.trim(),
      phone: input.phone.trim(),
      role: requestedRole,
      passwordHash: hashPassword(input.password),
      verificationStatus,
      dietaryPreferences: ['VEG'],
      notificationPreferences: {
        inApp: true,
        email: true,
        priceDrops: true,
        nearbySurplus: true,
      },
      addresses: [
        {
          id: generateId('addr'),
          label: 'Home',
          addressLine: 'Lane 5, Koregaon Park',
          area: input.area || 'Koregaon Park',
          city: 'Pune',
          pincode: '411001',
          lat: 18.5362,
          lng: 73.894,
          isDefault: true,
        },
      ],
      favorites: [],
      loyaltyPoints: 50,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    draft.users[userId] = user;

    if (requestedRole === 'RESTAURANT_PARTNER' && input.organizationName) {
      const restId = generateId('rest');
      draft.restaurants[restId] = {
        id: restId,
        ownerId: userId,
        name: input.organizationName,
        description: 'Registered partner kitchen on FeastSave',
        cuisines: ['Indian', 'Healthy'],
        fssaiNumber: input.fssaiNumber || 'PENDING-FSSAI',
        imageUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800',
        location: {
          area: input.area || 'Koregaon Park',
          city: 'Pune',
          addressLine: `${input.area || 'Koregaon Park'}, Pune`,
          lat: 18.5362,
          lng: 73.894,
        },
        phone: input.phone,
        isOpen: true,
        verificationStatus: 'PENDING_VERIFICATION',
        donationConsent: true,
        rating: 4.5,
        reviewCount: 0,
        avgPrepMinutes: 15,
        createdAt: now,
        updatedAt: now,
      };
    }

    if (requestedRole === 'NGO_PARTNER' && input.organizationName) {
      const ngoId = generateId('ngo');
      draft.ngos[ngoId] = {
        id: ngoId,
        ownerId: userId,
        organizationName: input.organizationName,
        registrationNumber: input.registrationNumber || 'PENDING-REG',
        description: 'Verified food distribution partner',
        location: {
          area: input.area || 'Shivajinagar',
          city: 'Pune',
          addressLine: `${input.area || 'Shivajinagar'}, Pune`,
          lat: 18.5308,
          lng: 73.8475,
        },
        beneficiaryCount: 150,
        storageCapacityMeals: 200,
        hasTransport: true,
        preferredCategories: ['Main Course', 'Bakery', 'Festival Meals'],
        verificationStatus: 'PENDING_VERIFICATION',
        emergencyNeedActive: false,
        createdAt: now,
        updatedAt: now,
      };
    }

    if (requestedRole === 'DELIVERY_PARTNER') {
      draft.deliveryPartners[userId] = {
        userId,
        name: user.name,
        phone: user.phone,
        vehicleType: 'SCOOTER',
        vehicleNumber: input.vehicleNumber || 'MH-12-TEMP',
        verificationStatus: 'PENDING_VERIFICATION',
        isOnline: false,
        currentLocation: { lat: 18.528, lng: 73.874, area: input.area || 'Pune Station' },
        rating: 4.8,
        totalDeliveries: 0,
        totalEarningsInr: 0,
        updatedAt: now,
      };
    }

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: userId,
      actorRole: requestedRole,
      action: 'USER_REGISTERED',
      resourceType: 'USER',
      resourceId: userId,
      timestamp: now,
    });

    const token = signJwt({
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    return { user: sanitizeUser(user), token };
  });
}

export function loginUser(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = Object.values(dbStore.getState().users).find((u) => u.email === normalizedEmail);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  if (!user.isActive) {
    throw new AppError(403, 'ACCOUNT_DEACTIVATED', 'Account has been deactivated');
  }

  const token = signJwt({
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  });

  return { user: sanitizeUser(user), token };
}
