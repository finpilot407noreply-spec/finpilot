// Reads a receipt photo with the Claude vision API and returns cleaned fields.
const { callClaude } = require('./claude');
const { HttpError } = require('../lib/httpError');
const { EXPENSE_CATEGORIES, DATE_RE } = require('../lib/constants');
const { todayISO } = require('../lib/dates');

const RECEIPT_MODEL = process.env.RECEIPT_MODEL || 'claude-haiku-5-5';
const IMAGE_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const RECEIPT_PROMPT = [
  'Read this receipt. Respond with JSON only, no other text, using exactly these keys:',
  'amount (number in major units, for example 12.50, or null),',
  'currency (three-letter ISO code such as GBP, INR, USD or EUR, or null),',
  'date (YYYY-MM-DD, or null),',
  'merchant (shop or business name, or null),',
  'category (one of: Food, Transport, Bills, Shopping, Health, Entertainment, Other, or null).',
  'If a field is unclear or not on the receipt, return null. Do not guess.',
].join(' ');

const CURRENCY_SYMBOLS = { '£': 'GBP', '₹': 'INR', '$': 'USD', '€': 'EUR' };

function cleanAmount(value) {
  const number = typeof value === 'number' ? value : Number(String(value ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(number) && number > 0 ? number.toFixed(2) : null;
}

// Accepts ISO dates and day-first dates (UK and India style).
function cleanDate(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  let iso = text;
  const dmy = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(text);
  if (dmy) iso = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  if (!DATE_RE.test(iso) || Number.isNaN(Date.parse(iso)) || iso > todayISO()) return null;
  return iso;
}

function cleanCurrency(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (CURRENCY_SYMBOLS[text]) return CURRENCY_SYMBOLS[text];
  return /^[A-Za-z]{3}$/.test(text) ? text.toUpperCase() : null;
}

function cleanCategory(value) {
  if (typeof value !== 'string') return null;
  return EXPENSE_CATEGORIES.find((c) => c.toLowerCase() === value.trim().toLowerCase()) || null;
}

function sanitizeReceiptFields(raw) {
  const merchant = typeof raw.merchant === 'string' && raw.merchant.trim()
    ? raw.merchant.trim().slice(0, 100) : null;
  return {
    amount: cleanAmount(raw.amount),
    currency: cleanCurrency(raw.currency),
    date: cleanDate(raw.date),
    merchant,
    category: cleanCategory(raw.category),
  };
}

// Pulls the JSON object out of the reply, even if it has a code fence or extra words.
function parseModelJSON(text) {
  const match = /\{[\s\S]*\}/.exec(text);
  if (!match) throw new Error('No JSON object in the model reply');
  return JSON.parse(match[0]);
}

async function extractReceipt(imageDataUrl) {
  const match = typeof imageDataUrl === 'string' && IMAGE_RE.exec(imageDataUrl);
  if (!match) throw new HttpError(400, 'Please upload a JPG, PNG or WebP image.');
  if (match[2].length > 4 * 1024 * 1024) throw new HttpError(413, 'That image is too large.');

  const text = await callClaude({
    model: RECEIPT_MODEL,
    maxTokens: 300,
    label: 'receipt',
    content: [
      { type: 'image', source: { type: 'base64', media_type: match[1], data: match[2] } },
      { type: 'text', text: RECEIPT_PROMPT },
    ],
    unavailableMessage: 'Receipt reading is not available right now.',
    failedMessage: 'The receipt could not be read. Please try again.',
  });
  console.log('[receipt] model reply:', text.slice(0, 500));

  let fields;
  try {
    fields = sanitizeReceiptFields(parseModelJSON(text));
  } catch (err) {
    console.error('[receipt] could not parse reply:', err.message);
    throw new HttpError(503, 'We could not read this receipt.');
  }
  return { fields, found: Object.values(fields).some((v) => v !== null) };
}

module.exports = { extractReceipt };
