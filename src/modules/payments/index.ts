export * from "./types";
export * from "./memo-parser";
export * from "./banks";
export * from "./vietqr";
export * from "./pay-personal-client";
export * from "./gas-bridge-template";
export * from "./webhook-processor";
export * from "./adapters/hmac-webhook.adapter";
export * from "./adapters/pay-personal.adapter";

import { hmacWebhookAdapter } from "./adapters/hmac-webhook.adapter";
import { payPersonalAdapter } from "./adapters/pay-personal.adapter";
import type { PaymentWebhookAdapter } from "./types";

export const PAYMENT_ADAPTERS: Record<string, PaymentWebhookAdapter> = {
  "pay-personal": payPersonalAdapter,
  "hmac-sha256-webhook": hmacWebhookAdapter,
  generic: hmacWebhookAdapter,
};
