// Google Apps Script: starts the "sync and deploy" GitHub Action soon after the sketch folder changes.
// GitHub's own 15-minute schedule is unreliable (runs are often delayed by hours), so this runs in the
// owner's Google account on Google's timer instead. Setup steps: README → "4. Instant sync".

const REPO = 'Nut-Phitsavath/sketch-wall';
const WORKFLOW = 'sync-deploy.yml';

/** Run once by hand: checks every 5 minutes from now on. */
function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('checkDrive').timeBased().everyMinutes(5).create();
  checkDrive();
}

/** Starts the Action only when a file in the folder was added, changed or removed since the last check. */
function checkDrive() {
  const props = PropertiesService.getScriptProperties();
  const folderId = props.getProperty('DRIVE_FOLDER_ID');
  if (!folderId || !props.getProperty('GITHUB_TOKEN')) throw new Error('Set DRIVE_FOLDER_ID and GITHUB_TOKEN in Project Settings → Script properties');

  // the folder's "fingerprint": every file id with its last change time; any upload, edit, rename or delete changes it
  const parts = [];
  const files = DriveApp.getFolderById(folderId).getFiles();
  while (files.hasNext()) { const f = files.next(); parts.push(f.getId() + '@' + f.getLastUpdated().getTime()); }
  const sig = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, parts.sort().join('|')));

  if (sig === props.getProperty('lastSig')) return;
  startSync(props.getProperty('GITHUB_TOKEN'));
  props.setProperty('lastSig', sig); // only saved after GitHub accepted, so a failed call is retried next check
}

function startSync(token) {
  const res = UrlFetchApp.fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    payload: JSON.stringify({ ref: 'main' }),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 204) throw new Error(`GitHub said ${res.getResponseCode()}: ${res.getContentText()}`);
  console.log('Drive changed: sync started');
}
