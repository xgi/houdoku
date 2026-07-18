import { Chapter, Series } from '@tiyo/common';
const { ipcRenderer } = require('electron');
import ipcChannels from '@/common/constants/ipcChannels.json';

/**
 * Download a series' cover to the filesystem.
 * The cover is saved in the internal thumbnail directory; see getThumbnailPath.
 * @param series the series to download cover for
 */
export async function downloadCover(series: Series) {
  const thumbnailPath = await ipcRenderer.invoke(ipcChannels.FILESYSTEM.GET_THUMBNAIL_PATH, series);
  if (thumbnailPath === null) return;

  const data = await ipcRenderer.invoke(
    ipcChannels.EXTENSION.GET_IMAGE,
    series.extensionId,
    series,
    series.remoteCoverUrl,
  );

  await ipcRenderer.invoke(ipcChannels.FILESYSTEM.DOWNLOAD_THUMBNAIL, thumbnailPath, data);
}

/**
 * Get the URL (or, for filesystem-backed series, the local path) of the first page of a
 * series' first chapter, for use as an automatically-generated cover.
 * Returns undefined if the series has no chapters or its first chapter has no pages.
 * @param series the series to look up
 */
export async function getFirstChapterPageUrl(series: Series): Promise<string | undefined> {
  const chapters: Chapter[] = await ipcRenderer.invoke(
    ipcChannels.EXTENSION.GET_CHAPTERS,
    series.extensionId,
    series.sourceId,
  );

  const firstChapter = chapters
    .filter((chapter) => !Number.isNaN(parseFloat(chapter.chapterNumber)))
    .sort((a, b) => parseFloat(a.chapterNumber) - parseFloat(b.chapterNumber))[0];
  if (firstChapter === undefined) return undefined;

 * Get the URL (or, for filesystem-backed series, the local path) of a chapter's first page.
 * Returns undefined if the chapter has no pages.
 * @param series the chapter's parent series
 * @param chapter the chapter to look up
 */
export async function getChapterFirstPageUrl(
  series: Series,
  chapter: Chapter,
): Promise<string | undefined> {
  const pageRequesterData = await ipcRenderer.invoke(
    ipcChannels.EXTENSION.GET_PAGE_REQUESTER_DATA,
    series.extensionId,
    series.sourceId,
    firstChapter.sourceId,
    chapter.sourceId,
  );
  const pageUrls: string[] = await ipcRenderer.invoke(
    ipcChannels.EXTENSION.GET_PAGE_URLS,
    series.extensionId,
    pageRequesterData,
  );

  return pageUrls[0];
}
}

/**
 * Download a chapter's thumbnail (its first page) to the filesystem.
 * The thumbnail is saved in the internal thumbnail directory; see getChapterThumbnailPath.
 * Does nothing if the chapter has no pages, or is not yet part of the library (no database id).
 * @param series the chapter's parent series
 * @param chapter the chapter to download a thumbnail for
 */
export async function downloadChapterThumbnail(series: Series, chapter: Chapter) {
  const pageUrl = await getChapterFirstPageUrl(series, chapter);
  if (!pageUrl) return;

  const thumbnailPath = await ipcRenderer.invoke(
    ipcChannels.FILESYSTEM.GET_CHAPTER_THUMBNAIL_PATH,
    series,
    chapter,
    pageUrl,
  );
  if (thumbnailPath === null) return;

  const data = await ipcRenderer.invoke(
    ipcChannels.EXTENSION.GET_IMAGE,
    series.extensionId,
    series,
    pageUrl,
  );

  await ipcRenderer.invoke(ipcChannels.FILESYSTEM.DOWNLOAD_THUMBNAIL, thumbnailPath, data);
}
