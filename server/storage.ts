import { markPaymentActivity } from "./night-pause";
import {
  roomCategories,
  users,
  roomBookings,
  idProofs,
  adminUsers,
  foodSettings,
  extraBedInventory,
  passwordResetTokens,
  whatsappConfig,
  whatsappTemplates,
  whatsappNotificationRecipients,
  trusteeReservedDates,
  paymentGateways,
  paymentTransactions,
  dismissedReconciliationPayments,
  otpVerifications,
  type RoomCategory,
  type User,
  type RoomBooking,
  type IdProof,
  type AdminUser,
  type FoodSettings,
  type ExtraBedInventory,
  type WhatsAppConfig,
  type WhatsAppTemplate,
  type WhatsAppNotificationRecipient,
  type TrusteeReservedDate,
  type PaymentGateway,
  type PaymentTransaction,
  type DismissedReconciliationPayment,
  type OTPVerification,
  type InsertRoomCategory,
  type InsertUser,
  type InsertRoomBooking,
  type InsertIdProof,
  type InsertAdminUser,
  type InsertFoodSettings,
  type InsertExtraBedInventory,
  type InsertWhatsAppConfig,
  type InsertWhatsAppTemplate,
  type InsertWhatsAppNotificationRecipient,
  type InsertTrusteeReservedDate,
  type InsertPaymentGateway,
  type InsertPaymentTransaction,
  type InsertOTPVerification,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, gte, lte, desc, asc, lt, gt, ne, sql, ilike, inArray } from "drizzle-orm";

// Thrown by createRoomBooking when the requested room category doesn't
// actually have enough units left for the requested dates - route handlers
// catch this to return a clean 400 instead of a generic 500.
export class InsufficientAvailabilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsufficientAvailabilityError";
  }
}

export interface BookingListFilters {
  search?: string;
  checkinFrom?: string;
  checkinTo?: string;
  // Admin bookings table defaults to hiding cancelled bookings so they don't
  // mix in with confirmed/paid ones - "cancelled" shows only cancelled,
  // "all" (or omitted) applies no status filter at all.
  status?: "active" | "cancelled" | "all";
}

