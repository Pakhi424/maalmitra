"use client";

import { useEffect, useRef, useState } from "react";

type RecognitionResult = { transcript: string };
type RecognitionEvent = {
  results: ArrayLike<ArrayLike<RecognitionResult>>;
};

type RecognitionInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => RecognitionInstance;
  webkitSpeechRecognition?: new () => RecognitionInstance;
};

type Product = { id: string; name: string; unit: string };
type Supplier = { id: string; name: string };

type PurchaseOrder = {
  id: string;
  orderNumber: string;
  status: string;
  supplierName: string;
  items: {
    id: string;
    productName: string;
    unit: string;
    orderedQuantity: number;
    agreedUnitPrice: string;
  }[];
};

type OrderDraft = {
  supplierName?: string;
  productName?: string;
  quantity?: number;
  unitPrice?: number;
};

type DeliveryDraft = {
  orderId: string;
  orderNumber: string;
  supplierName: string;
  orderItemId: string;
  productName: string;
  unit: string;
  orderedQuantity: number;
  receivedQuantity: number;
  damagedQuantity: number;
};

type InvoiceDraft = {
  orderId: string;
  orderNumber: string;
  supplierName: string;
  orderItemId: string;
  productName: string;
  unit: string;
  invoiceNumber?: string;
  billedQuantity?: number;
  billedUnitPrice?: number;
};

type PendingAction = "order" | "delivery" | "invoice" | null;
type Workflow = "order" | "delivery" | "invoice" | "reconciliation" | null;

const SUPPLIER_ALIASES: Record<string, string[]> = {
  "sharma traders": [
    "sharma traders",
    "sharma trader",
    "शर्मा ट्रेडर",
    "शर्मा ट्रेडर्स",
  ],
  "krishna supplier": [
    "krishna supplier",
    "krishna suppliers",
    "कृष्णा सप्लायर",
    "कृष्ण सप्लायर",
    "कृष्णा सप्लायर्स",
    "कृष्णा",
  ],
  "verma wholesale": [
    "verma wholesale", "verma wholesaler", "verma",
    "वर्मा होलसेल", "वर्मा होलसेलर", "वर्मा",
  ],
};

const PRODUCT_ALIASES: Record<string, string[]> = {
  "cooking oil": [
    "cooking oil", "कुकिंग ऑयल", "कुकिंग आयल", "कुकिंग तेल",
  ],
  rice: ["rice", "chawal", "chaawal", "चावल", "चावल के"],
};

const SPOKEN_NUMBERS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4,
  five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30,
  forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100,
  ek: 1, aik: 1, do: 2, doh: 2, teen: 3, tin: 3,
  char: 4, chaar: 4, paanch: 5, panch: 5, paanchh: 5,
  chhe: 6, che: 6, chhah: 6, saat: 7, sat: 7,
  aath: 8, ath: 8, nau: 9, no: 9, dus: 10, das: 10,
  gyarah: 11, barah: 12, terah: 13, chaudah: 14,
  pandrah: 15, solah: 16, satrah: 17, atharah: 18,
  unnis: 19, bees: 20, tees: 30, chalis: 40,
  pachas: 50, saath: 60, sattar: 70, assi: 80,
  nabbe: 90, sau: 100,
  शून्य: 0, एक: 1, दो: 2, तीन: 3, चार: 4,
  पांच: 5, पाँच: 5, छह: 6, छः: 6, सात: 7,
  आठ: 8, नौ: 9, दस: 10, ग्यारह: 11, बारह: 12,
  तेरह: 13, चौदह: 14, पंद्रह: 15, सोलह: 16,
  सत्रह: 17, अठारह: 18, उन्नीस: 19, बीस: 20,
  तीस: 30, चालीस: 40, पचास: 50, साठ: 60,
  सत्तर: 70, अस्सी: 80, नब्बे: 90, सौ: 100,
};

