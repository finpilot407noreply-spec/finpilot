// Builds the PDF versions of the Savings report and the Weekly summary.
// Uses the standard PDF fonts, so text is kept to plain characters (no symbols such as ₹).
const PDFDocument = require('pdfkit');

const M = 56;
const INK = '#1B2430';
const MUTED = '#6B7280';
const TEAL = '#14866D';
const LINE = '#E5E1D8';

function money(minor, cur) {
  const value = Math.abs(minor / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${cur} ${value}`;
}

function signedMoney(minor, cur) {
  return `${minor < 0 ? '-' : ''}${money(minor, cur)}`;
}

function dayText(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function monthText(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

function todayText() {
  return new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function renderPdf(writeBody) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: M });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    writeBody(doc);
    doc.end();
  });
}

function width(doc) {
  return doc.page.width - 2 * M;
}

function rule(doc) {
  doc.moveDown(0.5);
  const y = doc.y;
  doc.moveTo(M, y).lineTo(doc.page.width - M, y).strokeColor(LINE).lineWidth(1).stroke();
  doc.moveDown(0.8);
}

function header(doc, title, subtitle) {
  doc.font('Helvetica-Bold').fontSize(10).fillColor(TEAL).text('FINPILOT', M, M);
  doc.moveDown(0.6);
  doc.font('Helvetica-Bold').fontSize(22).fillColor(INK).text(title, M);
  doc.font('Helvetica').fontSize(11).fillColor(MUTED).text(subtitle, M);
  rule(doc);
}

function section(doc, text) {
  ensureSpace(doc, 80);
  doc.moveDown(0.3);
  doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text(text, M);
  doc.moveDown(0.4);
}

// Starts a new page if the next block would run off the bottom.
function ensureSpace(doc, needed) {
  if (doc.y + needed > doc.page.height - M) doc.addPage();
}

// One label and value on the same line.
function pair(doc, label, value, bold = false) {
  ensureSpace(doc, 24);
  const y = doc.y;
  doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(11).fillColor(INK);
  const labelHeight = doc.heightOfString(label, { width: width(doc) * 0.6 });
  doc.text(label, M, y, { width: width(doc) * 0.6 });
  doc.text(value, M, y, { width: width(doc), align: 'right' });
  doc.y = y + Math.max(labelHeight, 14); // a long label wraps onto a second line without overlap
  doc.moveDown(0.6);
}

// A table row with fixed columns: [{ text, x, w, align }], x relative to the left margin.
function tableRow(doc, cells, { bold = false, color = INK } = {}) {
  ensureSpace(doc, 22);
  const y = doc.y;
  doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10.5).fillColor(color);
  cells.forEach((c) => doc.text(c.text, M + c.x, y, { width: c.w, align: c.align || 'left' }));
  doc.moveDown(0.7);
}

function paragraph(doc, text) {
  doc.font('Helvetica').fontSize(11).fillColor(INK).text(text, M, doc.y, { width: width(doc), lineGap: 3 });
  doc.moveDown(0.6);
}

function footer(doc, note) {
  doc.moveDown(1.2);
  doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(note, M, doc.y, { width: width(doc) });
}

function suggestionSentence(s, cur) {
  switch (s.kind) {
    case 'deficit':
      return `Spending was ${money(s.amount, cur)} more than income this month. Reducing spending is the quickest fix.`;
    case 'over_limit':
      return `${s.category} is ${money(s.amount, cur)} over its limit (${s.percent}% above). Keeping it within the limit would save ${money(s.amount, cur)}.`;
    case 'rising':
      return `${s.category} is up ${s.percent}% on last month, ${money(s.amount, cur)} more.`;
    case 'discretionary':
      return `Shopping and Entertainment together are ${s.percent}% of this month's spending (${money(s.amount, cur)}).`;
    case 'top':
      return `${s.category} is the largest spend this month at ${money(s.amount, cur)} (${s.percent}% of expenses).`;
    default:
      return '';
  }
}

