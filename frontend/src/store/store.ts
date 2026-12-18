import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { DietaryType, User } from '../types/api';

const AUTH_STORAGE_KEY = 'feastsave_auth_v1';

interface AuthState {
  user: User | null;
  token: string | null;
  selectedArea: string;
  recentSearches: string[];
}

function loadInitialAuth(): AuthState {
  try {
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
  } catch {
    // ignore storage errors
  }
  return { user: null, token: null, selectedArea: 'All Pune', recentSearches: [] };
}

const authSlice = createSlice({
  name: 'auth',
  initialState: loadInitialAuth(),
  reducers: {
    setSession: (state, action: PayloadAction<{ user: User; token: string }>) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state));
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state));
    },
    setSelectedArea: (state, action: PayloadAction<string>) => {
      state.selectedArea = action.payload;
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state));
    },
    toggleFavoriteLocal: (state, action: PayloadAction<string>) => {
      if (!state.user) return;
      const id = action.payload;
      const exists = state.user.favorites.includes(id);
      state.user.favorites = exists
        ? state.user.favorites.filter((f) => f !== id)
        : [...state.user.favorites, id];
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state));
    },
    addRecentSearch: (state, action: PayloadAction<string>) => {
      const q = action.payload.trim();
      if (!q) return;
      state.recentSearches = [q, ...state.recentSearches.filter((s) => s !== q)].slice(0, 6);
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state));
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
      // Single-seller & single-order-type MVP cart guard: replace if switching seller/mode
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
});

export const { setSession, logout, setSelectedArea, toggleFavoriteLocal, addRecentSearch } = authSlice.actions;
export const { addToCart, updateQuantity, clearCart } = cartSlice.actions;

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    cart: cartSlice.reducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