function normalizeSpeech(value: string) {
  return value
    .toLowerCase()
    .replace(/[.,!?₹]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function speak(text: string, language: string) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language;
  utterance.rate = 0.95;

  window.speechSynthesis.speak(utterance);
}

function findMatchingEntity<T extends { name: string }>(
  spokenText: string,
  entities: T[],
  aliases: Record<string, string[]>
): T | undefined {
  const normalized = normalizeSpeech(spokenText);
  const words = normalized.split(" ").filter(Boolean);

  // First use full-phrase matching, then tolerate punctuation and recognition
  // spacing differences by matching all meaningful entity-name tokens.
  return entities.find((entity) => {
    const names = [entity.name, ...(aliases[entity.name.toLowerCase()] ?? [])];
    return names.some((name) => {
      const candidate = normalizeSpeech(name);
      if (candidate && normalized.includes(candidate)) return true;
      const candidateWords = candidate.split(" ").filter((word) => word.length >= 3);
      return candidateWords.length >= 2 &&
        candidateWords.every((word) => words.some((spoken) => spoken === word || spoken.includes(word) || word.includes(spoken)));
    });
  });
}

function findOrderMentionedInSpeech(
  text: string,
  availableOrders: PurchaseOrder[]
): PurchaseOrder | undefined {
  const normalizedText = normalizeSpeech(text);
  const spokenDigits = text.replace(/\D/g, "");

  return availableOrders.find((order) => {
    const normalizedOrderNumber = normalizeSpeech(order.orderNumber);
    const orderDigits = order.orderNumber.replace(/\D/g, "");

    return (
      normalizedText.includes(normalizedOrderNumber) ||
      (orderDigits.length >= 8 && spokenDigits.includes(orderDigits))
    );
  });
}

function removeOrderNumberFromSpeech(text: string, order: PurchaseOrder) {
  const orderDigits = order.orderNumber.replace(/\D/g, "");
  if (!orderDigits) return text;
  return text.replace(new RegExp(orderDigits, "g"), " ");
}

function isDeliveryIntent(text: string) {
  const lower = normalizeSpeech(text);

  return (
    /\b(delivery|delivered|received|arrived|maal|samaan|damage|damaged|broken|kharab)\b/i.test(lower) ||
    /\b(aaye|aaya|aayi|aa gaya|aa gaye|mil gaya|mil gaye|pahunch gaya|pahunch gaye)\b/i.test(lower) ||
    /डिलीवरी|डिलिवरी|आए|आया|आई|आयी|मिले|मिला|माल|सामान|डैमेज|खराब|टूटे|टूटा|पहुँच/i.test(text)
  );
}

function isInvoiceIntent(text: string) {
  const lower = normalizeSpeech(text);

  return (
    /\b(invoice|invoices|bill|billing|billed|vendor bill)\b/i.test(lower) ||
    /इनवॉइस|इनवाइस|बिल आया|बिल मिला|बिलिंग|चालान/i.test(text)
  );
}

function isReconciliationIntent(text: string) {
  const lower = normalizeSpeech(text);
  return (
    /\b(reconcil(?:e|iation|ing)|discrepanc(?:y|ies)|mismatch|difference|differences|overcharg(?:ed|ing)|extra charged|charged extra|shortage|undercharged|disputed|amount due|why.*different)\b/i.test(lower) ||
    /\bhow much\b.*\bcharg(?:e|ed|es|ing)\b/i.test(lower) ||
    /\bhow much extra\b|\bextra have i been charged\b|\bcharged me extra\b|\breconciliation\b|\breconcile\b|\bdifference\b|\bkitna payment\b|\bpayment kitna\b/i.test(lower) ||
    /कितना.*(ज्यादा|अधिक|एक्स्ट्रा|पेमेंट|भुगतान|देना)|ज्यादा.*चार्ज|अंतर|फर्क|डिफरेंस|डिस्क्रेपेंसी|रिकन्सिलिएशन|रिकंसिलिएशन|रीकन्सिलिएशन|हिसाब.*(मिलान|मिलाओ|करो)|गड़बड़ी|भुगतान/i.test(text)
  );
}

function isConfirmation(text: string) {
  const lower = normalizeSpeech(text);

  return (
    /\b(yes|yeah|yep|confirm|haan|han|ji|bilkul|save|correct|right|kar do|kardo|record|proceed|go ahead)\b/i.test(lower) ||
    /हाँ|हां|जी|बिल्कुल|कर दो|करदो|सही है|रिकॉर्ड कर दो|सेव कर दो/i.test(text)
  );
}

function isCancellation(text: string) {
  const lower = normalizeSpeech(text);
  return /^(no|nope|cancel|stop|nahi|nahin|नहीं|रद्द|कैंसल)$/i.test(lower);
}

function parseNumberToken(token: string): number | undefined {
  const cleaned = token.trim().toLowerCase();

  if (/^\d+(?:\.\d+)?$/.test(cleaned)) {
    return Number(cleaned);
  }

  return SPOKEN_NUMBERS[cleaned];
}

function getSpokenNumbers(text: string): number[] {
  const tokens =
    text.match(/\d+(?:\.\d+)?|[a-z]+|[\u0900-\u097F]+/gi) ?? [];

  return tokens
    .map(parseNumberToken)
    .filter((number): number is number => number !== undefined);
}

function extractDeliveryQuantities(text: string) {
  const number =
    "(\\d+(?:\\.\\d+)?|[a-z]+|[\\u0900-\\u097F]+)";
  const damageWord =
    "(?:damaged|damage|broken|kharab|toote|toota|डैमेज|डैमेज़|खराब|टूटे|टूटा)";

  // Prefer explicitly labeled quantities rather than guessing from all numbers.
  const receivedPatterns = [
    new RegExp(
      `(?:received|got|arrived|delivered)\\s*(?:about\\s*)?${number}\\s*(?:bags?|boxes?|pieces?|items?|units?|packets?|packet)?`,
      "i"
    ),
    new RegExp(
      `${number}\\s*(?:bags?|boxes?|pieces?|items?|units?|packets?|packet)\\s*(?:were\\s*)?(?:received|arrived|delivered)`,
      "i"
    ),
    new RegExp(
      `(?:receive|received)\\s*${number}`,
      "i"
    ),
  ];

  const damagePatterns = [
    // Supports "2 bags were damaged", "2 damaged bags", and "2 bags got damaged".
    new RegExp(
      `(?:there\\s+(?:were|are)\\s+|we\\s+had\\s+)?${number}\\s*(?:damaged\\s*)?(?:bags?|boxes?|pieces?|items?|units?|packets?|packet)?\\s*(?:(?:of\\s+)?(?:the\\s+)?)?(?:(?:are|were|is|was|got|have\\s+been|hai|hain|हैं|है)\\s*)?${damageWord}`,
      "i"
    ),
    new RegExp(
      `${damageWord}\\s*(?:(?:are|were|is|was|hai|hain|है|हैं)\\s*)?${number}`,
      "i"
    ),
  ];

  let receivedQuantity: number | undefined;
  for (const pattern of receivedPatterns) {
    const match = text.match(pattern);
    if (match) {
      receivedQuantity = parseNumberToken(match[1]);
      if (receivedQuantity !== undefined) break;
    }
  }

  let damagedQuantity: number | undefined;
  for (const pattern of damagePatterns) {
    const match = text.match(pattern);
    if (match) {
      // Quantity is always the first capture in these patterns.
      damagedQuantity = parseNumberToken(match[1]);
      if (damagedQuantity !== undefined) break;
    }
  }

  // Fallback for short/less structured utterances.
  const allNumbers = getSpokenNumbers(text);
  if (receivedQuantity === undefined) {
    receivedQuantity =
      damagedQuantity !== undefined
        ? allNumbers.find((value) => value !== damagedQuantity)
        : allNumbers[0];
  }

  return { receivedQuantity, damagedQuantity };
}

function extractInvoiceNumberMatch(
  text: string
): { invoiceNumber: string; matchedText: string } | undefined {
  const patterns: Array<{
    regex: RegExp;
    canonicalize: (match: RegExpMatchArray) => string;
  }> = [
    {
      // English speech recognition may return "INV-105", "INV 105",
      // "I NV 105", "I N V 105", or "I-N-V 105".
      regex:
        /\b(?:invoice|bill)\s*(?:number|no\.?)?\s*(?:is\s*)?((?:I\s*[-/]?\s*N\s*[-/]?\s*V|INV|BILL)\s*[-/]?\s*\d[\w/-]*)/i,
      canonicalize: (match) => {
        const value = match[1].replace(/\s+/g, "").toUpperCase();
        if (/^I[-/]?N[-/]?V/i.test(value)) {
          return `INV-${value.replace(/^I[-/]?N[-/]?V[-/]?/i, "")}`;
        }
        if (/^INV/i.test(value)) {
          return `INV-${value.replace(/^INV[-/]?/i, "")}`;
        }
        return `BILL-${value.replace(/^BILL[-/]?/i, "")}`;
      },
    },
    {
      regex:
        /\b(I\s*[-/]?\s*N\s*[-/]?\s*V|INV)\s*[-/]?\s*(\d[\w/-]*)\b/i,
      canonicalize: (match) => {
        const digits = match[2].toUpperCase();
        return `INV-${digits}`;
      },
    },
    {
      regex: /\b(BILL)\s*[-/]?\s*(\d[\w/-]*)\b/i,
      canonicalize: (match) => `BILL-${match[2].toUpperCase()}`,
    },
    {
      // Hindi speech recognition commonly transcribes "INV" as
      // "आईएनवी", "आई एन वी", or "आइएनवी".
      regex:
        /(आई\s*एन\s*वी|आइ\s*एन\s*वी|आईएनवी|आइएनवी|इनवी)\s*[-/]?\s*([०-९\d][०-९\d/-]*)/i,
      canonicalize: (match) => {
        const digits = match[2].replace(/[०-९]/g, (digit) =>
          String("०१२३४५६७८९".indexOf(digit))
        );
        return `INV-${digits}`;
      },
    },
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern.regex);
    if (match) {
      return {
        invoiceNumber: pattern.canonicalize(match),
        matchedText: match[0],
      };
    }
  }

  return undefined;
}

function extractInvoiceNumber(text: string): string | undefined {
  return extractInvoiceNumberMatch(text)?.invoiceNumber;
}

function extractInvoiceAmounts(text: string) {
  const invoiceMatch = extractInvoiceNumberMatch(text);
  const invoiceNumber = invoiceMatch?.invoiceNumber;

  // Remove the complete spoken invoice-number phrase, not just its
  // normalized value. This prevents "103" in "आईएनवी 103" becoming
  // the billed quantity.
  const withoutInvoiceNumber = invoiceMatch
    ? text.replace(invoiceMatch.matchedText, " ")
    : text;

  const priceMatch =
    withoutInvoiceNumber.match(
      /(?:₹|rs\.?|rupees?|रुपये|रुपया|रुपए|रूपये)\s*(\d+(?:\.\d+)?)/i
    ) ??
    withoutInvoiceNumber.match(
      /(?:at|@|each|per unit|price is|rate is)\s*(\d+(?:\.\d+)?)/i
    ) ??
    withoutInvoiceNumber.match(
      /(\d+(?:\.\d+)?)\s*(?:rupees?|rs\.?|रुपये|रुपया|रुपए|रूपये)(?:\s*(?:each|per unit))?/i
    );

  const price = priceMatch ? Number(priceMatch[1]) : undefined;

  const quantityMatch = withoutInvoiceNumber.match(
    /(\d+(?:\.\d+)?|[a-z]+|[\u0900-\u097F]+)\s*(?:boxes?|box|pieces?|piece|items?|units?|packets?|packet|बॉक्स|पीस|पैकेट्स?|पैकेट)/i
  );

  const numberMatches = getSpokenNumbers(withoutInvoiceNumber);

  let quantity: number | undefined;

  if (quantityMatch) {
    quantity = parseNumberToken(quantityMatch[1]);
  } else {
    // If price is known, use a different spoken number as quantity.
    // Do not fall back to the invoice number because it was stripped above.
    quantity = numberMatches.find((value) => value !== price);
  }

  return {
    invoiceNumber,
    billedQuantity: quantity,
    billedUnitPrice: price,
  };
}

