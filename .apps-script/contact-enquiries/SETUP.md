# Contact Us backend setup

Source: `Code.gs` in this folder. Used by `contact.html` only.

## 1. Create the script project
1. Sign in with a Google account that can **edit** the existing `Vaagn_Webiste` spreadsheet.
2. At https://script.google.com choose **New project** and name it `VAAGN Contact Form`.
   Do not open or edit the popup's script.
3. Replace the contents of `Code.gs` with the source file and save.
4. Set `SPREADSHEET_ID` to the ID from the spreadsheet's URL
   (`https://docs.google.com/spreadsheets/d/<ID>/edit`).
5. Select `setup`, click **Run**, and approve the permissions.
   Check that a `Contact Us` tab with 13 headers now exists. If a `Contact Us` tab already
   existed with other columns, `setup` fails: rename that tab and run it again.

## 2. Deploy
1. **Deploy > New deployment > Web app**.
2. Execute as: **Me**. Who has access: **Anyone**.
3. Copy the URL ending in `/exec`.

## 3. Test the backend
This adds test rows to the real `Contact Us` tab. In PowerShell:

    $u = 'URL'
    $base = @{ form_type='contact'; name='Setup Test'; phone='+919876543210'; source='Setup Test'; consent_version='rcs-promo-v1' }
    Invoke-RestMethod $u -Method Post -Body ($base + @{ promo_consent='true';  submission_id='setup-test-001' })
    Invoke-RestMethod $u -Method Post -Body ($base + @{ promo_consent='false'; submission_id='setup-test-002' })
    Invoke-RestMethod $u -Method Post -Body ($base + @{ promo_consent='true';  submission_id='setup-test-001' })
    Invoke-RestMethod $u -Method Post -Body @{ form_type='contact'; name='Bad'; phone='123' }

Expected: the first three return `success: True` but add only **two** rows (the third is a
repeat). The first row has TRUE, Consent Version, Consent Timestamp, Consent Text and Consent Source; the second has FALSE with those four blank.
An existing tab with the original 11 headings gets the two new headings added; rows are not changed.
The fourth returns `success: False` and adds nothing.

## 4. Connect the website
1. Paste the `/exec` URL into `CONTACT_ENDPOINT` in `contact.html`.
2. Open the local page and submit once ticked, once unticked. Confirm both the success
   message and the new rows. This is the first real browser (CORS) test.
3. Publish only after that passes.

## Later changes
**Deploy > Manage deployments > Edit > New version** keeps the same URL.
**New deployment** creates a different URL.

## Consent records
The script only appends rows. Do not edit or delete them, and restrict who can edit the
spreadsheet. FALSE is not a withdrawal of earlier consent; withdrawal is not handled yet.
The wording behind each version is in `CONSENT_VERSIONS`.
A row does not prove who submitted it or that they own the number. Confirm from the phone
(OTP or a reply) before relying on it, and keep a dated copy of the published form.
