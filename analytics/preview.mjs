// Local rendering uses exactly the test fixture and template used by MailApp.
import { readFileSync, writeFileSync } from "node:fs";
import { URL, pathToFileURL } from "node:url";
import { argv, env } from "node:process";
import { runInNewContext } from "node:vm";

const asset = (name) => new URL(name, import.meta.url);
const source = readFileSync(asset("Code.gs"), "utf8");
export const template = readFileSync(asset("Email.html"), "utf8");

export function singleFile(recipient) {
  return source
    .replace(
      'const DEFAULT_RECIPIENT_ = "";',
      () => "const DEFAULT_RECIPIENT_ = " + JSON.stringify(recipient) + ";",
    )
    .replace(
      'const INLINE_EMAIL_ = "";',
      () => "const INLINE_EMAIL_ = " + JSON.stringify(template) + ";",
    );
}

export function loadReport(services = {}, code = source) {
  return runInNewContext(
    code +
      "\n({ sendTestReport, sendLiveReport, installBiweeklyTrigger, removeBiweeklyTrigger, example_, render_, live_, periods_, change_, csv_, WV_PNG_ })",
    services,
    { filename: "Code.gs" },
  );
}

if (argv[1] && pathToFileURL(argv[1]).href === import.meta.url) {
  const { render_, example_, WV_PNG_ } = loadReport();
  const result = render_(example_("2026-12-20"), template);
  writeFileSync(
    asset("preview.html"),
    result.html.replace("cid:wv", "data:image/png;base64," + WV_PNG_),
  );
  writeFileSync(asset("preview.csv"), result.csv);
  if (env.REPORT_TO) {
    writeFileSync(asset("private-install.gs"), singleFile(env.REPORT_TO), { mode: 0o600 });
  }
}
