// Private, standalone Google Apps Script. No web app or public endpoint.
const ZONE_ = "America/New_York";
const HOST_ = "www.zev-yirmiyahu.life";
// Populated only in the optional local, single-file installation copy.
const DEFAULT_RECIPIENT_ = "";
const INLINE_EMAIL_ = "";
const INLINE_LOCATIONS_ = 12;
const MONTHS_ = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

function sendTestReport() {
  const props = PropertiesService.getScriptProperties();
  const to = recipient_(props);
  send_(to, example_(today_()));
  props.setProperty("TEST_SENT_TO", to);
}

function sendLiveReport(event) {
  const props = PropertiesService.getScriptProperties();
  const to = recipient_(props);
  const automatic = Boolean(event && event.triggerUid);
  if (automatic) checkApproval_(props, to);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const date = today_();
    if (automatic && props.getProperty("LAST_SCHEDULED_DATE") === date) return;
    send_(to, live_(date, property_(props)));
    if (automatic) props.setProperty("LAST_SCHEDULED_DATE", date);
  } finally {
    lock.releaseLock();
  }
}

function installBiweeklyTrigger() {
  const props = PropertiesService.getScriptProperties();
  checkApproval_(props, recipient_(props));
  property_(props);
  const existing = reportTriggers_();
  if (existing.length) {
    existing.slice(1).forEach((trigger) => ScriptApp.deleteTrigger(trigger));
    return;
  }
  ScriptApp.newTrigger("sendLiveReport")
    .timeBased()
    .everyWeeks(2)
    .onWeekDay(ScriptApp.WeekDay.SUNDAY)
    .atHour(8)
    .nearMinute(0)
    .inTimezone(ZONE_)
    .create();
}

function removeBiweeklyTrigger() {
  PropertiesService.getScriptProperties().deleteProperty("SCHEDULE_APPROVED");
  reportTriggers_().forEach((trigger) => ScriptApp.deleteTrigger(trigger));
}

function reportTriggers_() {
  return ScriptApp.getProjectTriggers().filter(
    (trigger) =>
      trigger.getHandlerFunction() === "sendLiveReport" &&
      trigger.getEventType() === ScriptApp.EventType.CLOCK,
  );
}

function recipient_(props) {
  const to = (props.getProperty("REPORT_TO") || DEFAULT_RECIPIENT_).trim();
  if (!/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(to))
    throw Error("Set REPORT_TO to one address in Script Properties.");
  return to;
}

function property_(props) {
  const id = (props.getProperty("GA4_PROPERTY_ID") || "").trim();
  if (!/^[1-9]\d*$/.test(id)) throw Error("Set GA4_PROPERTY_ID to the numeric GA4 property ID.");
  return "properties/" + id;
}

function checkApproval_(props, to) {
  if (props.getProperty("TEST_SENT_TO") !== to || props.getProperty("SCHEDULE_APPROVED") !== "YES")
    throw Error(
      "Send and review the test first. Only after approval, set SCHEDULE_APPROVED to YES.",
    );
}

// Anchor the calendar in Eastern time. UTC date arithmetic avoids DST gaps and repeated hours.
function today_() {
  return Utilities.formatDate(new Date(), ZONE_, "yyyy-MM-dd");
}

function shift_(date, offset) {
  return new Date(Date.parse(date + "T00:00:00Z") + offset * 86400000).toISOString().slice(0, 10);
}

function periods_(today) {
  const month = today.slice(0, 8) + "01";
  const previousEnd = shift_(month, -1);
  return {
    today,
    all: ["2015-08-15", today], // Predates GA4. The property supplies only available history.
    month: [month, today],
    previous: [previousEnd.slice(0, 8) + "01", previousEnd],
    recent: [shift_(today, -14), shift_(today, -1)],
    prior: [shift_(today, -28), shift_(today, -15)],
    daily: [shift_(today, -30), shift_(today, -1)],
  };
}

