const fs = require('fs');
import path from 'path';
import { useEffect, useRef, useState } from 'react';
const { ipcRenderer } = require('electron');
import { Table } from '@tanstack/react-table';
import { Chapter, Languages, Series } from '@tiyo/common';
import { useNavigate } from 'react-router-dom';
import { Eye, FileCheck } from 'lucide-react';
import { Checkbox } from '@houdoku/ui/components/Checkbox';
import { ContextMenu, ContextMenuTrigger } from '@houdoku/ui/components/ContextMenu';
import { ChapterTableContextMenu } from './ChapterTableContextMenu';
import ExtensionImage from '../../../general/ExtensionImage';
import blankCover from '@/renderer/img/blank_cover.png';
import ipcChannels from '@/common/constants/ipcChannels.json';
import constants from '@/common/constants/constants.json';
import routes from '@/common/constants/routes.json';
import { FS_METADATA } from '@/common/temp_fs_metadata';
import { downloadChapterThumbnail } from '@/renderer/util/download';

const thumbnailsDir = await ipcRenderer.invoke(ipcChannels.GET_PATH.THUMBNAILS_DIR);

type Props = {
  series: Series;
  table: Table<Chapter>;
  chapterDownloadStatuses: { [key: string]: boolean };
  selectChapters: (chapters: Chapter[], keepCurrentSelection?: boolean) => void;
  layout: 'grid' | 'list';
};

