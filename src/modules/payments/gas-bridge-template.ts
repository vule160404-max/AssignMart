export interface GasBridgeConfigInput {
  assignMartBaseUrl: string;
  webhookSecret: string;
  shopBankCode: string;
  shopAccountNumber: string;
  shopAccountHolder?: string;
}

export function generateGoogleAppsScriptBridgeCode(
  cfg: GasBridgeConfigInput,
): string {
  const cleanBaseUrl = (cfg.assignMartBaseUrl || "http://localhost:3000")
    .trim()
    .replace(/\/+$/, "");
  const cleanSecret = (
    cfg.webhookSecret || "uniescrow-hmac-secret-2026"
  ).trim();
  const cleanBankCode = (cfg.shopBankCode || "MB").trim().toUpperCase();
  const cleanAccountNo = (cfg.shopAccountNumber || "0901234567").trim();
  const cleanAccountHolder = (
    cfg.shopAccountHolder || "ASSIGNMART ESCROW"
  ).trim();

  return `/**
 * ============================================================================
 * AssignMart_PayPersonal_GAS.gs — Cầu nối Tự động Gmail & Email Web App
 * Ported từ kiến trúc ptn1411/pay-personal sang Google Apps Script (Miễn phí 100%)
 * ============================================================================
 *
 * HƯỚNG DẪN CÀI ĐẶT NHANH (4 BƯỚC):
 * 1. Mở https://script.google.com -> Dự án mới -> Dán toàn bộ mã này vào Code.gs.
 * 2. Chọn hàm "installOneMinuteTrigger" ở thanh công cụ -> Bấm "Run" (Chạy)
 *    và cấp quyền Gmail + Mail + UrlFetchApp (tự động quét email mỗi 1 phút).
 * 3. (Tùy chọn) Chọn hàm "testConnectionToAssignMart" -> Bấm "Run" để kiểm tra
 *    chữ ký HMAC kết nối tới AssignMart mà không cộng tiền giả.
 * 4. Bấm "Deploy" -> "New deployment" -> Chọn "Web app" (Execute as: Me,
 *    Who has access: Anyone) -> Copy link /exec dán vào Admin AssignMart để
 *    dùng chung cho cả Gửi Email tự động & Nhận Push từ iPhone/Android!
 */

var ASSIGNMART_BASE_URL = ${JSON.stringify(cleanBaseUrl)};
var WEBHOOK_SECRET = ${JSON.stringify(cleanSecret)};
var SHOP_BANK_CODE = ${JSON.stringify(cleanBankCode)};
var SHOP_ACCOUNT_NO = ${JSON.stringify(cleanAccountNo)};
var SHOP_ACCOUNT_HOLDER = ${JSON.stringify(cleanAccountHolder)};
var PROCESSED_LABEL = "AssignMart-Processed";
var PROCESSED_IDS_KEY = "PROCESSED_MSG_IDS";
var MAX_TRACKED_MSG_IDS = 200;

var BANK_SENDERS = [
  { code: "CAKE", domains: ["cake.vn"], keywords: ["cake by vpbank", "cake"] },
  { code: "ACB", domains: ["acb.com.vn"], keywords: ["acb", "a chau"] },
  { code: "TIMO", domains: ["timo.vn"], keywords: ["timo"] },
  { code: "VCB", domains: ["vietcombank.com.vn"], keywords: ["vietcombank", "vcb"] },
  { code: "MB", domains: ["mbbank.com.vn"], keywords: ["mbbank", "mb bank", "quan doi"] },
  { code: "TCB", domains: ["techcombank.com.vn"], keywords: ["techcombank", "tcb"] },
  { code: "TPB", domains: ["tpb.vn"], keywords: ["tpbank", "tien phong"] },
  { code: "VPB", domains: ["vpbank.com.vn"], keywords: ["vpbank"] },
  { code: "BIDV", domains: ["bidv.com.vn"], keywords: ["bidv"] },
  { code: "ICB", domains: ["vietinbank.vn"], keywords: ["vietinbank", "ctg"] },
  { code: "STB", domains: ["sacombank.com.vn"], keywords: ["sacombank"] },
  { code: "VBA", domains: ["agribank.com.vn"], keywords: ["agribank"] },
  { code: "VIB", domains: ["vib.com.vn"], keywords: ["vib"] },
  { code: "OCB", domains: ["ocb.com.vn"], keywords: ["ocb", "phuong dong"] },
  { code: "HDB", domains: ["hdbank.com.vn"], keywords: ["hdbank", "hd bank"] },
  { code: "MSB", domains: ["msb.com.vn"], keywords: ["msb", "maritime"] },
  { code: "SHB", domains: ["shb.com.vn"], keywords: ["shb"] }
];

/**
 * Trigger chạy mỗi 1 phút: quét Gmail tìm biến động số dư tiền vào & đẩy webhook.
 */
function scanBankEmailsTrigger() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    Logger.log("[AssignMart GAS] Đang có tiến trình quét khác chạy, bỏ qua lượt này.");
    return;
  }

  try {
    var label = getOrCreateProcessedLabel();
    // STRICT ANTI-SPOOFING: ONLY accept mail from official bank domains (NEVER "OR subject:")
    var TRUSTED_BANK_DOMAINS = [
      "cake.vn", "acb.com.vn", "timo.vn", "vietcombank.com.vn", "mbbank.com.vn",
      "techcombank.com.vn", "tpb.vn", "vpbank.com.vn", "bidv.com.vn", "vietinbank.com.vn",
      "vietinbank.vn", "sacombank.com.vn", "agribank.com.vn", "vib.com.vn", "ocb.com.vn",
      "hdbank.com.vn", "msb.com.vn", "shb.com.vn"
    ];
    var query =
      "newer_than:2d -label:" +
      PROCESSED_LABEL +
      " from:(" + TRUSTED_BANK_DOMAINS.join(" OR ") + ")";

    var threads = GmailApp.search(query, 0, 30);
    if (!threads || threads.length === 0) {
      return;
    }

    var props = PropertiesService.getScriptProperties();
    var processedIds = loadProcessedMessageIds(props);
    var processedMap = {};
    for (var p = 0; p < processedIds.length; p++) {
      processedMap[processedIds[p]] = true;
    }

    for (var t = 0; t < threads.length; t++) {
      var thread = threads[t];
      var messages = thread.getMessages();
      var allMessagesHandled = true;

      for (var m = 0; m < messages.length; m++) {
        var msg = messages[m];
        var msgId = msg.getId();
        if (processedMap[msgId]) {
          continue;
        }

        var sender = msg.getFrom() || "";
        // Verify sender email domain AND SPF/DKIM pass in Authentication-Results to prevent spoofed bank emails
        var emailMatch = sender.toLowerCase().match(/[a-z0-9._%+-]+@([a-z0-9.-]+)/);
        var senderDomain = emailMatch ? emailMatch[1] : "";
        var trustedDomain = "";
        for (var td = 0; td < TRUSTED_BANK_DOMAINS.length; td++) {
          var dom = TRUSTED_BANK_DOMAINS[td];
          if (senderDomain === dom || senderDomain.slice(-(dom.length + 1)) === "." + dom) {
            trustedDomain = dom;
            break;
          }
        }
        var rawHeaders = "";
        try {
          rawHeaders = String(msg.getRawContent() || "").slice(0, 8192).toLowerCase();
        } catch (e) {}
        var authPassed =
          rawHeaders.indexOf("dkim=pass") !== -1 ||
          rawHeaders.indexOf("spf=pass") !== -1;

        if (!trustedDomain || !authPassed) {
          Logger.log("[AssignMart GAS] Chặn email giả mạo/không xác thực SPF-DKIM từ: " + sender);
          processedIds.push(msgId);
          processedMap[msgId] = true;
          continue;
        }

        var subject = msg.getSubject() || "";
        var body = msg.getBody() || msg.getPlainBody() || "";
        var parsed = parseBankNotificationText(sender, subject, body, msg.getDate(), msgId);

        if (!parsed) {
          processedIds.push(msgId);
          processedMap[msgId] = true;
          continue;
        }

        if (parsed.transferType !== "in" || parsed.transferAmount <= 0) {
          Logger.log("[AssignMart GAS] Bỏ qua giao dịch tiền ra/debit: " + msgId);
          processedIds.push(msgId);
          processedMap[msgId] = true;
          continue;
        }

        var res = postToAssignMartWebhook(parsed);
        if (res.ok) {
          processedIds.push(msgId);
          processedMap[msgId] = true;
        } else {
          allMessagesHandled = false;
          Logger.log(
            "[AssignMart GAS] Gửi webhook thất bại cho " +
              msgId +
              " -> HTTP " +
              res.statusCode +
              ": " +
              res.rawText
          );
        }
      }

      if (allMessagesHandled) {
        thread.addLabel(label);
      }
    }

    if (processedIds.length > MAX_TRACKED_MSG_IDS) {
      processedIds = processedIds.slice(processedIds.length - MAX_TRACKED_MSG_IDS);
    }
    props.setProperty(PROCESSED_IDS_KEY, JSON.stringify(processedIds));
  } finally {
    lock.releaseLock();
  }
}

/**
 * Gửi tín hiệu webhook đã ký HMAC-SHA256 về AssignMart (/api/webhooks/payment).
 */
function postToAssignMartWebhook(tx) {
  var ts = String(Math.floor(Date.now() / 1000));
  var payloadObj = {
    id: tx.id,
    gateway: tx.gateway || SHOP_BANK_CODE,
    transactionDate: tx.transactionDate || new Date().toISOString(),
    accountNumber: tx.accountNumber || SHOP_ACCOUNT_NO,
    content: tx.content || "",
    description: tx.description || "",
    transferType: tx.transferType || "in",
    transferAmount: Number(tx.transferAmount || 0),
    referenceCode: tx.referenceCode || tx.id
  };

  var payloadJson = JSON.stringify(payloadObj);
  var tsSigHex = computeHmacHex(ts + "." + payloadJson, WEBHOOK_SECRET);
  var bodySigHex = computeHmacHex(payloadJson, WEBHOOK_SECRET);

  var url = ASSIGNMART_BASE_URL + "/api/webhooks/payment";
  var response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    headers: {
      "X-SePay-Signature": "sha256=" + tsSigHex,
      "X-SePay-Timestamp": ts,
      "X-Signature": "sha256=" + bodySigHex
    },
    payload: payloadJson,
    muteHttpExceptions: true
  });

  var statusCode = response.getResponseCode();
  var rawText = response.getContentText() || "";
  var parsedJson = null;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (err) {
    parsedJson = null;
  }

  var isSuccess = statusCode === 200 && parsedJson && parsedJson.success === true;
  return {
    ok: Boolean(isSuccess),
    statusCode: statusCode,
    rawText: rawText,
    data: parsedJson
  };
}

/**
 * Web App Endpoint 2-trong-1:
 *  1) action === "send_email" (hoặc { to, subject, html }): gửi Email qua Gmail/MailApp.
 *  2) action === "bank_push": nhận thông báo biến động từ iPhone Shortcuts / Android Notification Forwarder.
 */
function doPost(e) {
  var payload = {};
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    payload = JSON.parse(raw);
  } catch (err) {
    return jsonResponse({ ok: false, error: "INVALID_JSON" });
  }

  var providedSecret = String(
    (payload && payload.secret) ||
      (e && e.parameter && e.parameter.secret) ||
      ""
  );

  if (!constantTimeEqual(providedSecret, WEBHOOK_SECRET)) {
    return jsonResponse({ ok: false, error: "INVALID_SECRET" });
  }

  var action = String((payload && payload.action) || "").trim().toLowerCase();

  if (action === "scan_now") {
    scanBankEmailsTrigger();
    return jsonResponse({
      ok: true,
      action: "scan_now",
      scanned: true,
      ts: Date.now()
    });
  }

  if (action === "bank_push") {
    var sender = String(payload.sender || "");
    var title = String(payload.title || "");
    var text = String(payload.text || payload.content || "");
    var pushId = String(payload.id || ("PUSH-" + Date.now()));

    var parsedPush = parseBankNotificationText(sender, title, text, new Date(), pushId);
    if (!parsedPush || parsedPush.transferType !== "in" || parsedPush.transferAmount <= 0) {
      return jsonResponse({
        ok: true,
        ignored: true,
        reason: "OUTGOING_OR_UNRECOGNIZED_PUSH"
      });
    }

    var webhookRes = postToAssignMartWebhook(parsedPush);
    return jsonResponse({
      ok: webhookRes.ok,
      action: "bank_push",
      statusCode: webhookRes.statusCode,
      webhook: webhookRes.data
    });
  }

  if (action === "send_email" || (payload.to && payload.subject)) {
    var to = String(payload.to || "").trim();
    var subject = String(payload.subject || "").trim();
    var html = String(payload.html || "");
    var textBody = String(payload.text || subject);

    if (!to || !subject) {
      return jsonResponse({ ok: false, error: "MISSING_TO_OR_SUBJECT" });
    }

    MailApp.sendEmail({
      to: to,
      subject: subject,
      htmlBody: html || undefined,
      body: textBody,
      name: "AssignMart"
    });

    return jsonResponse({
      ok: true,
      action: "send_email",
      to: to
    });
  }

  return jsonResponse({ ok: false, error: "UNSUPPORTED_ACTION" });
}

/**
 * Cài đặt Trigger tự động:
 *  - Quét email ngân hàng mỗi 1 phút (scanBankEmailsTrigger)
 *  - Nhắc tiến độ 50%/80%, sắp tới hạn 6h qua Telegram & tự quyết toán quá 72h mỗi 30 phút (runThirtyMinuteAssignMartCron)
 */
function installOneMinuteTrigger() {
  getOrCreateProcessedLabel();
  var existing = ScriptApp.getProjectTriggers();
  for (var i = 0; i < existing.length; i++) {
    var fn = existing[i].getHandlerFunction();
    if (fn === "scanBankEmailsTrigger" || fn === "runThirtyMinuteAssignMartCron") {
      ScriptApp.deleteTrigger(existing[i]);
    }
  }
  ScriptApp.newTrigger("scanBankEmailsTrigger")
    .timeBased()
    .everyMinutes(1)
    .create();
  ScriptApp.newTrigger("runThirtyMinuteAssignMartCron")
    .timeBased()
    .everyMinutes(30)
    .create();

  Logger.log("[AssignMart GAS] Đã cài đặt 2 Trigger: quét ngân hàng mỗi 1 phút & nhắc hạn Telegram mỗi 30 phút.");
}

/**
 * Trigger chạy mỗi 30 phút: gọi /api/cron/reminders ký HMAC bằng WEBHOOK_SECRET.
 */
function runThirtyMinuteAssignMartCron() {
  var ts = String(Math.floor(Date.now() / 1000));
  var payloadJson = JSON.stringify({
    action: "cron_sweep",
    ts: Number(ts)
  });
  var tsSigHex = computeHmacHex(ts + "." + payloadJson, WEBHOOK_SECRET);
  var bodySigHex = computeHmacHex(payloadJson, WEBHOOK_SECRET);

  var url = ASSIGNMART_BASE_URL + "/api/cron/reminders";
  var response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    headers: {
      "X-SePay-Signature": "sha256=" + tsSigHex,
      "X-SePay-Timestamp": ts,
      "X-Signature": "sha256=" + bodySigHex
    },
    payload: payloadJson,
    muteHttpExceptions: true
  });

  var statusCode = response.getResponseCode();
  var rawText = response.getContentText() || "";
  Logger.log("[AssignMart GAS] Cron 30m -> HTTP " + statusCode + ": " + rawText);
  return {
    ok: statusCode === 200,
    statusCode: statusCode,
    rawText: rawText
  };
}

/**
 * Kiểm tra kết nối tới AssignMart bằng tín hiệu ping an toàn (transferType: "out", amount: 0).
 */
function testConnectionToAssignMart() {
  var pingTx = {
    id: "GAS-TEST-" + Date.now(),
    gateway: SHOP_BANK_CODE,
    transactionDate: new Date().toISOString(),
    accountNumber: SHOP_ACCOUNT_NO,
    content: "AssignMart GAS bridge ping test",
    description: "AssignMart GAS bridge connection test",
    transferType: "out",
    transferAmount: 0,
    referenceCode: "GAS-TEST"
  };

  var res = postToAssignMartWebhook(pingTx);
  if (res.ok && res.data && res.data.ignored === true) {
    Logger.log("[AssignMart GAS] TEST PASS: Kết nối & chữ ký HMAC hợp lệ! " + res.rawText);
  } else {
    Logger.log("[AssignMart GAS] TEST FAIL (HTTP " + res.statusCode + "): " + res.rawText);
  }
  return res;
}

// ============================================================================
// BỘ PHÂN TÍCH EMAIL & THÔNG BÁO NGÂN HÀNG VIỆT NAM (ptn1411/pay-personal)
// ============================================================================

function parseBankNotificationText(sender, subject, rawBody, occurredAt, fallbackId) {
  var plainText = stripHtmlToPlainText(String(subject || "") + "\\n" + String(rawBody || ""));
  if (!plainText || plainText.length < 10) {
    return null;
  }

  var gateway = detectBankCode(sender, plainText);
  var transferType = detectTransferDirection(plainText);
  var amount = extractVndAmount(plainText);

  if (amount <= 0) {
    return null;
  }

  var memo = cleanBankTransferMemo(plainText);
  var refMatch = plainText.match(/(?:FT\\d{8,}|BFTVG\\.?\\d+|MBVCB\\.\\d+\\.\\d+|Ref[:\\s#]*[A-Z0-9-]{6,}|Ma\\s*GD[:\\s#]*[A-Z0-9-]{4,})/i);
  var referenceCode = refMatch ? refMatch[0].replace(/\\s+/g, "") : fallbackId;

  return {
    id: fallbackId || referenceCode || ("GAS-" + Date.now()),
    gateway: gateway,
    transactionDate: (occurredAt instanceof Date ? occurredAt : new Date()).toISOString(),
    accountNumber: extractAccountNumberFromText(plainText) || SHOP_ACCOUNT_NO,
    content: memo,
    description: plainText.slice(0, 2000),
    transferType: transferType,
    transferAmount: amount,
    referenceCode: referenceCode
  };
}

function detectBankCode(sender, text) {
  var haystack = (String(sender || "") + " " + String(text || "")).toLowerCase();
  for (var i = 0; i < BANK_SENDERS.length; i++) {
    var bank = BANK_SENDERS[i];
    for (var d = 0; d < bank.domains.length; d++) {
      if (haystack.indexOf(bank.domains[d]) !== -1) {
        return bank.code;
      }
    }
  }
  var norm = removeVietnameseAccents(haystack);
  for (var j = 0; j < BANK_SENDERS.length; j++) {
    var b = BANK_SENDERS[j];
    for (var k = 0; k < b.keywords.length; k++) {
      if (norm.indexOf(b.keywords[k]) !== -1) {
        return b.code;
      }
    }
  }
  return SHOP_BANK_CODE;
}

function detectTransferDirection(text) {
  var norm = removeVietnameseAccents(text).toLowerCase();
  var cleanShopAcc = String(SHOP_ACCOUNT_NO || "").replace(/[^0-9]/g, "");
  var shopAccNoZero = cleanShopAcc.replace(/^0+/, "");

  // 1. Chính xác nhất cho Cake / ngân hàng có ghi rõ "Tài khoản nhận" vs "Tài khoản chuyển"
  if (cleanShopAcc.length >= 6) {
    var accPattern = shopAccNoZero && shopAccNoZero !== cleanShopAcc
      ? "(?:0?" + shopAccNoZero + ")"
      : cleanShopAcc;
    var isShopReceiver = new RegExp("tai khoan nhan[^\\n]{0,40}" + accPattern, "i").test(norm);
    var isShopSender = new RegExp("(?:tai khoan chuyen|tai khoan nguon|tai khoan trich no)[^\\n]{0,40}" + accPattern, "i").test(norm);

    if (isShopReceiver && !isShopSender) {
      return "in";
    }
    if (isShopSender && !isShopReceiver) {
      return "out";
    }
  }

  // 2. Biên lai chuyển tiền ĐI từ ngân hàng nguồn (VCB/BIDV/TCB/MB/Cake gửi đi)
  if (
    /(?:chuyen tien nhanh den tai khoan|chuyen tien thanh cong|chuyen khoan thanh cong|tai khoan trich no|tai khoan nguon|so hoa don)/i.test(norm) &&
    !/(?:tai khoan nhan|nhan tien thanh cong|ghi co|so tien ghi co)/i.test(norm)
  ) {
    return "out";
  }

  if (
    /(?:^|\\s)-\\s*[0-9.,]{3,}\\s*(?:vnd|d|dong)?(?:\\s|$)/i.test(norm) ||
    /(?:ghi no|so tien ghi no|giam|tru tien|chuyen tien di|rut tien|thanh toan hoa don|debit)/i.test(norm)
  ) {
    // Kiểm tra xem có phải thông báo vừa có dấu + rõ ràng không (tránh nhầm từ "trừ" trong mô tả)
    if (!/(?:^|\\s)\\+\\s*[0-9.,]{3,}/i.test(norm) && !/(?:ghi co|so tien ghi co|tien vao|nhan duoc)/i.test(norm)) {
      return "out";
    }
    if (/(?:ghi no|so tien ghi no|chuyen tien di|rut tien|debit)/i.test(norm)) {
      return "out";
    }
  }

  if (
    /(?:^|\\s)\\+\\s*[0-9.,]{3,}/i.test(norm) ||
    /(?:ghi co|so tien ghi co|tang|nhan tien|nhan duoc|cong tien|tien vao|credit)/i.test(norm)
  ) {
    return "in";
  }

  return "in";
}

function extractVndAmount(text) {
  var norm = removeVietnameseAccents(text);
  var prioritized = norm.match(
    /(?:so tien|amount|gia tri|bien dong|tang|giam|ghi co|ghi no)[\\s:]*[+-]?\\s*([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]{4,12})\\s*(?:vnd|d|dong)?/i
  );
  if (prioritized && prioritized[1]) {
    var val = parseInt(prioritized[1].replace(/[.,]/g, ""), 10);
    if (!isNaN(val) && val > 0) return val;
  }

  var signedMatch = norm.match(/[+-]\\s*([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]{4,12})\\s*(?:vnd|d|dong)?/i);
  if (signedMatch && signedMatch[1]) {
    var signedVal = parseInt(signedMatch[1].replace(/[.,]/g, ""), 10);
    if (!isNaN(signedVal) && signedVal > 0) return signedVal;
  }

  var currencyMatch = norm.match(/([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]{4,12})\\s*(?:vnd|vnđ)/i);
  if (currencyMatch && currencyMatch[1]) {
    var curVal = parseInt(currencyMatch[1].replace(/[.,]/g, ""), 10);
    if (!isNaN(curVal) && curVal > 0) return curVal;
  }

  return 0;
}

function extractAccountNumberFromText(text) {
  var m = text.match(/(?:tk|tai khoan|account|stk)[\\s:]*([0-9]{6,20})/i);
  return m && m[1] ? m[1] : "";
}

function cleanBankTransferMemo(text) {
  var norm = removeVietnameseAccents(text);

  // 1. Ưu tiên quét trực tiếp mã AssignMart trong TOÀN BỘ email (tránh bị cắt cụt với email dài như Cake)
  var priorityCodeMatch =
    norm.match(/\\bUE[-_\\s]?(?:ORD|WAL)[-_\\s]?[A-Z0-9]{4,16}\\b/i) ||
    norm.match(/\\bUE-\\d{6}-\\d{4}\\b/i) ||
    norm.match(/\\b(?:NAP\\s*VI|TOPUP|UE\\s*NAP)\\s*[-_:.\\s]*[KM]\\s*-?\\s*[A-Z0-9]{2,10}\\b/i);
  var priorityCode = priorityCodeMatch
    ? priorityCodeMatch[0].replace(/\\s+/g, " ").trim().toUpperCase()
    : "";

  // 2. Bắt đúng dòng "Nội dung giao dịch" / "Nội dung chuyển khoản" sau khi bỏ dấu tiếng Việt
  var memoMatch = norm.match(
    /(?:noi dung giao dich|noi dung chuyen khoan|noi dung|content|dien giai|loi nhan|memo|mo ta)[\\s:]+([^\\n]{2,260})/i
  );
  var rawMemo = memoMatch && memoMatch[1] ? memoMatch[1] : norm;

  // Giữ lại mã NAPVI / UE-... / UEORD / UEWAL, loại bỏ nhiễu NAPAS liên ngân hàng
  var cleaned = rawMemo
    .replace(/\\bMBVCB\\.\\d+(?:\\.\\d+)*\\.?/gi, " ")
    .replace(/\\bBFTVG\\.\\d+(?:\\.\\d+)*\\.?/gi, " ")
    .replace(/\\bFT\\d{8,}\\b/gi, " ")
    .replace(/\\b(?:Ref|Trace|Ma\\s*GD)[:\\s#]*[A-Z0-9-]+/gi, " ")
    .replace(/\\s+/g, " ")
    .trim();

  if (priorityCode && cleaned.toUpperCase().indexOf(priorityCode) === -1) {
    cleaned = priorityCode + " | " + cleaned;
  }

  return cleaned.slice(0, 300);
}

function stripHtmlToPlainText(html) {
  return String(html || "")
    .replace(/<style[\\s\\S]*?<\\/style>/gi, " ")
    .replace(/<script[\\s\\S]*?<\\/script>/gi, " ")
    .replace(/<\\/(?:tr|p|div|li|h[1-6])>/gi, "\\n")
    .replace(/<br\\s*\\/?>/gi, "\\n")
    .replace(/<\\/(?:td|th)>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \\t]+/g, " ")
    .replace(/\\n\\s*\\n+/g, "\\n")
    .trim();
}

function removeVietnameseAccents(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\\u0300-\\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

function computeHmacHex(input, secret) {
  var bytes = Utilities.computeHmacSha256Signature(
    String(input),
    String(secret),
    Utilities.Charset.UTF_8
  );
  var hex = "";
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    var h = b.toString(16);
    hex += h.length === 1 ? "0" + h : h;
  }
  return hex;
}

function constantTimeEqual(a, b) {
  var strA = String(a || "");
  var strB = String(b || "");
  var maxLen = Math.max(strA.length, strB.length);
  var diff = strA.length ^ strB.length;
  for (var i = 0; i < maxLen; i++) {
    var ca = i < strA.length ? strA.charCodeAt(i) : 0;
    var cb = i < strB.length ? strB.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function getOrCreateProcessedLabel() {
  return (
    GmailApp.getUserLabelByName(PROCESSED_LABEL) ||
    GmailApp.createLabel(PROCESSED_LABEL)
  );
}

function loadProcessedMessageIds(props) {
  try {
    var raw = props.getProperty(PROCESSED_IDS_KEY);
    if (!raw) return [];
    var arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (err) {
    return [];
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
`;
}