// Each date range is queried independently. Never sum daily or location-level unique users.
function live_(today, property) {
  const periods = periods_(today);
  const notes = new Set();
  function query(range, dimensions, metrics) {
    const request = {
      dateRanges: [{ startDate: range[0], endDate: range[1] }],
      dimensions: dimensions.map((name) => ({ name })),
      metrics: metrics.map((name) => ({ name })),
      dimensionFilter: {
        filter: {
          fieldName: "hostName",
          stringFilter: {
            matchType: "EXACT",
            value: HOST_,
            caseSensitive: false,
          },
        },
      },
      orderBys: dimensions.map((dimensionName) => ({ dimension: { dimensionName } })),
      limit: "10000",
    };
    const rows = [];
    let total;
    do {
      request.offset = String(rows.length);
      const result = AnalyticsData.Properties.runReport(request, property);
      const meta = result.metadata || {};
      if (meta.timeZone && meta.timeZone !== ZONE_)
        throw Error("Set the GA4 property reporting time zone to New York (Eastern Time).");
      if (meta.dataLossFromOtherRow) notes.add("GA4 grouped some low-volume rows as (other).");
      if (meta.subjectToThresholding) notes.add("GA4 privacy thresholds may hide some rows.");
      if (meta.samplingMetadatas && meta.samplingMetadatas.length)
        notes.add("GA4 sampled some data.");
      const page = result.rows || [];
      total = Number(result.rowCount || page.length);
      if (!page.length && rows.length < total) throw Error("GA4 returned an incomplete report.");
      for (const row of page) {
        const values = (row.dimensionValues || []).map((d) => d.value || "(not set)");
        rows.push(values.concat(row.metricValues.map((m) => Number(m.value))));
      }
    } while (rows.length < total);
    return rows;
  }

  const visits = (range) => (query(range, [], ["sessions"])[0] || [0])[0];
  const [all, visitors] = query(periods.all, [], ["sessions", "totalUsers"])[0] || [0, 0];
  const [recent, duration] = query(
    periods.recent,
    [],
    ["sessions", "userEngagementDuration"],
  )[0] || [0, 0];
  const places = new Map();
  for (const [index, range] of [periods.all, periods.month].entries()) {
    for (const [country, region, city, value] of query(
      range,
      ["country", "region", "city"],
      ["sessions"],
    )) {
      const key = JSON.stringify([country, region, city]);
      const row = places.get(key) || [country, region, city, 0, 0];
      row[3 + index] += value;
      places.set(key, row);
    }
  }
  const days = new Map(query(periods.daily, ["date"], ["totalUsers"]));
  const daily = Array.from(
    { length: 30 },
    (_, i) => days.get(shift_(periods.daily[0], i).replace(/-/g, "")) || 0,
  );
  const sources = query(periods.recent, ["sessionSource", "sessionMedium"], ["sessions"]);
  const devices = query(periods.recent, ["deviceCategory"], ["sessions"]);
  return {
    test: false,
    periods,
    all,
    visitors,
    recent,
    duration,
    daily,
    sources,
    devices,
    month: visits(periods.month),
    previous: visits(periods.previous),
    prior: visits(periods.prior),
    locations: Array.from(places.values()),
    notes: Array.from(notes),
  };
}

// The example exercises the same HTML, attachment and delivery path with no Analytics calls.
function example_(today) {
  const periods = periods_(today);
  const daily = [
    44, 51, 40, 53, 68, 47, 66, 41, 36, 53, 61, 72, 67, 74, 56, 45, 54, 69, 88, 77, 82, 64, 50, 67,
    94, 109, 89, 102, 78, 62,
  ];
  const visits = daily.map((count) => Math.round(count * 1.19));
  const sum = (values) => values.reduce((a, b) => a + b, 0);
  const recent = sum(visits.slice(-14));
  const prior = sum(visits.slice(-28, -14));
  const all = 18462;
  const day = Number(today.slice(-2));
  const month = day === 1 ? 18 : 18 + sum(visits.slice(1 - day));
  const locations = [
    ["United States", "West Virginia", "Morgantown", 23],
    ["United States", "Virginia", "Ashburn", 15],
    ["United States", "New York", "New York", 12],
    ["United States", "Pennsylvania", "Pittsburgh", 10],
    ["United States", "California", "San Francisco", 8],
    ["United Kingdom", "England", "London", 7],
    ["Canada", "Ontario", "Toronto", 6],
    ["Japan", "Tokyo", "Shibuya", 5],
    ["Germany", "Berlin", "Berlin", 4],
    ["United States", "Washington", "Seattle", 3],
    ["India", "Karnataka", "Bengaluru", 2.5],
    ["Brazil", "São Paulo", "São Paulo", 2],
    ["Australia", "Victoria", "Melbourne", 1.5],
    ["France", "Île-de-France", "Paris", 1],
  ];
  function split(total, percentages) {
    let left = total;
    return percentages.map((pct, i) => {
      const value = i === percentages.length - 1 ? left : Math.round((total * pct) / 100);
      left -= value;
      return value;
    });
  }
  const counts = split(
    all,
    locations.map((r) => r[3]),
  );
  const current = split(month, [20, 14, 13, 12, 9, 7, 5, 6, 4, 3, 2, 2, 1, 2]);
  const channels = [
    ["google", "organic"],
    ["(direct)", "(none)"],
    ["github.com", "referral"],
    ["linkedin.com", "referral"],
    ["bing", "organic"],
    ["duckduckgo", "organic"],
    ["dev.to", "referral"],
  ];
  const traffic = split(recent, [38, 27, 16, 9, 5, 3, 2]);
  const devices = split(recent, [56, 40, 4]);
  return {
    test: true,
    periods,
    all,
    visitors: 12819,
    recent,
    prior,
    month,
    previous: 2184,
    duration: recent * 103,
    daily,
    notes: [],
    locations: locations.map(([country, region, city], i) => [
      country,
      region,
      city,
      counts[i],
      current[i],
    ]),
    sources: channels.map(([source, medium], i) => [source, medium, traffic[i]]),
    devices: ["desktop", "mobile", "tablet"].map((name, i) => [name, devices[i]]),
  };
}