function buildWeeklyPdf(user, summary, week) {
  return renderPdf((doc) => {
    header(doc, 'Weekly summary', `Last 7 days: ${dayText(week.from)} to ${dayText(week.to)}`);

    section(doc, 'Summary');
    if (summary) {
      paragraph(doc, summary.text);
      doc.font('Helvetica').fontSize(9.5).fillColor(MUTED)
        .text(`Generated ${dayText(summary.generated_at.slice(0, 10))}`, M, doc.y, { width: width(doc) });
      doc.moveDown(0.6);
    } else {
      paragraph(doc, 'No summary has been generated yet. Open Weekly summary in FinPilot to create one.');
    }

    if (week.month) {
      section(doc, `This month (${monthText(week.month.month)})`);
      pair(doc, 'Income', money(week.month.income, user.currency));
      pair(doc, 'Spending', money(week.month.spending, user.currency));
      pair(doc, 'Balance (income minus spending)', signedMoney(week.month.balance, user.currency), true);
    }

    section(doc, 'Last 7 days');
    pair(doc, 'Income', money(week.income, user.currency));
    pair(doc, 'Spending', money(week.spending, user.currency), true);
    const categories = Object.entries(week.by_category).filter(([, amount]) => amount > 0)
      .sort((a, b) => b[1] - a[1]);
    categories.forEach(([cat, amount]) => pair(doc, `   ${cat}`, money(amount, user.currency)));
    if (!categories.length) paragraph(doc, 'No spending in the last 7 days.');

    footer(doc, `Created ${todayText()} from the entries recorded in FinPilot. Figures are not financial advice.`);
  });
}

function buildSavingsPdf(user, data) {
  const cur = data.currency;
  const o = data.overall;

  return renderPdf((doc) => {
    header(doc, 'Savings report', `Tracking since ${monthText(data.start_month)}  ·  Created ${todayText()}`);

    section(doc, 'Overall');
    pair(doc, 'Total saved (income minus spending)', signedMoney(o.saved, cur), true);
    pair(doc, 'Total income', money(o.income, cur));
    pair(doc, 'Total spending', money(o.expense, cur));
    pair(doc, 'Savings rate', o.savings_rate != null ? `${o.savings_rate}%` : 'Not available yet');
    pair(doc, 'Saved toward goals', money(o.goal_saved, cur));

    section(doc, 'Month by month');
    const cols = [
      { x: 0, w: 150, text: 'Month' },
      { x: 150, w: 85, text: 'Income', align: 'right' },
      { x: 240, w: 85, text: 'Expenses', align: 'right' },
      { x: 330, w: 85, text: 'Saved', align: 'right' },
      { x: 420, w: 63, text: 'Rate', align: 'right' },
    ];
    tableRow(doc, cols, { bold: true, color: MUTED });
    data.months.forEach((m) => {
      tableRow(doc, [
        { x: 0, w: 150, text: monthText(m.month) },
        { x: 150, w: 85, text: money(m.income, cur), align: 'right' },
        { x: 240, w: 85, text: money(m.expense, cur), align: 'right' },
        { x: 330, w: 85, text: signedMoney(m.saved, cur), align: 'right', },
        { x: 420, w: 63, text: m.savings_rate != null ? `${m.savings_rate}%` : '-', align: 'right' },
      ]);
    });

    section(doc, 'Spending this month');
    const c = data.current;
    const spent = Object.entries(c.by_category).filter(([, amount]) => amount > 0).sort((a, b) => b[1] - a[1]);
    if (!spent.length) paragraph(doc, 'No spending recorded this month.');
    spent.forEach(([cat, amount]) => {
      const share = c.expense > 0 ? Math.round((amount / c.expense) * 100) : 0;
      pair(doc, cat, `${money(amount, cur)}  (${share}%)`);
    });

    section(doc, 'Where you could save');
    if (!data.suggestions.length) {
      paragraph(doc, 'Nothing stands out this month. Keep tracking to see patterns.');
    } else {
      if (data.potential_saving > 0) {
        pair(doc, 'Potential saving this month, if spending stays within limits', money(data.potential_saving, cur), true);
      }
      data.suggestions.forEach((s) => paragraph(doc, `-  ${suggestionSentence(s, cur)}`));
    }

    footer(doc, `Created ${todayText()} from the entries recorded in FinPilot. Figures are not financial advice.`);
  });
}

module.exports = { buildWeeklyPdf, buildSavingsPdf };
