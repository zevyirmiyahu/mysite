# Website reports for Zev Yirmiyahu

## Use Google Analytics directly

The site already has the web stream measurement ID in [dist/analytics.js](../dist/analytics.js). You can skip Apps Script and its authorization prompt entirely.

1. In [Google Analytics](https://analytics.google.com/), open **Admin → Data streams** and select the existing web stream for `www.zev-yirmiyahu.life`. Check that [Enhanced measurement](https://support.google.com/analytics/answer/9216061) is **off** to avoid automatic clicks, scrolls, downloads and form events. Review the privacy settings in steps 5 and 6 of section 2 below.
2. After an approved deployment of `dist/`, open the production homepage and choose **Allow**. Look under **Reports → Realtime** in Google Analytics to confirm the visit. The tag stays off on development hosts, when visitors decline and when their browser sends a privacy signal.

## Optional email reports (inactive)

The remaining steps apply only if you decide to set up separate email reports. The [local email preview](preview.html) and [sample attachment](preview.csv) contain simulated data.

The site, a private reporting script and its schedule are separate. Copying the script and sending the test do not start recurring emails. Keep this directory outside the public site. DigitalOcean should serve only `dist/`.

## 1. Send yourself the test

The local `private-install.gs` file combines the script, template, recipient address and embedded West Virginia logo. It is excluded from Git. Use this file for the simplest setup. If it is missing, see [Installing from a fresh checkout](#installing-from-a-fresh-checkout).

1. Sign into the Google account you want to send the reports from. Use the same account for Analytics and Apps Script. Open [a new Google Apps Script project](https://script.new/) and name it **Zev website reports**. Keep it private.
2. Open `analytics/private-install.gs` in your text editor. Select all and copy. In the Apps Script **Editor**, select `Code.gs`, replace all the sample code with what you copied, then **Save**. You only need to paste this one file. There is no deployment step.
3. In the function selector next to **Run**, select **sendTestReport**. Click **Run**. If prompted, choose **Review permissions**, select your account and inspect the permissions before allowing access. This script sends mail as you and manages its own trigger. When configured for live data, it also reads Analytics reports. It does not read your inbox. Only authorize the private project you created and reviewed. If your account policy blocks the script, stop and check the restriction.
4. Check the **Execution log** for completion. Look in your inbox, All Mail and Spam for a subject beginning with **[TEST DATA] Site traffic**. The body, subject and CSV all identify the data as simulated. The test has 14 example locations so you can check the attachment. A successful script run means MailApp accepted the send. Verify receipt in your inbox.
5. **Stop here to review the test.** Leave `SCHEDULE_APPROVED` unset. No recurring trigger exists. The test needs neither a measurement ID nor live visitor data. Each manual run sends one test email.

## 2. Create the free Google Analytics account and website stream

Google Analytics 4 (GA4) uses a **property** to hold reports and a **web stream** to receive visits. You will copy two different IDs.

| What you copy  | What it looks like | Where it goes                                               |
| -------------- | ------------------ | ----------------------------------------------------------- |
| Measurement ID | Starts with `G-`   | The public site uses it to tell Google where visits belong. |
| Property ID    | Digits only        | The private script uses it to read the correct reports.     |

1. Open [Google Analytics](https://analytics.google.com/) and choose **Start measuring**. If Analytics opens an existing account, use the gear **Admin → Create → Account**. Give the account a name such as **Zev Yirmiyahu**. Leave optional sharing off unless you choose otherwise.
2. Create a **Standard** property named **Zev portfolio**. Select United States, **Eastern Time / New York** and USD. Complete the business details, choose the website traffic objective and review Google's terms. Use a dedicated property for the production site.
3. Choose **Web** under data collection. If you skipped that step, use **Admin → Data collection and modification → Data streams → Add stream → Web**. Select `https://`, enter `www.zev-yirmiyahu.life` without an additional protocol, and name the stream **Portfolio**.
4. Turn **Enhanced measurement off**, then click **Create stream**. Confirm it stays off in the web stream details. This prevents automatic scroll, download, form, outbound click and other enhanced events. Do not paste Google's suggested installation snippet into the site. The local integration already handles the tag and consent. [Google’s setup guide](https://support.google.com/analytics/answer/9304153) and [enhanced measurement settings](https://support.google.com/analytics/answer/9216061) cover these screens.
5. Under the web stream, open **Redact data**. Keep email redaction on. As an additional precaution, enable query parameter redaction and add `email,name,phone,token,user_id`. See [Google’s data redaction guide](https://support.google.com/analytics/answer/13544947).
6. Under **Admin → Data collection and modification → Data collection**, keep [Google signals](https://support.google.com/analytics/answer/9445345) and [user-provided data collection](https://support.google.com/analytics/answer/14077171) off. Disable ad personalization for all regions where offered. Leave advertising products unlinked. Under **Data retention**, choose the shortest suitable retention period. Turning off granular location collection can make city or region unavailable.
7. Open the web stream and copy its [measurement ID](https://support.google.com/analytics/answer/12270356), beginning with `G-`. Under **Admin → Property settings → Property details**, copy the numeric **Property ID**. The numeric stream ID is different.
8. Only if you change streams, update `measurementId` in [dist/analytics.js](../dist/analytics.js) and increment the version in the `analytics.js?v=` URL in [dist/index.html](../dist/index.html). Keep private reporting configuration outside `dist/`.

[Standard Analytics](https://marketingplatform.google.com/about/analytics/) and the default Apps Script project require no paid analytics plan, billing account, payment card, API key, external sending service or paid DigitalOcean component. Skip Google Ads, Analytics 360, BigQuery and any prompts to start paid Cloud services. Keep the [default Apps Script project](https://developers.google.com/apps-script/guides/services/advanced) so the advanced service enables its API automatically.

## 3. Connect the private script to GA4

1. Return to **Zev website reports** at [Apps Script](https://script.google.com/). Open **Project Settings** using the gear. Under **Script Properties**, click **Add script property**. Set the name to `GA4_PROPERTY_ID` and the value to the digits from **Property details**. Save the properties. Leave the automatically written `TEST_SENT_TO` entry intact. The bundled installation already contains your destination. If you change it with a `REPORT_TO` property, send and review a new test.
2. In **Project Settings**, enable **Show "appsscript.json" manifest file in editor**. Go back to **Editor**, open `appsscript.json`, replace its contents with [analytics/appsscript.json](appsscript.json), and save. Do this only in this dedicated project. The manifest sets `America/New_York`, V8, the [Analytics Data advanced service](https://developers.google.com/apps-script/advanced/analyticsdata) and the three required permission scopes.
3. Confirm **Services** shows `AnalyticsData`. If it is missing, refresh the editor. If needed, click **+** beside Services, select **Google Analytics Data API**, version **v1beta**, identifier `AnalyticsData` and click **Add**. Add the service only once. The account running the script needs at least Viewer access to this property. [Manifest settings](https://developers.google.com/apps-script/concepts/manifests) and [script properties](https://developers.google.com/apps-script/guides/properties) are documented by Google.
4. The local changes have not been published. Wait for deployment approval before making the new `dist/` files public. Never publish the repository root or `analytics/`. If your site has a Content Security Policy, allow Google's tag and Analytics collection endpoints only as needed. The website requires no server code.
5. After the approved site update, open the production homepage in a fresh browser profile. Before **Allow**, no Google tag should load. Decline, reload and confirm the choice is remembered. Open **Privacy** in the footer, choose **Allow** and check **Reports → Realtime** in Analytics. A production check can contribute a visit. Decline again to withdraw. Local and preview URLs remain excluded. [Regular reports can take 24–48 hours to populate](https://support.google.com/analytics/answer/11198161).
6. When you want a one-off real report, select **sendLiveReport → Run** and authorize the additional read-only Analytics access if prompted. It sends one real email to the same recipient. It does not install a trigger. An empty new property can return zeros. An API failure stops the send and appears in **Executions**.

## 4. Enable the schedule only after approving the test

1. Confirm you received and approve the test and want automatic delivery. In **Project Settings → Script Properties**, add `SCHEDULE_APPROVED` with exactly the value `YES`. Save. This is the explicit approval step. Keep the existing properties.
2. In **Editor**, select **installBiweeklyTrigger → Run**. Accept the trigger permission if prompted. Open **Triggers** using the clock icon and verify one trigger for `sendLiveReport`. Do this from only one Google account. Re-running the installer keeps a single report trigger.
3. The [clock trigger](https://developers.google.com/apps-script/reference/script/clock-trigger-builder) runs every other Sunday near **8 AM Eastern**, with New York daylight saving rules. Google allows about 15 minutes either way. Actual email arrival can vary. The trigger is anchored when installed.
4. To stop, run **removeBiweeklyTrigger** from the account that installed it. It removes this report's clock triggers and clears the approval property. Check **Triggers** to confirm. To resume, repeat steps 1 and 2.

## Reading the numbers

- Visits use `sessions`. Unique visitors use GA4 `totalUsers` for the entire range, including each daily chart entry queried by date. A sum of daily counts would double-count returning visitors. Cookie deletion, multiple browsers and declined consent affect unique counts.
- All-time means available GA4 history for this hostname. GA4 cannot reconstruct visits from before it was installed. All-time and current month include the partial day when the report runs. The previous month is the whole prior calendar month.
- The 14-day and 30-day windows end yesterday in New York. The percentage compares two consecutive, non-overlapping 14-day windows. If the earlier period has zero visits, the report explains that there is no baseline. Average engagement per visit divides `userEngagementDuration` in seconds by sessions for the last 14 complete days.
- Traffic sources, referring websites and devices cover those same 14 days. Referring sites use the source of sessions attributed to the referral medium. They are a subset of traffic sources. The report groups less frequent sources under **Other**. Only referring hostnames are sent, so path-level, campaign and query-string attribution is intentionally limited. See [GA4 metric definitions](https://developers.google.com/analytics/devguides/reporting/data/v1/api-schema).
- The report joins all available country, region and city combinations across the two ranges. When more than 12 locations are available, or when the email would exceed the size budget, the table shows the leading rows and a UTF-8 CSV includes every available row. [GA4 pagination](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport) is handled automatically. GA4 may return unknown locations, group rows or apply [privacy thresholds](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/ResponseMetaData).
- [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) sends one email per run. This design uses no paid quota upgrades. [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas) and [GA4 API quotas](https://developers.google.com/analytics/devguides/reporting/data/v1/quotas) still apply. Check **Executions** if a run fails.

## Privacy and maintenance

The [basic consent approach](https://developers.google.com/tag-platform/security/guides/consent) withholds the Google script until permission. The site honors Global Privacy Control and Do Not Track, restricts collection to the HTTPS production homepage, removes query strings, fragments and referring paths, and sets no custom interactions, click events, user IDs or form fields. Analytics cookies and the local choice expire after at most 180 days. Closing the prompt leaves tracking off. Reopen **Privacy** to change your choice. Withdrawal uses the [Google opt-out flag](https://developers.google.com/tag-platform/security/guides/privacy) and deletes the analytics cookies.

The report is limited to the requested measures. GA4 itself still processes [automatic events and technical metadata](https://support.google.com/analytics/answer/9234069) such as page views, session starts, engagement, device information and pseudonymous cookie identifiers. Google receives connection information including the IP address for approximate geography. The script never asks for individual visitor identifiers. Keep emails and CSVs private, set a suitable deletion policy for them and review the disclosure against the rules that apply to your audience. If you require zero identifier processing, keep the measurement ID blank.

### Installing from a fresh checkout

The tracked sources are [Code.gs](Code.gs), [Email.html](Email.html) and [appsscript.json](appsscript.json). The private copy is generated locally. To use the split files, paste `Code.gs` into Apps Script, then click **+ → HTML**, name the file `Email`, and paste the source of `Email.html`. Set `REPORT_TO` in Script Properties to the intended single recipient before sending the test. Apply the manifest from section 3 before reading live data. Use either the split files or the single-file version in one project.

With Node.js 22, run the following commands from the repository root. They use local fixtures and never contact Google.

```sh
node analytics/preview.mjs
node --test analytics/report.test.mjs
npm run check
```

To regenerate the one-file installer, supply the recipient as a local environment variable and run `node analytics/preview.mjs` with `REPORT_TO` set. This writes `analytics/private-install.gs`. Copy it to Apps Script again after template or code changes. The preview uses a fixed simulated Sunday so it can be compared across edits. The mailed test uses the current Eastern date.