export function ChapterGrid(props: Props) {
  const navigate = useNavigate();
  // bumped whenever a chapter thumbnail finishes downloading, to force re-checking the cache on disk
  const [thumbnailVersion, setThumbnailVersion] = useState(0);
  const fetchingChapterIds = useRef<Set<string>>(new Set());

  const rows = props.table.getRowModel().rows;

  const getThumbnailSrc = (chapter: Chapter): string | undefined => {
    if (!props.series.id || !chapter.id) return undefined;

    for (const ext of constants.IMAGE_EXTENSIONS) {
      const thumbnailPath = path.join(
        thumbnailsDir,
        'chapters',
        props.series.id,
        `${chapter.id}.${ext}`,
      );
      if (fs.existsSync(thumbnailPath)) return `atom://${encodeURIComponent(thumbnailPath)}`;
    }
    return undefined;
  };

  useEffect(() => {
    rows.forEach((row) => {
      const chapter = row.original;
      if (!chapter.id || fetchingChapterIds.current.has(chapter.id) || getThumbnailSrc(chapter)) {
        return;
      }

      fetchingChapterIds.current.add(chapter.id);
      downloadChapterThumbnail(props.series, chapter)
        .then(() => setThumbnailVersion((version) => version + 1))
        .catch((e) => console.error(e))
        .finally(() => chapter.id && fetchingChapterIds.current.delete(chapter.id));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  const renderTile = (row: (typeof rows)[number]) => {
    const chapter = row.original;
    const language = Languages[chapter.languageKey];
    const isDownloaded =
      props.chapterDownloadStatuses[chapter.id!] || props.series.extensionId === FS_METADATA.id;
    const thumbnailSrc = getThumbnailSrc(chapter);

    return (
      <div key={row.id} className="space-y-1">
        <ContextMenu>
          <ContextMenuTrigger>
            <div
              className="relative overflow-hidden cursor-pointer"
              onClick={() => navigate(`${routes.READER}/${props.series.id}/${chapter.id}`)}
            >
              <ExtensionImage
                url={thumbnailSrc || blankCover}
                series={props.series}
                alt={chapter.title || chapter.chapterNumber}
                className="h-auto w-full aspect-[70/100] object-cover rounded-md hover:scale-105 transition-transform"
              />

              <div className="absolute top-1 left-1" onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={row.getIsSelected()}
                  onCheckedChange={(value) => row.toggleSelected(!!value)}
                  className="bg-neutral-900/70 border-neutral-300"
                />
              </div>

              <div className="absolute top-1 right-1 flex space-x-0.5">
                {chapter.read && (
                  <span className="bg-neutral-900/70 rounded p-0.5">
                    <Eye className="w-3 h-3 text-white" />
                  </span>
                )}
                {isDownloaded && (
                  <span className="bg-neutral-900/70 rounded p-0.5">
                    <FileCheck className="w-3 h-3 text-white" />
                  </span>
                )}
              </div>

              <div
                className="absolute bottom-0 left-0 right-0 p-2 flex items-center space-x-1"
                style={{
                  textShadow: '2px 2px 4px rgba(0, 0, 0, 0.8), 0 0 10px rgba(0, 0, 0, 0.5)',
                }}
              >
                <div
                  className={`inline-flex flag:${language?.flagCode} w-[1.125rem] h-[0.75rem] flex-shrink-0`}
                  title={language?.name}
                />
                <span className="line-clamp-2 text-white text-xs font-bold">
                  {chapter.title || `Chapter ${chapter.chapterNumber}`}
                </span>
              </div>
            </div>
          </ContextMenuTrigger>
          <ChapterTableContextMenu
            series={props.series}
            chapter={chapter}
            selectFunc={(chapters: Chapter[]) => props.selectChapters(chapters, true)}
          />
        </ContextMenu>
      </div>
    );
  };

  const renderRow = (row: (typeof rows)[number]) => {
    const chapter = row.original;
    const language = Languages[chapter.languageKey];
    const isDownloaded =
      props.chapterDownloadStatuses[chapter.id!] || props.series.extensionId === FS_METADATA.id;
    const thumbnailSrc = getThumbnailSrc(chapter);

    return (
      <ContextMenu key={row.id}>
        <ContextMenuTrigger asChild>
          <div
            className="flex items-center space-x-3 p-2 cursor-pointer hover:bg-accent rounded-md"
            onClick={() => navigate(`${routes.READER}/${props.series.id}/${chapter.id}`)}
          >
            <div onClick={(e) => e.stopPropagation()}>
              <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
              />
            </div>

            <ExtensionImage
              url={thumbnailSrc || blankCover}
              series={props.series}
              alt={chapter.title || chapter.chapterNumber}
              className="w-16 md:w-24 h-auto flex-shrink-0 aspect-[70/100] object-cover rounded-sm"
            />

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center space-x-2">
                <div
                  className={`inline-flex flag:${language?.flagCode} w-[1.125rem] h-[0.75rem] flex-shrink-0`}
                  title={language?.name}
                />
                <span className="font-medium truncate">
                  {chapter.title || `Chapter ${chapter.chapterNumber}`}
                </span>
              </div>
              <div className="text-sm text-muted-foreground truncate">
                {chapter.volumeNumber && `Vol. ${chapter.volumeNumber} `}
                {chapter.chapterNumber && `Ch. ${chapter.chapterNumber}`}
                {chapter.groupName && ` · ${chapter.groupName}`}
              </div>
            </div>

            <div className="flex space-x-1 flex-shrink-0">
              {chapter.read && <Eye className="w-4 h-4 text-muted-foreground" />}
              {isDownloaded && <FileCheck className="w-4 h-4 text-muted-foreground" />}
            </div>
          </div>
        </ContextMenuTrigger>
        <ChapterTableContextMenu
          series={props.series}
          chapter={chapter}
          selectFunc={(chapters: Chapter[]) => props.selectChapters(chapters, true)}
        />
      </ContextMenu>
    );
  };

  if (props.layout === 'list') {
    return (
      <div key={thumbnailVersion} className="flex flex-col divide-y rounded-md border">
        {rows.map((row) => renderRow(row))}
      </div>
    );
  }

  return (
    <div
      key={thumbnailVersion}
      className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2"
    >
      {rows.map((row) => renderTile(row))}
    </div>
  );
}
