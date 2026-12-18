import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { DietaryType, NotificationItem, User } from '../types/api';

const AUTH_STORAGE_KEY = 'feastsave_auth_v1';

interface AuthState {
  user: User | null;
  token: string | null;
  selectedArea: string;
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
          recentSearches: Array.isArray(parsed.recentSearches) ? parsed.recentSearches : [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { user: null, token: null, selectedArea: 'All Pune', recentSearches: [] };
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

export const { setSession, logout, setSelectedArea, toggleFavoriteLocal, addRecentSearch } =
  authSlice.actions;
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
