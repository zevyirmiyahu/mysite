import { test } from "node:test";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { loadReport, singleFile, template } from "./preview.mjs";

const address = "reports@example.test";
const eastern = "America/New_York";
const date = "2026-03-15";
const empty = () => ({ rowCount: 0 });

function mock(runReport = empty, bundled = false) {
  const mail = [],
    triggers = [],
    timing = {};
  const props = new Map();
  const services = {
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => props.get(k),
        setProperty: (k, v) => props.set(k, v),
        deleteProperty: (k) => props.delete(k),
      }),
    },
    MailApp: { getRemainingDailyQuota: () => 50, sendEmail: (m) => mail.push(m) },
    HtmlService: {
      createHtmlOutputFromFile(name) {
        assert.equal(bundled, false);
        assert.equal(name, "Email");
        return { getContent: () => template };
      },
    },
    AnalyticsData: { Properties: { runReport } },
    Utilities: {
      formatDate(now, zone, pattern) {
        assert.equal(zone, eastern);
        assert.equal(pattern, "yyyy-MM-dd");
        return date;
      },
      base64Decode: (value) => Buffer.from(value, "base64"),
      newBlob: (data, type, name) => ({ data, type, name }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ScriptApp: {
      EventType: { CLOCK: "clock" },
      WeekDay: { SUNDAY: "Sunday" },
      getProjectTriggers: () => triggers,
      deleteTrigger: (t) => triggers.splice(triggers.indexOf(t), 1),
      newTrigger(handler) {
        const builder = {
          timeBased: () => builder,
          create: () =>
            triggers.push({ getHandlerFunction: () => handler, getEventType: () => "clock" }),
        };
        for (const method of ["atHour", "nearMinute", "everyWeeks", "onWeekDay", "inTimezone"])
          builder[method] = (value) => {
            timing[method] = value;
            return builder;
          };
        return builder;
      },
    },
  };
  if (!bundled) props.set("REPORT_TO", address);
  return {
    mail,
    props,
    triggers,
    timing,
    app: loadReport(services, bundled ? singleFile(address) : undefined),
  };
}

test("calendar boundaries include leap day, year rollovers and DST weekends", () => {
  const app = loadReport();
  assert.equal(app.periods_("2024-03-01").previous.join("/"), "2024-02-01/2024-02-29");
  assert.equal(app.periods_("2027-01-01").previous.join("/"), "2026-12-01/2026-12-31");
  assert.equal(app.periods_(date).recent.join("/"), "2026-03-01/2026-03-14");
  assert.equal(app.periods_(date).prior.join("/"), "2026-02-15/2026-02-28");
  assert.equal(app.periods_("2026-11-08").daily.join("/"), "2026-10-09/2026-11-07");
  assert.match(app.change_(7, 0), /no baseline/);
  assert.match(app.change_(0, 0), /No visits/);
  assert.equal(app.change_(19, 20), "-5.0% change");
});

