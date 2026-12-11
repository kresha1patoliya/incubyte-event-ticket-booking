export type UserRole = 'USER' | 'ADMIN';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPriceCents: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPriceCents: number;
  bookedAt: Date;
  status: BookingStatus;
}
