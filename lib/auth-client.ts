import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
});

// Explicit user type matching the Drizzle schema + better-auth core fields
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  createdAt: Date;
  updatedAt: Date;
  // custom fields from additionalFields config
  role?: string;
  studentId?: string | null;
  academicYear?: string | null;
  classSection?: string | null;
  specialization?: string | null;
  department?: string | null;
}

export interface AuthSession {
  id: string;
  userId: string;
  expiresAt: Date;
  token: string;
  createdAt: Date;
  updatedAt: Date;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface ClientSession {
  user: AuthUser;
  session: AuthSession;
}
