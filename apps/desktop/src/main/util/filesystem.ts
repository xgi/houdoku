import fs from 'fs';
import path from 'path';
import { rimraf } from 'rimraf';
import { Chapter, Series } from '@tiyo/common';

/**
 * Get a list of all file paths within a directory (recursively).
 * @param directory the directory to start from
 * @returns list of all full file paths
 */
export function walk(directory: string): string[] {
  let fileList: string[] = [];

  const files = fs.readdirSync(directory);
  for (const file of files) {
    const curPath = path.join(directory, file);
    if (fs.statSync(curPath).isDirectory()) {
      fileList = [...fileList, ...walk(curPath)];
    } else {
      fileList.push(curPath);
    }
  }

  return fileList;
}

/**
 * List contents of a directory (non-recursive, base level only).
 * @param pathname the parent directory
 * @param directoriesOnly (optional, default false) only include subdirectories
 * @returns list of matching full paths
 */
export function listDirectory(pathname: string, directoriesOnly: boolean = false): string[] {
  if (!fs.existsSync(pathname)) return [];

  const result: string[] = [];
  const files = fs.readdirSync(pathname);
  files.forEach((file: string) => {
    const fullpath = path.join(pathname, file);
    if (!directoriesOnly || fs.statSync(fullpath).isDirectory()) {
      result.push(fullpath);
    }
  });

  return result;
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[/\\?%*:|"<>]/g, '-');
}

export function getChapterDownloadPath(
  series: Series,
  chapter: Chapter,
  downloadsDir: string,
): string {
  if (!chapter.id) return '';

  const seriesDir1 = sanitizeFilename(series.title);
  const seriesDir2 = series.id || '';
  const chapterDirectories = [
    ...listDirectory(path.join(downloadsDir, seriesDir1)),
    ...listDirectory(path.join(downloadsDir, seriesDir2)),
  ];

  const matching = chapterDirectories.find((fullpath) => {
    if (!chapter.id) return false;
    return path.basename(fullpath).includes(chapter.id);
  });

  if (matching) return matching;
  return path.join(downloadsDir, seriesDir1, `Chapter ${chapter.chapterNumber} - ${chapter.id}`);
}

export function getAllDownloadedChapterIds(downloadsDir: string): string[] {
  const seriesDirs = listDirectory(downloadsDir);
  const chapterDirs: string[] = [];
  seriesDirs.forEach((seriesDir) => {
    chapterDirs.push(...listDirectory(seriesDir));
  });

  const result: string[] = [];
  chapterDirs.forEach((name) => {
    const regex = /(?:[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12})/i;
    const match = name.match(regex);
    if (match) result.push(match[0]);
  });
  return result;
}

/**
 * Get the downloaded status for a list of chapters.
 * @param series
 * @param chapter list of Chapters
 * @param downloadsDir
 * @returns an object with keys `Chapter.id` and boolean values
 */
export async function getChaptersDownloaded(
  series: Series,
  chapters: Chapter[],
  downloadsDir: string,
): Promise<{ [key: string]: boolean }> {
  const seriesDir1 = sanitizeFilename(series.title);
  const seriesDir2 = series.id || '';
  const chapterDirectories = [
    ...listDirectory(path.join(downloadsDir, seriesDir1)),
    ...listDirectory(path.join(downloadsDir, seriesDir2)),
  ];

  const result: { [key: string]: boolean } = {};
  chapterDirectories.forEach((fullpath) => {
    const matching = chapters.find((c) => {
      if (!c.id) return false;
      return path.basename(fullpath).includes(c.id);
    });

    if (matching && matching.id) result[matching.id] = true;
  });
  return result;
}

/**
 * Get the downloaded status for a chapter.
 * @param series
 * @param chapter
 * @param downloadsDir
 * @returns boolean downloaded status
 */
export async function getChapterDownloaded(
  series: Series,
  chapter: Chapter,
  downloadsDir: string,
): Promise<boolean> {
  return getChaptersDownloaded(series, [chapter], downloadsDir).then((statuses) =>
    chapter.id ? statuses[chapter.id] : false,
  );
}

export async function deleteDownloadedChapter(
  series: Series,
  chapter: Chapter,
  downloadsDir: string,
): Promise<void> {
  console.debug(`Deleting from disk chapter ${chapter.id} from series ${series.id}`);
  if (series.id === undefined || chapter.id === undefined)
    return new Promise((resolve) => resolve());

  const chapterDownloadPath = getChapterDownloadPath(series, chapter, downloadsDir);
  if (fs.existsSync(chapterDownloadPath)) {
    return rimraf(chapterDownloadPath).then(() => {
      const seriesDir = path.dirname(chapterDownloadPath);
      if (fs.existsSync(seriesDir) && fs.readdirSync(seriesDir).length === 0) {
        fs.rmdirSync(seriesDir);
      }
    });
  }
  return new Promise((resolve) => resolve());
}

/**
 * Get the expected path for a saved series thumbnail.
 * The thumbnail does not necessarily exist; this just provides the filename that it would/should
 * exist at.
 * When a series has an empty remoteCoverUrl value, it does not have a relevant thumbnail path. Thus
 * we return null in that case.
 * @param series
 * @param thumbnailsDir the base thumbnail directory
 * @returns a promise for the expected thumbnail path if the series has a remoteCoverUrl, else null
 */
export async function getThumbnailPath(
  series: Series,
  thumbnailsDir: string,
): Promise<string | null> {
  if (series.remoteCoverUrl === '') return null;

  if (!fs.existsSync(thumbnailsDir)) {
    fs.mkdirSync(thumbnailsDir);
  }

  const extMatch = series.remoteCoverUrl.match(/\.(gif|jpe?g|tiff?|png|webp|bmp)$/i);
  const ext = extMatch ? extMatch[1] : 'jpg';
  return path.join(thumbnailsDir, `${series.id}.${ext}`);
}

export async function downloadThumbnail(thumbnailPath: string, data: string | BlobPart) {
  // the filesystem extension's getImage resolves to a plain local path rather than a fetchable
  // URL (e.g. http(s), data, blob); in that case just copy the file directly
  if (typeof data === 'string' && !/^(https?|data|blob|file):/i.test(data)) {
    fs.copyFile(data, thumbnailPath, (err: NodeJS.ErrnoException | null) => {
      if (err) {
        console.error(err);
      }
    });
    return;
  }

  const url = typeof data === 'string' ? data : URL.createObjectURL(new Blob([data]));

  fetch(url)
    .then((response) => response.arrayBuffer())
    .then((buffer) => {
      fs.writeFile(thumbnailPath, new Uint8Array(buffer), (err: Error | null) => {
        if (err) {
          console.error(err);
        }
      });
    })
    .catch((e: Error) => console.error(e));
}

/**
 * Delete a series thumbnail from the filesystem.
 * This does not necessarily require the thumbnail to exist; therefore this function can be simply
 * used to ensure that a thumbnail does not exist.
 * @param series the series to delete the thumbnail for
 */
export async function deleteThumbnail(series: Series, thumbnailsDir: string) {
  if (!fs.existsSync(thumbnailsDir)) return;

  const files = fs.readdirSync(thumbnailsDir);
  for (const file of files) {
    if (file.startsWith(`${series.id}.`)) {
      const curPath = path.join(thumbnailsDir, file);
      console.debug(`Deleting thumbnail at ${curPath}`);
      fs.unlink(curPath, (err: Error | null) => {
        if (err) {
          console.error(err);
        }
      });
    }
  }
}

const CHAPTER_THUMBNAILS_SUBDIR = 'chapters';

/**
 * Get the expected path for a saved chapter thumbnail (i.e. its first page, used to represent
 * the chapter in grid views).
 * The thumbnail does not necessarily exist; this just provides the filename that it would/should
 * exist at. Returns null if the chapter or series does not have a database id, or no source page
 * URL was found for it.
 * @param series
 * @param chapter
 * @param pageUrl the URL (or local path) of the chapter's first page, used to infer a file extension
 * @param thumbnailsDir the base thumbnail directory
 */
export async function getChapterThumbnailPath(
  series: Series,
  chapter: Chapter,
  pageUrl: string | undefined,
  thumbnailsDir: string,
): Promise<string | null> {
  if (series.id === undefined || chapter.id === undefined || !pageUrl) return null;

  const seriesThumbnailsDir = path.join(thumbnailsDir, CHAPTER_THUMBNAILS_SUBDIR, series.id);
  if (!fs.existsSync(seriesThumbnailsDir)) {
    fs.mkdirSync(seriesThumbnailsDir, { recursive: true });
  }

  const extMatch = pageUrl.match(/\.(gif|jpe?g|tiff?|png|webp|bmp)$/i);
  const ext = extMatch ? extMatch[1] : 'jpg';
  return path.join(seriesThumbnailsDir, `${chapter.id}.${ext}`);
}

/**
 * Delete all cached chapter thumbnails for a series from the filesystem.
 * This does not necessarily require any thumbnails to exist.
 * @param series the series to delete chapter thumbnails for
 */
export async function deleteChapterThumbnails(series: Series, thumbnailsDir: string) {
  if (series.id === undefined) return;

  const seriesThumbnailsDir = path.join(thumbnailsDir, CHAPTER_THUMBNAILS_SUBDIR, series.id);
  if (!fs.existsSync(seriesThumbnailsDir)) return;

  console.debug(`Deleting chapter thumbnails at ${seriesThumbnailsDir}`);
  await rimraf(seriesThumbnailsDir);
}