function html_(value) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, (ch) => entities[ch]);
}

function number_(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function month_(iso) {
  return MONTHS_[Number(iso.slice(5, 7)) - 1];
}

function date_(iso, year) {
  return month_(iso) + " " + Number(iso.slice(8)) + (year ? ", " + iso.slice(0, 4) : "");
}

function change_(current, prior) {
  if (!prior) return current ? "New traffic · no baseline" : "No visits in either period";
  const pct = (100 * (current - prior)) / prior;
  return (pct > 0 ? "+" : "") + pct.toFixed(1) + "% change";
}

function chart_(daily, start) {
  const peak = Math.max(1, ...daily);
  const bars = daily
    .map((count, index) => {
      const height = Math.max(2, Math.round((106 * count) / peak));
      const tooltip = date_(shift_(start, index)) + " · " + number_(count) + " visitors";
      const bar = count
        ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td height="' +
          height +
          '" bgcolor="' +
          (count === peak ? "#ffffff" : "#F1FF00") +
          '" style="font-size:1px;line-height:1px;border-radius:2px 2px 0 0">&nbsp;</td></tr></table>'
        : "";
      return (
        '<td valign="bottom" height="116" title="' +
        tooltip +
        '" style="padding:0 1px;font-size:1px;line-height:1px">' +
        bar +
        "</td>"
      );
    })
    .join("");
  const labels = [0, 14, 29]
    .map(
      (i, j) =>
        '<td colspan="10" align="' +
        ["left", "center", "right"][j] +
        '" style="border-top:1px solid #55565b;padding-top:8px;font-size:12px;color:#cccdcf">' +
        date_(shift_(start, i)) +
        "</td>",
    )
    .join("");
  return (
    '<table aria-label="Daily unique visitors" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;margin-top:10px"><tr>' +
    bars +
    "</tr><tr>" +
    labels +
    "</tr></table>"
  );
}

function breakdown_(heading, items, limit) {
  const sorted = items.slice().sort((a, b) => b[1] - a[1]);
  const shown = sorted.slice(0, limit);
  if (sorted.length > limit)
    shown.push(["Other", sorted.slice(limit).reduce((sum, row) => sum + row[1], 0)]);
  const rows = shown
    .map(
      ([label, count]) =>
        '<tr><td style="padding:8px 0;border-bottom:1px solid #393a3d;overflow-wrap:anywhere">' +
        html_(label) +
        '</td><td align="right" style="padding:8px 0 8px 6px;border-bottom:1px solid #393a3d;color:#ffffff;font-weight:bold">' +
        number_(count) +
        "</td></tr>",
    )
    .join("");
  return (
    '<table width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;color:#e1e2e3;margin-bottom:18px"><tr><th colspan="2" align="left" style="font-size:14px;padding-bottom:5px;color:#F1FF00">' +
    heading +
    "</th></tr>" +
    (rows || '<tr><td colspan="2">No visits recorded</td></tr>') +
    "</table>"
  );
}

function locationRows_(places) {
  return places
    .map(
      (row) =>
        "<tr>" +
        row
          .map(
            (value, i) =>
              '<td style="vertical-align:top;line-height:1.45;padding:10px 5px;border-bottom:1px solid #393a3d;' +
              (i >= 3 ? "text-align:right;" : "") +
              '">' +
              (i >= 3 ? number_(value) : html_(value)) +
              "</td>",
          )
          .join("") +
        "</tr>",
    )
    .join("");
}

function csv_(places, test) {
  function quote(cell) {
    let value = String(cell);
    if (/^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(value)) value = "'" + value;
    return '"' + value.replace(/"/g, '""') + '"';
  }
  const header = ["Country", "State/Region", "City", "All-Time Visits", "This Month"];
  if (test) header[0] = "TEST DATA — Country";
  return (
    "\uFEFF" +
    [header]
      .concat(places)
      .map((row) => row.map(quote).join(","))
      .join("\r\n") +
    "\r\n"
  );
}

function render_(data, template) {
  const p = data.periods;
  const locations = data.locations.slice().sort((a, b) => b[3] - a[3] || b[4] - a[4]);
  const sources = data.sources.map(([source, medium, count]) => [
    source === "(direct)" ? "Direct" : source + " / " + medium,
    count,
  ]);
  const referrals = data.sources
    .filter((row) => row[1] === "referral")
    .map(([source, , count]) => [source, count]);
  const devices = data.devices.map(([name, count]) => [
    name.charAt(0).toUpperCase() + name.slice(1),
    count,
  ]);
  const seconds = data.recent ? Math.round(data.duration / data.recent) : 0;
  const peak = Math.max(...data.daily);
  const label = data.test ? "TEST DATA" : "GA4";
  const subject =
    (data.test ? "[TEST DATA] " : "") + "Site traffic · zev-yirmiyahu.life · " + p.today;
  const range =
    date_(p.recent[0], p.recent[0].slice(0, 4) !== p.recent[1].slice(0, 4)) +
    " – " +
    date_(p.recent[1], true);
  const values = {
    dot: '<span style="color:#F1FF00">.</span>',
    badge: label,
    subject,
    range,
    today: date_(p.today, true),
    preheader:
      label +
      " · " +
      number_(data.recent) +
      " visits over 14 days. " +
      change_(data.recent, data.prior),
    notice: data.test
      ? '<p style="font-size:13px;color:#F1FF00;margin:12px 0 0">TEST DATA · All figures and locations are simulated.</p>'
      : "",
    monthName: month_(p.today),
    previousName: month_(p.previous[0]),
    recent: number_(data.recent),
    prior: number_(data.prior),
    change: change_(data.recent, data.prior),
    all: number_(data.all),
    visitors: number_(data.visitors),
    month: number_(data.month),
    previous: number_(data.previous),
    engagement: data.recent ? Math.floor(seconds / 60) + "m " + (seconds % 60) + "s" : "No visits",
    peak: peak
      ? "Peak of " + number_(peak) + " on " + date_(shift_(p.daily[0], data.daily.indexOf(peak)))
      : "No visitors recorded",
    chart: chart_(data.daily, p.daily[0]),
    sources: breakdown_("Source / medium", sources, 7),
    devices: breakdown_("Devices", devices, 5),
    referrals: breakdown_("Referring websites", referrals, 4),
    footnote:
      (data.test ? "TEST DATA · Simulated report. " : "") +
      "Visits are sessions. Unique visitors are GA4 total users. Referrals are included in sources. " +
      "Location is approximate. Recent counts can change as Google processes data. " +
      html_(data.notes.join(" ")),
  };

  let shown = Math.min(locations.length, INLINE_LOCATIONS_);
  let html;
  do {
    values.coverage =
      shown < locations.length
        ? "Top " +
          shown +
          " of " +
          number_(locations.length) +
          " locations. The attached CSV includes every available row."
        : locations.length
          ? "All available locations, ordered by all-time visits."
          : "No location data available.";
    values.rows = locationRows_(locations.slice(0, shown));
    html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (!Object.prototype.hasOwnProperty.call(values, key))
        throw Error("Unknown template field " + key);
      return values[key];
    });
    // Leave headroom for inbox clipping and the MailApp message size limit.
    if (encodeURIComponent(html).replace(/%[0-9A-F]{2}/g, ".").length <= 80000) break;
    if (shown <= 1) throw Error("Email template exceeds the size budget.");
    shown = Math.floor(shown / 2);
  } while (true);
  const csv = shown < locations.length ? csv_(locations, data.test) : "";
  const text = [
    subject,
    range + " (Eastern time)",
    "All-time visits " + values.all + " · Unique visitors " + values.visitors,
    "This month " + values.month + " · Previous month " + values.previous,
    "Last 14 days " + values.recent + " · Prior 14 days " + values.prior + " · " + values.change,
    "Average engagement per visit " + values.engagement,
    "Daily visitors from " + p.daily[0] + " to " + p.daily[1] + " — " + data.daily.join(", "),
    "See the HTML report for sources, referring websites, devices and visitor locations.",
    csv ? "All available locations are attached as CSV." : "",
    values.footnote,
  ].join("\n");
  return { subject, text, html, csv };
}

function send_(to, data) {
  if (MailApp.getRemainingDailyQuota() < 1) throw Error("No remaining MailApp recipients today.");
  const report = render_(
    data,
    INLINE_EMAIL_ || HtmlService.createHtmlOutputFromFile("Email").getContent(),
  );
  const message = {
    to,
    subject: report.subject,
    name: "Zev Yirmiyahu · Site traffic",
    body: report.text,
    htmlBody: report.html,
    inlineImages: {
      wv: Utilities.newBlob(Utilities.base64Decode(WV_PNG_), "image/png", "west-virginia.png"),
    },
  };
  if (report.csv) {
    const name = (data.test ? "TEST-DATA-" : "") + "locations-" + data.periods.today + ".csv";
    message.attachments = [Utilities.newBlob(report.csv, "text/csv", name)];
  }
  MailApp.sendEmail(message);
}

// Inline PNG rendered from dist/mark.svg for mail clients without SVG support.
const WV_PNG_ =
  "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";
