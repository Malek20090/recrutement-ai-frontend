export type QrAuthStatus =
  | 'PENDING'
  | 'SUCCESS'
  | 'EXPIRED'
  | 'FAILED';

export interface QrAuthSession {
  id: string;
  qrPayload?: string;
  signedUrl?: string;
  expiresAt: string;
  status: QrAuthStatus;
}

export interface QrAuthStatusResponse {
  id: string;
  status: QrAuthStatus;
  message?: string;
  redirectUrl?: string;
}
