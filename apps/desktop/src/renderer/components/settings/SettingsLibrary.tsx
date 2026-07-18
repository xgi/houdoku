import React from 'react';
const { ipcRenderer } = require('electron');
import { useRecoilState } from 'recoil';
import ipcChannels from '@/common/constants/ipcChannels.json';
import {
  chapterListPageSizeState,
  autoSetCoverFromFirstChapterState,
  confirmRemoveSeriesState,
  customDownloadsDirState,
  libraryCropCoversState,
  refreshOnStartState,
} from '@/renderer/state/settingStates';
import { Checkbox } from '@houdoku/ui/components/Checkbox';
import { Label } from '@houdoku/ui/components/Label';
import { Button } from '@houdoku/ui/components/Button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@houdoku/ui/components/Select';

const defaultDownloadsDir = await ipcRenderer.invoke(ipcChannels.GET_PATH.DEFAULT_DOWNLOADS_DIR);

export const SettingsLibrary: React.FC = () => {
  const [refreshOnStart, setRefreshOnStart] = useRecoilState(refreshOnStartState);
  const [confirmRemoveSeries, setConfirmRemoveSeries] = useRecoilState(confirmRemoveSeriesState);
  const [libraryCropCovers, setLibraryCropCovers] = useRecoilState(libraryCropCoversState);
  const [customDownloadsDir, setCustomDownloadsDir] = useRecoilState(customDownloadsDirState);
  const [chapterListPageSize, setChapterListPageSize] = useRecoilState(chapterListPageSizeState);
  const [autoSetCoverFromFirstChapter, setAutoSetCoverFromFirstChapter] = useRecoilState(
    autoSetCoverFromFirstChapterState,
  );

  return (
    <>
      <div className="flex flex-col space-y-2">
        <div className="flex items-center space-x-2">
          <Checkbox
            id="checkboxLibraryAutoRefresh"
            checked={refreshOnStart}
            onCheckedChange={(checked) => setRefreshOnStart(checked === true)}
          />
          <Label htmlFor="checkboxLibraryAutoRefresh" className="font-normal">
            Refresh library on startup
          </Label>
        </div>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="checkboxLibraryConfirmRemove"
            checked={confirmRemoveSeries}
            onCheckedChange={(checked) => setConfirmRemoveSeries(checked === true)}
          />
          <Label htmlFor="checkboxLibraryConfirmRemove" className="font-normal">
            Confirm when removing series from library
          </Label>
        </div>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="checkboxLibraryCropCovers"
            checked={libraryCropCovers}
            onCheckedChange={(checked) => setLibraryCropCovers(checked === true)}
          />
          <Label htmlFor="checkboxLibraryCropCovers" className="font-normal">
            Crop cover images to library grid
          </Label>
        </div>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="checkboxAutoSetCoverFromFirstChapter"
            checked={autoSetCoverFromFirstChapter}
            onCheckedChange={(checked) => setAutoSetCoverFromFirstChapter(checked === true)}
          />
          <Label htmlFor="checkboxAutoSetCoverFromFirstChapter" className="font-normal">
            Automatically set cover from first chapter page when adding a series without one
          </Label>
        </div>
      </div>

      <div className="grid w-full items-center gap-1.5">
        <Label htmlFor="selectChapterListPageSize">Chapters shown per page</Label>
        <Select
          value={`${chapterListPageSize}`}
          onValueChange={(value) => setChapterListPageSize(Number(value))}
        >
          <SelectTrigger id="selectChapterListPageSize" className="w-[100px]">
            <SelectValue placeholder={chapterListPageSize} />
          </SelectTrigger>
          <SelectContent>
            {[10, 20, 50, 100].map((pageSize) => (
              <SelectItem key={pageSize} value={`${pageSize}`}>
                {pageSize}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid w-full items-center gap-1.5">
        <Label htmlFor="picture">Custom download location</Label>
        <div className="flex w-full items-center space-x-2">
          <Button
            className="w-full truncate"
            variant="outline"
            title={customDownloadsDir || defaultDownloadsDir}
            onClick={() =>
              ipcRenderer
                .invoke(ipcChannels.APP.SHOW_OPEN_DIALOG, true, [], 'Select Downloads Directory')
                .then((fileList: string) => {
                  if (fileList.length > 0) {
                    setCustomDownloadsDir(fileList[0]);
                  }
                })
            }
          >
            {customDownloadsDir || defaultDownloadsDir}
          </Button>
          {customDownloadsDir && <Button onClick={() => setCustomDownloadsDir('')}>Reset</Button>}
        </div>
      </div>
    </>
  );
};
