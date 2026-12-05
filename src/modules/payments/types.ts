export type PaymentMatchStatus =
  | "MATCHED"
  | "OVERPAID"
  | "UNDERPAID"
  | "UNMATCHED"
  | "DUPLICATE"
  | "IGNORED";

export interface NormalizedPaymentSignal {
  externalTransactionId: string;
  amount: number;
  rawDescription: string;
  extractedCode: string | null;
  paidAt: Date;
  bankCode?: string;
  direction?: "IN" | "OUT";
  ignored?: boolean;
  ignoreReason?: string;
  senderName?: string;
  accountNumber?: string;
  provider?: string;
  rawPayload: unknown;
}

export interface PaymentWebhookAdapter {
  name: string;
  verifySignature(rawBody: string, headers: Headers, secret: string): boolean;
  parsePayload(rawBody: string): NormalizedPaymentSignal;
}

export interface PaymentProcessResult {
  status: PaymentMatchStatus;
  alreadyProcessed?: boolean;
  ignored?: boolean;
  reason?: string;
  orderId?: string;
  orderCode?: string;
  paymentCode?: string | null;
  walletTopupUserId?: string;
  walletTopupPublicCode?: string;
  creditedWalletAmount: number;
  lockedEscrowAmount: number;
  remainingShortfall: number;
  transactionId?: string;
}
