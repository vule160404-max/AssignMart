import crypto from "node:crypto";
import vm from "node:vm";
import { afterAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { generateGoogleAppsScriptBridgeCode } from "@/modules/payments/gas-bridge-template";
import { verifyPayPersonalHeaders } from "@/modules/payments/adapters/pay-personal.adapter";
import { POST as paymentWebhookPost } from "@/app/api/webhooks/payment/route";
import { sendOrderClaimedClientEmail } from "@/modules/notifications/email.service";

const TEST_SECRET =
  process.env.PAY_PERSONAL_WEBHOOK_SECRET ||
  process.env.PAYMENT_WEBHOOK_SECRET ||
  "uniescrow-hmac-secret-2026";

function createGasSandbox(
  scriptCode: string,
  fetchImpl?: (url: string, opts: { headers?: Record<string, string>; payload?: string }) => {
    statusCode: number;
    text: string;
  },
) {
  const logs: string[] = [];
  const sentEmails: Array<Record<string, unknown>> = [];

  const sandbox: Record<string, unknown> = {
    Logger: {
      log: (msg: string) => logs.push(String(msg)),
    },
    Utilities: {
      Charset: { UTF_8: "UTF_8" },
      computeHmacSha256Signature: (input: string, secret: string) => {
        const buf = crypto
          .createHmac("sha256", secret)
          .update(input, "utf8")
          .digest();
        // Google Apps Script returns signed bytes in [-128..127]
        const signedBytes: number[] = [];
        for (let i = 0; i < buf.length; i++) {
          const b = buf[i];
          signedBytes.push(b > 127 ? b - 256 : b);
        }
        return signedBytes;
      },
    },
    UrlFetchApp: {
      fetch: (url: string, opts: { headers?: Record<string, string>; payload?: string }) => {
        if (!fetchImpl) {
          return {
            getResponseCode: () => 200,
            getContentText: () => JSON.stringify({ ok: true, success: true }),
          };
        }
        const res = fetchImpl(url, opts);
        return {
          getResponseCode: () => res.statusCode,
          getContentText: () => res.text,
        };
      },
    },
    MailApp: {
      sendEmail: (opts: Record<string, unknown>) => {
        sentEmails.push(opts);
      },
    },
    ContentService: {
      MimeType: { JSON: "application/json" },
      createTextOutput: (txt: string) => ({
        _text: txt,
        _mime: "",
        setMimeType(m: string) {
          this._mime = m;
          return this;
        },
      }),
    },
    GmailApp: {
      getUserLabelByName: () => null,
      createLabel: (name: string) => ({ name }),
      search: () => [],
    },
    ScriptApp: {
      getProjectTriggers: () => [],
      deleteTrigger: () => {},
      newTrigger: () => ({
        timeBased: () => ({
          everyMinutes: () => ({
            create: () => {},
          }),
        }),
      }),
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => true,
        releaseLock: () => {},
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: () => null,
        setProperty: () => {},
      }),
    },
  };

  vm.createContext(sandbox);
  const compiled = new vm.Script(scriptCode, {
    filename: "AssignMart_PayPersonal_GAS.gs",
  });
  compiled.runInContext(sandbox);

  return {
    sandbox: sandbox as Record<string, (...args: unknown[]) => unknown>,
    logs,
    sentEmails,
  };
}

