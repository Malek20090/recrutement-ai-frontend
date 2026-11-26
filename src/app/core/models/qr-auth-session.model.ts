export type QrAuthStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'EXPIRED'
  | 'REJECTED'
  | 'CONSUMED';

export interface QrAuthSession {
  sessionId: string;
  status: QrAuthStatus;
  qrCodeUrl: string;
  expiresAt: string;
}
