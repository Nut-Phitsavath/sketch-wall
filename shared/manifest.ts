export interface Sketch {
  id: string;           // 8 hex chars of sha1(driveId); the URL id
  driveId: string;
  title: string;
  date: string;         // YYYY-MM-DD, the day it was drawn
  created: string;      // Drive createdTime, orders same-day sketches
  modified: string;     // Drive modifiedTime, change detection
  name: string;         // original file name
  note: string;         // Drive description, '' if none
  w: number; h: number; // full image px after rotation
  wall: string;         // 'img/w/<id>.webp'
  full: string;         // 'img/f/<id>.webp'
}

export interface Manifest { generated: string; sketches: Sketch[] }
