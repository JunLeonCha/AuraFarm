import type { Request } from 'express';
export interface CurrentUser {
  id: string;
  email: string;
  role: 'CUSTOMER' | 'ADMIN';
}
export interface AuthenticatedRequest extends Request {
  user: CurrentUser;
}
