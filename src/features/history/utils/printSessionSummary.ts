export interface PrintableSessionSummary {
  patientName: string;
  sessionNumber?: number;
  dateLabel?: string;
  timeLabel?: string;
  durationLabel?: string | null;
  aiSummary?: string | null;
  therapistNotes?: string;
  sessionGoals?: string;
  focusTopics?: string;
  sensitiveBoundaries?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderSection(title: string, content: string | null | undefined): string {
  const trimmed = content?.trim();
  if (!trimmed) return '';
  return `
    <section class="section">
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(trimmed)}</p>
    </section>
  `;
}

export function printSessionSummary(data: PrintableSessionSummary): void {
  if (typeof document === 'undefined') return;

  const heading = data.sessionNumber
    ? `${data.patientName} · מפגש ${data.sessionNumber}`
    : data.patientName;

  const metaParts: string[] = [];
  if (data.dateLabel) {
    metaParts.push(
      data.timeLabel ? `${data.dateLabel} · ${data.timeLabel}` : data.dateLabel,
    );
  }
  if (data.durationLabel) {
    metaParts.push(`משך: ${data.durationLabel}`);
  }

  const sectionsHtml = [
    renderSection('סיכום AI', data.aiSummary),
    renderSection('הערות מטפל', data.therapistNotes),
    renderSection('מטרות המפגש', data.sessionGoals),
    renderSection('נושאי מיקוד', data.focusTopics),
    renderSection('גבולות רגישים', data.sensitiveBoundaries),
  ]
    .filter(Boolean)
    .join('\n');

  const bodyHtml = sectionsHtml
    ? sectionsHtml
    : '<p class="empty">אין סיכום או הערות להצגה למפגש זה.</p>';

  const html = `<!doctype html>
<html lang="he" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <title>מרכז טיפולים — סיכום מפגש</title>
    <style>
      @page { margin: 18mm; }
      * { box-sizing: border-box; }
      body {
        font-family: 'Rubik', 'Assistant', Arial, sans-serif;
        color: #111827;
        background: #ffffff;
        margin: 0;
        padding: 0;
        line-height: 1.65;
        font-size: 14px;
      }
      header {
        border-bottom: 2px solid #7c3aed;
        padding-bottom: 14px;
        margin-bottom: 22px;
      }
      .brand {
        font-size: 12px;
        font-weight: 600;
        color: #5b21b6;
        margin: 0 0 6px 0;
      }
      h1 {
        font-size: 24px;
        font-weight: 700;
        margin: 0 0 6px 0;
        color: #111827;
      }
      .meta {
        font-size: 13px;
        color: #4b5563;
        margin: 0;
      }
      .section {
        margin-bottom: 18px;
        padding: 14px 16px;
        border: 1px solid #e5e7eb;
        border-radius: 10px;
        page-break-inside: avoid;
      }
      .section h2 {
        font-size: 14px;
        font-weight: 700;
        color: #374151;
        margin: 0 0 8px 0;
      }
      .section p {
        margin: 0;
        white-space: pre-wrap;
        color: #111827;
      }
      .empty {
        color: #6b7280;
        font-style: italic;
        padding: 20px 0;
      }
    </style>
  </head>
  <body>
    <header>
      <p class="brand">מרכז טיפולים — סיכום מפגש</p>
      <h1>${escapeHtml(heading)}</h1>
      ${metaParts.length > 0 ? `<p class="meta">${escapeHtml(metaParts.join('  |  '))}</p>` : ''}
    </header>
    <main>${bodyHtml}</main>
  </body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      iframe.remove();
    }, 500);
  };

  const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
  const frameWindow = iframe.contentWindow;
  if (!frameDoc || !frameWindow) {
    iframe.remove();
    return;
  }

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  frameWindow.onafterprint = cleanup;
  window.setTimeout(() => {
    try {
      frameWindow.focus();
      frameWindow.print();
    } finally {
      window.setTimeout(cleanup, 2000);
    }
  }, 100);
}
