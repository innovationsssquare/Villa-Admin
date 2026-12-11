import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { GetAllTickets } from "@/lib/API/Messages/Messages";

// Thunk to fetch all tickets / conversations
export const fetchAllTickets = createAsyncThunk(
  "tickets/fetchAllTickets",
  async (role, { rejectWithValue }) => {
    try {
      const response = await GetAllTickets(role);
      if (
        !response ||
        response.success === false ||
        response.status === false ||
        response.status === "error"
      ) {
        return rejectWithValue(response?.message || "Failed to fetch conversations.");
      }
      return {
        tickets: Array.isArray(response.data) ? response.data : [],
        stats: response.stats || null,
      };
    } catch (error) {
      return rejectWithValue(error?.message || "Failed to fetch conversations.");
    }
  }
);

const ticketSlice = createSlice({
  name: "tickets",
  initialState: {
    tickets: [],
    stats: null,
    loading: false,
    error: null,
  },
  reducers: {
    clearTickets: (state) => {
      state.tickets = [];
      state.stats = null;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllTickets.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAllTickets.fulfilled, (state, action) => {
        state.loading = false;
        state.tickets = action.payload?.tickets || [];
        state.stats = action.payload?.stats || null;
      })
      .addCase(fetchAllTickets.rejected, (state, action) => {
        state.loading = false;
        state.tickets = [];
        state.error = action.payload || "Failed to fetch tickets.";
      });
  },
});

export const { clearTickets } = ticketSlice.actions;

export default ticketSlice.reducer;
