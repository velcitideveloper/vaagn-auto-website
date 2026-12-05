/**
 * VAAGN Contact Us backend: its own standalone Apps Script project, for contact.html ONLY.
 * Do not paste this into the Get a Quote popup script or the ERP script.
 * Writes only to the 'Contact Us' tab of the existing Vaagn_Webiste spreadsheet.
 * Setup steps: SETUP.md (same folder)
 */

// REQUIRED: the ID of the existing Vaagn_Webiste spreadsheet, taken from its URL:
// https://docs.google.com/spreadsheets/d/<THIS PART>/edit
var SPREADSHEET_ID = 'PASTE_SPREADSHEET_ID_HERE';

var SHEET_NAME = 'Contact Us';
var HEADERS = ['Timestamp', 'Name', 'Mobile', 'City', 'Vehicle', 'Message',
  'Promo Consent', 'Consent Version', 'Consent Timestamp', 'Source', 'Submission ID',
  'Consent Text', 'Consent Source'];
var ORIGINAL_COLUMNS = 11; // tabs created before the last two columns existed
var CONSENT_SOURCE = 'website_contact_form';

// Wording shown beside the checkbox, by version. This is the record of what each version said:
// never edit an old entry. If the wording changes, add a new version here and in contact.html.
var CONSENT_VERSIONS = {
  'rcs-promo-v1': 'I agree to receive promotional messages, product updates and offers from VAAGN AUTO through RCS and other communication channels.'
};

/** Optional: run once from the editor to grant permissions and create the tab. */
function setup() {
  getContactSheet_();
}

/** Submissions are POST only, so customer data never travels in a URL. */
function doGet() {
  return fail_('Use POST');
}

/** Receives Contact Us submissions. Only ever appends rows. */
function doPost(e) {
  try {
    var p = (e && e.parameter) || {};
    if (p.form_type !== 'contact') return fail_('Unsupported form type.');

    var name = clean_(p.name, 100);
    var mobile = String(p.phone || '').trim();
    var submissionId = String(p.submission_id || '');
    if (!name) return fail_('Please enter your name.');
    if (!/^\+91[6-9][0-9]{9}$/.test(mobile)) return fail_('Please enter a valid 10-digit mobile number.');
    if (!/^[A-Za-z0-9-]{8,64}$/.test(submissionId)) return fail_('Please reload the page and try again.');

    var version = String(p.consent_version || '');
    var knownVersion = CONSENT_VERSIONS.hasOwnProperty(version);
    // Only the exact string 'true', for wording we recognise, counts as consent.
    var consent = p.promo_consent === 'true' && knownVersion;

    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var sheet = getContactSheet_();
      // A retry of an enquiry that was already saved must not add a second row.
      if (!alreadySaved_(sheet, submissionId)) {
        var now = new Date(); // server time
        sheet.appendRow([
          now,
          safeCell_(name),
          "'" + mobile, // keeps the + sign: stored as text, not a number
          safeCell_(clean_(p.city, 100)),
          safeCell_(clean_(p.vehicle, 100)),
          safeCell_(clean_(p.message, 2000)),
          consent,
          consent ? version : '',
          consent ? now : '',
          safeCell_(clean_(p.source, 50)),
          submissionId,
          consent ? CONSENT_VERSIONS[version] : '', // server's copy, never the browser's
          consent ? CONSENT_SOURCE : ''
        ]);
        SpreadsheetApp.flush(); // surfaces write errors before we report success
      }
    } finally {
      lock.releaseLock();
    }
    return reply_({ success: true, message: 'Enquiry saved successfully' });
  } catch (err) {
    console.error('Contact enquiry failed: ' + err.name); // no customer data in logs
    return fail_('We could not save your enquiry.');
  }
}

/** The 'Contact Us' tab, created with headers if missing. No other tab is touched. */
function getContactSheet_() {
  var spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  } else {
    // Refuse to write into a tab whose columns do not match: data would land in the wrong places.
    var found = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
    var isOriginal = found.slice(0, ORIGINAL_COLUMNS).join('|') === HEADERS.slice(0, ORIGINAL_COLUMNS).join('|') &&
      found.slice(ORIGINAL_COLUMNS).join('') === '';
    if (isOriginal) {
      // Add the new headings only; existing rows are left exactly as they are.
      sheet.getRange(1, ORIGINAL_COLUMNS + 1, 1, HEADERS.length - ORIGINAL_COLUMNS)
        .setValues([HEADERS.slice(ORIGINAL_COLUMNS)]);
    } else if (found.join('|') !== HEADERS.join('|')) {
      var mismatch = new Error('Contact Us headers do not match');
      mismatch.name = 'HeaderMismatch';
      throw mismatch;
    }
  }
  return sheet;
}

function alreadySaved_(sheet, submissionId) {
  var last = sheet.getLastRow();
  if (last < 2) return false;
  return sheet.getRange(2, HEADERS.indexOf('Submission ID') + 1, last - 1, 1).getValues()
    .some(function (row) { return String(row[0]) === submissionId; });
}

function clean_(value, max) {
  return String(value || '').trim().slice(0, max);
}

/** Stops user text being run as a spreadsheet formula. */
function safeCell_(text) {
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function fail_(error) {
  return reply_({ success: false, error: error });
}

function reply_(body) {
  return ContentService.createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}
