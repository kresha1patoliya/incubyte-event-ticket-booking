import type { BookingRecord, EventRecord, UserRecord, UserRole } from '../domain/types.js';

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role?: UserRole;
}

export interface IUserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(input: CreateUserInput): Promise<UserRecord>;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPriceCents?: number;
  maxPriceCents?: number;
  referenceTime?: Date;
}

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPriceCents: number;
  seatsAvailable: number;
}

export type UpdateEventInput = CreateEventInput;

export interface IEventRepository {
  findById(id: string): Promise<EventRecord | null>;
  findByEventCode(eventCode: string): Promise<EventRecord | null>;
  findUpcoming(referenceTime: Date): Promise<EventRecord[]>;
  search(filters: EventSearchFilters): Promise<EventRecord[]>;
  create(input: CreateEventInput): Promise<EventRecord>;
  update(id: string, input: UpdateEventInput): Promise<EventRecord>;
  delete(id: string): Promise<void>;
  addSeats(id: string, seats: number): Promise<EventRecord>;
}

export interface BookingWithEvent extends BookingRecord {
  event: EventRecord;
}

export interface IBookingRepository {
  findByUserId(userId: string): Promise<BookingWithEvent[]>;
  findById(id: string): Promise<BookingWithEvent | null>;
  createBookingAtomic(params: {
    userId: string;
    eventId: string;
    tickets: number;
    now: Date;
  }): Promise<BookingWithEvent>;
  cancelBookingAtomic(params: {
    bookingId: string;
    userId: string;
    now: Date;
  }): Promise<BookingWithEvent>;
}
