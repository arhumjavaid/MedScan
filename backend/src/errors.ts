import type { ApiErrorCode } from './contract.js';

const STATUS: Record<ApiErrorCode, number> = {
  invalid_request: 400, unauthorized: 401, not_found: 404, already_submitted: 409, image_missing: 409,
  image_invalid: 422, rate_limited: 429, provider_timeout: 504, provider_failed: 502,
  not_configured: 503, internal: 500,
};

/** Messages are shown to users as they are, so never put provider output or image content in one. */
export class ApiError extends Error {
  readonly status: number;
  constructor(readonly code: ApiErrorCode, message: string, readonly logDetail?: string) {
    super(message);
    this.status = STATUS[code];
  }
}