describe("Google Apps Script Pay-Personal Bridge", () => {
  const createdUserIds: string[] = [];
  const createdTxIds: string[] = [];

  afterAll(async () => {
    if (createdTxIds.length > 0) {
      await prisma.paymentTransaction.deleteMany({
        where: { externalTxId: { in: createdTxIds } },
      });
    }
    if (createdUserIds.length > 0) {
      const wallets = await prisma.wallet.findMany({
        where: { userId: { in: createdUserIds } },
        select: { id: true },
      });
      if (wallets.length > 0) {
        await prisma.ledgerEntry.deleteMany({
          where: { walletId: { in: wallets.map((w) => w.id) } },
        });
      }
      await prisma.notificationLog.deleteMany({
        where: { recipient: { contains: "gastest-" } },
      });
      await prisma.wallet.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
  });

  it("generates syntactically valid Apps Script with safely escaped config and all bank parsers", () => {
    const code = generateGoogleAppsScriptBridgeCode({
      assignMartBaseUrl: "https://assignmart.example.vn///",
      webhookSecret: 'sec"with\\quotes\nand\nlines',
      shopBankCode: "mb",
      shopAccountNumber: "0901234567",
      shopAccountHolder: 'CONG TY "ASSIGNMART"',
    });

    expect(code).toContain('var ASSIGNMART_BASE_URL = "https://assignmart.example.vn";');
    expect(code).toContain('var SHOP_BANK_CODE = "MB";');
    expect(code).toContain("scanBankEmailsTrigger");
    expect(code).toContain("postToAssignMartWebhook");
    expect(code).toContain("doPost");
    expect(code).toContain("installOneMinuteTrigger");
    expect(code).toContain("testConnectionToAssignMart");
    expect(code).toContain("AssignMart-Processed");
    expect(code).toContain("cake.vn");
    expect(code).toContain("vietcombank.com.vn");
    expect(code).toContain("techcombank.com.vn");

    // Must compile cleanly in V8 without syntax errors despite special characters
    expect(() => new vm.Script(code)).not.toThrow();
  });

  it("computes GAS signed-byte (-128..127) HMAC hex matching verifyPayPersonalHeaders (X-SePay-Signature + X-SePay-Timestamp)", () => {
    const code = generateGoogleAppsScriptBridgeCode({
      assignMartBaseUrl: "http://localhost:3000",
      webhookSecret: TEST_SECRET,
      shopBankCode: "MB",
      shopAccountNumber: "0901234567",
    });

    let capturedHeaders: Record<string, string> = {};
    let capturedPayload = "";

    const { sandbox } = createGasSandbox(code, (_url, opts) => {
      capturedHeaders = opts.headers ?? {};
      capturedPayload = opts.payload ?? "";
      return {
        statusCode: 200,
        text: JSON.stringify({ ok: true, success: true }),
      };
    });

    const res = sandbox.postToAssignMartWebhook({
      id: "GAS-HMAC-1",
      gateway: "VCB",
      transactionDate: new Date().toISOString(),
      accountNumber: "0901234567",
      content: "NAPVI K101",
      description: "Test HMAC",
      transferType: "in",
      transferAmount: 250000,
      referenceCode: "GAS-HMAC-1",
    }) as { ok: boolean };

    expect(res.ok).toBe(true);
    expect(capturedHeaders["X-SePay-Signature"]).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(capturedHeaders["X-Signature"]).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(capturedHeaders["X-SePay-Timestamp"]).toMatch(/^\d{10}$/);

    // Verify X-SePay-Signature + timestamp via real server verifier
    expect(
      verifyPayPersonalHeaders(
        capturedPayload,
        new Headers({
          "x-sepay-signature": capturedHeaders["X-SePay-Signature"],
          "x-sepay-timestamp": capturedHeaders["X-SePay-Timestamp"],
        }),
        { secret: TEST_SECRET },
      ),
    ).toBe(true);

    // Verify X-Signature via real server verifier
    expect(
      verifyPayPersonalHeaders(
        capturedPayload,
        new Headers({
          "x-signature": capturedHeaders["X-Signature"],
        }),
        { secret: TEST_SECRET },
      ),
    ).toBe(true);
  });

  it("parses HTML bank emails, strips NAPAS noise while keeping NAPVI/UE memos, and skips debit/outgoing transfers", () => {
    const code = generateGoogleAppsScriptBridgeCode({
      assignMartBaseUrl: "http://localhost:3000",
      webhookSecret: TEST_SECRET,
      shopBankCode: "MB",
      shopAccountNumber: "0901234567",
    });
    const { sandbox } = createGasSandbox(code);

    const vcbHtml = `
      <table>
        <tr><td>Tài khoản</td><td>0901234567</td></tr>
        <tr><td>Số tiền ghi có</td><td>+ 850.000 VND</td></tr>
        <tr><td>Nội dung</td><td>MBVCB.738291.091234.NAPVI K1024 CT tu NGUYEN VAN A</td></tr>
      </table>
    `;
    const parsedIn = sandbox.parseBankNotificationText(
      "VCB-Digibank <no-reply@vietcombank.com.vn>",
      "Biến động số dư tài khoản",
      vcbHtml,
      new Date(),
      "MSG-IN-1",
    ) as {
      gateway: string;
      transferType: string;
      transferAmount: number;
      content: string;
    };

    expect(parsedIn).not.toBeNull();
    expect(parsedIn.gateway).toBe("VCB");
    expect(parsedIn.transferType).toBe("in");
    expect(parsedIn.transferAmount).toBe(850000);
    expect(parsedIn.content).toContain("NAPVI K1024");
    expect(parsedIn.content).not.toContain("MBVCB.738291");

    const acbDebit = `
      Tài khoản 123456789 vừa ghi nợ -350.000 VND. Nội dung: Chuyen tien di thanh toan.
    `;
    const parsedOut = sandbox.parseBankNotificationText(
      "ACB <notify@acb.com.vn>",
      "Thông báo giao dịch",
      acbDebit,
      new Date(),
      "MSG-OUT-1",
    ) as { gateway: string; transferType: string; transferAmount: number };

    expect(parsedOut.gateway).toBe("ACB");
    expect(parsedOut.transferType).toBe("out");
    expect(parsedOut.transferAmount).toBe(350000);
  });

  it("extracts NAPVI code from verbose Cake email (>500 chars) and classifies outgoing bank receipts as 'out'", () => {
    const code = generateGoogleAppsScriptBridgeCode({
      assignMartBaseUrl: "http://localhost:3000",
      webhookSecret: TEST_SECRET,
      shopBankCode: "CAKE",
      shopAccountNumber: "0334438325",
      shopAccountHolder: "LE DOAN MINH VU",
    });
    const { sandbox } = createGasSandbox(code);

    const verboseCakeHtml = `
      <div>
        <h2>[CAKE] Thông báo giao dịch thành công</h2>
        <p>Chào Lê Doãn Minh Vũ, cảm ơn Quý khách đã tin tưởng và sử dụng dịch vụ Ngân hàng số Cake by VPBank.
        Thông tin chi tiết giao dịch chuyển tiền nhanh Napas 247 đến tài khoản thanh toán của Quý khách được ghi nhận
        tự động trên hệ thống trung tâm dữ liệu Ngân hàng số Cake by VPBank. Nếu Quý khách có bất kỳ thắc mắc nào liên quan
        đến sao kê hoặc biên lai giao dịch, vui lòng liên hệ tổng đài chăm sóc khách hàng 1900 636 686 hoặc gửi email hỗ trợ 24/7.</p>
        <table>
          <tr><td>Tài khoản nhận</td><td>0334438325</td></tr>
          <tr><td>Số tiền giao dịch</td><td>+ 200.000 VND</td></tr>
          <tr><td>Nội dung giao dịch</td><td>NAPVI K9741</td></tr>
        </table>
      </div>
    `;

    const parsedCake = sandbox.parseBankNotificationText(
      "Cake by VPBank <no-reply@cake.vn>",
      "[CAKE] Thông báo giao dịch thành công",
      verboseCakeHtml,
      new Date(),
      "CAKE-VERBOSE-200K",
    ) as {
      gateway: string;
      transferType: string;
      transferAmount: number;
      content: string;
      description: string;
    };

    expect(parsedCake).not.toBeNull();
    expect(parsedCake.gateway).toBe("CAKE");
    expect(parsedCake.transferType).toBe("in");
    expect(parsedCake.transferAmount).toBe(200000);
    expect(parsedCake.content).toContain("NAPVI K9741");

    const outgoingReceipt = `
      <div>
        <p>Chuyển tiền nhanh đến tài khoản ngân hàng nội địa thành công</p>
        <p>Tài khoản chuyển: 0334438325</p>
        <p>Tài khoản nhận: 19038889990011</p>
        <p>Số tiền: 200.000 VND</p>
        <p>Số hoá đơn: FT26340991122</p>
      </div>
    `;
    const parsedOutgoing = sandbox.parseBankNotificationText(
      "Cake by VPBank <no-reply@cake.vn>",
      "Thông báo chuyển tiền thành công",
      outgoingReceipt,
      new Date(),
      "CAKE-OUT-RECEIPT",
    ) as { transferType: string };

    expect(parsedOutgoing).not.toBeNull();
    expect(parsedOutgoing.transferType).toBe("out");

    // Verify doPost supports action: "scan_now" with valid secret
    const scanOut = sandbox.doPost({
      postData: {
        contents: JSON.stringify({
          action: "scan_now",
          secret: TEST_SECRET,
        }),
      },
    }) as { _text: string };
    expect(JSON.parse(scanOut._text)).toMatchObject({
      ok: true,
      action: "scan_now",
    });
  });

  it("credits user Wallet + LedgerEntry end-to-end via GAS webhook and safely ignores testConnectionToAssignMart", async () => {
    const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
    const user = await prisma.user.create({
      data: {
        email: `gastest-${suffix}@uniescrow.local`,
        passwordHash: "not-used",
        role: "CLIENT",
        publicCode: `K-GAS${suffix}`,
        wallet: {
          create: {
            availableBalance: 0n,
            lockedClientEscrow: 0n,
            lockedMentorBond: 0n,
            pendingClearance: 0n,
          },
        },
      },
    });
    createdUserIds.push(user.id);

    const code = generateGoogleAppsScriptBridgeCode({
      assignMartBaseUrl: "http://localhost:3000",
      webhookSecret: TEST_SECRET,
      shopBankCode: "MB",
      shopAccountNumber: "0901234567",
    });

    // Forward GAS UrlFetchApp synchronously-captured request via async queue bridge
    const capturedCalls: Array<{
      headers: Record<string, string>;
      payload: string;
    }> = [];

    const { sandbox, logs } = createGasSandbox(code, (_url, opts) => {
      capturedCalls.push({
        headers: opts.headers ?? {},
        payload: opts.payload ?? "",
      });
      return {
        statusCode: 200,
        text: JSON.stringify({
          ok: true,
          success: true,
          ignored: JSON.parse(opts.payload ?? "{}").transferType === "out",
        }),
      };
    });

    // 1. Safe testConnectionToAssignMart ping
    sandbox.testConnectionToAssignMart();
    expect(logs.some((l) => l.includes("TEST PASS"))).toBe(true);
    const pingCall = capturedCalls[0];
    const pingHttp = await paymentWebhookPost(
      new Request("http://localhost/api/webhooks/payment", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...pingCall.headers,
        },
        body: pingCall.payload,
      }),
    );
    expect(pingHttp.status).toBe(200);
    const pingJson = await pingHttp.json();
    expect(pingJson.success).toBe(true);
    expect(pingJson.ignored).toBe(true);
    expect(pingJson.reason).toBe("OUTGOING_TRANSFER_IGNORED");

    // 2. Real incoming credit parsed from email -> forwarded to real POST /api/webhooks/payment
    const txId = `GAS-E2E-${Date.now()}-${suffix}`;
    createdTxIds.push(txId);
    const compactCode = user.publicCode.replace("-", "");
    const parsed = sandbox.parseBankNotificationText(
      "Cake by VPBank <no-reply@cake.vn>",
      "Giao dịch thành công",
      `Số tiền ghi có: +420.000 VND. Nội dung: NAPVI ${compactCode}`,
      new Date(),
      txId,
    );
    sandbox.postToAssignMartWebhook(parsed);

    const creditCall = capturedCalls[1];
    const creditHttp = await paymentWebhookPost(
      new Request("http://localhost/api/webhooks/payment", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...creditCall.headers,
        },
        body: creditCall.payload,
      }),
    );
    expect(creditHttp.status).toBe(200);
    const creditJson = await creditHttp.json();
    expect(creditJson.success).toBe(true);
    expect(creditJson.status).toBe("MATCHED");
    expect(creditJson.creditedWalletAmount).toBe(420000);

    const wallet = await prisma.wallet.findUniqueOrThrow({
      where: { userId: user.id },
    });
    expect(wallet.availableBalance).toBe(420_000n);
  });

  it("authenticates doPost(e) for send_email & bank_push and includes bridge secret in email.service.ts", async () => {
    const code = generateGoogleAppsScriptBridgeCode({
      assignMartBaseUrl: "http://localhost:3000",
      webhookSecret: TEST_SECRET,
      shopBankCode: "MB",
      shopAccountNumber: "0901234567",
    });

    const forwarded: Array<{ payload: string; headers: Record<string, string> }> = [];
    const { sandbox, sentEmails } = createGasSandbox(code, (_url, opts) => {
      forwarded.push({
        payload: opts.payload ?? "",
        headers: opts.headers ?? {},
      });
      return {
        statusCode: 200,
        text: JSON.stringify({ ok: true, success: true }),
      };
    });

    // Reject wrong secret
    const badOut = sandbox.doPost({
      postData: {
        contents: JSON.stringify({
          action: "send_email",
          secret: "wrong-secret",
          to: "user@example.com",
          subject: "Hi",
          html: "<p>Hi</p>",
        }),
      },
    }) as { _text: string };
    expect(JSON.parse(badOut._text)).toEqual({
      ok: false,
      error: "INVALID_SECRET",
    });
    expect(sentEmails.length).toBe(0);

    // Valid send_email
    const emailOut = sandbox.doPost({
      postData: {
        contents: JSON.stringify({
          action: "send_email",
          secret: TEST_SECRET,
          to: "student@example.com",
          subject: "Đơn đã có người nhận",
          html: "<p>Xin chào</p>",
        }),
      },
    }) as { _text: string };
    expect(JSON.parse(emailOut._text)).toEqual({
      ok: true,
      action: "send_email",
      to: "student@example.com",
    });
    expect(sentEmails.length).toBe(1);
    expect(sentEmails[0].to).toBe("student@example.com");

    // Valid bank_push (iPhone Shortcuts / Android Notification Forwarder)
    const pushOut = sandbox.doPost({
      postData: {
        contents: JSON.stringify({
          action: "bank_push",
          secret: TEST_SECRET,
          sender: "MBBank",
          title: "Biến động số dư",
          text: "TK 0901234567 +600,000 VND. Noi dung: NAPVI K1024",
        }),
      },
    }) as { _text: string };
    expect(JSON.parse(pushOut._text).ok).toBe(true);
    expect(forwarded.length).toBe(1);
    expect(JSON.parse(forwarded[0].payload).transferAmount).toBe(600000);

    // Verify email.service.ts is disabled by default (Telegram-only), and sends action: "send_email" when explicitly opted in
    const prevWebhookUrl = process.env.EMAIL_WEBHOOK_URL;
    const prevResend = process.env.RESEND_API_KEY;
    const prevEnableEmail = process.env.ENABLE_EMAIL_NOTIFICATIONS;
    process.env.EMAIL_WEBHOOK_URL = "https://script.google.com/macros/s/demo/exec";
    process.env.RESEND_API_KEY = "";
    delete process.env.ENABLE_EMAIL_NOTIFICATIONS;

    const disabledRes = await sendOrderClaimedClientEmail({
      clientEmail: "gastest-mail@example.com",
      orderId: "ord-gas-0",
      orderCode: "UE-261205-0000",
      orderTitle: "Test Disabled Email Default",
      mentorAlias: "Chuyên gia #M-018",
      deadlineAt: new Date(Date.now() + 86400_000),
    });
    expect(disabledRes).toMatchObject({ sent: false, provider: "DISABLED_TELEGRAM_ONLY" });

    process.env.ENABLE_EMAIL_NOTIFICATIONS = "true";

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, action: "send_email" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    try {
      const emailRes = await sendOrderClaimedClientEmail({
        clientEmail: "gastest-mail@example.com",
        orderId: "ord-gas-1",
        orderCode: "UE-261205-1111",
        orderTitle: "Test GAS Email Bridge",
        mentorAlias: "Chuyên gia #M-018",
        deadlineAt: new Date(Date.now() + 86400_000),
      });

      expect(emailRes).toMatchObject({ sent: true, provider: "EMAIL_WEBHOOK" });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
      expect(calledUrl).toBe("https://script.google.com/macros/s/demo/exec");
      const sentHeaders = calledInit?.headers as Record<string, string>;
      expect(sentHeaders["X-Bridge-Secret"]).toBeTruthy();
      const sentBody = JSON.parse(String(calledInit?.body ?? "{}"));
      expect(sentBody.action).toBe("send_email");
      expect(sentBody.secret).toBe(sentHeaders["X-Bridge-Secret"]);
      expect(sentBody.to).toBe("gastest-mail@example.com");
    } finally {
      fetchSpy.mockRestore();
      process.env.EMAIL_WEBHOOK_URL = prevWebhookUrl;
      process.env.RESEND_API_KEY = prevResend;
      if (prevEnableEmail === undefined) {
        delete process.env.ENABLE_EMAIL_NOTIFICATIONS;
      } else {
        process.env.ENABLE_EMAIL_NOTIFICATIONS = prevEnableEmail;
      }
    }
  });
});