export interface IStorage {
  // Room Categories
  getRoomCategories(): Promise<RoomCategory[]>;
  getRoomCategory(id: number): Promise<RoomCategory | undefined>;
  createRoomCategory(category: InsertRoomCategory): Promise<RoomCategory>;
  updateRoomCategory(id: number, category: Partial<InsertRoomCategory>): Promise<RoomCategory>;
  deleteRoomCategory(id: number): Promise<void>;

  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByMobile(mobile: string): Promise<User | undefined>;
  getUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<InsertUser>): Promise<User>;
  deleteUser(id: number): Promise<void>;
  getTrustees(): Promise<User[]>;

  // Room Bookings
  getRoomBookings(): Promise<RoomBooking[]>;
  getRoomBooking(id: number): Promise<RoomBooking | undefined>;
  getRoomBookingByBookingId(bookingId: string): Promise<RoomBooking | undefined>;
  getRoomBookingByPaymentReference(paymentReference: string): Promise<RoomBooking | undefined>;
  createRoomBooking(booking: InsertRoomBooking & { bookingId: string }): Promise<RoomBooking>;
  updateRoomBooking(id: number, booking: Partial<RoomBooking>): Promise<RoomBooking>;
  cancelRoomBookingIfConfirmed(id: number): Promise<RoomBooking | undefined>;
  cancelRoomBookingIfNotCancelled(id: number): Promise<RoomBooking | undefined>;
  getBookingsByDateRange(startDate: Date | string, endDate: Date | string): Promise<RoomBooking[]>;
  getTodaysCheckins(): Promise<RoomBooking[]>;
  getTodaysCheckouts(): Promise<RoomBooking[]>;
  getRecentBookings(limit: number, offset?: number, filters?: BookingListFilters): Promise<RoomBooking[]>;
  getTotalBookingsCount(filters?: BookingListFilters): Promise<number>;

  // ID Proofs
  getIdProofsByBookingId(bookingId: number): Promise<IdProof[]>;
  createIdProof(idProof: InsertIdProof): Promise<IdProof>;

  // Admin Users
  getAdminUser(id: number): Promise<AdminUser | undefined>;
  getAdminUserByEmail(email: string): Promise<AdminUser | undefined>;
  createAdminUser(admin: InsertAdminUser): Promise<AdminUser>;

  
  // Food Settings
  getFoodSettings(): Promise<FoodSettings | undefined>;
  updateFoodSettings(settings: Partial<InsertFoodSettings>): Promise<FoodSettings>;

  // Extra Bed Inventory
  getExtraBedInventory(): Promise<ExtraBedInventory | undefined>;
  updateExtraBedInventory(updates: Partial<InsertExtraBedInventory>): Promise<ExtraBedInventory>;
  getExtraBedsReservedForDateRange(startDate: Date | string, endDate: Date | string): Promise<number>;

  // Password Reset Tokens
  createPasswordResetToken(userId: number, token: string, expiresAt: Date): Promise<void>;
  getPasswordResetToken(token: string): Promise<{ id: number; userId: number; used: boolean; expiresAt: string } | undefined>;
  markPasswordResetTokenAsUsed(tokenId: number): Promise<void>;
  updateUserPassword(userId: number, hashedPassword: string): Promise<void>;

  // WhatsApp Configuration
  getWhatsAppConfig(): Promise<WhatsAppConfig | undefined>;
  createOrUpdateWhatsAppConfig(config: InsertWhatsAppConfig): Promise<WhatsAppConfig>;

  // WhatsApp Templates
  getWhatsAppTemplates(): Promise<WhatsAppTemplate[]>;
  createWhatsAppTemplate(template: InsertWhatsAppTemplate): Promise<WhatsAppTemplate>;
  updateWhatsAppTemplate(id: number, template: Partial<WhatsAppTemplate>): Promise<WhatsAppTemplate>;
  deleteWhatsAppTemplate(id: number): Promise<void>;

  // Trustee Reserved Dates
  getTrusteeReservedDates(): Promise<TrusteeReservedDate[]>;
  createTrusteeReservedDate(reservedDate: InsertTrusteeReservedDate): Promise<TrusteeReservedDate>;
  updateTrusteeReservedDate(id: number, reservedDate: Partial<TrusteeReservedDate>): Promise<TrusteeReservedDate>;
  deleteTrusteeReservedDate(id: number): Promise<void>;
  getTrusteeReservedDatesEnabled(): Promise<TrusteeReservedDate[]>;
  getNonTrusteeBookingsOnDate(dateStr: string): Promise<Array<{ bookingId: string; guestName: string; categoryName: string; checkinDate: Date; checkoutDate: Date; status: string; paymentStatus: string }>>;

  // Payment Gateways
  getPaymentGateways(): Promise<PaymentGateway[]>;
  getActivePaymentGateways(): Promise<PaymentGateway[]>;
  getPaymentGateway(id: number): Promise<PaymentGateway | undefined>;
  getPaymentGatewayByName(gatewayName: string): Promise<PaymentGateway | undefined>;
  createPaymentGateway(gateway: InsertPaymentGateway): Promise<PaymentGateway>;
  updatePaymentGateway(id: number, gateway: Partial<PaymentGateway>): Promise<PaymentGateway>;
  deletePaymentGateway(id: number): Promise<void>;

  // Payment Transactions
  getPaymentTransactions(): Promise<PaymentTransaction[]>;
  getPaymentTransaction(id: number): Promise<PaymentTransaction | undefined>;
  getPaymentTransactionByTransactionId(transactionId: string): Promise<PaymentTransaction | undefined>;
  getPaymentTransactionsByBookingId(bookingId: number): Promise<PaymentTransaction[]>;
  createPaymentTransaction(transaction: InsertPaymentTransaction): Promise<PaymentTransaction>;
  updatePaymentTransaction(id: number, transaction: Partial<PaymentTransaction>): Promise<PaymentTransaction>;
  getDismissedReconciliationPaymentIds(): Promise<Set<string>>;
  dismissReconciliationPayment(paymentId: string, note?: string): Promise<DismissedReconciliationPayment>;

  // OTP Verification
  createOTPVerification(otpData: InsertOTPVerification): Promise<OTPVerification>;
  getOTPVerification(mobile: string, otp: string): Promise<OTPVerification | undefined>;
  getLatestOTPVerification(mobile: string): Promise<OTPVerification | undefined>;
  deleteOTPVerification(id: number): Promise<void>;
  markOTPAsVerified(id: number): Promise<void>;
  incrementOTPAttempts(id: number): Promise<void>;
  cleanupExpiredOTPs(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Room Categories
  async getRoomCategories(): Promise<RoomCategory[]> {
    return await db.select().from(roomCategories).orderBy(asc(roomCategories.name));
  }

  async getRoomCategory(id: number): Promise<RoomCategory | undefined> {
    const [category] = await db.select().from(roomCategories).where(eq(roomCategories.id, id));
    return category;
  }

  async createRoomCategory(category: InsertRoomCategory): Promise<RoomCategory> {
    const [newCategory] = await db.insert(roomCategories).values(category).returning();
    return newCategory;
  }

  async updateRoomCategory(id: number, category: Partial<InsertRoomCategory>): Promise<RoomCategory> {
    const [updatedCategory] = await db
      .update(roomCategories)
      .set(category)
      .where(eq(roomCategories.id, id))
      .returning();
    return updatedCategory;
  }

  async deleteRoomCategory(id: number): Promise<void> {
    await db.delete(roomCategories).where(eq(roomCategories.id, id));
  }

  // Users
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    // Case-insensitive: 4 existing accounts have mixed-case stored emails
    // (e.g. "KATARIA1967@GMAIL.COM"), and email is now a primary login
    // identifier - an exact-match lookup would silently lock those accounts
    // out the moment someone types their own address in lowercase.
    const [user] = await db.select().from(users).where(sql`lower(${users.email}) = lower(${email})`);
    return user;
  }

  async getUserByMobile(mobile: string): Promise<User | undefined> {
    // Accounts have mobile stored with or without a "+91" prefix depending on
    // which signup/login path created them - an exact-match lookup here is
    // what let two accounts exist for the same real phone number (one
    // "+91"-prefixed, one not), and made OTP login land on whichever one
    // happened to match the caller's format instead of the right account.
    const cleanMobile = mobile.replace(/^\+91/, '').replace(/\s+/g, '');
    const [user] = await db
      .select()
      .from(users)
      .where(sql`CASE WHEN ${users.mobile} LIKE '+91%' THEN substring(${users.mobile} from 4) ELSE ${users.mobile} END = ${cleanMobile}`);
    return user;
  }

  async getUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(users.createdAt);
  }

  async createUser(user: InsertUser): Promise<User> {
    const [newUser] = await db.insert(users).values(user).returning();
    return newUser;
  }

  async updateUser(id: number, user: Partial<InsertUser>): Promise<User> {
    const [updatedUser] = await db.update(users).set(user).where(eq(users.id, id)).returning();
    return updatedUser;
  }

  async deleteUser(id: number): Promise<void> {
    // Get user details before deletion for backup reference
    const user = await this.getUser(id);
    if (!user) {
      throw new Error("User not found");
    }
    
    // Update all user's bookings to preserve them with guest info
    // For now, we'll skip updating userId to null since the schema requires it
    // The bookings will remain linked to preserve referential integrity
    // In a production system, you might want to create a "deleted users" table
    // await db
    //   .update(roomBookings)
    //   .set({
    //     guestName: user.name,
    //     guestEmail: user.email,
    //     guestMobile: user.mobile || "",
    //   })
    //   .where(eq(roomBookings.userId, id));
    
    // Keep ID proofs - they remain linked to bookings
    // No need to delete ID proofs as they're linked to bookings, not users directly
    
    // Finally delete only the user account
    await db.delete(users).where(eq(users.id, id));
  }

  async getTrustees(): Promise<User[]> {
    return await db.select().from(users).where(eq(users.isTrustee, true)).orderBy(asc(users.name));
  }

  // Room Bookings
  async getRoomBookings(): Promise<RoomBooking[]> {
    // Most recently active first (payment confirmed, checked in/out,
    // cancelled, etc.), not just most recently created.
    return await db.select().from(roomBookings).orderBy(desc(roomBookings.updatedAt));
  }

  async getRoomBooking(id: number): Promise<RoomBooking | undefined> {
    const [booking] = await db.select().from(roomBookings).where(eq(roomBookings.id, id));
    return booking;
  }

  async getRoomBookingByBookingId(bookingId: string): Promise<RoomBooking | undefined> {
    const [booking] = await db.select().from(roomBookings).where(eq(roomBookings.bookingId, bookingId));
    return booking;
  }

  // Some bookings (anything created under the pre-7b57062 "pay first" flow)
  // never got a payment_transactions row at all - this is the only way to
  // find them by Razorpay payment ID. See payment-reconciliation.ts.
  async getRoomBookingByPaymentReference(paymentReference: string): Promise<RoomBooking | undefined> {
    const [booking] = await db.select().from(roomBookings).where(eq(roomBookings.paymentReference, paymentReference));
    return booking;
  }

  async createRoomBooking(booking: InsertRoomBooking & { bookingId: string }): Promise<RoomBooking> {
    return await db.transaction(async (tx) => {
      // Lock the room category row for the rest of this transaction, so a
      // second concurrent booking for the same category has to wait here
      // until this one commits or rolls back. Without this, two requests
      // for the last available room can both read "1 room free" before
      // either has inserted anything, and both succeed - the classic
      // check-then-act race. Locking the category (which always exists,
      // unlike the not-yet-inserted booking row) is what actually
      // serializes concurrent attempts for the same category.
      const [category] = await tx
        .select()
        .from(roomCategories)
        .where(eq(roomCategories.id, booking.roomCategoryId))
        .for("update");

      if (!category) {
        throw new Error("Room category not found");
      }

      const checkin = new Date(booking.checkinDate as any);
      const checkout = new Date(booking.checkoutDate as any);
      const requestedRooms = booking.roomsBooked || 1;

      // Same overlap and "what counts as booked" rules as
      // getBookingsByDateRange: cancelled bookings don't hold inventory,
      // and two stays overlap when each one's checkin is before the
      // other's checkout.
      const overlapping = await tx
        .select()
        .from(roomBookings)
        .where(and(
          eq(roomBookings.roomCategoryId, booking.roomCategoryId),
          ne(roomBookings.status, "cancelled"),
          lt(roomBookings.checkinDate, checkout),
          gt(roomBookings.checkoutDate, checkin),
        ));

      const alreadyBooked = overlapping.reduce((sum, b) => sum + (b.roomsBooked || 1), 0);

      if (alreadyBooked + requestedRooms > category.totalUnits) {
        throw new InsufficientAvailabilityError(
          `Only ${Math.max(0, category.totalUnits - alreadyBooked)} room(s) of ${category.name} are available for these dates, not ${requestedRooms}.`
        );
      }

      const [newBooking] = await tx.insert(roomBookings).values(booking).returning();
      return newBooking;
    });
  }

  async updateRoomBooking(id: number, booking: Partial<RoomBooking>): Promise<RoomBooking> {
    const [updatedBooking] = await db
      .update(roomBookings)
      .set(booking)
      .where(eq(roomBookings.id, id))
      .returning();
    return updatedBooking;
  }

  // Atomically flips status confirmed -> cancelled, only succeeding if the
  // row is still "confirmed" at the moment of the update. Returns undefined
  // if it wasn't (already cancelled, e.g. by a concurrent request). Callers
  // use this to decide whether THIS request is the one that actually
  // cancelled the booking, so a refund is only ever attempted once - a
  // plain read-then-write here would let two near-simultaneous cancel
  // requests (a double-click, a client retry) both see "confirmed" and both
  // trigger a refund.
  async cancelRoomBookingIfConfirmed(id: number): Promise<RoomBooking | undefined> {
    const [cancelledBooking] = await db
      .update(roomBookings)
      .set({ status: "cancelled" })
      .where(and(eq(roomBookings.id, id), eq(roomBookings.status, "confirmed")))
      .returning();
    return cancelledBooking;
  }

  // Same idea as cancelRoomBookingIfConfirmed, but for the admin cancel path,
  // which (unlike the guest self-service one) can cancel a booking from any
  // non-cancelled status, not just "confirmed".
  async cancelRoomBookingIfNotCancelled(id: number): Promise<RoomBooking | undefined> {
    const [cancelledBooking] = await db
      .update(roomBookings)
      .set({ status: "cancelled" })
      .where(and(eq(roomBookings.id, id), ne(roomBookings.status, "cancelled")))
      .returning();
    return cancelledBooking;
  }

  async getBookingsByDateRange(startDate: Date | string, endDate: Date | string): Promise<RoomBooking[]> {
    // Get all bookings and filter in JavaScript to avoid date conversion issues
    const allBookings = await db
      .select()
      .from(roomBookings)
      .where(ne(roomBookings.status, "cancelled"))
      .orderBy(asc(roomBookings.checkinDate));
    
    // Convert input dates to Date objects for comparison
    const start = typeof startDate === 'string' ? new Date(startDate) : startDate;
    const end = typeof endDate === 'string' ? new Date(endDate) : endDate;
    
    // Filter bookings that overlap with the requested date range
    // Overlap occurs when: booking.checkinDate < endDate AND booking.checkoutDate > startDate
    return allBookings.filter(booking => {
      const checkin = new Date(booking.checkinDate);
      const checkout = new Date(booking.checkoutDate);
      
      return checkin < end && checkout > start;
    });
  }

  async getTodaysCheckins(): Promise<RoomBooking[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return await db
      .select()
      .from(roomBookings)
      .where(
        and(
          gte(roomBookings.checkinDate, today),
          lte(roomBookings.checkinDate, tomorrow),
          eq(roomBookings.status, "confirmed"),
          // Exclude abandoned pay_online attempts - see buildBookingSearchConditions.
          or(ne(roomBookings.paymentMethod, "pay_online"), ne(roomBookings.paymentStatus, "unpaid"))
        )
      )
      .orderBy(asc(roomBookings.checkinDate));
  }

  async getTodaysCheckouts(): Promise<RoomBooking[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return await db
      .select()
      .from(roomBookings)
      .where(
        and(
          gte(roomBookings.checkoutDate, today),
          lte(roomBookings.checkoutDate, tomorrow),
          eq(roomBookings.status, "checked_in")
        )
      )
      .orderBy(asc(roomBookings.checkoutDate));
  }

  // Search matches the booking's own id, or the guest's name/email/mobile on
  // the linked users row - not room_bookings.primaryGuest*, which is almost
  // always null (see the Aradhana Jain investigation: guest details land on
  // the users row, not that column). Resolves matching user ids first rather
  // than joining, since this app's guest volume is small and it keeps the
  // return shape a plain RoomBooking[] like every other query here.
  private async buildBookingSearchConditions(filters?: BookingListFilters) {
    const conditions = [];
    // A pay_online booking row is created the moment the guest reaches the
    // payment step, before Razorpay has actually confirmed anything - if
    // they close the tab or the payment fails, that row is left permanently
    // "confirmed" + "unpaid" with no further update ever coming. Hide those
    // abandoned attempts from every admin booking list; a genuinely
    // completed booking always carries a real paymentStatus (paid,
    // paid_online, paid_checkin, pending with a reference, etc.).
    conditions.push(
      or(
        ne(roomBookings.paymentMethod, "pay_online"),
        ne(roomBookings.paymentStatus, "unpaid")
      )
    );
    if (filters?.checkinFrom) {
      conditions.push(gte(roomBookings.checkinDate, new Date(filters.checkinFrom)));
    }
    if (filters?.checkinTo) {
      conditions.push(lte(roomBookings.checkinDate, new Date(filters.checkinTo)));
    }
    if (filters?.status === "active") {
      conditions.push(ne(roomBookings.status, "cancelled"));
    } else if (filters?.status === "cancelled") {
      conditions.push(eq(roomBookings.status, "cancelled"));
    }
    if (filters?.search) {
      const term = `%${filters.search.trim()}%`;
      const matchingUsers = await db
        .select({ id: users.id })
        .from(users)
        .where(or(ilike(users.name, term), ilike(users.email, term), ilike(users.mobile, term)));
      const userIds = matchingUsers.map((u) => u.id);
      conditions.push(
        userIds.length > 0
          ? or(ilike(roomBookings.bookingId, term), inArray(roomBookings.userId, userIds))
          : ilike(roomBookings.bookingId, term)
      );
    }
    return conditions;
  }

  async getRecentBookings(limit: number, offset: number = 0, filters?: BookingListFilters): Promise<RoomBooking[]> {
    const conditions = await this.buildBookingSearchConditions(filters);
    // Most recently active first (payment confirmed, checked in/out,
    // cancelled, etc.), not just most recently created - a booking made
    // hours or days ago that was just paid now surfaces at the top.
    const query = db.select().from(roomBookings).orderBy(desc(roomBookings.updatedAt)).limit(limit).offset(offset);
    return conditions.length > 0 ? await query.where(and(...conditions)) : await query;
  }

  async getTotalBookingsCount(filters?: BookingListFilters): Promise<number> {
    const conditions = await this.buildBookingSearchConditions(filters);
    const query = db.select({ count: sql<number>`count(*)` }).from(roomBookings);
    const result = conditions.length > 0 ? await query.where(and(...conditions)) : await query;
    return parseInt(result[0]?.count?.toString() || '0');
  }

  // ID Proofs
  async getIdProofsByBookingId(bookingId: number): Promise<IdProof[]> {
    return await db.select().from(idProofs).where(eq(idProofs.bookingId, bookingId));
  }

  async createIdProof(idProof: InsertIdProof): Promise<IdProof> {
    const [newIdProof] = await db.insert(idProofs).values(idProof).returning();
    return newIdProof;
  }

  // Admin Users
  async getAdminUser(id: number): Promise<AdminUser | undefined> {
    const [admin] = await db.select().from(adminUsers).where(eq(adminUsers.id, id));
    return admin;
  }

  async getAdminUserByEmail(email: string): Promise<AdminUser | undefined> {
    const [admin] = await db.select().from(adminUsers).where(eq(adminUsers.email, email));
    return admin;
  }

  async createAdminUser(admin: InsertAdminUser): Promise<AdminUser> {
    const [newAdmin] = await db.insert(adminUsers).values(admin).returning();
    return newAdmin;
  }

  // Trustee Auto Bookings
  // Trustee auto-booking methods - REMOVED per user request
  // async getTrusteeAutoBookings(): Promise<TrusteeAutoBooking[]> {
  //   return await db.select().from(trusteeAutoBookings).orderBy(desc(trusteeAutoBookings.createdAt));
  // }

  // async createTrusteeAutoBooking(autoBooking: InsertTrusteeAutoBooking): Promise<TrusteeAutoBooking> {
  //   const [newAutoBooking] = await db.insert(trusteeAutoBookings).values(autoBooking).returning();
  //   return newAutoBooking;
  // }

  // async updateTrusteeAutoBooking(id: number, autoBooking: Partial<TrusteeAutoBooking>): Promise<TrusteeAutoBooking> {
  //   const [updatedAutoBooking] = await db
  //     .update(trusteeAutoBookings)
  //     .set(autoBooking)
  //     .where(eq(trusteeAutoBookings.id, id))
  //     .returning();
  //   return updatedAutoBooking;
  // }

  // async getTrusteeAutoBookingsByMonth(year: number, month: number): Promise<TrusteeAutoBooking[]> {
  //   const startDate = new Date(year, month - 1, 1);
  //   const endDate = new Date(year, month, 0);

  //   return await db
  //     .select()
  //     .from(trusteeAutoBookings)
  //     .where(
  //       and(
  //         gte(trusteeAutoBookings.bookingDate, startDate),
  //         lte(trusteeAutoBookings.bookingDate, endDate)
  //       )
  //     )
  //     .orderBy(asc(trusteeAutoBookings.bookingDate));
  // }

  // Food Settings
  async getFoodSettings(): Promise<FoodSettings | undefined> {
    const [settings] = await db.select().from(foodSettings).limit(1);
    return settings;
  }

  async updateFoodSettings(updates: Partial<InsertFoodSettings>): Promise<FoodSettings> {
    // Get existing settings or use default ID 1
    const existing = await this.getFoodSettings();
    
    if (existing) {
      const [updated] = await db
        .update(foodSettings)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(foodSettings.id, existing.id))
        .returning();
      return updated;
    } else {
      // Create new settings if none exist
      const [created] = await db
        .insert(foodSettings)
        .values(updates)
        .returning();
      return created;
    }
  }

  // Extra Bed Inventory
  async getExtraBedInventory(): Promise<ExtraBedInventory | undefined> {
    const [inventory] = await db.select().from(extraBedInventory).limit(1);
    return inventory;
  }

  async updateExtraBedInventory(updates: Partial<InsertExtraBedInventory>): Promise<ExtraBedInventory> {
    const existing = await this.getExtraBedInventory();
    
    if (existing) {
      const [updated] = await db
        .update(extraBedInventory)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(extraBedInventory.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(extraBedInventory)
        .values(updates)
        .returning();
      return created;
    }
  }

  async getExtraBedsReservedForDateRange(startDate: Date | string, endDate: Date | string): Promise<number> {
    const start = typeof startDate === 'string' ? new Date(startDate) : startDate;
    const end = typeof endDate === 'string' ? new Date(endDate) : endDate;
    
    const result = await db
      .select({ totalExtraBeds: sql<number>`COALESCE(SUM(${roomBookings.extraBeds}), 0)` })
      .from(roomBookings)
      .where(
        and(
          ne(roomBookings.status, 'cancelled'),
          lte(roomBookings.checkinDate, end),
          gte(roomBookings.checkoutDate, start)
        )
      );
    
    return Number(result[0]?.totalExtraBeds || 0);
  }

  // Password Reset Tokens
  async createPasswordResetToken(userId: number, token: string, expiresAt: Date): Promise<void> {
    await db.insert(passwordResetTokens).values({
      userId,
      token,
      expiresAt,
      used: false,
    });
  }

  async getPasswordResetToken(token: string): Promise<{ id: number; userId: number; used: boolean; expiresAt: string } | undefined> {
    const [resetToken] = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.token, token))
      .limit(1);
    
    if (!resetToken) return undefined;
    
    return {
      id: resetToken.id,
      userId: resetToken.userId,
      used: resetToken.used || false,
      expiresAt: resetToken.expiresAt.toISOString()
    };
  }

  async markPasswordResetTokenAsUsed(tokenId: number): Promise<void> {
    await db
      .update(passwordResetTokens)
      .set({ used: true })
      .where(eq(passwordResetTokens.id, tokenId));
  }

  async updateUserPassword(userId: number, hashedPassword: string): Promise<void> {
    await db
      .update(users)
      .set({ password: hashedPassword })
      .where(eq(users.id, userId));
  }

  // WhatsApp Configuration operations
  async getWhatsAppConfig(): Promise<WhatsAppConfig | undefined> {
    const [config] = await db.select().from(whatsappConfig).limit(1);
    return config;
  }

  async createOrUpdateWhatsAppConfig(data: InsertWhatsAppConfig): Promise<WhatsAppConfig> {
    const existingConfig = await this.getWhatsAppConfig();
    
    if (existingConfig) {
      const [updated] = await db
        .update(whatsappConfig)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(whatsappConfig.id, existingConfig.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(whatsappConfig)
        .values(data)
        .returning();
      return created;
    }
  }

  // WhatsApp Template operations
  async getWhatsAppTemplates(): Promise<WhatsAppTemplate[]> {
    return await db.select().from(whatsappTemplates).orderBy(whatsappTemplates.notificationType);
  }

  async getWhatsAppTemplateByType(notificationType: string): Promise<WhatsAppTemplate | undefined> {
    const [template] = await db
      .select()
      .from(whatsappTemplates)
      .where(
        and(
          eq(whatsappTemplates.notificationType, notificationType),
          eq(whatsappTemplates.isActive, true)
        )
      );
    return template;
  }

  async createWhatsAppTemplate(data: InsertWhatsAppTemplate): Promise<WhatsAppTemplate> {
    const [template] = await db
      .insert(whatsappTemplates)
      .values(data)
      .returning();
    return template;
  }

  async updateWhatsAppTemplate(id: number, data: Partial<InsertWhatsAppTemplate>): Promise<WhatsAppTemplate> {
    const [updated] = await db
      .update(whatsappTemplates)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(whatsappTemplates.id, id))
      .returning();
    return updated;
  }

  async deleteWhatsAppTemplate(id: number): Promise<void> {
    await db.delete(whatsappTemplates).where(eq(whatsappTemplates.id, id));
  }

  // WhatsApp Notification Recipients operations
  async getWhatsAppNotificationRecipients(): Promise<WhatsAppNotificationRecipient[]> {
    return await db.select().from(whatsappNotificationRecipients).orderBy(whatsappNotificationRecipients.name);
  }

  async getActiveWhatsAppNotificationRecipients(notificationType: 'daily_report' | 'sold_out_alert'): Promise<WhatsAppNotificationRecipient[]> {
    const column = notificationType === 'daily_report' ? whatsappNotificationRecipients.receiveDailyReport : whatsappNotificationRecipients.receiveSoldOutAlert;
    return await db.select().from(whatsappNotificationRecipients)
      .where(
        and(
          eq(whatsappNotificationRecipients.isActive, true),
          eq(column, true)
        )
      );
  }

  async createWhatsAppNotificationRecipient(data: InsertWhatsAppNotificationRecipient): Promise<WhatsAppNotificationRecipient> {
    const [recipient] = await db
      .insert(whatsappNotificationRecipients)
      .values(data)
      .returning();
    return recipient;
  }

  async updateWhatsAppNotificationRecipient(id: number, data: Partial<InsertWhatsAppNotificationRecipient>): Promise<WhatsAppNotificationRecipient> {
    const [updated] = await db
      .update(whatsappNotificationRecipients)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(whatsappNotificationRecipients.id, id))
      .returning();
    return updated;
  }

  async deleteWhatsAppNotificationRecipient(id: number): Promise<void> {
    await db.delete(whatsappNotificationRecipients).where(eq(whatsappNotificationRecipients.id, id));
  }

  // Trustee Reserved Dates
  async getTrusteeReservedDates(): Promise<TrusteeReservedDate[]> {
    return await db.select().from(trusteeReservedDates).orderBy(asc(trusteeReservedDates.reservedDate));
  }

  async createTrusteeReservedDate(reservedDate: InsertTrusteeReservedDate): Promise<TrusteeReservedDate> {
    const [newReservedDate] = await db.insert(trusteeReservedDates).values(reservedDate).returning();
    return newReservedDate;
  }

  async updateTrusteeReservedDate(id: number, reservedDate: Partial<TrusteeReservedDate>): Promise<TrusteeReservedDate> {
    const [updatedReservedDate] = await db
      .update(trusteeReservedDates)
      .set({ ...reservedDate, updatedAt: new Date() })
      .where(eq(trusteeReservedDates.id, id))
      .returning();
    return updatedReservedDate;
  }

  async deleteTrusteeReservedDate(id: number): Promise<void> {
    await db.delete(trusteeReservedDates).where(eq(trusteeReservedDates.id, id));
  }

  // Live (not cancelled / checked out) non-trustee bookings whose stay covers
  // the given night (YYYY-MM-DD) - these guests aren't affected when a date is
  // reserved for trustees, so admin gets warned before locking over them.
  async getNonTrusteeBookingsOnDate(dateStr: string) {
    const day = new Date(`${dateStr}T00:00:00.000Z`);
    return await db
      .select({
        bookingId: roomBookings.bookingId,
        guestName: sql<string>`coalesce(${roomBookings.primaryGuestName}, ${users.name})`,
        categoryName: roomCategories.name,
        checkinDate: roomBookings.checkinDate,
        checkoutDate: roomBookings.checkoutDate,
        status: roomBookings.status,
        paymentStatus: roomBookings.paymentStatus,
      })
      .from(roomBookings)
      .innerJoin(users, eq(users.id, roomBookings.userId))
      .innerJoin(roomCategories, eq(roomCategories.id, roomBookings.roomCategoryId))
      .where(and(
        ne(roomBookings.status, "cancelled"),
        ne(roomBookings.status, "checked_out"),
        lte(roomBookings.checkinDate, day),
        // overnight stay covering the day, or a same-day stay (billed as 1 night)
        or(gt(roomBookings.checkoutDate, day), and(eq(roomBookings.checkinDate, day), lte(roomBookings.checkoutDate, day))),
        eq(users.isTrustee, false),
      ))
      .orderBy(asc(roomBookings.checkinDate));
  }

  async getTrusteeReservedDatesEnabled(): Promise<TrusteeReservedDate[]> {
    return await db.select().from(trusteeReservedDates)
      .where(eq(trusteeReservedDates.isEnabled, true))
      .orderBy(asc(trusteeReservedDates.reservedDate));
  }

  // Payment Gateways
  async getPaymentGateways(): Promise<PaymentGateway[]> {
    return await db.select().from(paymentGateways).orderBy(asc(paymentGateways.displayName));
  }

  async getActivePaymentGateways(): Promise<PaymentGateway[]> {
    return await db.select().from(paymentGateways)
      .where(eq(paymentGateways.isActive, true))
      .orderBy(asc(paymentGateways.displayName));
  }

  async getPaymentGateway(id: number): Promise<PaymentGateway | undefined> {
    const [gateway] = await db.select().from(paymentGateways).where(eq(paymentGateways.id, id));
    return gateway;
  }

  async getPaymentGatewayByName(gatewayName: string): Promise<PaymentGateway | undefined> {
    const [gateway] = await db.select().from(paymentGateways).where(eq(paymentGateways.gatewayName, gatewayName));
    return gateway;
  }

  async createPaymentGateway(gateway: InsertPaymentGateway): Promise<PaymentGateway> {
    const [newGateway] = await db.insert(paymentGateways).values(gateway).returning();
    return newGateway;
  }

  async updatePaymentGateway(id: number, gateway: Partial<PaymentGateway>): Promise<PaymentGateway> {
    // Remove timestamp fields from the update data as they should be handled by the database
    const { id: _, createdAt, updatedAt, ...updateData } = gateway;
    
    const [updated] = await db
      .update(paymentGateways)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(paymentGateways.id, id))
      .returning();
    return updated;
  }

  async deletePaymentGateway(id: number): Promise<void> {
    await db.delete(paymentGateways).where(eq(paymentGateways.id, id));
  }

  // Payment Transactions
  async getPaymentTransactions(): Promise<PaymentTransaction[]> {
    return await db.select().from(paymentTransactions).orderBy(desc(paymentTransactions.createdAt));
  }

  async getPaymentTransaction(id: number): Promise<PaymentTransaction | undefined> {
    const [transaction] = await db.select().from(paymentTransactions).where(eq(paymentTransactions.id, id));
    return transaction;
  }

  async getPaymentTransactionByTransactionId(transactionId: string): Promise<PaymentTransaction | undefined> {
    const [transaction] = await db.select().from(paymentTransactions).where(eq(paymentTransactions.transactionId, transactionId));
    return transaction;
  }

  async getPaymentTransactionsByBookingId(bookingId: number): Promise<PaymentTransaction[]> {
    return await db.select().from(paymentTransactions)
      .where(eq(paymentTransactions.bookingId, bookingId))
      .orderBy(desc(paymentTransactions.createdAt));
  }

  async getPaymentTransactionByOrderId(orderId: string): Promise<PaymentTransaction | undefined> {
    const [transaction] = await db.select().from(paymentTransactions).where(eq(paymentTransactions.orderId, orderId));
    return transaction;
  }

  async createPaymentTransaction(transaction: InsertPaymentTransaction): Promise<PaymentTransaction> {
    const [newTransaction] = await db.insert(paymentTransactions).values(transaction).returning();
    markPaymentActivity();
    return newTransaction;
  }

  async updatePaymentTransaction(id: number, transaction: Partial<PaymentTransaction>): Promise<PaymentTransaction> {
    const [updated] = await db
      .update(paymentTransactions)
      .set({ ...transaction, updatedAt: new Date() })
      .where(eq(paymentTransactions.id, id))
      .returning();
    return updated;
  }

  // Reconciliation dismissals - an admin reviewed a captured-but-unmatched
  // payment and decided it needs no booking or refund (e.g. a confirmed
  // test charge), so it should stop showing up in the alert going forward.
  async getDismissedReconciliationPaymentIds(): Promise<Set<string>> {
    const rows = await db.select({ paymentId: dismissedReconciliationPayments.paymentId }).from(dismissedReconciliationPayments);
    return new Set(rows.map((r) => r.paymentId));
  }

  async dismissReconciliationPayment(paymentId: string, note?: string): Promise<DismissedReconciliationPayment> {
    const [dismissed] = await db
      .insert(dismissedReconciliationPayments)
      .values({ paymentId, note })
      .onConflictDoNothing()
      .returning();
    // onConflictDoNothing returns nothing on an existing row - fetch it so
    // dismissing an already-dismissed payment is idempotent, not an error.
    if (dismissed) return dismissed;
    const [existing] = await db
      .select()
      .from(dismissedReconciliationPayments)
      .where(eq(dismissedReconciliationPayments.paymentId, paymentId));
    return existing;
  }

  // OTP Verification methods
  async createOTPVerification(otpData: InsertOTPVerification): Promise<OTPVerification> {
    const [newOTP] = await db.insert(otpVerifications).values(otpData).returning();
    return newOTP;
  }

  async getOTPVerification(mobile: string, otp: string): Promise<OTPVerification | undefined> {
    const [verification] = await db
      .select()
      .from(otpVerifications)
      .where(and(
        eq(otpVerifications.mobile, mobile),
        eq(otpVerifications.otp, otp),
        eq(otpVerifications.verified, false),
        gt(otpVerifications.expiresAt, new Date())
      ))
      .orderBy(desc(otpVerifications.createdAt))
      .limit(1);
    return verification;
  }

  async getLatestOTPVerification(mobile: string): Promise<OTPVerification | undefined> {
    const [verification] = await db
      .select()
      .from(otpVerifications)
      .where(eq(otpVerifications.mobile, mobile))
      .orderBy(desc(otpVerifications.createdAt))
      .limit(1);
    return verification;
  }

  // Used to withdraw an OTP whose delivery failed. The record is written
  // before the send is attempted (the code has to exist to be sent), so a
  // failed send would otherwise leave a row behind that the 60-second
  // resend cooldown counts against - locking the customer out of retrying
  // a code that never arrived.
  async deleteOTPVerification(id: number): Promise<void> {
    await db.delete(otpVerifications).where(eq(otpVerifications.id, id));
  }

  async markOTPAsVerified(id: number): Promise<void> {
    await db
      .update(otpVerifications)
      .set({ verified: true })
      .where(eq(otpVerifications.id, id));
  }

  async incrementOTPAttempts(id: number): Promise<void> {
    await db
      .update(otpVerifications)
      .set({ attempts: sql`${otpVerifications.attempts} + 1` })
      .where(eq(otpVerifications.id, id));
  }

  async cleanupExpiredOTPs(): Promise<void> {
    await db
      .delete(otpVerifications)
      .where(lt(otpVerifications.expiresAt, new Date()));
  }
}

export const storage = new DatabaseStorage();
