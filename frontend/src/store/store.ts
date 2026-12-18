import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { DietaryType, NotificationItem, User } from '../types/api';

const AUTH_STORAGE_KEY = 'feastsave_auth_v1';

export interface ActiveLocationState {
  label: string;
  formattedAddress: string;
  locality: string;
  area: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  lat: number;
  lng: number;
  source: 'PRESET' | 'GPS' | 'SEARCH' | 'SAVED';
}

const DEFAULT_LOCATION: ActiveLocationState = {
  label: 'Koregaon Park, Pune',
  formattedAddress: 'Koregaon Park, Pune, Maharashtra, India',
  locality: 'Koregaon Park',
  area: 'All Pune',
  city: 'Pune',
  state: 'Maharashtra',
  country: 'India',
  postalCode: '411001',
  lat: 18.5362,
  lng: 73.894,
  source: 'PRESET',
};

const AREA_COORDS: Record<string, { lat: number; lng: number; postalCode: string }> = {
  'All Pune': { lat: 18.5362, lng: 73.894, postalCode: '411001' },
  'Koregaon Park': { lat: 18.5362, lng: 73.894, postalCode: '411001' },
  Baner: { lat: 18.559, lng: 73.7868, postalCode: '411045' },
  'Viman Nagar': { lat: 18.5679, lng: 73.9143, postalCode: '411014' },
  Shivajinagar: { lat: 18.5308, lng: 73.8475, postalCode: '411005' },
};

interface AuthState {
  user: User | null;
  token: string | null;
  selectedArea: string;
  activeLocation: ActiveLocationState;
  locationPermission: 'prompt' | 'granted' | 'denied' | 'unavailable';
  recentSearches: string[];
}

function loadInitialAuth(): AuthState {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          user: parsed.user || null,
          token: parsed.token || null,
          selectedArea: parsed.selectedArea || 'All Pune',
          activeLocation: parsed.activeLocation || DEFAULT_LOCATION,
          locationPermission: parsed.locationPermission || 'prompt',
          recentSearches: Array.isArray(parsed.recentSearches) ? parsed.recentSearches : [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    user: null,
    token: null,
    selectedArea: 'All Pune',
    activeLocation: DEFAULT_LOCATION,
    locationPermission: 'prompt',
    recentSearches: [],
  };
}

function persistAuth(state: AuthState) {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

const authSlice = createSlice({
  name: 'auth',
  initialState: loadInitialAuth(),
  reducers: {
    setSession: (state, action: PayloadAction<{ user: User; token: string }>) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      persistAuth(state);
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      persistAuth(state);
    },
    setSelectedArea: (state, action: PayloadAction<string>) => {
      state.selectedArea = action.payload;
      const preset = AREA_COORDS[action.payload];
      if (preset) {
        state.activeLocation = {
          label: action.payload,
          formattedAddress: `${action.payload}, Pune, Maharashtra, India`,
          locality: action.payload === 'All Pune' ? 'Koregaon Park' : action.payload,
          area: action.payload,
          city: 'Pune',
          state: 'Maharashtra',
          country: 'India',
          postalCode: preset.postalCode,
          lat: preset.lat,
          lng: preset.lng,
          source: 'PRESET',
        };
      }
      persistAuth(state);
    },
    setActiveLocation: (state, action: PayloadAction<ActiveLocationState>) => {
      state.activeLocation = action.payload;
      state.selectedArea = action.payload.area || action.payload.locality || state.selectedArea;
      persistAuth(state);
    },
    setLocationPermission: (
      state,
      action: PayloadAction<'prompt' | 'granted' | 'denied' | 'unavailable'>
    ) => {
      state.locationPermission = action.payload;
      persistAuth(state);
    },
    toggleFavoriteLocal: (state, action: PayloadAction<string>) => {
      if (!state.user) return;
      const id = action.payload;
      const exists = state.user.favorites.includes(id);
      state.user.favorites = exists
        ? state.user.favorites.filter((f) => f !== id)
        : [...state.user.favorites, id];
      persistAuth(state);
    },
    addRecentSearch: (state, action: PayloadAction<string>) => {
      const q = action.payload.trim();
      if (!q) return;
      state.recentSearches = [q, ...state.recentSearches.filter((s) => s !== q)].slice(0, 6);
      persistAuth(state);
    },
  },
});

export interface CartItem {
  itemId: string;
  title: string;
  sellerId: string;
  sellerName: string;
  orderType: 'REGULAR' | 'SURPLUS' | 'FESTIVAL_SURPLUS' | 'SURPRISE_BOX' | 'GROCERY_SURPLUS';
  unitOriginalPrice: number;
  unitPrice: number;
  quantity: number;
  maxQuantity: number;
  dietaryType: DietaryType;
  imageUrl: string;
}

interface CartState {
  sellerId: string | null;
  sellerName: string | null;
  orderType: CartItem['orderType'] | null;
  items: CartItem[];
}

const initialCart: CartState = {
  sellerId: null,
  sellerName: null,
  orderType: null,
  items: [],
};