export default function VoiceAssistant() {
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [language, setLanguage] = useState("hi-IN");

  const [message, setMessage] = useState(
    "Namaste! Main MaalMitra hoon. Aap apna order, delivery ya invoice bol sakte hain."
  );

  const [transcript, setTranscript] = useState("");
  const [disputeDraft, setDisputeDraft] = useState("");
  const [showDisputeDraft, setShowDisputeDraft] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);

  const [draft, setDraft] = useState<OrderDraft>({});
  const [deliveryDraft, setDeliveryDraft] =
    useState<DeliveryDraft | null>(null);
  const [invoiceDraft, setInvoiceDraft] =
    useState<InvoiceDraft | null>(null);

  const [pendingAction, setPendingAction] =
    useState<PendingAction>(null);

  const recognitionRef = useRef<RecognitionInstance | null>(null);
  const draftRef = useRef<OrderDraft>({});
  const deliveryDraftRef = useRef<DeliveryDraft | null>(null);
  const invoiceDraftRef = useRef<InvoiceDraft | null>(null);
  const pendingActionRef = useRef<PendingAction>(null);
  const busyRef = useRef(false);
  const disputePendingRef = useRef(false);
  const pendingDamageClarificationRef = useRef(false);

  const deliveryCandidatesRef = useRef<PurchaseOrder[]>([]);
  const pendingDeliveryDetailsRef = useRef<{
    receivedQuantity?: number;
    damagedQuantity?: number;
  }>({});
  const invoiceCandidatesRef = useRef<PurchaseOrder[]>([]);
  const reconciliationCandidatesRef = useRef<PurchaseOrder[]>([]);
  const selectedDeliveryOrderRef = useRef<PurchaseOrder | null>(null);
  const selectedInvoiceOrderRef = useRef<PurchaseOrder | null>(null);
  const selectedReconciliationOrderRef = useRef<PurchaseOrder | null>(null);
  const lastTransactionOrderRef = useRef<PurchaseOrder | null>(null);

  const workflowRef = useRef<Workflow>(null);

  const isEnglish = language === "en-IN";

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    deliveryDraftRef.current = deliveryDraft;
  }, [deliveryDraft]);

  useEffect(() => {
    invoiceDraftRef.current = invoiceDraft;
  }, [invoiceDraft]);

  useEffect(() => {
    pendingActionRef.current = pendingAction;
  }, [pendingAction]);

  async function loadBusinessData() {
    try {
      const response = await fetch("/api/dashboard");

      if (!response.ok) {
        setMessage(
          isEnglish
            ? "Please log in to use MaalMitra."
            : "MaalMitra use karne ke liye login kijiye."
        );
        return;
      }

      const data = await response.json();

      setProducts(data.inventory ?? []);
      setSuppliers(data.suppliers ?? []);
      setOrders(data.recentOrders ?? []);
    } catch {
      setMessage(
        isEnglish
          ? "Could not load your business data."
          : "Business data load nahi ho paya."
      );
    }
  }

  useEffect(() => {
    if (open) loadBusinessData();
  }, [open, isEnglish]);

  function setPending(action: PendingAction) {
    setPendingAction(action);
    pendingActionRef.current = action;
  }

  function clearDeliveryContext() {
    setDeliveryDraft(null);
    deliveryDraftRef.current = null;
    selectedDeliveryOrderRef.current = null;
    deliveryCandidatesRef.current = [];
    pendingDeliveryDetailsRef.current = {};
    pendingDamageClarificationRef.current = false;
  }

  function clearInvoiceContext() {
    setInvoiceDraft(null);
    invoiceDraftRef.current = null;
    selectedInvoiceOrderRef.current = null;
    invoiceCandidatesRef.current = [];
  }

  function clearAllPending() {
    setPending(null);
    setDraft({});
    draftRef.current = {};
    clearDeliveryContext();
    clearInvoiceContext();
    reconciliationCandidatesRef.current = [];
    selectedReconciliationOrderRef.current = null;
    disputePendingRef.current = false;
    setDisputeDraft("");
    setShowDisputeDraft(false);
    workflowRef.current = null;
  }

  function askForOrderNumber(
    candidates: PurchaseOrder[],
    workflow: "delivery" | "invoice" | "reconciliation"
  ) {
    if (workflow === "delivery") {
      deliveryCandidatesRef.current = candidates;
    } else if (workflow === "invoice") {
      invoiceCandidatesRef.current = candidates;
    } else {
      reconciliationCandidatesRef.current = candidates;
    }

    const orderList = candidates
      .map((order) => order.orderNumber)
      .join(", ");

    const response = isEnglish
      ? `I found multiple purchase orders: ${orderList}. Please say the complete purchase order number.`
      : `Multiple purchase orders mile hain: ${orderList}. Kripya poora purchase order number boliye.`;

    setMessage(response);
    speak(response, language);
  }

  function resolveOrderNumber(
    text: string,
    workflow: "delivery" | "invoice" | "reconciliation"
  ) {
    const candidates =
      workflow === "delivery"
        ? deliveryCandidatesRef.current
        : workflow === "invoice"
          ? invoiceCandidatesRef.current
          : reconciliationCandidatesRef.current;

    const spokenDigits = text.replace(/\D/g, "");

    const selectedOrder = candidates.find((order) => {
      const orderDigits = order.orderNumber.replace(/\D/g, "");

      return (
        spokenDigits.length > 0 &&
        spokenDigits.includes(orderDigits)
      );
    });

    if (!selectedOrder) {
      const response = isEnglish
        ? "I could not identify that purchase order number. Please say the complete number."
        : "Purchase order number samajh nahi aaya. Kripya poora number boliye.";

      setMessage(response);
      speak(response, language);
      return;
    }

    if (workflow === "delivery") {
      deliveryCandidatesRef.current = [];
      selectedDeliveryOrderRef.current = selectedOrder;
      workflowRef.current = "delivery";
    } else if (workflow === "invoice") {
      invoiceCandidatesRef.current = [];
      selectedInvoiceOrderRef.current = selectedOrder;
      workflowRef.current = "invoice";
    } else {
      reconciliationCandidatesRef.current = [];
      selectedReconciliationOrderRef.current = selectedOrder;
      workflowRef.current = "reconciliation";
      runReconciliation(selectedOrder);
      return;
    }

    const response = isEnglish
      ? `Purchase order ${selectedOrder.orderNumber} selected. Now tell me the details.`
      : `Purchase order ${selectedOrder.orderNumber} select ho gaya. Ab details bataiye.`;

    setMessage(response);
    speak(response, language);
  }

  function processSpeech(raw: string) {
    const text = raw.trim();
    if (!text) return;

    setTranscript(text);

    if (disputePendingRef.current) {
      if (isConfirmation(text)) {
        disputePendingRef.current = false;
        setShowDisputeDraft(true);

        const response = isEnglish
          ? "Your WhatsApp dispute message is ready. Please review it and copy it."
          : "Aapka WhatsApp dispute message taiyar hai. Ise check karke copy kar sakte hain.";

        setMessage(response);
        speak(response, language);
        return;
      }

      if (isCancellation(text)) {
        disputePendingRef.current = false;
        setDisputeDraft("");
        setShowDisputeDraft(false);

        const response = isEnglish
          ? "Okay, I won't prepare the message."
          : "Theek hai, message nahi banaya.";

        setMessage(response);
        speak(response, language);
        return;
      }

      const response = isEnglish
        ? "Please say yes to prepare the WhatsApp message, or no to cancel."
        : "WhatsApp message banane ke liye haan, ya cancel karne ke liye nahi boliye.";

      setMessage(response);
      speak(response, language);
      return;
    }

    // A fresh reconciliation question must not be consumed as a delivery/invoice
    // clarification merely because an earlier workflow is still active.
    if (isReconciliationIntent(text)) {
      setPending(null);
      beginReconciliation(text);
      return;
    }

    if (pendingActionRef.current) {
      if (isConfirmation(text)) {
        const action = pendingActionRef.current;

        if (action === "order") createOrder();
        if (action === "delivery") createDelivery();
        if (action === "invoice") createInvoice();

        return;
      }

      if (isCancellation(text)) {
        clearAllPending();

        const response = isEnglish
          ? "Cancelled. You can start again."
          : "Cancel kar diya. Aap dobara shuru kar sakte hain.";

        setMessage(response);
        speak(response, language);
        return;
      }

      const action = pendingActionRef.current;
      setPending(null);

      if (action === "delivery") {
        processDeliveryUtterance(text);
        return;
      }

      if (action === "invoice") {
        processInvoiceUtterance(text);
        return;
      }

      processOrderSpeech(text);
      return;
    }

    if (deliveryCandidatesRef.current.length > 0) {
      resolveOrderNumber(text, "delivery");
      return;
    }

    if (invoiceCandidatesRef.current.length > 0) {
      resolveOrderNumber(text, "invoice");
      return;
    }

    if (reconciliationCandidatesRef.current.length > 0) {
      resolveOrderNumber(text, "reconciliation");
      return;
    }

    if (workflowRef.current === "reconciliation") {
      const selected = selectedReconciliationOrderRef.current;
      if (selected) runReconciliation(selected);
      return;
    }

    if (workflowRef.current === "delivery") {
      if (selectedDeliveryOrderRef.current) {
        processDeliveryUtterance(text);
      } else {
        beginDelivery(text);
      }
      return;
    }

    if (workflowRef.current === "invoice") {
      processInvoiceUtterance(text);
      return;
    }

    if (isInvoiceIntent(text)) {
      beginInvoice(text);
      return;
    }

    if (isDeliveryIntent(text)) {
      beginDelivery(text);
      return;
    }

    processOrderSpeech(text);
  }

  // ---------------- ORDER CREATION ----------------

  function processOrderSpeech(text: string) {
    workflowRef.current = "order";

    // Chrome speech recognition sometimes splits a spoken four-digit price
    // into a clock-like fragment plus a currency fragment (e.g. "17:00 ₹50
    // per bag" for "1750 rupees per bag"). Repair only this narrow pattern.
    const repairedText = text.replace(
      /(\d{1,2}):00\s*(?:₹|rs\.?|rupees?)\s*(\d+)\s*per\s+(bag|unit)/i,
      (_match, hundreds, remainder, unit) => `₹${hundreds}${remainder} per ${unit}`
    );

    text = repairedText;

    const next: OrderDraft = { ...draftRef.current };

    const matchedSupplier = findMatchingEntity(
      text,
      suppliers,
      SUPPLIER_ALIASES
    );

    const matchedProduct = findMatchingEntity(
      text,
      products,
      PRODUCT_ALIASES
    );

    if (matchedSupplier) next.supplierName = matchedSupplier.name;
    if (matchedProduct) next.productName = matchedProduct.name;

    // Prefer a number explicitly tied to a unit-price phrase.
    const priceMatch =
      text.match(/(?:₹|rs\.?|rupees?|रुपये|रुपया|रुपए|रूपये)\s*(\d+(?:\.\d+)?)/i) ??
      text.match(/(\d+(?:\.\d+)?)\s*(?:rupees?|rs\.?|रुपये|रुपया|रुपए|रूपये)/i) ??
      text.match(/(?:at|@|rate is|price is)\s*(\d+(?:\.\d+)?)(?:\s*(?:rupees?|rs\.?|₹))?/i) ??
      text.match(/(?:per bag|per unit)\s*(?:at|@)?\s*(\d+(?:\.\d+)?)/i);

    const parsedPrice = priceMatch ? Number(priceMatch[1]) : undefined;
    if (parsedPrice !== undefined) next.unitPrice = parsedPrice;

    // Quantity is preferentially extracted from a number followed by a unit.
    const quantityMatch = text.match(/(\d+(?:\.\d+)?|[a-z]+|[\u0900-\u097F]+)\s*(?:bags?|boxes?|pieces?|items?|units?|packets?|packet|बोरे|बैग)/i);
    const parsedQuantity = quantityMatch ? parseNumberToken(quantityMatch[1]) : undefined;
    if (parsedQuantity !== undefined && parsedQuantity > 0) {
      next.quantity = parsedQuantity;
    } else {
      const spokenNumbers = getSpokenNumbers(text);
      const quantity = spokenNumbers.find(
        (value) => value > 0 && value !== parsedPrice
      );
      if (quantity !== undefined) next.quantity = quantity;
    }

    setDraft(next);
    draftRef.current = next;

    const missing: string[] = [];

    if (!next.supplierName) missing.push("supplier");
    if (!next.productName) missing.push("product");
    if (!next.quantity || next.quantity <= 0) missing.push("quantity");
    if (!next.unitPrice || next.unitPrice <= 0) {
      missing.push("price per unit");
    }

    if (missing.length > 0) {
      const question = isEnglish
        ? `I still need: ${missing.join(", ")}. Please tell me.`
        : `Mujhe ${missing.join(", ")} ki details chahiye. Please bataiye.`;

      setMessage(question);
      speak(question, language);
      return;
    }

    const selectedProduct = products.find(
      (product) => product.name === next.productName
    );

    const unit = selectedProduct?.unit ?? "units";
    const total = next.quantity! * next.unitPrice!;

    const summary = isEnglish
      ? `Supplier: ${next.supplierName}. Product: ${next.productName}. Quantity: ${next.quantity} ${unit}. Price: ${next.unitPrice} rupees per ${unit}. Total: ${total.toLocaleString("en-IN")} rupees. Should I save this order?`
      : `${next.supplierName} se ${next.quantity} ${unit} ${next.productName}, ${next.unitPrice} rupaye per unit. Total ${total.toLocaleString("en-IN")} rupaye. Kya main order save kar doon?`;

    setMessage(summary);
    setPending("order");
    speak(summary, language);
  }

  async function createOrder() {
    if (busyRef.current) return;

    const current = draftRef.current;

    if (
      !current.supplierName ||
      !current.productName ||
      !current.quantity ||
      current.quantity <= 0 ||
      !current.unitPrice ||
      current.unitPrice <= 0
    ) {
      return;
    }

    setBusy(true);
    busyRef.current = true;
    setPending(null);

    const savingMessage = isEnglish
      ? "Saving your order..."
      : "Order save ho raha hai...";

    setMessage(savingMessage);
    speak(savingMessage, language);

    try {
      const response = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(current),
      });

      const result = await response.json();

      if (!response.ok) {
        const errorMessage =
          result.error ??
          (isEnglish
            ? "Unable to save the order."
            : "Order save nahi ho paya.");

        setMessage(errorMessage);
        speak(errorMessage, language);
        return;
      }

      const orderNumber = result.data.order.orderNumber;

      const successMessage = isEnglish
        ? `Order ${orderNumber} has been saved successfully.`
        : `Order ${orderNumber} successfully save ho gaya.`;

      setMessage(successMessage);
      speak(successMessage, language);

      setDraft({});
      draftRef.current = {};
      workflowRef.current = null;

      await loadBusinessData();
    } catch {
      const errorMessage = isEnglish
        ? "Network error. The order was not saved."
        : "Network error. Order save nahi hua.";

      setMessage(errorMessage);
      speak(errorMessage, language);
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  }

  // ---------------- DELIVERY RECORDING ----------------

  function beginDelivery(text: string) {
    workflowRef.current = "delivery";

    // A spoken PO number is the strongest identifier. Resolve it before
    // asking for supplier/product names, which may be transcribed imperfectly.
    const explicitlyMentionedOrder = findOrderMentionedInSpeech(text, orders);

    if (explicitlyMentionedOrder) {
      selectedDeliveryOrderRef.current = explicitlyMentionedOrder;
      const quantityText = removeOrderNumberFromSpeech(
        text,
        explicitlyMentionedOrder
      );
      const extracted = extractDeliveryQuantities(quantityText);
      pendingDeliveryDetailsRef.current = {
        receivedQuantity:
          extracted.receivedQuantity ??
          pendingDeliveryDetailsRef.current.receivedQuantity,
        damagedQuantity:
          extracted.damagedQuantity ??
          pendingDeliveryDetailsRef.current.damagedQuantity,
      };
      processDeliveryUtterance(quantityText);
      return;
    }

    const matchedSupplier = findMatchingEntity(
      text,
      suppliers,
      SUPPLIER_ALIASES
    );

    const matchedProduct = findMatchingEntity(
      text,
      products,
      PRODUCT_ALIASES
    );

    const quantityText = text;
    const extracted = extractDeliveryQuantities(quantityText);
    pendingDeliveryDetailsRef.current = {
      receivedQuantity:
        extracted.receivedQuantity ??
        pendingDeliveryDetailsRef.current.receivedQuantity,
      damagedQuantity:
        extracted.damagedQuantity ??
        pendingDeliveryDetailsRef.current.damagedQuantity,
    };

    if (!matchedSupplier && !matchedProduct) {
      const response = isEnglish
        ? "I couldn't match a purchase order from that sentence. Please say the PO number, or the supplier and product name."
        : "Is sentence se purchase order match nahi hua. Kripya PO number, ya supplier aur product ka naam boliye.";

      setMessage(response);
      speak(response, language);
      return;
    }

    const candidates = orders.filter((order) => {
      if (
        matchedSupplier &&
        order.supplierName !== matchedSupplier.name
      ) {
        return false;
      }

      if (
        matchedProduct &&
        !order.items.some(
          (item) => item.productName === matchedProduct.name
        )
      ) {
        return false;
      }

      return true;
    });

    if (candidates.length === 0) {
      const response = isEnglish
        ? "I could not find a matching purchase order."
        : "Matching purchase order nahi mila.";

      setMessage(response);
      speak(response, language);
      return;
    }

    if (candidates.length > 1) {
      askForOrderNumber(candidates, "delivery");
      return;
    }

    selectedDeliveryOrderRef.current = candidates[0];
    processDeliveryUtterance(text);
  }

  function processDeliveryUtterance(text: string) {
    const order = selectedDeliveryOrderRef.current;

    if (!order) return;

    const normalized = normalizeSpeech(text);

    const matchedItem = order.items.find((item) => {
      const name = normalizeSpeech(item.productName);
      const aliases =
        PRODUCT_ALIASES[item.productName.toLowerCase()] ?? [];

      return (
        normalized.includes(name) ||
        aliases.some((alias) =>
          normalized.includes(normalizeSpeech(alias))
        )
      );
    });

    const previous = deliveryDraftRef.current;

    let item = matchedItem;

    if (
      !item &&
      previous &&
      previous.orderId === order.id
    ) {
      item = order.items.find(
        (candidate) => candidate.id === previous.orderItemId
      );
    }

    if (!item && order.items.length === 1) {
      item = order.items[0];
    }

    if (!item) {
      const response = isEnglish
        ? "This order has multiple products. Please say the product name."
        : "Is order mein multiple products hain. Kripya product ka naam boliye.";

      setMessage(response);
      speak(response, language);
      return;
    }

    const quantityText = removeOrderNumberFromSpeech(text, order);
    const quantities = extractDeliveryQuantities(quantityText);

    // When the assistant has explicitly asked for the damaged count, a short
    // reply such as "2" or "two bags" belongs to damagedQuantity, not
    // receivedQuantity. Preserve the already captured received count.
    if (pendingDamageClarificationRef.current) {
      const storedReceived =
        pendingDeliveryDetailsRef.current.receivedQuantity ??
        (previous?.orderItemId === item.id
          ? previous.receivedQuantity
          : undefined);

      if (quantities.damagedQuantity === undefined) {
        const clarificationNumbers = getSpokenNumbers(quantityText);
        if (clarificationNumbers.length === 1) {
          quantities.damagedQuantity = clarificationNumbers[0];
        }
      }

      if (quantities.receivedQuantity === undefined ||
          (quantities.damagedQuantity !== undefined &&
           getSpokenNumbers(quantityText).length === 1)) {
        quantities.receivedQuantity = storedReceived;
      }

      if (quantities.damagedQuantity !== undefined) {
        pendingDamageClarificationRef.current = false;
      }
    }

    const receivedQuantity =
      quantities.receivedQuantity ??
      (previous?.orderItemId === item.id
        ? previous.receivedQuantity
        : pendingDeliveryDetailsRef.current.receivedQuantity);

    const damagedQuantity =
      quantities.damagedQuantity ??
      (previous?.orderItemId === item.id
        ? previous.damagedQuantity
        : pendingDeliveryDetailsRef.current.damagedQuantity);

    if (receivedQuantity === undefined) {
      const response = isEnglish
        ? `For order ${order.orderNumber}, how many ${item.unit} arrived?`
        : `Order ${order.orderNumber} mein kitne ${item.unit} aaye?`;

      setMessage(response);
      speak(response, language);
      return;
    }

    // If damage was mentioned but its quantity was not understood, ask again.
    // Never silently save a damaged delivery as zero damage.
    const damageWasMentioned =
      /\b(damaged|damage|broken|kharab)\b|डैमेज|खराब|टूटे|टूटा/i.test(text);

    if (damageWasMentioned && damagedQuantity === undefined) {
      // Keep the received count across the next voice turn. The next bare
      // number is the answer to the damage question, not a new received count.
      pendingDeliveryDetailsRef.current = {
        receivedQuantity,
        damagedQuantity: undefined,
      };
      pendingDamageClarificationRef.current = true;

      const response = isEnglish
        ? "I heard that some goods were damaged, but couldn't identify how many. How many bags were damaged? You can just say the number."
        : "Damage ka zikr suna, lekin kitna maal kharab hua samajh nahi aaya. Kitne bags kharab the? Sirf number bol sakte hain.";

      setMessage(response);
      speak(response, language);
      return;
    }

    pendingDeliveryDetailsRef.current = {
      receivedQuantity,
      damagedQuantity: damagedQuantity ?? 0,
    };
    const finalDamagedQuantity = damagedQuantity ?? 0;

    if (
      receivedQuantity < 0 ||
      finalDamagedQuantity < 0 ||
      finalDamagedQuantity > receivedQuantity ||
      receivedQuantity > item.orderedQuantity
    ) {
      const response = isEnglish
        ? `Invalid delivery quantities: received ${receivedQuantity}, damaged ${finalDamagedQuantity}, ordered ${item.orderedQuantity} ${item.unit}. Please correct the quantities.`
        : `Delivery quantities sahi nahi hain: ${receivedQuantity} received, ${finalDamagedQuantity} damaged, order mein ${item.orderedQuantity} ${item.unit}. Quantity theek kijiye.`;

      setMessage(response);
      speak(response, language);
      return;
    }

    const delivery: DeliveryDraft = {
      orderId: order.id,
      orderNumber: order.orderNumber,
      supplierName: order.supplierName,
      orderItemId: item.id,
      productName: item.productName,
      unit: item.unit,
      orderedQuantity: item.orderedQuantity,
      receivedQuantity,
      damagedQuantity: finalDamagedQuantity,
    };

    setDeliveryDraft(delivery);
    deliveryDraftRef.current = delivery;

    const usable = receivedQuantity - finalDamagedQuantity;

    const summary = isEnglish
      ? `Delivery for ${order.supplierName}, order ${order.orderNumber}. Product: ${item.productName}. Received: ${receivedQuantity} ${item.unit}. Damaged: ${finalDamagedQuantity} ${item.unit}. Usable: ${usable} ${item.unit}. Should I record this delivery?`
      : `${order.supplierName}, order ${order.orderNumber}. Product ${item.productName}. ${receivedQuantity} ${item.unit} mile, ${finalDamagedQuantity} damaged hain. Usable quantity ${usable} ${item.unit}. Kya main delivery record kar doon?`;

    setMessage(summary);
    setPending("delivery");
    speak(summary, language);
  }

  async function createDelivery() {
    if (busyRef.current) return;

    const current = deliveryDraftRef.current;
    if (!current) return;

    setBusy(true);
    busyRef.current = true;
    setPending(null);

    const savingMessage = isEnglish
      ? "Recording your delivery..."
      : "Delivery record ho rahi hai...";

    setMessage(savingMessage);
    speak(savingMessage, language);

    try {
      const response = await fetch("/api/deliveries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: current.orderId,
          items: [
            {
              orderItemId: current.orderItemId,
              receivedQuantity: current.receivedQuantity,
              damagedQuantity: current.damagedQuantity,
            },
          ],
          notes: "Voice-recorded delivery",
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        const errorMessage =
          result.error ??
          (isEnglish
            ? "Unable to record this delivery."
            : "Delivery record nahi ho payi.");

        setMessage(errorMessage);
        speak(errorMessage, language);
        return;
      }

      const successMessage = isEnglish
        ? `Delivery for order ${current.orderNumber} has been recorded successfully.`
        : `Order ${current.orderNumber} ki delivery successfully record ho gayi.`;

      setMessage(successMessage);
      speak(successMessage, language);

      lastTransactionOrderRef.current = orders.find((order) => order.id === current.orderId) ?? null;
      clearDeliveryContext();
      workflowRef.current = null;

      await loadBusinessData();
    } catch {
      const errorMessage = isEnglish
        ? "Network error. The delivery was not recorded."
        : "Network error. Delivery record nahi hui.";

      setMessage(errorMessage);
      speak(errorMessage, language);
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  }

  // ---------------- INVOICE RECORDING ----------------

  function beginInvoice(text: string) {
    workflowRef.current = "invoice";

    const explicitlyMentionedOrder = findOrderMentionedInSpeech(text, orders);
    if (explicitlyMentionedOrder) {
      selectedInvoiceOrderRef.current = explicitlyMentionedOrder;
      processInvoiceUtterance(
        removeOrderNumberFromSpeech(text, explicitlyMentionedOrder)
      );
      return;
    }

    const matchedSupplier = findMatchingEntity(
      text,
      suppliers,
      SUPPLIER_ALIASES
    );

    const matchedProduct = findMatchingEntity(
      text,
      products,
      PRODUCT_ALIASES
    );

    if (!matchedSupplier && !matchedProduct) {
      const response = isEnglish
        ? "Which supplier sent this invoice?"
        : "Yeh invoice kis supplier ne bheja hai?";

      setMessage(response);
      speak(response, language);
      return;
    }

    const candidates = orders.filter((order) => {
      if (
        matchedSupplier &&
        order.supplierName !== matchedSupplier.name
      ) {
        return false;
      }

      if (
        matchedProduct &&
        !order.items.some(
          (item) => item.productName === matchedProduct.name
        )
      ) {
        return false;
      }

      return true;
    });

    if (candidates.length === 0) {
      const response = isEnglish
        ? "I could not find a purchase order for this supplier. Please check the supplier name."
        : "Is supplier ka purchase order nahi mila. Supplier ka naam check kijiye.";

      setMessage(response);
      speak(response, language);
      return;
    }

    if (candidates.length > 1) {
      askForOrderNumber(candidates, "invoice");
      return;
    }

    selectedInvoiceOrderRef.current = candidates[0];
    processInvoiceUtterance(text);
  }

  function processInvoiceUtterance(text: string) {
    const order = selectedInvoiceOrderRef.current;

    if (!order) return;

    const normalized = normalizeSpeech(text);

    const matchedItem = order.items.find((item) => {
      const name = normalizeSpeech(item.productName);
      const aliases =
        PRODUCT_ALIASES[item.productName.toLowerCase()] ?? [];

      return (
        normalized.includes(name) ||
        aliases.some((alias) =>
          normalized.includes(normalizeSpeech(alias))
        )
      );
    });

    const previous = invoiceDraftRef.current;

    let item = matchedItem;

    if (
      !item &&
      previous &&
      previous.orderId === order.id
    ) {
      item = order.items.find(
        (candidate) => candidate.id === previous.orderItemId
      );
    }

    if (!item && order.items.length === 1) {
      item = order.items[0];
    }

    if (!item) {
      const response = isEnglish
        ? "This order has multiple products. Please say the product name on the invoice."
        : "Is order mein multiple products hain. Invoice ka product name boliye.";

      setMessage(response);
      speak(response, language);
      return;
    }

    const extracted = extractInvoiceAmounts(text);

    const invoiceNumber =
      extracted.invoiceNumber ?? previous?.invoiceNumber;

    const billedQuantity =
      extracted.billedQuantity ?? previous?.billedQuantity;

    const billedUnitPrice =
      extracted.billedUnitPrice ?? previous?.billedUnitPrice;

    const missing: string[] = [];

    if (!invoiceNumber) missing.push(isEnglish ? "invoice number" : "invoice number");
    if (billedQuantity === undefined || billedQuantity <= 0) {
      missing.push(isEnglish ? "billed quantity" : "billed quantity");
    }
    if (billedUnitPrice === undefined || billedUnitPrice < 0) {
      missing.push(isEnglish ? "price per unit" : "price per unit");
    }

    const next: InvoiceDraft = {
      orderId: order.id,
      orderNumber: order.orderNumber,
      supplierName: order.supplierName,
      orderItemId: item.id,
      productName: item.productName,
      unit: item.unit,
      invoiceNumber,
      billedQuantity,
      billedUnitPrice,
    };

    setInvoiceDraft(next);
    invoiceDraftRef.current = next;

    if (missing.length > 0) {
      const question = isEnglish
        ? `I still need the ${missing.join(", ")}. Please tell me.`
        : `Mujhe ${missing.join(", ")} chahiye. Kripya bataiye.`;

      setMessage(question);
      speak(question, language);
      return;
    }

    const total = billedQuantity! * billedUnitPrice!;

    const summary = isEnglish
      ? `Invoice from ${order.supplierName}. Purchase order ${order.orderNumber}. Invoice number ${invoiceNumber}. Product ${item.productName}. Billed quantity ${billedQuantity} ${item.unit}. Billed price ${billedUnitPrice} rupees per ${item.unit}. Invoice total ${total.toLocaleString("en-IN")} rupees. Should I record this invoice?`
      : `${order.supplierName} ka invoice. Purchase order ${order.orderNumber}. Invoice number ${invoiceNumber}. Product ${item.productName}. Billed quantity ${billedQuantity} ${item.unit}. Price ${billedUnitPrice} rupaye per ${item.unit}. Total ${total.toLocaleString("en-IN")} rupaye. Kya main invoice record kar doon?`;

    setMessage(summary);
    setPending("invoice");
    speak(summary, language);
  }

  async function createInvoice() {
    if (busyRef.current) return;

    const current = invoiceDraftRef.current;

    if (
      !current ||
      !current.invoiceNumber ||
      current.billedQuantity === undefined ||
      current.billedQuantity <= 0 ||
      current.billedUnitPrice === undefined ||
      current.billedUnitPrice < 0
    ) {
      return;
    }

    setBusy(true);
    busyRef.current = true;
    setPending(null);

    const savingMessage = isEnglish
      ? "Recording your invoice..."
      : "Invoice record ho raha hai...";

    setMessage(savingMessage);
    speak(savingMessage, language);

    try {
      const response = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: current.orderId,
          invoiceNumber: current.invoiceNumber,
          items: [
            {
              orderItemId: current.orderItemId,
              billedQuantity: current.billedQuantity,
              billedUnitPrice: current.billedUnitPrice,
            },
          ],
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        const errorMessage =
          result.error ??
          (isEnglish
            ? "Unable to record this invoice."
            : "Invoice record nahi ho paya.");

        setMessage(errorMessage);
        speak(errorMessage, language);
        return;
      }

      const successMessage = isEnglish
        ? `Invoice ${current.invoiceNumber} for order ${current.orderNumber} has been recorded successfully.`
        : `Invoice ${current.invoiceNumber}, order ${current.orderNumber} ke liye successfully record ho gaya.`;

      setMessage(successMessage);
      speak(successMessage, language);

      lastTransactionOrderRef.current = orders.find((order) => order.id === current.orderId) ?? null;
      clearInvoiceContext();
      workflowRef.current = null;

      await loadBusinessData();
    } catch {
      const errorMessage = isEnglish
        ? "Network error. The invoice was not recorded."
        : "Network error. Invoice record nahi hua.";

      setMessage(errorMessage);
      speak(errorMessage, language);
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  }

  // ---------------- RECONCILIATION ----------------

  function beginReconciliation(text: string) {
    workflowRef.current = "reconciliation";
    const normalized = normalizeSpeech(text);
    const spokenDigits = text.replace(/\D/g, "");

    let candidates = orders.filter((order) => {
      const orderDigits = order.orderNumber.replace(/\D/g, "");
      const numberMatches = spokenDigits.length > 0 && spokenDigits.includes(orderDigits);
      const supplierMatches = normalizeSpeech(order.supplierName)
        .split(" ")
        .some((part) => part.length > 3 && normalized.includes(part));
      const productMatches = order.items.some((item) =>
        normalized.includes(normalizeSpeech(item.productName))
      );
      return numberMatches || supplierMatches || productMatches;
    });

    if (candidates.length === 0 && lastTransactionOrderRef.current) {
      candidates = [lastTransactionOrderRef.current];
    }
    if (candidates.length === 0 && orders.length === 1) candidates = [orders[0]];

if (candidates.length === 0 && orders.length > 1) {
  candidates = orders;
}

if (candidates.length === 0) {
      const question = isEnglish
        ? "Which purchase order should I reconcile? Please say its complete order number."
        : "Kis purchase order ka hisaab milana hai? Kripya poora order number boliye.";
      setMessage(question);
      speak(question, language);
      return;
    }
    if (candidates.length > 1) {
      askForOrderNumber(candidates, "reconciliation");
      return;
    }
    selectedReconciliationOrderRef.current = candidates[0];
    runReconciliation(candidates[0]);
  }

  async function runReconciliation(order: PurchaseOrder) {
    if (busyRef.current) return;
    setBusy(true);
    busyRef.current = true;
    workflowRef.current = null;
    const checking = isEnglish ? "Checking this order's accounts..." : "Is order ka hisaab check kar raha hoon...";
    setMessage(checking);
    speak(checking, language);

    try {
      const response = await fetch("/api/reconciliation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Reconciliation failed");

      const payload = result.data ?? result;
      const reconciliation = payload.reconciliation ?? payload;
      const money = (value: unknown) =>
        `₹${Number(value ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
      const labels: Record<string, string> = {
        shortage: isEnglish ? "Shortage" : "Kami",
        damage: isEnglish ? "Damaged goods" : "Damage maal",
        extra_billing: isEnglish ? "Extra billing" : "Extra billing",
        price_difference: isEnglish ? "Price difference" : "Rate ka antar",
      };
      const causes = Array.isArray(reconciliation.causes)
        ? reconciliation.causes
        : Array.isArray(reconciliation.items)
          ? reconciliation.items.flatMap((item: any) => item.causes ?? [])
          : [];
      let causeLines = causes.map((cause: any) => {
        const key = String(cause.type ?? cause.cause ?? cause.code ?? "").toLowerCase();
        const amount = cause.amount ?? cause.disputedAmount ?? cause.value;
        return key && amount !== undefined
          ? `${labels[key] ?? key}: ${money(amount)}`
          : "";
      }).filter(Boolean);

      // The reconciliation API currently returns cause amounts on each item,
      // not necessarily as a top-level `causes` array. Read those fields too.
      if (causeLines.length === 0 && Array.isArray(reconciliation.items)) {
        const totals = reconciliation.items.reduce((acc: Record<string, number>, item: any) => {
          acc.shortage += Number(item.shortageAmount ?? 0);
          acc.damage += Number(item.damageAmount ?? 0);
          acc.extra_billing += Number(item.extraBillingAmount ?? 0);
          acc.price_difference += Number(item.priceDifference ?? 0);
          return acc;
        }, { shortage: 0, damage: 0, extra_billing: 0, price_difference: 0 });
        causeLines = Object.entries(totals)
          .filter(([, amount]) => Number(amount) !== 0)
          .map(([key, amount]) => `${labels[key]}: ${money(amount)}`);
      }
      const disputed = reconciliation.totalDisputed ?? reconciliation.disputedAmount ?? 0;
      const undercharged = reconciliation.totalUndercharged ?? 0;

      const summary = isEnglish
        ? `Reconciliation for order ${order.orderNumber}. Total billed: ${money(reconciliation.totalBilled)}. Expected payable: ${money(reconciliation.totalExpectedPayable)}. Disputed amount: ${money(disputed)}. ${undercharged ? `Supplier undercharged by ${money(undercharged)}. ` : ""}${causeLines.length ? `Reasons: ${causeLines.join(". ")}.` : ""}`
        : `Order ${order.orderNumber} ka hisaab. Total bill ${money(reconciliation.totalBilled)}. Expected payable ${money(reconciliation.totalExpectedPayable)}. Disputed amount ${money(disputed)}. ${undercharged ? `Supplier ne ${money(undercharged)} kam charge kiya. ` : ""}${causeLines.length ? `Karan: ${causeLines.join(". ")}.` : ""}`;
      lastTransactionOrderRef.current = order;

      if (Number(disputed) > 0) {
        const productNames = order.items.map((item) => item.productName).join(", ");
        const reasonText = causeLines.length
          ? causeLines.join("\n")
          : (isEnglish ? "Please review the quantity and pricing differences." : "Kripya quantity aur rate ke antar ko check karein.");

        const draftText = isEnglish
          ? `Hello ${order.supplierName},\n\nWe have reconciled the delivery and invoice for purchase order ${order.orderNumber}${productNames ? ` (${productNames})` : ""}.\n\nTotal billed: ${money(reconciliation.totalBilled)}\nExpected payable: ${money(reconciliation.totalExpectedPayable)}\nDisputed amount: ${money(disputed)}\n\nDiscrepancy details:\n${reasonText}\n\nPlease review these discrepancies and share a corrected invoice or an appropriate credit note.\n\nThank you.`
          : `Namaste ${order.supplierName} ji,\n\nPurchase order ${order.orderNumber}${productNames ? ` (${productNames})` : ""} ki delivery aur invoice ka hisaab milaya hai.\n\nTotal bill: ${money(reconciliation.totalBilled)}\nSahi payable amount: ${money(reconciliation.totalExpectedPayable)}\nVivadit rakam: ${money(disputed)}\n\nAntar ka vivaran:\n${reasonText}\n\nKripya details verify karke corrected invoice ya credit note share karein.\n\nDhanyavaad.`;

        setDisputeDraft(draftText);
        setShowDisputeDraft(false);
        disputePendingRef.current = true;

        const offer = isEnglish
          ? "Would you like me to prepare a WhatsApp message for the supplier?"
          : "Kya main supplier ke liye WhatsApp message taiyar kar doon?";

        const response = `${summary} ${offer}`;
        setMessage(response);
        speak(response, language);
      } else {
        disputePendingRef.current = false;
        setDisputeDraft("");
        setShowDisputeDraft(false);
        setMessage(summary);
        speak(summary, language);
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unknown error";
      const failure = isEnglish
        ? `I could not reconcile this order. ${detail}`
        : `Is order ka hisaab nahi mil paya. ${detail}`;
      setMessage(failure);
      speak(failure, language);
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  }

  // ---------------- SPEECH INPUT AND UI ----------------

  function startListening() {
    const browser = window as SpeechWindow;

    const SpeechRecognition =
      browser.SpeechRecognition ?? browser.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      const errorMessage = isEnglish
        ? "Speech recognition is not supported. Please use Chrome or Edge."
        : "Speech recognition supported nahi hai. Chrome ya Edge use kijiye.";

      setMessage(errorMessage);
      return;
    }

    window.speechSynthesis?.cancel();
    recognitionRef.current?.stop();

    const recognition = new SpeechRecognition();

    recognition.lang = language;
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      const recognizedText = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
      if (!recognizedText) {
        setListening(false);
        setMessage(
          isEnglish
            ? "I couldn't hear any words. Please try once more."
            : "Awaaz mili, lekin shabd samajh nahi aaye. Ek baar phir boliye."
        );
        return;
      }
      processSpeech(recognizedText);
    };

    recognition.onerror = () => {
      setListening(false);

      const errorMessage = isEnglish
        ? "Voice input failed. Please try again."
        : "Voice input nahi mila. Dobara try kijiye.";

      setMessage(errorMessage);
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);

    try {
      recognition.start();
    } catch {
      setListening(false);

      setMessage(
        isEnglish
          ? "Microphone could not start. Please try again."
          : "Microphone start nahi hua. Dobara try kijiye."
      );
    }
  }

  function resetConversation() {
    window.speechSynthesis?.cancel();
    recognitionRef.current?.stop();

    clearAllPending();
    setTranscript("");

    const greeting = isEnglish
      ? "New conversation. Tell me an order, delivery, invoice or reconciliation request."
      : "Nayi conversation. Aap order, delivery ya invoice ki details boliye.";

    setMessage(greeting);
    speak(greeting, language);
  }

  function changeLanguage(nextLanguage: string) {
    window.speechSynthesis?.cancel();
    recognitionRef.current?.stop();

    setListening(false);
    setLanguage(nextLanguage);

    const greeting =
      nextLanguage === "en-IN"
        ? "Hello! Tell me an order, delivery, invoice or reconciliation request."
        : "Namaste! Aap kya order, delivery ya invoice record karna chahte hain?";

    setMessage(greeting);
    speak(greeting, nextLanguage);
  }

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open && (
        <section className="mb-3 w-[min(360px,calc(100vw-32px))] rounded-2xl border border-green-200 bg-white p-5 shadow-2xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-bold text-gray-900">MaalMitra Voice</p>
              <p className="text-xs text-gray-500">
                {isEnglish
                  ? "Your voice-first procurement assistant"
                  : "Aapka procurement assistant"}
              </p>
            </div>

            <button
              onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-1 text-gray-500 hover:bg-gray-100"
              aria-label="Close voice assistant"
            >
              ✕
            </button>
          </div>

          <label className="mt-4 block text-xs font-medium text-gray-600">
            {isEnglish ? "Recognition language" : "Bhasha chuniye"}

            <select
              className="field mt-1"
              value={language}
              onChange={(event) => changeLanguage(event.target.value)}
            >
              <option value="hi-IN">Hindi / Hinglish</option>
              <option value="en-IN">English (India)</option>
            </select>
          </label>

          <div
            className="mt-4 whitespace-pre-wrap rounded-xl bg-green-50 p-3 text-sm text-gray-800"
            aria-live="polite"
          >
            {message}
          </div>

          {showDisputeDraft && disputeDraft && (
            <div className="mt-3 rounded-xl border border-green-200 p-3">
              <p className="mb-2 text-sm font-semibold text-gray-900">
                {isEnglish ? "WhatsApp dispute message" : "WhatsApp dispute message"}
              </p>
              <textarea
                className="w-full rounded-lg border border-gray-300 p-3 text-sm text-gray-800"
                rows={9}
                value={disputeDraft}
                readOnly
                aria-label="Supplier dispute message"
              />
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(disputeDraft);
                    const copied = isEnglish
                      ? "Message copied. You can paste it into WhatsApp."
                      : "Message copy ho gaya. Ab WhatsApp mein paste kar sakte hain.";
                    setMessage(copied);
                  } catch {
                    const failed = isEnglish
                      ? "Copy failed. Please select and copy the message manually."
                      : "Copy nahi hua. Message manually select karke copy karein.";
                    setMessage(failed);
                  }
                }}
                className="mt-2 w-full rounded-xl bg-green-700 px-4 py-2 font-semibold text-white"
              >
                {isEnglish ? "Copy WhatsApp message" : "WhatsApp message copy karein"}
              </button>
            </div>
          )}

          {transcript && (
            <p className="mt-2 break-words text-xs text-gray-500">
              {isEnglish ? "You said:" : "Aapne kaha:"} {transcript}
            </p>
          )}

          <button
            onClick={startListening}
            disabled={listening || busy}
            className="mt-4 w-full rounded-xl bg-green-700 px-4 py-3 font-semibold text-white disabled:opacity-50"
          >
            {listening
              ? isEnglish
                ? "Listening..."
                : "Sun raha hoon..."
              : isEnglish
                ? "🎙 Speak to MaalMitra"
                : "🎙 MaalMitra se baat karein"}
          </button>

          <button
            onClick={resetConversation}
            disabled={busy}
            className="mt-2 w-full rounded-xl border px-4 py-2 text-sm text-gray-600 disabled:opacity-50"
          >
            {isEnglish ? "Start new conversation" : "Nayi conversation"}
          </button>
        </section>
      )}

      <button
        onClick={() => setOpen(!open)}
        className="flex h-16 w-16 items-center justify-center rounded-full bg-green-700 text-2xl text-white shadow-xl hover:bg-green-800"
        aria-label="Open MaalMitra voice assistant"
      >
        🎙
      </button>
    </div>
  );
}
