import { google } from 'googleapis';
import type { DriveFile } from './plan';
import type { DriveClient } from './run';

/** Drive access as the service account whose JSON key is passed in (folder shared with it as Viewer). */
export function driveClient(keyJson: string): DriveClient {
  const key = JSON.parse(keyJson) as { client_email: string; private_key: string };
  const auth = new google.auth.JWT({ email: key.client_email, key: key.private_key, scopes: ['https://www.googleapis.com/auth/drive.readonly'] });
  const drive = google.drive({ version: 'v3', auth });
  return {
    async list(folderId) {
      const out: DriveFile[] = [];
      let pageToken: string | undefined;
      do {
        const res = await drive.files.list({
          q: `'${folderId}' in parents and trashed = false`,
          fields: 'nextPageToken, files(id, name, description, createdTime, modifiedTime, imageMediaMetadata(time))',
          pageSize: 1000,
          pageToken,
        });
        for (const f of res.data.files ?? []) {
          out.push({ id: f.id!, name: f.name!, description: f.description ?? undefined, createdTime: f.createdTime!, modifiedTime: f.modifiedTime!,
            imageMediaMetadata: f.imageMediaMetadata?.time ? { time: f.imageMediaMetadata.time } : undefined });
        }
        pageToken = res.data.nextPageToken ?? undefined;
      } while (pageToken);
      return out;
    },
    async download(id) {
      const res = await drive.files.get({ fileId: id, alt: 'media' }, { responseType: 'arraybuffer' });
      return Buffer.from(res.data as ArrayBuffer);
    },
  };
}