const cartSlice = createSlice({
  name: 'cart',
  initialState: initialCart,
  reducers: {
    addToCart: (state, action: PayloadAction<CartItem>) => {
      const incoming = action.payload;
      if (
        (state.sellerId && state.sellerId !== incoming.sellerId) ||
        (state.orderType && state.orderType !== incoming.orderType)
      ) {
        state.items = [incoming];
        state.sellerId = incoming.sellerId;
        state.sellerName = incoming.sellerName;
        state.orderType = incoming.orderType;
        return;
      }

      state.sellerId = incoming.sellerId;
      state.sellerName = incoming.sellerName;
      state.orderType = incoming.orderType;

      const existing = state.items.find((i) => i.itemId === incoming.itemId);
      if (existing) {
        existing.quantity = Math.min(incoming.maxQuantity, existing.quantity + incoming.quantity);
        existing.unitPrice = incoming.unitPrice;
      } else {
        state.items.push(incoming);
      }
    },
    updateQuantity: (state, action: PayloadAction<{ itemId: string; quantity: number }>) => {
      const item = state.items.find((i) => i.itemId === action.payload.itemId);
      if (!item) return;
      if (action.payload.quantity <= 0) {
        state.items = state.items.filter((i) => i.itemId !== action.payload.itemId);
      } else {
        item.quantity = Math.min(item.maxQuantity, action.payload.quantity);
      }
      if (state.items.length === 0) {
        state.sellerId = null;
        state.sellerName = null;
        state.orderType = null;
      }
    },
    clearCart: (state) => {
      state.sellerId = null;
      state.sellerName = null;
      state.orderType = null;
      state.items = [];
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logout, (state) => {
      state.sellerId = null;
      state.sellerName = null;
      state.orderType = null;
      state.items = [];
    });
  },
});

interface NotificationsState {
  ownerUserId: string | null;
  items: NotificationItem[];
  unreadCount: number;
}

const initialNotifications: NotificationsState = {
  ownerUserId: null,
  items: [],
  unreadCount: 0,
};

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState: initialNotifications,
  reducers: {
    setNotificationsData: (
      state,
      action: PayloadAction<{ ownerUserId: string; items: NotificationItem[]; unreadCount: number }>
    ) => {
      state.ownerUserId = action.payload.ownerUserId;
      state.items = action.payload.items;
      state.unreadCount = action.payload.unreadCount;
    },
    prependNotification: (state, action: PayloadAction<{ ownerUserId: string; item: NotificationItem; unreadCount?: number }>) => {
      // Strictly reject notifications that do not belong to the active user
      const recipient = action.payload.item.recipientUserId || action.payload.item.userId;
      if (recipient !== action.payload.ownerUserId) return;
      if (state.ownerUserId && state.ownerUserId !== action.payload.ownerUserId) return;
      state.ownerUserId = action.payload.ownerUserId;
      if (!state.items.some((n) => n.id === action.payload.item.id)) {
        state.items = [action.payload.item, ...state.items];
      }
      state.unreadCount =
        action.payload.unreadCount ??
        state.items.filter((n) => !(n.isRead ?? n.read)).length;
    },
    syncUnreadCount: (state, action: PayloadAction<number>) => {
      state.unreadCount = action.payload;
    },
    markReadLocal: (state, action: PayloadAction<string>) => {
      state.items = state.items.map((n) =>
        n.id === action.payload ? { ...n, isRead: true, read: true } : n
      );
      state.unreadCount = state.items.filter((n) => !(n.isRead ?? n.read)).length;
    },
    markAllReadLocal: (state) => {
      state.items = state.items.map((n) => ({ ...n, isRead: true, read: true }));
      state.unreadCount = 0;
    },
    removeNotificationLocal: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((n) => n.id !== action.payload);
      state.unreadCount = state.items.filter((n) => !(n.isRead ?? n.read)).length;
    },
    resetNotifications: (state) => {
      state.ownerUserId = null;
      state.items = [];
      state.unreadCount = 0;
    },
  },
  extraReducers: (builder) => {
    // Automatically clear notification state on logout OR account switching!
    builder.addCase(logout, (state) => {
      state.ownerUserId = null;
      state.items = [];
      state.unreadCount = 0;
    });
    builder.addCase(setSession, (state, action) => {
      if (state.ownerUserId !== action.payload.user.id) {
        state.ownerUserId = action.payload.user.id;
        state.items = [];
        state.unreadCount = 0;
      }
    });
  },
});

export const {
  setSession,
  logout,
  setSelectedArea,
  setActiveLocation,
  setLocationPermission,
  toggleFavoriteLocal,
  addRecentSearch,
} = authSlice.actions;
export const { addToCart, updateQuantity, clearCart } = cartSlice.actions;
export const {
  setNotificationsData,
  prependNotification,
  syncUnreadCount,
  markReadLocal,
  markAllReadLocal,
  removeNotificationLocal,
  resetNotifications,
} = notificationsSlice.actions;

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    cart: cartSlice.reducer,
    notifications: notificationsSlice.reducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