test("both installation formats send the same labelled example and never access GA4 or schedule", () => {
  const results = [];
  for (const bundled of [false, true]) {
    const { app, mail, triggers } = mock(() => assert.fail("unexpected API call"), bundled);
    app.sendTestReport();
    assert.equal(mail.length, 1);
    assert.equal(triggers.length, 0);
    const email = mail[0];
    assert.equal(email.to, address);
    for (const s of [email.subject, email.body, email.htmlBody]) assert.match(s, /TEST DATA/);
    assert.equal(email.inlineImages.wv.data.readUInt32BE(0), 0x89504e47);
    assert.equal(email.attachments[0].data.trim().split("\r\n").length, 15);
    assert.match(email.attachments[0].name, /TEST-DATA/);
    assert.equal((email.htmlBody.match(/title="/g) || []).length, 30);
    assert.doesNotMatch(email.htmlBody, /\{\{|undefined|NaN/);
    assert(Buffer.byteLength(email.htmlBody) < 80000);
    results.push(email.htmlBody);
  }
  assert.equal(results[0], results[1]);
});

test("test and explicit approval both precede a single Sunday trigger, removal spares unrelated jobs", () => {
  const { app, props, triggers, timing, mail } = mock();
  props.set("GA4_PROPERTY_ID", "12345");
  triggers.push({ getHandlerFunction: () => "anotherJob" });
  assert.throws(() => app.installBiweeklyTrigger(), /review/);
  app.sendTestReport();
  assert.throws(() => app.installBiweeklyTrigger(), /review/);
  props.set("SCHEDULE_APPROVED", "YES");
  app.installBiweeklyTrigger();
  app.installBiweeklyTrigger();
  assert.equal(triggers.length, 2);
  assert.deepEqual(timing, {
    everyWeeks: 2,
    onWeekDay: "Sunday",
    atHour: 8,
    nearMinute: 0,
    inTimezone: eastern,
  });
  app.sendLiveReport({ triggerUid: "fake" });
  app.sendLiveReport({ triggerUid: "fake" });
  assert.equal(mail.length, 2);
  assert.doesNotMatch(mail[1].htmlBody, /TEST DATA|NaN|Infinity/);
  assert.equal(mail[1].attachments, undefined);
  props.set("REPORT_TO", "different@example.test");
  assert.throws(() => app.sendLiveReport({ triggerUid: "fake" }), /review/);
  app.removeBiweeklyTrigger();
  assert.equal(triggers.length, 1);
  assert.equal(triggers[0].getHandlerFunction(), "anotherJob");
  assert(!props.has("SCHEDULE_APPROVED"));
});

test("live queries page, merge, count distinct users, fill missing dates and escape both output formats", () => {
  const calls = [];
  const { app } = mock((req, id) => {
    assert.equal(id, "properties/123");
    const { fieldName, stringFilter } = req.dimensionFilter.filter;
    assert.equal(fieldName, "hostName");
    assert.equal(stringFilter.value, "www.zev-yirmiyahu.life");
    const dim = req.dimensions.map((x) => x.name).join("/");
    const start = req.dateRanges[0].startDate;
    calls.push([dim, start, req.offset]);
    const rows = [];
    const push = (ds, ms) =>
      rows.push({
        dimensionValues: ds.map((value) => ({ value })),
        metricValues: ms.map((n) => ({ value: String(n) })),
      });
    let rowCount;
    if (dim === "country/region/city") {
      if (start === "2026-03-01") {
        push(["US", "WV", "Charleston"], [12]);
        push(["US", "SC", "Charleston"], [3]);
      } else {
        rowCount = 10001;
        if (req.offset === "0") {
          push(["US", "WV", "Charleston"], [23]);
          push(["US", "WV", '+SUM(1,2)"<img>'], [22]);
          for (let i = 2; i < 10000; i++) push(["US", "VA", "Location " + i], [1]);
        } else push(["CA", "ON", "Toronto"], [14]);
      }
    } else if (dim === "date") push(["20260314"], [7]);
    else if (dim === "sessionSource/sessionMedium")
      push(["<script>alert(1)</script>", "referral"], [7]);
    else if (dim === "deviceCategory") push(["desktop"], [7]);
    else if (req.metrics.some((m) => m.name === "totalUsers")) push([], [11540, 9876]);
    else if (req.metrics.some((m) => m.name === "userEngagementDuration")) push([], [7, 441]);
    else push([], [12]);
    return {
      rows,
      rowCount: rowCount || rows.length,
      metadata: { timeZone: eastern, subjectToThresholding: true },
    };
  });
  const data = app.live_(date, "properties/123");
  assert.equal(data.visitors, 9876);
  assert.equal(data.locations.length, 10002);
  assert(calls.some(([dim, , offset]) => dim.startsWith("country") && offset === "10000"));
  assert.equal(data.locations.find((r) => r[1] === "WV" && r[2] === "Charleston")[4], 12);
  assert.equal(data.daily.length, 30);
  assert.equal(data.daily[29], 7);
  assert.equal(data.daily[0], 0);
  const result = app.render_(data, template);
  assert.match(result.html, /1m 3s/);
  assert.match(result.html, /privacy thresholds/);
  assert.doesNotMatch(result.html, /<script>|<img>/);
  assert.match(result.html, /&lt;script&gt;/);
  assert.equal(result.csv.trim().split("\r\n").length, 10003);
  assert(result.csv.includes("'+" + 'SUM(1,2)""'));
  assert(result.csv.includes('"Toronto","14","0"'));
});

test("an API error stops delivery and never substitutes test data", () => {
  const { app, mail, props } = mock(() => {
    throw Error("Access denied");
  });
  assert.throws(() => app.sendLiveReport(), /numeric/);
  props.set("GA4_PROPERTY_ID", "1234");
  assert.throws(() => app.sendLiveReport(), /Access denied/);
  assert.equal(mail.length, 0);
});
